import React, { useEffect } from 'react';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { AppRoute } from './data/catalog';
import { AppProvider, useApp } from './context/AppContext';
import { AccountLinkPage, readAccountLink } from './pages/AccountLinkPage';
import { AuthPage } from './pages/AuthPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CustomerDashboardPage } from './pages/CustomerDashboardPage';
import { DocumentPrintingPage } from './pages/DocumentPrintingPage';
import { HomePage } from './pages/HomePage';
import { SchoolMatePage } from './pages/SchoolMatePage';
import { SnapPrintPage } from './pages/SnapPrintPage';
import { StaffDashboardPage } from './pages/StaffDashboardPage';
import { StickerTarpaulinPage } from './pages/StickerTarpaulinPage';
import { SuperAdminDashboardPage } from './pages/SuperAdminDashboardPage';
import { TrackOrderPage } from './pages/TrackOrderPage';

const ROLE_ACCESS: Partial<Record<AppRoute, string[]>> = {
  staff: ['staff', 'admin'],
  admin: ['admin'],
};

const AppContent: React.FC = () => {
  const { route, navigate, sessionUser, userProfile, authLoading } = useApp();
  console.log({ route, authLoading, hasSession: !!sessionUser, role: userProfile.role });
  const allowedRoles = ROLE_ACCESS[route];
const waiting = authLoading && !sessionUser;
const hasAccess =
  !allowedRoles || (!!sessionUser && allowedRoles.includes(userProfile.role));

useEffect(() => {
  if (allowedRoles && !waiting && !hasAccess) {
    navigate(sessionUser ? 'home' : 'auth');
  }
}, [allowedRoles, waiting, hasAccess, sessionUser, navigate]);

if (allowedRoles && (waiting || !hasAccess)) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface-variant font-body">
      Loading…
    </div>
  );
}

  if (route === 'staff') {
    return (
      <>
        <StaffDashboardPage />
        <CartDrawer />
      </>
    );
  }

  if (route === 'admin') {
    return (
      <>
        <SuperAdminDashboardPage />
        <CartDrawer />
      </>
    );
  }

  const renderPage = () => {
    switch (route) {
      case 'home':
        return <HomePage />;
      case 'snapprint':
        return <SnapPrintPage />;
      case 'schoolmate':
        return <SchoolMatePage />;
      case 'stickers':
        return <StickerTarpaulinPage />;
      case 'documents':
        return <DocumentPrintingPage />;
      case 'checkout':
        return <CheckoutPage />;
      case 'track':
        return <TrackOrderPage />;
      case 'auth':
      {
        const link = readAccountLink();
        return link ? <AccountLinkPage {...link} /> : <AuthPage />;
      }
      case 'customer':
        return <CustomerDashboardPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body antialiased">
      <Header />
      <main id="top" className="flex-1 flex flex-col">
        {renderPage()}
      </main>
      <Footer />
      <CartDrawer />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}