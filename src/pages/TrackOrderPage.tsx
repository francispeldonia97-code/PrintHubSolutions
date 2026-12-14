import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { OrderStatus, TrackingOrder, formatPeso } from '../data/catalog';
import { printReceipt } from '../lib/print';

function paymentDisplayName(method: TrackingOrder['paymentMethod']): string {
  switch (method) {
    case 'gcash':
      return 'GCash';
    case 'maya':
      return 'Maya';
    case 'bank':
      return 'Bank Transfer';
    case 'card':
      return 'Card';
    case 'cash':
      return 'Cash';
  }
}

function statusPillLabel(status: OrderStatus, shop?: string): string {
  switch (status) {
    case 'Verify Payment':
      return 'Verifying payment';
    case 'Queued':
      return 'In queue';
    case 'Printing':
      return shop === 'SchoolMate Supplies' ? 'Packing your order' : 'We prepare';
    case 'Ready':
      return 'Ready for pickup';
    case 'Out for delivery':
      return 'Out for delivery';
    case 'Completed':
      return 'Completed';
  }
}

function statusPillIcon(status: OrderStatus, shop?: string): string {
  switch (status) {
    case 'Verify Payment':
      return 'receipt_long';
    case 'Queued':
      return 'schedule';
    case 'Printing':
      return shop === 'SchoolMate Supplies' ? 'shopping_bag' : 'print';
    case 'Ready':
      return 'inventory_2';
    case 'Out for delivery':
      return 'local_shipping';
    case 'Completed':
      return 'check_circle';
  }
}

