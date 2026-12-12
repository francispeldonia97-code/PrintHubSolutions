import React from 'react';
import { SHOPS } from '../data/catalog';
import { useApp } from '../context/AppContext';

export const Footer: React.FC = () => {
  const { navigate } = useApp();

  return (
    <footer id="contact" className="site-footer bg-light-primary text-light-on-primary">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-xl">
          <div className="md:col-span-5 flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-surface text-light-primary">
                <span className="material-symbols-outlined" aria-hidden="true">
                  print
                </span>
              </span>
              <span className="font-title text-title-lg text-light-on-primary">
                Campus Print
              </span>
            </div>
            <p className="font-body text-body-sm text-light-secondary-container max-w-sm text-pretty">
              Your neighborhood printing and school supplies partner in the Philippines—four
              specialized shops under one roof.
            </p>
          </div>

          <div className="md:col-span-3 flex flex-col gap-gutter-sm">
            <h3 className="font-label text-label-lg text-light-on-primary">Our Shops</h3>
            <ul className="flex flex-col gap-gutter-sm font-body text-body-sm text-light-secondary-container">
              {SHOPS.map((shop) => (
                <li key={shop.id}>
                  <button
                    type="button"
                    onClick={() => navigate(shop.route)}
                    className="hover:text-light-on-primary transition-colors text-left"
                  >
                    {shop.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4 flex flex-col gap-gutter-sm">
            <h3 className="font-label text-label-lg text-light-on-primary">Contact &amp; Hours</h3>
            <div className="flex flex-col gap-gutter-sm font-body text-body-sm text-light-secondary-container">
              <p className="flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: '18px' }}
                  aria-hidden="true"
                >
                  location_on
                </span>
                <span>142 Katipunan Ave, Quezon City, Metro Manila</span>
              </p>
              <p className="flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: '18px' }}
                  aria-hidden="true"
                >
                  call
                </span>
                <span className="tabular-nums">+63 2 8555 0194</span>
              </p>
              <p className="flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: '18px' }}
                  aria-hidden="true"
                >
                  mail
                </span>
                <span>hello@printhub.ph</span>
              </p>
              <p className="flex items-center gap-gutter-sm pt-1">
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: '18px' }}
                  aria-hidden="true"
                >
                  schedule
                </span>
                <span>Mon–Sat: 7:30 AM – 8:00 PM · Sun: 9:00 AM – 5:00 PM</span>
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-light-primary-container mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-gutter-sm font-body text-body-sm text-light-secondary-container">
          <p>© 2026 Campus Print. All prices in Philippine Peso (₱).</p>
          <div className="flex flex-wrap items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => navigate('customer')}
              className="hover:text-light-on-primary transition-colors"
            >
              Customer Portal
            </button>
            <button
              type="button"
              onClick={() => navigate('staff')}
              className="hover:text-light-on-primary transition-colors"
            >
              Staff Portal
            </button>
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="hover:text-light-on-primary transition-colors"
            >
              Super Admin
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
