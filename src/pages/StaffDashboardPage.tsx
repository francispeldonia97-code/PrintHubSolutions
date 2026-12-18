import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { printJobTicket, printUploadedFile } from '../lib/print';
import {
  OrderStatus,
  SCHOOLMATE_PRODUCTS,
  ShopName,
  formatPeso,
} from '../data/catalog';

type StaffNavKey =
  | 'Orders'
  | 'Payment Verification'
  | 'Print Queue'
  | 'Products'
  | 'Inventory'
  | 'Purchase Orders'
  | 'Inquiries'
  | 'Reports';

type ShopFilter =
  | 'all'
  | 'Document Printing'
  | 'SnapPrintPH'
  | 'SchoolMate Supplies'
  | 'Sticker & Tarpaulin';

function shopBadgeClasses(shop: string): string {
  switch (shop) {
    case 'Document Printing':
      return 'bg-accent-teal-container text-on-accent-teal-container';
    case 'SnapPrintPH':
      return 'bg-accent-orange-container text-on-accent-orange-container';
    case 'SchoolMate Supplies':
    case 'Binding & Supplies':
      return 'bg-accent-yellow-container text-on-accent-yellow-container';
    case 'Sticker & Tarpaulin':
      return 'bg-accent-pink-container text-on-accent-pink-container';
    default:
      return 'bg-light-secondary-container text-light-primary';
  }
}

function statusBadgeClasses(status: OrderStatus): string {
  switch (status) {
    case 'Verify Payment':
      return 'bg-accent-orange-container text-on-accent-orange-container';
    case 'Ready':
    case 'Completed':
      return 'bg-accent-teal-container text-on-accent-teal-container';
    default:
      return 'bg-light-secondary-container text-light-primary';
  }
}

// SchoolMate Supplies orders are packed, not printed, so they use packing wording.
const isSuppliesShop = (shop?: string) => shop === 'SchoolMate Supplies';

function statusLabelForShop(status: OrderStatus, shop?: string): string {
  return status === 'Printing' && isSuppliesShop(shop) ? 'Preparing' : status;
}

function actionLabelForStatus(status: OrderStatus, fulfillment?: string, shop?: string): string {
  switch (status) {
    case 'Verify Payment':
      return 'Verify Ref';
    case 'Queued':
      return isSuppliesShop(shop) ? 'Start Packing' : 'Start Print';
    case 'Printing':
      return 'Mark Ready';
    case 'Ready':
      return fulfillment === 'delivery' ? 'Send Out' : 'Complete';
    case 'Out for delivery':
      return 'Complete';
    default:
      return 'Done';
  }
}

