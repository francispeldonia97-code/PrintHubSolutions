import { useEffect } from 'react';
import { AppRoute } from '../data/catalog';
import { useApp } from '../context/AppContext';

const PROTECTED_ROUTES: Partial<Record<AppRoute, string[]>> = {
  staff: ['staff', 'admin'],
  admin: ['admin'],
};

export function useRouteGuard() {
  const { route, navigate, sessionUser, userProfile, authLoading } = useApp();

  useEffect(() => {
    const allowedRoles = PROTECTED_ROUTES[route];
    if (!allowedRoles || authLoading) return;
    if (!sessionUser || !allowedRoles.includes(userProfile.role)) {
      navigate(sessionUser ? 'home' : 'auth');
    }
  }, [route, sessionUser, userProfile.role, authLoading, navigate]);
}