export const TrackOrderPage: React.FC = () => {
  const { activeTrackingCode, setActiveTrackingCode, trackingOrders, lookupTrackingOrder } =
    useApp();
  const [inputCode, setInputCode] = useState(activeTrackingCode);
  const [notFoundCode, setNotFoundCode] = useState<string | null>(null);

  useEffect(() => {
    setInputCode(activeTrackingCode);
  }, [activeTrackingCode]);

  const normalizedKey = activeTrackingCode.trim().toUpperCase();
  const currentOrder = trackingOrders[normalizedKey] || null;

  const recentOrderCodes = Object.keys(trackingOrders).slice(0, 4);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inputCode.trim().toUpperCase();
    if (!cleaned) return;
    const found = await lookupTrackingOrder(cleaned);
    if (found) {
      setNotFoundCode(null);
      setActiveTrackingCode(found.orderId);
    } else {
      setNotFoundCode(cleaned);
    }
  };

  const handleSelectRecentOrder = (code: string) => {
    setNotFoundCode(null);
    setInputCode(code);
    setActiveTrackingCode(code);
  };

  const step2Verified = currentOrder ? currentOrder.status !== 'Verify Payment' : false;
  const step3Completed = Boolean(currentOrder && (currentOrder.step3Done ||
    currentOrder.status === 'Ready' ||
    currentOrder.status === 'Out for delivery' ||
    currentOrder.status === 'Completed'));
  const step4ActiveOrDone = Boolean(currentOrder && (currentOrder.step4Done ||
    currentOrder.status === 'Ready' ||
    currentOrder.status === 'Out for delivery' ||
    currentOrder.status === 'Completed'));

  return (
    <div className="bg-light-surface-container-low flex-1">
      {/* Search Hero Band */}
      <section className="bg-light-surface border-b border-light-outline-variant">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-sm">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary text-balance">
              Track your order
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-prose text-pretty">
              Enter your Campus Print tracking code to check printing, packing, and pickup or delivery progress.
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm"
          >
            <label htmlFor="tracking-code-input" className="sr-only">
              Tracking code
            </label>
            <input
              id="tracking-code-input"
              type="text"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="Enter your order tracking code"
              className="flex-1 rounded-full border border-light-outline-variant bg-light-surface px-5 py-3 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change cursor-pointer"
            >
              <span>Track order</span>
            </button>
          </form>

          {notFoundCode && (
            <p
              role="status"
              className="font-body text-body-sm text-on-accent-orange-container bg-accent-orange-container px-4 py-2.5 rounded-lg"
            >
              No order found matching <span className="font-mono">{notFoundCode}</span>. Check the code and try again.
            </p>
          )}

          {recentOrderCodes.length > 0 && <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Recent order codes:
            </span>
            {recentOrderCodes.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => handleSelectRecentOrder(code)}
                className={`px-3 py-1 rounded-full border font-mono text-mono-md transition-colors cursor-pointer ${
                  currentOrder?.orderId === code
                    ? 'bg-light-secondary-container border-light-primary text-light-primary'
                    : 'bg-light-surface-container-low border-light-outline-variant text-light-primary hover:bg-light-secondary-container'
                }`}
              >
                {code}
              </button>
            ))}
          </div>}
        </div>
      </section>

      {/* Order Status & Timeline */}
      {currentOrder ? (
      <section className="py-8 md:py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-gutter-lg">
          {/* Order Summary Header Card */}
          <article className="rounded-xl bg-light-surface border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm pb-gutter-md border-b border-light-outline-variant">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Tracking Code
                </span>
                <span className="font-mono text-title-lg text-light-primary tabular-nums">
                  {currentOrder.orderId}
                </span>
              </div>
              <span className="inline-flex items-center gap-gutter-sm self-start sm:self-center px-3.5 py-1.5 rounded-full bg-light-secondary-container text-light-primary font-label text-label-md">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
                  {statusPillIcon(currentOrder.status, currentOrder.shop)}
                </span>
                <span>{statusPillLabel(currentOrder.status, currentOrder.shop)}</span>
              </span>
            </div>

            <div>
              <button
                type="button"
                onClick={() => void printReceipt(currentOrder).catch(() => window.alert('Unable to open the print dialog.'))}
                className="inline-flex items-center gap-gutter-sm px-4 py-2 rounded-full border border-light-primary text-light-primary font-label text-label-md hover:bg-light-surface-container-low cursor-pointer"
              >
                <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">print</span>
                <span>Print receipt</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Customer
                </span>
                <span className="font-label text-label-lg text-light-on-surface">
                  {currentOrder.customerName}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Fulfillment
                </span>
                <span className="font-label text-label-lg text-light-on-surface">
                  {currentOrder.fulfillmentLabel}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Total Paid
                </span>
                <span className="font-label text-label-lg text-light-primary tabular-nums">
                  {formatPeso(currentOrder.total)} ({paymentDisplayName(currentOrder.paymentMethod)})
                </span>
              </div>
            </div>
          </article>

          {/* 4-Step Status Timeline */}
          <article className="rounded-xl bg-light-surface border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
            <h2 className="font-title text-title-lg text-light-primary">Order timeline</h2>

            <ol className="flex flex-col gap-gutter-lg">
              {/* Step 1: Order */}
              <li className="flex items-start gap-gutter-md">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-primary text-light-on-primary shrink-0">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    check
                  </span>
                </span>
                <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-xs pt-1">
                  <div className="flex flex-col">
                    <span className="font-title text-title-md text-light-on-surface">Order</span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {currentOrder.step1Desc}
                    </span>
                  </div>
                  <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums shrink-0">
                    {currentOrder.step1Time}
                  </span>
                </div>
              </li>

              {/* Step 2: Pay */}
              <li className="flex items-start gap-gutter-md">
                <span
                  className={
                    step2Verified
                      ? 'inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-primary text-light-on-primary shrink-0'
                      : 'inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-secondary-container text-light-primary border-2 border-light-primary shrink-0'
                  }
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {step2Verified ? 'check' : 'receipt_long'}
                  </span>
                </span>
                <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-xs pt-1">
                  <div className="flex flex-col">
                    <span className="font-title text-title-md text-light-on-surface">Pay</span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {currentOrder.step2Desc}
                    </span>
                  </div>
                  <span
                    className={`font-label text-label-sm tabular-nums shrink-0 ${
                      step2Verified ? 'text-light-on-surface-variant' : 'text-light-primary'
                    }`}
                  >
                    {currentOrder.step2Time}
                  </span>
                </div>
              </li>

              {/* Step 3: We prepare */}
              <li className="flex items-start gap-gutter-md">
                <span
                  className={
                    step3Completed
                      ? 'inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-primary text-light-on-primary shrink-0'
                      : step2Verified
                        ? 'inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-secondary-container text-light-primary border-2 border-light-primary shrink-0'
                        : 'inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container text-light-on-surface-variant shrink-0'
                  }
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {step3Completed ? 'check' : currentOrder.shop === 'SchoolMate Supplies' ? 'shopping_bag' : 'print'}
                  </span>
                </span>
                <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-xs pt-1">
                  <div className="flex flex-col">
                    <span
                      className={`font-title text-title-md ${
                        step2Verified ? 'text-light-primary' : 'text-light-on-surface-variant'
                      }`}
                    >
                      We prepare
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {currentOrder.step3Desc}
                    </span>
                  </div>
                  <span
                    className={`font-label text-label-sm tabular-nums shrink-0 ${
                      step3Completed
                        ? 'text-light-on-surface-variant'
                        : step2Verified
                          ? 'text-light-primary'
                          : 'text-light-on-surface-variant'
                    }`}
                  >
                    {currentOrder.step3Time}
                  </span>
                </div>
              </li>

              {/* Step 4: Pick up or delivery */}
              <li className="flex items-start gap-gutter-md">
                <span
                  className={
                    currentOrder.status === 'Completed'
                      ? 'inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-primary text-light-on-primary shrink-0'
                      : step4ActiveOrDone
                        ? 'inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-secondary-container text-light-primary border-2 border-light-primary shrink-0'
                        : 'inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container text-light-on-surface-variant shrink-0'
                  }
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {currentOrder.status === 'Completed' ? 'check' : 'local_shipping'}
                  </span>
                </span>
                <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-xs pt-1">
                  <div className="flex flex-col">
                    <span
                      className={`font-title text-title-md ${
                        step4ActiveOrDone ? 'text-light-primary' : 'text-light-on-surface-variant'
                      }`}
                    >
                      Pick up or delivery
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {currentOrder.step4Desc}
                    </span>
                  </div>
                  <span
                    className={`font-label text-label-sm tabular-nums shrink-0 ${
                      step4ActiveOrDone ? 'text-light-primary' : 'text-light-on-surface-variant'
                    }`}
                  >
                    {currentOrder.step4Time}
                  </span>
                </div>
              </li>
            </ol>
          </article>
        </div>
      </section>
      ) : (
        <section className="py-8 md:py-12">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 rounded-xl border border-light-outline-variant bg-light-surface p-gutter-xl text-center">
            <h2 className="font-title text-title-lg text-light-on-surface">No order selected</h2>
            <p className="mt-2 font-body text-body-sm text-light-on-surface-variant">Enter your tracking code above, or sign in to view your recent orders.</p>
          </div>
        </section>
      )}
    </div>
  );
};
