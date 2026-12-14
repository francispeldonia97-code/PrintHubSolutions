import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { AccountLinkSender } from '../components/AccountLinkSender';
import { ThemeToggle } from '../components/ThemeToggle';
import { formatPeso } from '../data/catalog';
import { OlapExplorer } from '../components/OlapExplorer';

type PeriodKey = 'today' | 'week' | 'month';
type RoleFilter = 'all' | 'Staff' | 'Customer';

export const SuperAdminDashboardPage: React.FC = () => {
  const {
    inventoryItems,
    approvePurchaseOrder,
    receiveStock,
    teamMembers,
    addTeamMember,
    createAdminAccount,
    createStaffLogin,
    toggleTeamMemberStatus,
    navigate,
    staffOrders,
    userProfile,
  } = useApp();

  const [period, setPeriod] = useState<PeriodKey>('month');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeAnchor, setActiveAnchor] = useState<string>('overview');

  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [staffFormMessage, setStaffFormMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [staffFormBusy, setStaffFormBusy] = useState(false);
  const [newStaffBranch, setNewStaffBranch] = useState('Katipunan Ave');

  const [teamActionError, setTeamActionError] = useState<string | null>(null);
  const [loginTargetId, setLoginTargetId] = useState<string | null>(null);
  const [loginPassword, setLoginPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);

  const handleCreateLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginTargetId) return;
    setTeamActionError(null);
    setLoginNotice(null);
    setLoginBusy(true);
    try {
      await createStaffLogin(loginTargetId, loginPassword);
      const who = teamMembers.find((m) => m.memberId === loginTargetId);
      setLoginNotice(`Login ready for ${who?.email ?? 'this staff member'}. They can sign in now and open the Staff Portal.`);
      setLoginTargetId(null);
      setLoginPassword('');
    } catch (error) {
      setTeamActionError(error instanceof Error ? error.message : 'Could not create the login.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleToggleMember = async (memberId: string) => {
    setTeamActionError(null);
    try {
      await toggleTeamMemberStatus(memberId);
    } catch (error) {
      setTeamActionError(error instanceof Error ? error.message : 'Could not update this team member.');
    }
  };

  const [adminFormOpen, setAdminFormOpen] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [adminFormMessage, setAdminFormMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [adminFormBusy, setAdminFormBusy] = useState(false);

  const periodStats = useMemo(() => {
    const now = new Date();
    const start = new Date(now);
    if (period === 'today') start.setHours(0, 0, 0, 0);
    else if (period === 'week') start.setDate(now.getDate() - 6);
    else start.setDate(1);
    const periodOrders = staffOrders.filter((order) => {
      const date = new Date(order.dateLabel);
      return !Number.isNaN(date.getTime()) && date >= start && date <= now;
    });
    const revenueOrders = periodOrders.filter((order) => order.status === 'Completed');
    const sumFor = (shop: string) => revenueOrders.filter((order) => order.shop === shop)
      .reduce((sum, order) => sum + order.total, 0);
    const total = revenueOrders.reduce((sum, order) => sum + order.total, 0);
    const doc = sumFor('Document Printing');
    const school = sumFor('SchoolMate Supplies');
    const sticker = sumFor('Sticker & Tarpaulin');
    const snap = sumFor('SnapPrintPH');
    const share = (value: number) => total > 0 ? Math.round(value / total * 100) : 0;
    const meta = (shop: string) => `${revenueOrders.filter((order) => order.shop === shop).length} completed orders`;
    return {
      total, label: `${revenueOrders.length} completed orders in selected period`,
      turnaround: '—', turnaroundNote: 'Turnaround timing is not recorded',
      doc, docMeta: meta('Document Printing'), docShare: share(doc),
      school, schoolMeta: meta('SchoolMate Supplies'), schoolShare: share(school),
      sticker, stickerMeta: meta('Sticker & Tarpaulin'), stickerShare: share(sticker),
      snap, snapMeta: meta('SnapPrintPH'), snapShare: share(snap),
    };
  }, [staffOrders, period]);
  const adminBestSellers = useMemo(() => {
    const grouped = new Map<string, { count: number; revenue: number }>();
    staffOrders.forEach((order) => {
      const key = order.jobItems.trim();
      if (!key) return;
      const current = grouped.get(key) || { count: 0, revenue: 0 };
      current.count += 1; current.revenue += order.total; grouped.set(key, current);
    });
    return [...grouped.entries()].sort((a, b) => b[1].revenue - a[1].revenue).slice(0, 5)
      .map(([title, data], index) => ({ rank: index + 1, title, meta: `${data.count} orders`, revenue: data.revenue }));
  }, [staffOrders]);
  const lowStockRemaining = useMemo(
    () => inventoryItems.filter((item) => item.stockQty <= item.minThreshold && item.poStatus !== 'PO Approved').length,
    [inventoryItems]
  );

  const filteredMembers = useMemo(() => {
    if (roleFilter === 'all') return teamMembers;
    return teamMembers.filter((m) => m.roleType === roleFilter);
  }, [roleFilter, teamMembers]);

  const scrollToSection = (sectionId: string) => {
    setActiveAnchor(sectionId);
    setMobileDrawerOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleAddAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminFormMessage(null);
    setAdminFormBusy(true);
    try {
      await createAdminAccount({
        displayName: newAdminName.trim(),
        email: newAdminEmail.trim(),
        password: newAdminPassword,
      });
      setAdminFormMessage({ kind: 'success', text: `Admin account created for ${newAdminEmail.trim()}. They can sign in right away.` });
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
    } catch (error) {
      setAdminFormMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Could not create the admin account.' });
    } finally {
      setAdminFormBusy(false);
    }
  };

  const handleAddStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim() || !newStaffEmail.trim()) return;
    setStaffFormMessage(null);
    setStaffFormBusy(true);
    try {
      await addTeamMember({
        name: newStaffName.trim(),
        email: newStaffEmail.trim(),
        branch: newStaffBranch,
        password: newStaffPassword,
      });
      setStaffFormMessage({ kind: 'success', text: `Staff login created for ${newStaffEmail.trim()}. They can sign in now and open the Staff Portal.` });
      setNewStaffName('');
      setNewStaffEmail('');
      setNewStaffPassword('');
      setNewStaffBranch('Katipunan Ave');
    } catch (error) {
      setStaffFormMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Could not create the staff account.' });
    } finally {
      setStaffFormBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-light-surface-container-low">
      {/* Super Admin Sidebar (Desktop) */}
      <aside className="hidden lg:flex flex-col justify-between w-64 shrink-0 bg-light-surface border-r border-light-outline-variant min-h-screen sticky top-0 self-start">
        <div className="flex flex-col">
          {/* Brand Header */}
          <div className="h-20 px-6 flex items-center gap-gutter-sm border-b border-light-outline-variant">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex items-center gap-gutter-sm text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary rounded-md cursor-pointer"
            >
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-primary text-light-on-primary">
                <span className="material-symbols-outlined" aria-hidden="true">
                  admin_panel_settings
                </span>
              </span>
              <span className="flex flex-col">
                <span className="font-title text-title-md text-light-primary leading-tight">
                  Campus Print
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant leading-none">
                  Super Admin
                </span>
              </span>
            </button>
          </div>

          {/* Sidebar Navigation */}
          <nav aria-label="Admin navigation" className="p-4 flex flex-col gap-gutter-xs">
            {[
              { id: 'overview', label: 'Overview', icon: 'dashboard' },
              { id: 'revenue-by-shop', label: 'Revenue by Shop', icon: 'payments' },
              { id: 'analytics', label: 'Sales Analytics', icon: 'query_stats' },
              { id: 'best-sellers', label: 'Best Sellers', icon: 'trending_up' },
              { id: 'low-stock', label: 'Low Stock', icon: 'inventory', badge: lowStockRemaining },
              { id: 'user-management', label: 'User Management', icon: 'group' },
            ].map((item) => {
              const isActive = activeAnchor === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-md font-label text-label-md transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-light-secondary-container text-light-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-gutter-sm">
                    <span
                      className="material-symbols-outlined"
                      style={{ fontSize: 20 }}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="inline-flex items-center justify-center min-w-6 h-5 px-1.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Admin User Footer */}
        <div className="p-4 border-t border-light-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md shrink-0">
              AR
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-md text-light-on-surface truncate">
                {userProfile.displayName}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant truncate">
                Administrator · {userProfile.branch}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('staff')}
            className="inline-flex items-center gap-gutter-sm px-3 py-2 rounded-md bg-light-surface-container-low text-light-primary font-label text-label-sm hover:bg-light-surface-container transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 16 }} aria-hidden="true">
              swap_horiz
            </span>
            <span>Switch to Staff Portal</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('home')}
            className="inline-flex items-center gap-gutter-sm px-3 py-2 rounded-md bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm hover:bg-light-surface-container transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 16 }} aria-hidden="true">
              storefront
            </span>
            <span>Back to Storefront</span>
          </button>
        </div>
      </aside>

      {/* Main Admin Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-light-surface border-b border-light-outline-variant px-4 sm:px-6 lg:px-8 h-16 md:h-20 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <button
              type="button"
              aria-expanded={mobileDrawerOpen}
              aria-label="Toggle admin menu"
              onClick={() => setMobileDrawerOpen((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-primary cursor-pointer"
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                {mobileDrawerOpen ? 'close' : 'menu'}
              </span>
            </button>
            <div className="flex flex-col min-w-0">
              <h1 className="font-title text-title-lg text-light-on-surface truncate">
                Super Admin Overview
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant hidden sm:block">
                All 4 Campus Print Shops · Katipunan, España &amp; Taft Branches
              </p>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
          <div className="hidden sm:block">
              <ThemeToggle />
            </div>
          {/* Period Selector */}
          <div
            role="group"
            aria-label="Reporting period"
            className="inline-flex items-center p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant shrink-0"
          >
            {(
              [
                { id: 'month', label: 'This Month' },
                { id: 'week', label: 'This Week' },
                { id: 'today', label: 'Today' },
              ] as Array<{ id: PeriodKey; label: string }>
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setPeriod(btn.id)}
                className={`px-3 py-1.5 rounded-full font-label text-label-sm transition-colors cursor-pointer ${
                  period === btn.id
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
          </div>
        </header>

        <AccountLinkSender />

        {/* Mobile Drawer */}
        {mobileDrawerOpen && (
          <div className="lg:hidden bg-light-surface border-b border-light-outline-variant px-4 py-3 flex flex-wrap gap-gutter-sm">
            <button
              type="button"
              onClick={() => scrollToSection('overview')}
              className="px-3 py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('revenue-by-shop')}
              className="px-3 py-1.5 rounded-full bg-light-surface-container-low text-light-on-surface font-label text-label-sm cursor-pointer"
            >
              Revenue by Shop
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('analytics')}
              className="px-3 py-1.5 rounded-full bg-light-surface-container-low text-light-on-surface font-label text-label-sm cursor-pointer"
            >
              Sales Analytics
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('best-sellers')}
              className="px-3 py-1.5 rounded-full bg-light-surface-container-low text-light-on-surface font-label text-label-sm cursor-pointer"
            >
              Best Sellers
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('low-stock')}
              className="px-3 py-1.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm cursor-pointer"
            >
              Low Stock ({lowStockRemaining})
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('user-management')}
              className="px-3 py-1.5 rounded-full bg-light-surface-container-low text-light-on-surface font-label text-label-sm cursor-pointer"
            >
              User Management
            </button>
            <button
              type="button"
              onClick={() => navigate('staff')}
              className="px-3 py-1.5 rounded-full bg-light-secondary-container text-light-primary font-label text-label-sm cursor-pointer"
            >
              Staff Portal
            </button>
            <div className="sm:hidden">
              <ThemeToggle />
            </div>
          </div>
        )}

        {/* Main Workspace */}
        <main
          id="overview"
          className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-gutter-lg max-w-7xl w-full mx-auto"
        >
          {/* Top KPI Row */}
          <section
            aria-label="Executive metrics"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch"
          >
            <div className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Total Revenue
                </span>
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-secondary-container text-light-primary shrink-0">
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
                    account_balance_wallet
                  </span>
                </span>
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-headline text-headline-md text-light-primary tabular-nums">
                  {formatPeso(periodStats.total)}
                </span>
                <span className="font-label text-label-sm text-on-accent-teal-container">
                  {periodStats.label}
                </span>
              </div>
            </div>

            <div className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Avg. Turnaround Time
                </span>
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-accent-teal-container text-on-accent-teal-container shrink-0">
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
                    timer
                  </span>
                </span>
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {periodStats.turnaround}
                </span>
                <span className="font-label text-label-sm text-on-accent-teal-container">
                  {periodStats.turnaroundNote}
                </span>
              </div>
            </div>

            <div className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Low-Stock Alerts
                </span>
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-error-container text-light-on-error-container shrink-0">
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
                    warning
                  </span>
                </span>
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-headline text-headline-md text-light-error tabular-nums">
                  {lowStockRemaining} items
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Across {new Set(inventoryItems.map((item) => item.branch)).size} branches
                </span>
              </div>
            </div>

            <div className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Team Directory
                </span>
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-accent-yellow-container text-on-accent-yellow-container shrink-0">
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
                    group
                  </span>
                </span>
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {teamMembers.length.toLocaleString('en-PH')}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {teamMembers.filter((m) => m.roleType === 'Staff').length} staff · {teamMembers.filter((m) => m.roleType === 'Customer').length} customers
                </span>
              </div>
            </div>
          </section>

          {/* Revenue by Shop */}
          <section
            id="revenue-by-shop"
            aria-labelledby="rev-shop-heading"
            className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div>
                <h2 id="rev-shop-heading" className="font-title text-title-lg text-light-on-surface">
                  Revenue by Shop
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Share of total sales across all four Campus Print storefronts
                </p>
              </div>
              <span className="font-label text-label-md text-light-primary tabular-nums">
                Total: {formatPeso(periodStats.total)}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
              {/* Document Printing */}
              <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-accent-teal-container text-on-accent-teal-container font-label text-label-sm">
                    Document Printing
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                    {periodStats.docShare}%
                  </span>
                </div>
                <span className="font-title text-title-lg text-light-on-surface tabular-nums">
                  {formatPeso(periodStats.doc)}
                </span>
                <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden">
                  <div className="h-full rounded-full bg-accent-teal" style={{ width: `${periodStats.docShare}%` }} />
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  {periodStats.docMeta}
                </span>
              </div>

              {/* SchoolMate Supplies */}
              <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-accent-yellow-container text-on-accent-yellow-container font-label text-label-sm">
                    SchoolMate Supplies
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                    {periodStats.schoolShare}%
                  </span>
                </div>
                <span className="font-title text-title-lg text-light-on-surface tabular-nums">
                  {formatPeso(periodStats.school)}
                </span>
                <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden">
                  <div className="h-full rounded-full bg-accent-yellow" style={{ width: `${periodStats.schoolShare}%` }} />
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  {periodStats.schoolMeta}
                </span>
              </div>

              {/* Sticker & Tarpaulin */}
              <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-accent-pink-container text-on-accent-pink-container font-label text-label-sm">
                    Sticker &amp; Tarpaulin
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                    {periodStats.stickerShare}%
                  </span>
                </div>
                <span className="font-title text-title-lg text-light-on-surface tabular-nums">
                  {formatPeso(periodStats.sticker)}
                </span>
                <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden">
                  <div className="h-full rounded-full bg-accent-pink" style={{ width: `${periodStats.stickerShare}%` }} />
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  {periodStats.stickerMeta}
                </span>
              </div>

              {/* SnapPrintPH */}
              <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-accent-orange-container text-on-accent-orange-container font-label text-label-sm">
                    SnapPrintPH
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                    {periodStats.snapShare}%
                  </span>
                </div>
                <span className="font-title text-title-lg text-light-on-surface tabular-nums">
                  {formatPeso(periodStats.snap)}
                </span>
                <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden">
                  <div className="h-full rounded-full bg-accent-orange" style={{ width: `${periodStats.snapShare}%` }} />
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  {periodStats.snapMeta}
                </span>
              </div>
            </div>
          </section>

          <OlapExplorer orders={staffOrders} />

          {/* Best Sellers + Low Stock Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
            {/* Best Sellers */}
            <section
              id="best-sellers"
              aria-labelledby="best-sellers-heading"
              className="lg:col-span-7 bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div>
                <h2 id="best-sellers-heading" className="font-title text-title-lg text-light-on-surface">
                  Best Sellers
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant text-balance">
                  Top-performing services and school supply SKUs
                </p>
              </div>

              {adminBestSellers.length === 0 ? (
                <p className="py-6 text-center font-body text-body-sm text-light-on-surface-variant">
                  Best-seller data will appear after real customer orders are recorded.
                </p>
              ) : (
                <div className="divide-y divide-light-outline-variant">
                {adminBestSellers.map((item) => (
                  <div
                    key={item.rank}
                    className="py-3.5 flex items-center justify-between gap-gutter-md"
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span className="w-7 h-7 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center font-label text-label-sm tabular-nums shrink-0">
                        {item.rank}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-lg text-light-on-surface truncate">
                          {item.title}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {item.meta}
                        </span>
                      </div>
                    </div>
                    <span className="font-label text-label-lg text-light-primary tabular-nums shrink-0">
                      {formatPeso(item.revenue)}
                    </span>
                  </div>
                ))}
                </div>
              )}
            </section>

            {/* Low Stock */}
            <section
              id="low-stock"
              aria-labelledby="admin-low-stock-heading"
              className="lg:col-span-5 bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <h2 id="admin-low-stock-heading" className="font-title text-title-lg text-light-on-surface">
                    Low Stock
                  </h2>
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
                    {lowStockRemaining} alerts
                  </span>
                </div>

                <div className="flex flex-col gap-gutter-md">
                  {inventoryItems.length === 0 && (
                    <p className="py-5 text-center text-light-on-surface-variant">No inventory records yet.</p>
                  )}
                  {inventoryItems.map((item) => {
                    const isApproved = item.poStatus === 'PO Approved';
                    return (
                      <div
                        key={item.itemId}
                        className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-3.5 flex items-center justify-between gap-gutter-sm"
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="font-label text-label-md text-light-on-surface truncate">
                            {item.name}
                          </span>
                          <span className="font-body text-body-sm text-light-error tabular-nums">
                            {item.stockQty} {item.unit} left ({item.branch})
                          </span>
                        </div>
                        {isApproved && (
                          <button
                            type="button"
                            onClick={() => {
                              const answer = window.prompt(`How many ${item.unit} of ${item.name} arrived?`);
                              const quantity = Number(answer);
                              if (!answer || !Number.isInteger(quantity) || quantity < 1) return;
                              receiveStock(item.itemId, quantity).catch((error) =>
                                window.alert(error instanceof Error ? error.message : 'Could not receive stock.')
                              );
                            }}
                            className="px-3 py-1.5 rounded-full font-label text-label-sm shrink-0 bg-light-primary text-light-on-primary hover:bg-light-primary-container cursor-pointer"
                          >
                            Receive stock
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isApproved}
                          onClick={() => void approvePurchaseOrder(item.itemId)}
                          className={`px-3 py-1.5 rounded-full font-label text-label-sm shrink-0 transition-colors ${
                            isApproved
                              ? 'bg-accent-teal-container text-on-accent-teal-container cursor-default'
                              : 'bg-light-surface border border-light-outline-variant text-light-primary hover:bg-light-secondary-container cursor-pointer'
                          }`}
                        >
                          {isApproved ? 'PO Approved' : 'Approve PO'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('staff')}
                className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary hover:underline self-start cursor-pointer"
              >
                <span>View full inventory in Staff Portal</span>
                <span className="material-symbols-outlined" style={{ fontSize: 16 }} aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </section>
          </div>

          {/* User Management */}
          <section
            id="user-management"
            aria-labelledby="user-mgmt-heading"
            className="bg-light-surface rounded-xl border border-light-outline-variant overflow-hidden flex flex-col"
          >
            <div className="p-5 sm:p-6 border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
              <div>
                <h2 id="user-mgmt-heading" className="font-title text-title-lg text-light-on-surface">
                  User Management
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Manage staff permissions, branch assignments, and customer accounts
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-sm">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'Staff', label: 'Staff' },
                    { id: 'Customer', label: 'Customers' },
                  ] as Array<{ id: RoleFilter; label: string }>
                ).map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setRoleFilter(btn.id)}
                    className={`px-3 py-1.5 rounded-full font-label text-label-sm cursor-pointer ${
                      roleFilter === btn.id
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setAddFormOpen((v) => !v)}
                  className="ml-1 inline-flex items-center justify-center gap-gutter-sm px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
                    person_add
                  </span>
                  <span>Add staff</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setAdminFormOpen((v) => !v); setAdminFormMessage(null); }}
                  className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2 rounded-full border border-light-primary text-light-primary font-label text-label-lg hover:bg-light-surface-container-low transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
                    admin_panel_settings
                  </span>
                  <span>Add admin</span>
                </button>
              </div>
            </div>

            {/* Inline Add Admin Form */}
            {adminFormOpen && (
              <form
                onSubmit={handleAddAdminSubmit}
                className="p-5 sm:p-6 bg-light-surface-container-low border-b border-light-outline-variant grid grid-cols-1 sm:grid-cols-4 gap-gutter-md items-end"
              >
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="new-admin-name" className="font-label text-label-sm text-light-on-surface">Full name</label>
                  <input
                    id="new-admin-name"
                    type="text"
                    required
                    maxLength={100}
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="new-admin-email" className="font-label text-label-sm text-light-on-surface">Email</label>
                  <input
                    id="new-admin-email"
                    type="email"
                    required
                    maxLength={160}
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="new-admin-password" className="font-label text-label-sm text-light-on-surface">Temporary password</label>
                  <input
                    id="new-admin-password"
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface"
                  />
                </div>
                <button
                  type="submit"
                  disabled={adminFormBusy}
                  className="py-2.5 px-4 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-50 cursor-pointer"
                >
                  {adminFormBusy ? 'Creating…' : 'Create admin account'}
                </button>
                {adminFormMessage && (
                  <p
                    role="status"
                    className={`sm:col-span-4 font-body text-body-sm ${adminFormMessage.kind === 'error' ? 'text-light-error' : 'text-light-primary'}`}
                  >
                    {adminFormMessage.text}
                  </p>
                )}
              </form>
            )}

            {/* Inline Add Staff Form */}
            {addFormOpen && (
              <form
                onSubmit={handleAddStaffSubmit}
                className="p-gutter-md sm:p-gutter-lg bg-light-surface-container-low border-b border-light-outline-variant grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-md items-end"
              >
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="new-staff-name" className="font-label text-label-sm text-light-on-surface">
                    Full name
                  </label>
                  <input
                    id="new-staff-name"
                    type="text"
                    required
                    placeholder="Rafael Bautista"
                    value={newStaffName}
                    onChange={(e) => setNewStaffName(e.target.value)}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="new-staff-email" className="font-label text-label-sm text-light-on-surface">
                    Email
                  </label>
                  <input
                    id="new-staff-email"
                    type="email"
                    required
                    placeholder="rafael@printhub.ph"
                    value={newStaffEmail}
                    onChange={(e) => setNewStaffEmail(e.target.value)}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="new-staff-password" className="font-label text-label-sm text-light-on-surface">
                    Temporary password
                  </label>
                  <input
                    id="new-staff-password"
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={newStaffPassword}
                    onChange={(e) => setNewStaffPassword(e.target.value)}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="new-staff-branch" className="font-label text-label-sm text-light-on-surface">
                    Branch
                  </label>
                  <select
                    id="new-staff-branch"
                    value={newStaffBranch}
                    onChange={(e) => setNewStaffBranch(e.target.value)}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface"
                  >
                    <option value="Katipunan Ave">Katipunan Ave</option>
                    <option value="España Blvd">España Blvd</option>
                    <option value="Taft Ave">Taft Ave</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={staffFormBusy}
                  className="py-2.5 px-4 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-50 cursor-pointer"
                >
                  {staffFormBusy ? 'Creating…' : 'Create staff login'}
                </button>
                {staffFormMessage && (
                  <p
                    role="status"
                    className={`sm:col-span-2 lg:col-span-5 font-body text-body-sm ${staffFormMessage.kind === 'error' ? 'text-light-error' : 'text-light-primary'}`}
                  >
                    {staffFormMessage.text}
                  </p>
                )}
              </form>
            )}

            {loginNotice && (
              <div role="status" className="mx-gutter-md sm:mx-gutter-lg mt-gutter-md px-4 py-3 rounded-lg bg-light-secondary-container text-light-primary font-body text-body-sm">
                {loginNotice}
              </div>
            )}

            {loginTargetId && (
              <form
                onSubmit={handleCreateLogin}
                className="p-gutter-md sm:p-gutter-lg bg-light-surface-container-low border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-end gap-gutter-md"
              >
                <div className="flex flex-col gap-gutter-xs flex-1">
                  <label htmlFor="staff-login-password" className="font-label text-label-sm text-light-on-surface">
                    Temporary password for {teamMembers.find((m) => m.memberId === loginTargetId)?.name} ({teamMembers.find((m) => m.memberId === loginTargetId)?.email})
                  </label>
                  <input
                    id="staff-login-password"
                    type="password"
                    minLength={8}
                    maxLength={72}
                    autoComplete="new-password"
                    placeholder="At least 8 characters (leave empty if they already registered)"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface"
                  />
                </div>
                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="submit"
                    disabled={loginBusy}
                    className="py-2.5 px-4 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-50 cursor-pointer"
                  >
                    {loginBusy ? 'Creating…' : 'Create login'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setLoginTargetId(null); setLoginPassword(''); }}
                    className="py-2.5 px-4 rounded-full border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {teamActionError && (
              <div
                role="alert"
                className="mx-gutter-md sm:mx-gutter-lg mt-gutter-md px-4 py-3 rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-start justify-between gap-gutter-md"
              >
                <span>{teamActionError}</span>
                <button type="button" onClick={() => setTeamActionError(null)} className="font-label text-label-sm underline cursor-pointer shrink-0">
                  Dismiss
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Name
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Email
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Role
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Branch
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Status
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                  {filteredMembers.map((member) => {
                    const isOwner = member.roleLabel === 'Super Admin';
                    const isSuspended = member.status === 'Suspended';
                    return (
                      <tr key={member.memberId} className="hover:bg-light-surface-container-low">
                        <td className="px-5 py-4 font-label text-label-md text-light-on-surface">
                          {member.name}
                        </td>
                        <td className="px-5 py-4 text-light-on-surface-variant">
                          {member.email}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                              isOwner
                                ? 'bg-light-secondary-container text-light-primary'
                                : member.roleType === 'Staff'
                                  ? 'bg-accent-teal-container text-on-accent-teal-container'
                                  : member.roleLabel.includes('Teacher')
                                    ? 'bg-accent-yellow-container text-on-accent-yellow-container'
                                    : 'bg-light-surface-container text-light-on-surface-variant'
                            }`}
                          >
                            {member.roleLabel}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-light-on-surface">{member.branch}</td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                              isSuspended
                                ? 'bg-light-error-container text-light-on-error-container'
                                : 'bg-accent-teal-container text-on-accent-teal-container'
                            }`}
                          >
                            {member.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          {isOwner ? (
                            <span className="text-light-on-surface-variant font-label text-label-sm">
                              Owner
                            </span>
                          ) : (
                            <>
                            {member.roleType === 'Staff' && member.hasLogin === false && (
                              <button
                                type="button"
                                onClick={() => { setLoginTargetId(member.memberId); setLoginPassword(''); setTeamActionError(null); setLoginNotice(null); }}
                                className="mr-gutter-md font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                              >
                                Create login
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleToggleMember(member.memberId)}
                              className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                            >
                              {isSuspended ? 'Activate' : 'Suspend'}
                            </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredMembers.length === 0 && (
                    <tr><td colSpan={6} className="px-5 py-8 text-center text-light-on-surface-variant">No team members found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};
