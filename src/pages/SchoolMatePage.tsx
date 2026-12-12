import React, { useState } from 'react';
import {
  SCHOOLMATE_BUNDLES,
  SCHOOLMATE_PRODUCTS,
  SchoolMateProduct,
  formatPeso,
} from '../data/catalog';
import { useApp } from '../context/AppContext';
import { ShopPhoto } from '../components/ShopPhoto';

type CategoryFilter = 'all' | SchoolMateProduct['category'];

const CATEGORY_TABS: { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'All Supplies' },
  { value: 'notebooks', label: 'Notebooks & Paper' },
  { value: 'pens', label: 'Pens & Markers' },
  { value: 'art', label: 'Art & Craft' },
  { value: 'organizers', label: 'Organizers' },
];

export const SchoolMatePage: React.FC = () => {
  const { navigate, addToCart, submitBulkInquiry } = useApp();

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkContact, setBulkContact] = useState('');
  const [bulkSent, setBulkSent] = useState(false);
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const visibleProducts =
    category === 'all'
      ? SCHOOLMATE_PRODUCTS
      : SCHOOLMATE_PRODUCTS.filter((p) => p.category === category);

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bulkContact.trim().length < 3) return;
    await submitBulkInquiry(bulkContact);
    setBulkSent(true);
    setBulkContact('');
  };

  const handleAddItem = (title: string, price: number, details: string) => {
    addToCart({
      shop: 'SchoolMate Supplies',
      title: 'SchoolMate Supplies',
      details,
      quantity: 1,
      unitPrice: price,
    });
    setToastMessage(`Added "${title}" to your Campus Print cart.`);
  };

  return (
    <main id="top" className="flex-1 bg-light-surface-container-low">
      {/* Shop Banner (Yellow Accent) */}
      <section className="bg-light-surface border-b border-light-outline-variant">
        <div className="h-2 w-full bg-accent-yellow" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => navigate('home', { hashSection: 'shops' })}
                  className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors"
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontSize: '18px' }}
                    aria-hidden="true"
                  >
                    arrow_back
                  </span>
                  <span>All shops</span>
                </button>
                <span className="text-light-outline-variant" aria-hidden="true">
                  /
                </span>
                <span
                  role="status"
                  className="inline-flex items-center px-3 py-1 rounded-full bg-accent-yellow-container text-on-accent-yellow-container font-label text-label-sm"
                >
                  School Supplies
                </span>
              </div>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary text-balance">
                SchoolMate Supplies Store
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-prose text-pretty">
                Grab ready-made grade-level bundles or individual notebooks, pens, and art
                materials—priced for students and teachers.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm self-start md:self-center">
              <button
                type="button"
                onClick={() => setBulkOpen((prev) => !prev)}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-surface border border-light-outline-variant text-light-primary font-label text-label-lg hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-light-primary" aria-hidden="true">
                  inventory_2
                </span>
                <span>Request bulk order</span>
              </button>
            </div>
          </div>

          {/* Bulk Order Request Drawer */}
          {bulkOpen && (
            <div className="mt-6 rounded-xl bg-accent-yellow-container border border-light-outline-variant p-gutter-md sm:p-gutter-lg">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-title text-title-md text-on-accent-yellow-container">
                    School &amp; Teacher Bulk Order
                  </h2>
                  <p className="font-body text-body-sm text-on-accent-yellow-container">
                    Ordering 20+ sets for a classroom, PTA, or LGU? Enter your school email or
                    mobile number for wholesale ₱ rates.
                  </p>
                </div>
                <form
                  onSubmit={handleBulkSubmit}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm"
                >
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={bulkContact}
                    onChange={(e) => setBulkContact(e.target.value)}
                    placeholder="Email or +63 mobile number"
                    aria-label="Email or mobile number for bulk order"
                    className="rounded-full border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors"
                  >
                    <span>Send request</span>
                  </button>
                </form>
              </div>
              {bulkSent && (
                <p className="mt-3 font-label text-label-md text-on-accent-yellow-container">
                  Bulk order inquiry received. Our SchoolMate coordinator will reply within 2 hours.
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Grade-Level Bundles Section */}
      <section className="py-8 md:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-gutter-lg">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-light-primary">
                Grade-level bundles
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Complete DepEd-aligned starter kits packed and ready to go.
              </p>
            </div>
            <span className="font-label text-label-md text-on-accent-yellow-container bg-accent-yellow-container px-3 py-1 rounded-full self-start sm:self-auto">
              Save up to 15% vs single items
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 items-stretch gap-gutter-lg">
            {SCHOOLMATE_BUNDLES.map((bundle) => (
              <article
                key={bundle.id}
                className="h-full rounded-xl bg-light-surface border border-light-outline-variant overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="h-1.5 w-full bg-accent-yellow" />
                  <div className="p-gutter-lg flex flex-col gap-gutter-sm">
                    <span className="inline-flex self-start px-3 py-1 rounded-full bg-accent-yellow-container text-on-accent-yellow-container font-label text-label-sm">
                      {bundle.gradeLabel}
                    </span>
                    <h3 className="font-title text-title-lg text-light-on-surface">
                      {bundle.title}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {bundle.description}
                    </p>
                    <p className="font-title text-title-md text-light-primary tabular-nums pt-1">
                      {formatPeso(bundle.price)}
                    </p>
                  </div>
                </div>
                <footer className="px-gutter-lg pb-gutter-lg">
                  <button
                    type="button"
                    onClick={() =>
                      handleAddItem(bundle.title, bundle.price, `${bundle.title} × 1`)
                    }
                    className="inline-flex items-center justify-center gap-gutter-sm w-full px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change"
                  >
                    <span>Add bundle to cart</span>
                  </button>
                </footer>
              </article>
            ))}
          </div>

          <ShopPhoto slot="schoolmate" />
        </div>
      </section>

      {/* Categories + Individual Product Cards */}
      <section className="pb-8 md:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-gutter-lg">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
            <h2 className="font-headline text-headline-md text-light-primary">Browse supplies</h2>

            <div
              className="flex flex-wrap items-center gap-gutter-sm"
              role="tablist"
              aria-label="Product categories"
            >
              {CATEGORY_TABS.map((tab) => {
                const active = category === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setCategory(tab.value)}
                    className={`px-4 py-2 rounded-full font-label text-label-md transition-colors ${
                      active
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface border border-light-outline-variant text-light-on-surface hover:bg-accent-yellow-container'
                    }`}
                  >
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {toastMessage && (
            <div
              role="status"
              className="flex items-center justify-between gap-gutter-sm px-4 py-3 rounded-lg bg-accent-yellow-container text-on-accent-yellow-container border border-light-outline-variant"
            >
              <div className="flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: '20px' }}
                  aria-hidden="true"
                >
                  check_circle
                </span>
                <span className="font-label text-label-md">{toastMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => navigate('checkout')}
                className="font-label text-label-sm underline shrink-0"
              >
                Go to Checkout
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 items-stretch gap-gutter-lg">
            {visibleProducts.map((product) => (
              <article
                key={product.id}
                className="h-full rounded-xl bg-light-surface border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-on-accent-yellow-container bg-accent-yellow-container px-2.5 py-0.5 rounded-full self-start">
                    {product.categoryLabel}
                  </span>
                  <h3 className="font-label text-label-lg text-light-on-surface pt-1">
                    {product.title}
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {product.description}
                  </p>
                  <p className="font-label text-label-lg text-light-primary tabular-nums pt-1">
                    {formatPeso(product.price)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleAddItem(product.title, product.price, `${product.title} × 1`)
                  }
                  className="inline-flex items-center justify-center w-full px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors"
                >
                  <span>Add to cart</span>
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};
