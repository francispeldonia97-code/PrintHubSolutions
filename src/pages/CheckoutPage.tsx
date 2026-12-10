import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatPeso } from '../data/catalog';

const INSTRUCTION_MAP: Record<'gcash' | 'maya' | 'bank', string> = {
  gcash: 'Send payment to GCash: 0917-555-0194 (PrintHub Solutions)',
  maya: 'Send payment to Maya: 0917-555-0194 (PrintHub Solutions)',
  bank: 'Transfer to BPI Account: 3049-1182-45 (PrintHub Solutions)',
};

export const CheckoutPage: React.FC = () => {
  const {
    cart,
    cartCount,
    cartSubtotal,
    userProfile,
    userPrivate,
    updateCartQty,
    removeFromCart,
    placeOrder,
    clearCart,
    navigate,
  } = useApp();

  const [fulfillment, setFulfillment] = useState<'pickup' | 'delivery'>('pickup');
  const [pickupName, setPickupName] = useState<string>(userProfile.displayName || '');
  const [pickupPhone, setPickupPhone] = useState<string>(userPrivate.phone || '+63 917 482 1930');
  const [delName, setDelName] = useState<string>(userProfile.displayName || '');
  const [delPhone, setDelPhone] = useState<string>(userPrivate.phone || '');
  const [delAddress, setDelAddress] = useState<string>(userPrivate.address || '');

  const [paymentMethod, setPaymentMethod] = useState<'gcash' | 'maya' | 'bank' | 'card' | 'cash'>('gcash');
  const [paymentRef, setPaymentRef] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedCode, setConfirmedCode] = useState<string | null>(null);

  const deliveryFee = fulfillment === 'delivery' ? 75 : 0;
  const total = cartSubtotal + deliveryFee;
  const needsRef = paymentMethod === 'gcash' || paymentMethod === 'maya' || paymentMethod === 'bank';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (cart.length === 0) {
      setFormError('Your cart is empty. Add items from a shop before placing an order.');
      return;
    }

    const customerName = fulfillment === 'pickup' ? pickupName.trim() : delName.trim();
    const phone = fulfillment === 'pickup' ? pickupPhone.trim() : delPhone.trim();

    if (!customerName || !phone) {
      setFormError('Please provide your full name and mobile number.');
      return;
    }

    if (fulfillment === 'delivery' && !delAddress.trim()) {
      setFormError('Please enter your Metro Manila delivery address.');
      return;
    }

    setSubmitting(true);
    try {
      const code = await placeOrder({
        customerName,
        phone,
        fulfillment,
        deliveryAddress: fulfillment === 'delivery' ? delAddress.trim() : '',
        paymentMethod,
        paymentRef: needsRef ? paymentRef.trim() : '',
      });
      setConfirmedCode(code);
      clearCart();
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setFormError(
        /sign in|authentication required|expired session/i.test(message)
          ? 'Your session has expired. Please sign in again to place your order.'
          : 'Unable to place order right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-light-surface-container-low flex-1">
      {/* Page Header */}
      <section className="bg-light-surface border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
          <div className="flex flex-col gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="inline-flex items-center gap-1 self-start font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
                arrow_back
              </span>
              <span>Continue shopping</span>
            </button>
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary text-balance">
              Checkout
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-prose text-pretty">
              Choose pickup or delivery, select your preferred payment method in Philippine Peso (₱), and confirm your order.
            </p>
          </div>
        </div>
      </section>

      {/* Checkout Form + Summary */}
      <section className="py-8 md:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 items-start gap-gutter-xl">
            {/* Left Column */}
            <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
              {/* 1. Pickup or Delivery */}
              <section className="rounded-xl bg-light-surface border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-secondary-container text-light-primary">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      local_shipping
                    </span>
                  </span>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    1. Pickup or delivery
                  </h2>
                </div>

                <div
                  className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md"
                  role="radiogroup"
                  aria-label="Fulfillment method"
                >
                  <label className="cursor-pointer">
                    <input
                      type="radio"
                      name="fulfillment"
                      value="pickup"
                      checked={fulfillment === 'pickup'}
                      onChange={() => setFulfillment('pickup')}
                      className="peer sr-only"
                    />
                    <span className="flex items-start justify-between gap-gutter-sm p-gutter-md rounded-lg border border-light-outline-variant bg-light-surface peer-checked:border-light-primary peer-checked:bg-light-secondary-container transition-colors duration-state-change">
                      <span className="flex flex-col gap-1">
                        <span className="font-label text-label-lg text-light-on-surface">
                          Store Pickup
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          142 Katipunan Ave, QC
                        </span>
                      </span>
                      <span className="font-label text-label-md text-light-primary">Free</span>
                    </span>
                  </label>

                  <label className="cursor-pointer">
                    <input
                      type="radio"
                      name="fulfillment"
                      value="delivery"
                      checked={fulfillment === 'delivery'}
                      onChange={() => setFulfillment('delivery')}
                      className="peer sr-only"
                    />
                    <span className="flex items-start justify-between gap-gutter-sm p-gutter-md rounded-lg border border-light-outline-variant bg-light-surface peer-checked:border-light-primary peer-checked:bg-light-secondary-container transition-colors duration-state-change">
                      <span className="flex flex-col gap-1">
                        <span className="font-label text-label-lg text-light-on-surface">
                          Metro Manila Delivery
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Same-day local courier
                        </span>
                      </span>
                      <span className="font-label text-label-md text-light-primary tabular-nums">
                        ₱75.00
                      </span>
                    </span>
                  </label>
                </div>

                {/* Pickup Details */}
                {fulfillment === 'pickup' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md pt-2">
                    <div className="flex flex-col gap-gutter-xs">
                      <label htmlFor="pickup-name" className="font-label text-label-md text-light-on-surface">
                        Full name
                      </label>
                      <input
                        id="pickup-name"
                        type="text"
                        required
                        value={pickupName}
                        onChange={(e) => setPickupName(e.target.value)}
                        className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                      />
                    </div>
                    <div className="flex flex-col gap-gutter-xs">
                      <label htmlFor="pickup-phone" className="font-label text-label-md text-light-on-surface">
                        Mobile number
                      </label>
                      <input
                        id="pickup-phone"
                        type="tel"
                        required
                        value={pickupPhone}
                        onChange={(e) => setPickupPhone(e.target.value)}
                        className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-2.5 font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-light-primary"
                      />
                    </div>
                  </div>
                ) : (
                  /* Delivery Address */
                  <div className="flex flex-col gap-gutter-md pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                      <div className="flex flex-col gap-gutter-xs">
                        <label htmlFor="del-name" className="font-label text-label-md text-light-on-surface">
                          Recipient name
                        </label>
                        <input
                          id="del-name"
                          type="text"
                          required
                          placeholder="Full name"
                          value={delName}
                          onChange={(e) => setDelName(e.target.value)}
                          className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                        />
                      </div>
                      <div className="flex flex-col gap-gutter-xs">
                        <label htmlFor="del-phone" className="font-label text-label-md text-light-on-surface">
                          Mobile number
                        </label>
                        <input
                          id="del-phone"
                          type="tel"
                          required
                          placeholder="+63 917 000 0000"
                          value={delPhone}
                          onChange={(e) => setDelPhone(e.target.value)}
                          className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-2.5 font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-light-primary"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col gap-gutter-xs">
                      <label htmlFor="del-address" className="font-label text-label-md text-light-on-surface">
                        Street address, Barangay, City
                      </label>
                      <input
                        id="del-address"
                        type="text"
                        required
                        placeholder="Unit 4B, 28 Esteban Abada St, Loyola Heights, Quezon City"
                        value={delAddress}
                        onChange={(e) => setDelAddress(e.target.value)}
                        className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                      />
                    </div>
                  </div>
                )}
              </section>

              {/* 2. Payment Method */}
              <section className="rounded-xl bg-light-surface border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-secondary-container text-light-primary">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      payments
                    </span>
                  </span>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    2. Payment method
                  </h2>
                </div>

                <div
                  className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm"
                  role="radiogroup"
                  aria-label="Payment method"
                >
                  <label className="cursor-pointer">
                    <input
                      type="radio"
                      name="payment_method"
                      value="gcash"
                      checked={paymentMethod === 'gcash'}
                      onChange={() => setPaymentMethod('gcash')}
                      className="peer sr-only"
                    />
                    <span className="flex items-center justify-between p-gutter-md rounded-lg border border-light-outline-variant bg-light-surface peer-checked:border-light-primary peer-checked:bg-light-secondary-container transition-colors">
                      <span className="font-label text-label-lg text-light-on-surface">GCash</span>
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        E-wallet
                      </span>
                    </span>
                  </label>

                  <label className="cursor-pointer">
                    <input
                      type="radio"
                      name="payment_method"
                      value="maya"
                      checked={paymentMethod === 'maya'}
                      onChange={() => setPaymentMethod('maya')}
                      className="peer sr-only"
                    />
                    <span className="flex items-center justify-between p-gutter-md rounded-lg border border-light-outline-variant bg-light-surface peer-checked:border-light-primary peer-checked:bg-light-secondary-container transition-colors">
                      <span className="font-label text-label-lg text-light-on-surface">Maya</span>
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        E-wallet
                      </span>
                    </span>
                  </label>

                  <label className="cursor-pointer">
                    <input
                      type="radio"
                      name="payment_method"
                      value="bank"
                      checked={paymentMethod === 'bank'}
                      onChange={() => setPaymentMethod('bank')}
                      className="peer sr-only"
                    />
                    <span className="flex items-center justify-between p-gutter-md rounded-lg border border-light-outline-variant bg-light-surface peer-checked:border-light-primary peer-checked:bg-light-secondary-container transition-colors">
                      <span className="font-label text-label-lg text-light-on-surface">
                        Bank Transfer
                      </span>
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        BPI / BDO / InstaPay
                      </span>
                    </span>
                  </label>

                  <label className="cursor-pointer">
                    <input
                      type="radio"
                      name="payment_method"
                      value="card"
                      checked={paymentMethod === 'card'}
                      onChange={() => setPaymentMethod('card')}
                      className="peer sr-only"
                    />
                    <span className="flex items-center justify-between p-gutter-md rounded-lg border border-light-outline-variant bg-light-surface peer-checked:border-light-primary peer-checked:bg-light-secondary-container transition-colors">
                      <span className="font-label text-label-lg text-light-on-surface">
                        Credit / Debit Card
                      </span>
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Visa / Mastercard
                      </span>
                    </span>
                  </label>

                  <label className="cursor-pointer sm:col-span-2">
                    <input
                      type="radio"
                      name="payment_method"
                      value="cash"
                      checked={paymentMethod === 'cash'}
                      onChange={() => setPaymentMethod('cash')}
                      className="peer sr-only"
                    />
                    <span className="flex items-center justify-between p-gutter-md rounded-lg border border-light-outline-variant bg-light-surface peer-checked:border-light-primary peer-checked:bg-light-secondary-container transition-colors">
                      <span className="font-label text-label-lg text-light-on-surface">
                        Cash on Pickup / Delivery
                      </span>
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Pay when claiming or upon arrival
                      </span>
                    </span>
                  </label>
                </div>

                {/* Payment Reference Number Field */}
                {needsRef && (
                  <div className="flex flex-col gap-gutter-sm p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant">
                    <div className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-light-primary">
                        {INSTRUCTION_MAP[paymentMethod]}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        Enter your transaction reference number below so we can verify your payment right away.
                      </span>
                    </div>
                    <div className="flex flex-col gap-gutter-xs">
                      <label htmlFor="payment-ref-input" className="font-label text-label-md text-light-on-surface">
                        Payment reference number
                      </label>
                      <input
                        id="payment-ref-input"
                        type="text"
                        placeholder="e.g. 892410394"
                        value={paymentRef}
                        onChange={(e) => setPaymentRef(e.target.value)}
                        className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-2.5 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                      />
                    </div>
                  </div>
                )}
              </section>
            </div>

            {/* Right Column: Order Summary */}
            <aside className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="rounded-xl bg-light-surface border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <h2 className="font-title text-title-lg text-light-primary">Order summary</h2>
                  <span className="font-label text-label-sm px-2.5 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container tabular-nums">
                    {cartCount} {cartCount === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {/* Cart Items */}
                <div className="flex flex-col gap-gutter-md py-gutter-md border-y border-light-outline-variant">
                  {cart.length === 0 ? (
                    <div className="py-4 text-center flex flex-col items-center gap-2">
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {confirmedCode
                          ? 'Your order has been submitted.'
                          : 'Your cart is currently empty.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate('home', { hashSection: 'shops' })}
                        className="font-label text-label-md text-light-primary underline cursor-pointer"
                      >
                        Browse PrintHub shops
                      </button>
                    </div>
                  ) : (
                    cart.map((item) => (
                      <div key={item.id} className="flex items-start justify-between gap-gutter-sm">
                        <div className="flex flex-col gap-1 min-w-0">
                          <span className="font-label text-label-lg text-light-on-surface">
                            {item.title}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant break-words">
                            {item.details}
                          </span>
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, -1)}
                              aria-label={`Decrease quantity of ${item.title}`}
                              className="inline-flex items-center justify-center w-6 h-6 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                                remove
                              </span>
                            </button>
                            <span className="font-mono text-label-sm text-light-on-surface tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, 1)}
                              aria-label={`Increase quantity of ${item.title}`}
                              className="inline-flex items-center justify-center w-6 h-6 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                                add
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.id)}
                              className="font-label text-label-sm text-light-on-surface-variant hover:text-light-error ml-2 cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                        <span className="font-label text-label-lg text-light-on-surface tabular-nums shrink-0">
                          {formatPeso(item.lineTotal)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {/* Totals */}
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Subtotal
                    </span>
                    <span className="font-label text-label-md text-light-on-surface tabular-nums">
                      {formatPeso(cartSubtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {fulfillment === 'delivery' ? 'Metro Manila Delivery' : 'Store Pickup'}
                    </span>
                    <span className="font-label text-label-md text-light-on-surface tabular-nums">
                      {formatPeso(deliveryFee)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-gutter-sm border-t border-light-outline-variant">
                  <span className="font-title text-title-md text-light-on-surface">Total</span>
                  <span className="font-headline text-headline-md text-light-primary tabular-nums">
                    {formatPeso(total)}
                  </span>
                </div>

                {formError && (
                  <p role="alert" className="font-body text-body-sm text-light-error bg-light-error-container px-3 py-2 rounded-md">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || cart.length === 0}
                  className="inline-flex items-center justify-center gap-gutter-sm w-full px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change cursor-pointer"
                >
                  <span>{submitting ? 'Placing order...' : 'Place order'}</span>
                </button>

                {confirmedCode && (
                  <div
                    role="status"
                    className="flex flex-col gap-2 p-gutter-md rounded-lg bg-light-secondary-container text-light-on-secondary-container"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="material-symbols-outlined text-light-primary"
                        style={{ fontSize: 20 }}
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                      <span className="font-label text-label-lg text-light-primary">
                        Order placed!
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface">
                      Your tracking code is{' '}
                      <span className="font-mono text-mono-md text-light-primary">
                        {confirmedCode}
                      </span>
                      .
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('track', { trackingCode: confirmedCode })}
                      className="font-label text-label-md text-light-primary underline self-start cursor-pointer"
                    >
                      Track your order status
                    </button>
                  </div>
                )}
              </div>
            </aside>
          </form>
        </div>
      </section>
    </div>
  );
};
