import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { printReceipt } from '../lib/print';
import {
  ShopName,
  formatPeso,
} from '../data/catalog';

function shopBadgeClasses(shop: ShopName): string {
  switch (shop) {
    case 'Document Printing':
      return 'bg-accent-teal-container text-on-accent-teal-container';
    case 'SnapPrintPH':
      return 'bg-accent-orange-container text-on-accent-orange-container';
    case 'SchoolMate Supplies':
      return 'bg-accent-yellow-container text-on-accent-yellow-container';
    case 'Sticker & Tarpaulin':
      return 'bg-accent-pink-container text-on-accent-pink-container';
    default:
      return 'bg-light-secondary-container text-light-primary';
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

type DashTab = 'active' | 'history' | 'invoices' | 'profile';

export const CustomerDashboardPage: React.FC = () => {
  const { userProfile, userPrivate, customerOrders, saveUserProfile, navigate } = useApp();

  const [activeTab, setActiveTab] = useState<DashTab>('active');
  const [profName, setProfName] = useState(userProfile.displayName);
  const [profEmail, setProfEmail] = useState(userPrivate.email);
  const [profPhone, setProfPhone] = useState(userPrivate.phone);
  const [profBranch, setProfBranch] = useState(userPrivate.preferredBranch);
  const [profAddress, setProfAddress] = useState(userPrivate.address);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setProfName(userProfile.displayName);
    setProfEmail(userPrivate.email);
    setProfPhone(userPrivate.phone);
    setProfBranch(userPrivate.preferredBranch);
    setProfAddress(userPrivate.address);
  }, [userProfile.displayName, userPrivate]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await saveUserProfile({
        displayName: profName,
        email: profEmail,
        phone: profPhone,
        preferredBranch: profBranch,
        address: profAddress,
      });
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  // Everything below comes from this account's own orders. Nothing is hardcoded.
  const currentYear = new Date().getFullYear();
  const completedOrders = customerOrders.filter((order) => order.status === 'Completed');
  const activeOrders = customerOrders.filter((order) => order.status !== 'Completed');
  const spentThisYear = completedOrders
    .filter((order) => new Date(order.dateLabel).getFullYear() === currentYear)
    .reduce((sum, order) => sum + order.total, 0);

  return (
    <div className="flex-1 bg-light-surface-container-low">
      {/* Account Overview Header Band */}
      <section className="bg-light-surface border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 flex flex-col gap-gutter-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md">
              <div className="w-14 h-14 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-lg shrink-0">
                {getInitials(userProfile.displayName)}
              </div>
              <div className="flex flex-col gap-0.5">
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                  Welcome back, {userProfile.displayName}
                </h1>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {userProfile.accountType} Account · {userPrivate.email} · {userProfile.branch}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('home', { hashSection: 'shops' })}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change self-start sm:self-auto cursor-pointer"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">
                add
              </span>
              <span>Start new order</span>
            </button>
          </div>

          {/* Glanceable Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-stretch">
            <div className="bg-light-surface-container-low rounded-lg border border-light-outline-variant p-gutter-md flex items-center justify-between">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Active Orders
                </span>
                <span className="font-headline text-headline-md text-light-primary tabular-nums">
                  {activeOrders.length}
                </span>
              </div>
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-secondary-container text-light-primary">
                <span className="material-symbols-outlined" aria-hidden="true">
                  pending_actions
                </span>
              </span>
            </div>

            <div className="bg-light-surface-container-low rounded-lg border border-light-outline-variant p-gutter-md flex items-center justify-between">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Completed Orders
                </span>
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {completedOrders.length}
                </span>
              </div>
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-accent-teal-container text-on-accent-teal-container">
                <span className="material-symbols-outlined" aria-hidden="true">
                  task_alt
                </span>
              </span>
            </div>

            <div className="bg-light-surface-container-low rounded-lg border border-light-outline-variant p-gutter-md flex items-center justify-between">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Total Spent ({currentYear})
                </span>
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {formatPeso(spentThisYear)}
                </span>
              </div>
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-accent-yellow-container text-on-accent-yellow-container">
                <span className="material-symbols-outlined" aria-hidden="true">
                  receipt_long
                </span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Dashboard Tabs & Content */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 flex flex-col gap-gutter-lg">
        {/* Section Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Dashboard sections"
          className="flex flex-wrap items-center gap-gutter-sm border-b border-light-outline-variant pb-4"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'active'}
            onClick={() => setActiveTab('active')}
            className={`inline-flex items-center gap-gutter-sm px-4 py-2.5 rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer ${
              activeTab === 'active'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
              local_shipping
            </span>
            <span>Active Orders ({activeOrders.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            onClick={() => setActiveTab('history')}
            className={`inline-flex items-center gap-gutter-sm px-4 py-2.5 rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer ${
              activeTab === 'history'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
              history
            </span>
            <span>Order History</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'invoices'}
            onClick={() => setActiveTab('invoices')}
            className={`inline-flex items-center gap-gutter-sm px-4 py-2.5 rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer ${
              activeTab === 'invoices'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
              description
            </span>
            <span>Invoices</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profile'}
            onClick={() => setActiveTab('profile')}
            className={`inline-flex items-center gap-gutter-sm px-4 py-2.5 rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
              manage_accounts
            </span>
            <span>Profile Settings</span>
          </button>
        </div>

        {/* TAB PANEL 1: Active Orders */}
        {activeTab === 'active' && (
          <div role="tabpanel" className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
            {activeOrders.map((order) => {
              const isReady = order.status === 'Ready' || order.status === 'Out for delivery';
              return (
                <article
                  key={order.orderId}
                  className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md"
                >
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full font-label text-label-sm ${shopBadgeClasses(
                          order.shop
                        )}`}
                      >
                        {order.shop}
                      </span>
                      <span
                        className={`inline-flex items-center gap-gutter-sm px-3 py-1 rounded-full font-label text-label-sm ${
                          isReady
                            ? 'bg-accent-teal-container text-on-accent-teal-container'
                            : 'bg-light-secondary-container text-light-primary'
                        }`}
                      >
                        <span
                          className="material-symbols-outlined"
                          style={{ fontSize: 15 }}
                          aria-hidden="true"
                        >
                          {isReady ? 'check_circle' : order.shop === 'SchoolMate Supplies' ? 'shopping_bag' : 'print'}
                        </span>
                        <span>
                          {order.status === 'Printing'
                            ? order.shop === 'SchoolMate Supplies'
                              ? 'Packing your order'
                              : 'We prepare'
                            : order.status === 'Ready'
                              ? 'Ready for pickup'
                              : order.status}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-gutter-md pt-1">
                      <h2 className="font-title text-title-md text-light-on-surface">
                        {order.summary}
                      </h2>
                      <span className="font-title text-title-md text-light-primary tabular-nums shrink-0">
                        {formatPeso(order.total)}
                      </span>
                    </div>

                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Tracking:{' '}
                      <span className="font-mono text-mono-md text-light-on-surface">
                        {order.orderId}
                      </span>{' '}
                      · {order.fulfillmentLabel}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-light-outline-variant flex items-center justify-between gap-gutter-md">
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {order.step4Time === 'Ready now'
                        ? 'Ready at Counter 2'
                        : order.step4Desc}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate('track', { trackingCode: order.orderId })}
                      className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary hover:underline shrink-0 cursor-pointer"
                    >
                      <span>{isReady ? 'View pickup pass' : 'Track order'}</span>
                      <span
                        className="material-symbols-outlined"
                        style={{ fontSize: 16 }}
                        aria-hidden="true"
                      >
                        arrow_forward
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
            {activeOrders.length === 0 && (
              <div
                role="status"
                className="lg:col-span-2 rounded-xl border border-dashed border-light-outline-variant bg-light-surface p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant"
              >
                You have no active orders right now.
              </div>
            )}
          </div>
        )}

        {/* TAB PANEL 2: Order History */}
        {activeTab === 'history' && (
          <div
            role="tabpanel"
            className="bg-light-surface rounded-xl border border-light-outline-variant overflow-hidden"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Order ID
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Shop
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Items
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Date
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Total
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                  {completedOrders.map((row) => (
                    <tr
                      key={row.orderId}
                      className="hover:bg-light-surface-container-low transition-colors"
                    >
                      <td className="px-5 py-4 font-mono text-mono-md text-light-on-surface">
                        {row.orderId}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${shopBadgeClasses(
                            row.shop
                          )}`}
                        >
                          {row.shop}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-light-on-surface">{row.summary}</td>
                      <td className="px-5 py-4 text-light-on-surface-variant">{row.dateLabel}</td>
                      <td className="px-5 py-4 font-label text-label-md text-light-on-surface tabular-nums">
                        {formatPeso(row.total)}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void printReceipt(row).catch(() => window.alert('Unable to open the print dialog.'))}
                          className="mr-4 font-label text-label-md text-light-primary hover:underline cursor-pointer"
                        >
                          Print receipt
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(row.shop === 'Document Printing' ? 'documents' : row.shop === 'SnapPrintPH' ? 'snapprint' : row.shop === 'Sticker & Tarpaulin' ? 'stickers' : row.shop === 'SchoolMate Supplies' ? 'schoolmate' : 'home')}
                          className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
                        >
                          Reorder
                        </button>
                      </td>
                    </tr>
                  ))}
                  {completedOrders.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-light-on-surface-variant">
                        You have no completed orders yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB PANEL 3: Invoices */}
        {activeTab === 'invoices' && (
          <div role="tabpanel" className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-xl text-center">
            <h2 className="font-title text-title-lg text-light-on-surface">No invoices available</h2>
            <p className="mt-2 font-body text-body-sm text-light-on-surface-variant">
              Invoices will appear here when invoice generation is connected to your orders.
            </p>
          </div>
        )}

        {/* TAB PANEL 4: Profile Settings */}
        {activeTab === 'profile' && (
          <div
            role="tabpanel"
            className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg max-w-3xl"
          >
            <form onSubmit={handleSaveProfile} className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Profile Settings
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Update your contact details, default delivery address, and preferred pickup branch.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-sm">
                  <label htmlFor="prof-name" className="font-label text-label-md text-light-on-surface">
                    Full name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    value={profName}
                    onChange={(e) => setProfName(e.target.value)}
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                  />
                </div>
                <div className="flex flex-col gap-gutter-sm">
                  <label htmlFor="prof-email" className="font-label text-label-md text-light-on-surface">
                    Email address
                  </label>
                  <input
                    id="prof-email"
                    type="email"
                    required
                    value={profEmail}
                    onChange={(e) => setProfEmail(e.target.value)}
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                  />
                </div>
                <div className="flex flex-col gap-gutter-sm">
                  <label htmlFor="prof-phone" className="font-label text-label-md text-light-on-surface">
                    Mobile number
                  </label>
                  <input
                    id="prof-phone"
                    type="tel"
                    required
                    value={profPhone}
                    onChange={(e) => setProfPhone(e.target.value)}
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                  />
                </div>
                <div className="flex flex-col gap-gutter-sm">
                  <label htmlFor="prof-branch" className="font-label text-label-md text-light-on-surface">
                    Preferred pickup branch
                  </label>
                  <select
                    id="prof-branch"
                    value={profBranch}
                    onChange={(e) => setProfBranch(e.target.value)}
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface px-3 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                  >
                    <option value="Katipunan Ave, Quezon City">Katipunan Ave, Quezon City</option>
                    <option value="España Blvd, Manila">España Blvd, Manila</option>
                    <option value="Taft Ave, Manila">Taft Ave, Manila</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-gutter-sm">
                <label htmlFor="prof-address" className="font-label text-label-md text-light-on-surface">
                  Default delivery address
                </label>
                <input
                  id="prof-address"
                  type="text"
                  value={profAddress}
                  onChange={(e) => setProfAddress(e.target.value)}
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-2 border-t border-light-outline-variant">
                {savedNotice && (
                  <span role="status" className="font-label text-label-md text-on-accent-teal-container">
                    Profile settings saved.
                  </span>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="ml-auto inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change cursor-pointer"
                >
                  <span>{saving ? 'Saving...' : 'Save profile changes'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
    </div>
  );
};