export const StaffDashboardPage: React.FC = () => {
  const {
    staffOrders,
    advanceStaffOrderStatus,
    updateRequestStatus,
    inventoryItems,
    draftPurchaseOrder,
    isSuperAdmin,
    navigate,
    userProfile,
    quoteRequests,
    bulkInquiries,
  } = useApp();

  const completedOrders = staffOrders.filter((order) => order.status === 'Completed');
  const completedSales = completedOrders.reduce((sum, order) => sum + order.total, 0);
  const completedByShop = completedOrders.reduce<Record<string, number>>((counts, order) => {
    counts[order.shop] = (counts[order.shop] || 0) + 1;
    return counts;
  }, {});

  const [activeNav, setActiveNav] = useState<StaffNavKey>('Orders');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shopFilter, setShopFilter] = useState<ShopFilter>('all');

  const verifyCount = useMemo(
    () => staffOrders.filter((o) => o.status === 'Verify Payment').length,
    [staffOrders]
  );
  const [printNotice, setPrintNotice] = useState<string | null>(null);

  const handlePrintFile = async (file: Parameters<typeof printUploadedFile>[0]) => {
    setPrintNotice(null);
    try {
      const message = await printUploadedFile(file);
      if (message) setPrintNotice(message);
    } catch (error) {
      setPrintNotice(error instanceof Error ? error.message : 'Unable to print this file.');
    }
  };

  const handlePrintTicket = async (order: Parameters<typeof printJobTicket>[0]) => {
    setPrintNotice(null);
    try {
      await printJobTicket(order);
    } catch (error) {
      setPrintNotice(error instanceof Error ? error.message : 'Unable to print the job ticket.');
    }
  };

  const printQueueCount = useMemo(
    () => staffOrders.filter((o) => o.status === 'Queued' || o.status === 'Printing').length,
    [staffOrders]
  );
  const lowStockCount = useMemo(
    () => inventoryItems.filter((i) => i.stockQty <= i.minThreshold && i.poStatus !== 'PO Approved').length,
    [inventoryItems]
  );

  const visibleOrders = useMemo(() => {
    let base = staffOrders;
    if (activeNav === 'Payment Verification') {
      base = base.filter((o) => o.status === 'Verify Payment');
    } else if (activeNav === 'Print Queue') {
      base = base.filter((o) => o.status === 'Queued' || o.status === 'Printing');
    }
    if (shopFilter !== 'all') {
      base = base.filter((o) => o.shop === shopFilter);
    }
    return base;
  }, [activeNav, shopFilter, staffOrders]);

  const navItems: Array<{ key: StaffNavKey; icon: string; badge?: number; badgeTone?: string }> = [
    { key: 'Orders', icon: 'receipt_long', badge: staffOrders.filter((order) => order.status !== 'Completed').length, badgeTone: 'bg-light-primary text-light-on-primary' },
    { key: 'Payment Verification', icon: 'verified', badge: verifyCount, badgeTone: 'bg-accent-orange-container text-on-accent-orange-container' },
    { key: 'Print Queue', icon: 'print_connect', badge: printQueueCount, badgeTone: 'bg-accent-teal-container text-on-accent-teal-container' },
    { key: 'Products', icon: 'inventory_2' },
    { key: 'Inventory', icon: 'warehouse', badge: lowStockCount, badgeTone: 'bg-light-error-container text-light-on-error-container' },
    { key: 'Purchase Orders', icon: 'local_shipping' },
    { key: 'Inquiries', icon: 'support_agent' },
    { key: 'Reports', icon: 'bar_chart' },
  ];

  const handleSelectNav = (key: StaffNavKey) => {
    setActiveNav(key);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-light-surface-container-low">
      {/* Persistent Staff Sidebar (Desktop) */}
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
                  print
                </span>
              </span>
              <span className="flex flex-col">
                <span className="font-title text-title-md text-light-primary leading-tight">
                  Campus Print
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant leading-none">
                  Staff Portal
                </span>
              </span>
            </button>
          </div>

          {/* Sidebar Navigation */}
          <nav aria-label="Staff navigation" className="p-4 flex flex-col gap-gutter-xs">
            {navItems.map((item) => {
              const isActive = activeNav === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectNav(item.key)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-md font-label text-label-md transition-colors duration-state-change cursor-pointer ${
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
                    <span>{item.key}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`inline-flex items-center justify-center min-w-6 h-5 px-1.5 rounded-full font-label text-label-sm tabular-nums ${item.badgeTone}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Staff User Footer */}
        <div className="p-4 border-t border-light-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md shrink-0">
              {userProfile.displayName.split(/\s+/).map((part) => part[0] || '').join('').slice(0, 2).toUpperCase()}
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-md text-light-on-surface truncate">
                {userProfile.displayName}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant truncate">
                {userProfile.role === 'admin' ? 'Administrator' : 'Staff'} · {userProfile.branch}
              </span>
            </div>
          </div>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="inline-flex items-center gap-gutter-sm px-3 py-2 rounded-md bg-light-secondary-container text-light-primary font-label text-label-sm hover:opacity-90 transition-opacity cursor-pointer"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 16 }} aria-hidden="true">
                admin_panel_settings
              </span>
              <span>Super Admin Overview</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="inline-flex items-center gap-gutter-sm px-3 py-2 rounded-md bg-light-surface-container-low text-light-primary font-label text-label-sm hover:bg-light-surface-container transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 16 }} aria-hidden="true">
              storefront
            </span>
            <span>Back to Storefront</span>
          </button>
        </div>
      </aside>

      {/* Main Operations Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-light-surface border-b border-light-outline-variant px-4 sm:px-6 lg:px-8 h-16 md:h-20 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle staff menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-primary cursor-pointer"
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
            <div className="flex flex-col min-w-0">
              <h1 className="font-title text-title-lg text-light-on-surface truncate">
                {activeNav === 'Orders' ? 'Orders & Operations' : `Staff Operations — ${activeNav}`}
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant hidden sm:block">
                Katipunan Ave Branch · Tuesday, Dec 8, 2026
              </p>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <button
              type="button"
              onClick={() => navigate('documents')}
              className="inline-flex items-center justify-center gap-gutter-sm px-4 sm:px-gutter-lg py-2.5 sm:py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
                add
              </span>
              <span>Walk-in order</span>
            </button>
          </div>
        </header>

        {/* Mobile Staff Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-light-surface border-b border-light-outline-variant px-4 py-3 flex flex-wrap gap-gutter-sm">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectNav(item.key)}
                className={`px-3 py-1.5 rounded-full font-label text-label-sm cursor-pointer ${
                  activeNav === item.key
                    ? 'bg-light-primary text-light-on-primary'
                    : item.key === 'Inventory'
                      ? 'bg-light-error-container text-light-on-error-container'
                      : 'bg-light-surface-container-low text-light-on-surface'
                }`}
              >
                {item.key}
                {item.badge !== undefined ? ` (${item.badge})` : ''}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate('home')}
              className="px-3 py-1.5 rounded-full bg-light-secondary-container text-light-primary font-label text-label-sm cursor-pointer"
            >
              Back to Storefront
            </button>
            <div className="sm:hidden">
              <ThemeToggle />
            </div>
          </div>
        )}

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-gutter-lg max-w-7xl w-full mx-auto">
          {/* KPI Summary Row */}
          <section
            aria-label="Shift overview metrics"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch"
          >
            <div className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Pending Orders
                </span>
                <span className="font-headline text-headline-md text-light-primary tabular-nums">
                  {staffOrders.filter((order) => order.status !== 'Completed').length}
                </span>
              </div>
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-secondary-container text-light-primary shrink-0">
                <span className="material-symbols-outlined" aria-hidden="true">
                  pending_actions
                </span>
              </span>
            </div>

            <div className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Payment Verification
                </span>
                <span className="font-headline text-headline-md text-on-accent-orange-container tabular-nums">
                  {verifyCount}
                </span>
              </div>
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-accent-orange-container text-on-accent-orange-container shrink-0">
                <span className="material-symbols-outlined" aria-hidden="true">
                  payments
                </span>
              </span>
            </div>

            <div className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Active Print Queue
                </span>
                <span className="font-headline text-headline-md text-on-accent-teal-container tabular-nums">
                  {printQueueCount}
                </span>
              </div>
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-accent-teal-container text-on-accent-teal-container shrink-0">
                <span className="material-symbols-outlined" aria-hidden="true">
                  print
                </span>
              </span>
            </div>

            <div className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Low-Stock Alerts
                </span>
                <span className="font-headline text-headline-md text-light-error tabular-nums">
                  {lowStockCount}
                </span>
              </div>
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-error-container text-light-on-error-container shrink-0">
                <span className="material-symbols-outlined" aria-hidden="true">
                  warning
                </span>
              </span>
            </div>
          </section>

          {/* Contextual Secondary Views for Products / Inquiries / Reports */}
          {activeNav === 'Products' && (
            <section className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-md">
                <div>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    SchoolMate &amp; Storefront SKU Directory
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Active retail SKUs stocked at Katipunan Ave
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('schoolmate')}
                  className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
                >
                  Open SchoolMate Store
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
                {SCHOOLMATE_PRODUCTS.map((sku) => (
                  <div
                    key={sku.id}
                    className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs"
                  >
                    <span className="font-label text-label-sm text-on-accent-yellow-container">
                      {sku.categoryLabel}
                    </span>
                    <span className="font-label text-label-lg text-light-on-surface">
                      {sku.title}
                    </span>
                    <span className="font-title text-title-md text-light-primary tabular-nums mt-auto pt-2">
                      {formatPeso(sku.price)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeNav === 'Inquiries' && (
            <section className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-title text-title-lg text-light-on-surface">Bulk School &amp; Custom Quotation Inquiries</h2>
              {quoteRequests.length === 0 && bulkInquiries.length === 0 ? (
                <p className="py-6 text-center font-body text-body-sm text-light-on-surface-variant">No inquiries yet.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  {quoteRequests.map((quote) => (
                    <article key={quote.quoteId} className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
                      <span className="font-mono text-label-sm text-light-primary">{quote.quoteId}</span>
                      <span className="font-label text-label-lg text-light-on-surface">{quote.customerName} · {quote.productType}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">{quote.width} × {quote.height} {quote.unit} · {quote.quantity} pcs · {formatPeso(quote.estimatedTotal)}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">{new Date(quote.createdAt).toLocaleString()}</span>
                      <select
                        aria-label={`Status of ${quote.quoteId}`}
                        value={quote.status}
                        onChange={(e) => {
                          updateRequestStatus('quotes', quote.quoteId, e.target.value).catch((err) => alert(err.message));
                        }}
                        className="self-start min-h-11 rounded-lg border border-light-outline-variant bg-light-surface text-light-on-surface px-gutter-sm font-label text-label-md cursor-pointer"
                      >
                        <option>Pending Review</option><option>Approved</option><option>Declined</option>
                      </select>
                    </article>
                  ))}
                  {bulkInquiries.map((inquiry) => (
                    <article key={inquiry.inquiryId} className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
                      <span className="font-mono text-label-sm text-light-primary">{inquiry.inquiryId}</span>
                      <span className="font-label text-label-lg text-light-on-surface">Bulk inquiry</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">Contact: {inquiry.contact}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">{new Date(inquiry.createdAt).toLocaleString()}</span>
                      <select
                        aria-label={`Status of ${inquiry.inquiryId}`}
                        value={inquiry.status}
                        onChange={(e) => {
                          updateRequestStatus('bulk-inquiries', inquiry.inquiryId, e.target.value).catch((err) => alert(err.message));
                        }}
                        className="self-start min-h-11 rounded-lg border border-light-outline-variant bg-light-surface text-light-on-surface px-gutter-sm font-label text-label-md cursor-pointer"
                      >
                        <option>New</option><option>Contacted</option><option>Closed</option>
                      </select>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeNav === 'Reports' && (
            <section className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-md">
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Completed Orders Summary
                </h2>
                <span className="font-label text-label-md text-light-primary tabular-nums">
                  Completed Sales: {formatPeso(completedSales)}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {completedOrders.length} completed orders recorded. {Object.entries(completedByShop).map(([shop, count]) => `${shop} (${count})`).join(', ') || 'No completed orders yet.'}
              </p>
            </section>
          )}

          {/* Low-Stock Alerts Section */}
          <section
            aria-labelledby="low-stock-heading"
            className="bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-error-container text-light-on-error-container">
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
                    inventory
                  </span>
                </span>
                <div>
                  <h2 id="low-stock-heading" className="font-title text-title-md text-light-on-surface">
                    Low-Stock Alerts
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Items below minimum branch reorder threshold
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
                {lowStockCount} items need restock
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
              {inventoryItems.length === 0 && (
                <p className="col-span-full py-6 text-center text-light-on-surface-variant">No inventory records yet.</p>
              )}
              {inventoryItems.map((item) => {
                const isDrafted = item.poStatus !== 'None';
                return (
                  <div
                    key={item.itemId}
                    className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md"
                  >
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${shopBadgeClasses(
                            item.shop
                          )}`}
                        >
                          {item.shop}
                        </span>
                        <span className="font-label text-label-sm text-light-error tabular-nums">
                          {item.stockQty} {item.unit} left
                        </span>
                      </div>
                      <h3 className="font-label text-label-lg text-light-on-surface pt-1">
                        {item.name}
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Min. threshold: {item.minThreshold} {item.unit}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isDrafted}
                      onClick={() => void draftPurchaseOrder(item.itemId)}
                      className={`w-full py-2 px-3 rounded-full font-label text-label-sm transition-colors ${
                        isDrafted
                          ? 'bg-accent-teal-container text-on-accent-teal-container cursor-default'
                          : 'bg-light-surface border border-light-outline-variant text-light-primary hover:bg-light-secondary-container cursor-pointer'
                      }`}
                    >
                      {isDrafted ? item.poStatus : 'Create Purchase Order'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Pending Orders Table */}
          <section
            aria-labelledby="pending-orders-heading"
            className="bg-light-surface rounded-xl border border-light-outline-variant overflow-hidden flex flex-col"
          >
            <div className="p-5 sm:p-6 border-b border-light-outline-variant flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
              <div>
                <h2 id="pending-orders-heading" className="font-title text-title-lg text-light-on-surface">
                  Pending Orders
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Verify payments and move jobs into the print or packing queue
                </p>
              </div>

              {/* Shop Filter Pills */}
              <div className="flex flex-wrap items-center gap-gutter-sm">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'Document Printing', label: 'Document Printing' },
                    { id: 'SnapPrintPH', label: 'SnapPrintPH' },
                    { id: 'SchoolMate Supplies', label: 'SchoolMate' },
                    { id: 'Sticker & Tarpaulin', label: 'Stickers & Tarp' },
                  ] as Array<{ id: ShopFilter; label: string }>
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setShopFilter(pill.id)}
                    className={`px-3 py-1.5 rounded-full font-label text-label-sm transition-colors cursor-pointer ${
                      shopFilter === pill.id
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {printNotice && (
              <div
                role="status"
                className="mx-5 mt-4 px-4 py-3 rounded-lg bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm flex items-start justify-between gap-gutter-sm"
              >
                <span>{printNotice}</span>
                <button type="button" onClick={() => setPrintNotice(null)} className="font-label text-label-sm underline cursor-pointer shrink-0">
                  Dismiss
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Order ID
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Customer
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Shop
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Job / Items
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Payment
                    </th>
                    <th className="px-5 py-4 font-label text-label-md text-light-on-surface-variant">
                      Total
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
                  {visibleOrders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-5 py-8 text-center font-body text-body-sm text-light-on-surface-variant"
                      >
                        No orders match the current filter.
                      </td>
                    </tr>
                  ) : (
                    visibleOrders.map((row) => {
                      const isDone = row.status === 'Completed' || row.status === 'Ready' || row.status === 'Out for delivery';
                      const isVerify = row.status === 'Verify Payment';
                      return (
                        <tr
                          key={row.orderId}
                          className="hover:bg-light-surface-container-low transition-colors"
                        >
                          <td className="px-5 py-4 font-mono text-mono-md text-light-on-surface whitespace-nowrap">
                            {row.orderId}
                          </td>
                          <td className="px-5 py-4 text-light-on-surface font-label text-label-md">
                            {row.customerName}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${shopBadgeClasses(
                                row.shop
                              )}`}
                            >
                              {row.shop === 'SchoolMate Supplies' ? 'SchoolMate' : (row.shop as Exclude<ShopName, 'Multi-Shop'>)}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-light-on-surface">
                            <div>{row.jobItems}</div>
                            {row.fileAssets && row.fileAssets.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-gutter-sm">
                                {row.fileAssets.map((asset, index) => (
                                  <span
                                    key={`${row.orderId}-file-${index}`}
                                    className="inline-flex items-center gap-gutter-sm"
                                  >
                                    <a
                                      href={`/api/uploads/access?publicId=${encodeURIComponent(asset.publicId)}&resourceType=${asset.resourceType}&format=${encodeURIComponent(asset.format || '')}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-xs text-light-primary underline"
                                    >
                                      Open {asset.originalFilename || `file ${index + 1}`}
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => void handlePrintFile(asset)}
                                      className="text-xs text-light-primary underline cursor-pointer"
                                    >
                                      Print
                                    </button>
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-4 text-light-on-surface-variant">
                            {row.paymentLabel}
                          </td>
                          <td className="px-5 py-4 font-label text-label-md text-light-on-surface tabular-nums">
                            {formatPeso(row.total)}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${statusBadgeClasses(
                                row.status
                              )}`}
                            >
                              {statusLabelForShop(row.status, row.shop)}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => void handlePrintTicket(row)}
                              className="mr-2 px-3 py-1.5 rounded-full border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-surface-container-low whitespace-nowrap cursor-pointer"
                            >
                              Print ticket
                            </button>
                            <button
                              type="button"
                              disabled={row.status === 'Completed'}
                              onClick={() => {
                                setPrintNotice(null);
                                advanceStaffOrderStatus(row.orderId).catch((error) =>
                                  setPrintNotice(error instanceof Error ? error.message : 'Could not update the order status.')
                                );
                              }}
                              className={`px-3 py-1.5 rounded-full font-label text-label-sm transition-colors whitespace-nowrap ${
                                row.status === 'Completed'
                                  ? 'bg-light-surface-container text-light-on-surface-variant cursor-default'
                                  : isVerify
                                    ? 'bg-light-surface border border-light-outline-variant text-light-primary hover:bg-light-secondary-container cursor-pointer'
                                    : isDone
                                      ? 'bg-accent-teal-container text-on-accent-teal-container hover:opacity-90 cursor-pointer'
                                      : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container cursor-pointer'
                              }`}
                            >
<<<<<<< HEAD
                              {actionLabelForStatus(row.status, row.fulfillment, row.shop)}
=======
                              {actionLabelForStatus(row.status, row.fulfillment)}
>>>>>>> 82ac542 (updates)
                            </button>
                          </td>
                        </tr>
                      );
                    })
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
