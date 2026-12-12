import React from 'react';
import { formatPeso } from '../data/catalog';
import { useApp } from '../context/AppContext';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    cartCount,
    cartSubtotal,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQty,
    removeFromCart,
    navigate,
  } = useApp();

  if (!cartDrawerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-light-scrim/40"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
      onClick={() => setCartDrawerOpen(false)}
    >
      <div
        className="w-full max-w-md bg-light-surface h-full flex flex-col border-l border-light-outline-variant shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-light-outline-variant flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-light-primary" aria-hidden="true">
              shopping_cart
            </span>
            <h2 className="font-title text-title-lg text-light-primary">
              Your Cart ({cartCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="Close shopping cart"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-gutter-md">
          {cart.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-md py-12">
              <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container-low text-light-on-surface-variant">
                <span className="material-symbols-outlined text-3xl" aria-hidden="true">
                  shopping_bag
                </span>
              </span>
              <p className="font-title text-title-md text-light-on-surface">
                Your Campus Print cart is empty
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant max-w-xs">
                Upload a document, customize photo prints, or add school supplies to get started.
              </p>
              <button
                type="button"
                onClick={() => navigate('home', { hashSection: 'shops' })}
                className="mt-2 px-6 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors"
              >
                Browse Shops
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-md"
              >
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-label-sm text-light-primary">
                      {item.shop}
                    </span>
                    <span className="font-label text-label-lg text-light-on-surface truncate">
                      {item.title}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {item.details}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.id)}
                    aria-label={`Remove ${item.title}`}
                    className="text-light-on-surface-variant hover:text-light-error transition-colors shrink-0"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      delete
                    </span>
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant">
                  <div className="inline-flex items-center gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.id, -1)}
                      aria-label="Decrease item quantity"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-light-outline-variant bg-light-surface text-light-primary hover:bg-light-surface-container"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        remove
                      </span>
                    </button>
                    <span className="w-6 text-center font-mono text-mono-md text-light-on-surface tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.id, 1)}
                      aria-label="Increase item quantity"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-light-outline-variant bg-light-surface text-light-primary hover:bg-light-surface-container"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        add
                      </span>
                    </button>
                  </div>
                  <span className="font-title text-title-md text-light-primary tabular-nums">
                    {formatPeso(item.lineTotal)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-6 border-t border-light-outline-variant bg-light-surface flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <span className="font-body text-body-md text-light-on-surface-variant">Subtotal</span>
            <span className="font-headline text-headline-md text-light-primary tabular-nums">
              {formatPeso(cartSubtotal)}
            </span>
          </div>
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => navigate('checkout')}
            className="inline-flex items-center justify-center gap-gutter-sm w-full px-6 py-3.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <span>Proceed to Checkout</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_forward
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
