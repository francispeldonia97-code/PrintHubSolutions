import React, { useEffect, useRef, useState } from 'react';
import { AppRoute, SHOPS } from '../data/catalog';
import { useApp } from '../context/AppContext';
import { ThemeToggle } from './ThemeToggle';

export const Header: React.FC = () => {
  const {
    route,
    navigate,
    cartCount,
    setCartDrawerOpen,
    sessionUser,
    userProfile,
  } = useApp();

  const [shopsOpen, setShopsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const shopsRef = useRef<HTMLDivElement | null>(null);
  const accountRef = useRef<HTMLDivElement | null>(null);

  const role = sessionUser ? userProfile.role : undefined;
  const isStaff = role === 'staff' || role === 'admin';
  const isAdmin = role === 'admin';

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (shopsRef.current && !shopsRef.current.contains(target)) {
        setShopsOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShopsOpen(false);
        setAccountOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const isShopActive =
    route === 'snapprint' ||
    route === 'schoolmate' ||
    route === 'stickers' ||
    route === 'documents';

  const handleShopSelect = (nextRoute: AppRoute) => {
    setShopsOpen(false);
    setMobileMenuOpen(false);
    navigate(nextRoute);
  };

  const goFromAccount = (nextRoute: AppRoute) => {
    setAccountOpen(false);
    navigate(nextRoute);
  };

  const goFromMobile = (nextRoute: AppRoute) => {
    setMobileMenuOpen(false);
    navigate(nextRoute);
  };

  const buttonLabel = sessionUser
    ? userProfile.displayName.split(' ')[0]
    : route === 'customer'
      ? userProfile.displayName
      : 'Login';

  const menuItemClass =
    'w-full flex items-center gap-gutter-sm px-3 py-2.5 rounded-md text-left font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low transition-colors';

  const mobileItemClass =
    'px-3 py-2 rounded-md text-left font-label text-label-md text-light-on-surface-variant hover:bg-light-surface-container-low';

  return (
    <header className="sticky top-0 z-30 bg-light-surface border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20 gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-gutter-sm shrink-0 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary rounded-md"
          >
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-primary text-light-on-primary">
              <span className="material-symbols-outlined" aria-hidden="true">
                print
              </span>
            </span>
            <span className="flex flex-col">
              <span className="font-title text-title-md text-light-primary leading-tight whitespace-nowrap">
                Campus Print
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant leading-none whitespace-nowrap">
                Solutions
              </span>
            </span>
          </button>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-gutter-lg">
            <div className="relative" ref={shopsRef}>
              <button
                type="button"
                aria-expanded={shopsOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setShopsOpen((prev) => !prev);
                  setAccountOpen(false);
                }}
                className={`inline-flex items-center gap-gutter-xs px-3 py-2 rounded-md font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary ${
                  isShopActive
                    ? 'text-light-primary bg-light-surface-container-low hover:bg-light-surface-container'
                    : 'text-light-on-surface hover:bg-light-surface-container-low'
                }`}
              >
                <span>Shops</span>
                <span
                  className={`material-symbols-outlined ${
                    isShopActive ? 'text-light-primary' : 'text-light-on-surface-variant'
                  }`}
                  aria-hidden="true"
                >
                  expand_more
                </span>
              </button>

              {shopsOpen && (
                <div className="absolute left-0 mt-2 w-72 rounded-lg bg-light-surface border border-light-outline-variant shadow-lg p-2 z-40">
                  {SHOPS.map((shop) => {
                    const active = route === shop.route;
                    return (
                      <button
                        key={shop.id}
                        type="button"
                        onClick={() => handleShopSelect(shop.route)}
                        className={`w-full flex items-center gap-gutter-sm p-3 rounded-md text-left transition-colors duration-state-change ${
                          active
                            ? shop.badgeContainerClass
                            : 'hover:bg-light-surface-container-low'
                        }`}
                      >
                        <span className={`w-3 h-3 rounded-full shrink-0 ${shop.dotClass}`} />
                        <span className="flex flex-col">
                          <span
                            className={`font-label text-label-lg ${
                              active ? '' : 'text-light-on-surface'
                            }`}
                          >
                            {shop.name}
                          </span>
                          <span
                            className={`font-body text-body-sm ${
                              active ? '' : 'text-light-on-surface-variant'
                            }`}
                          >
                            {shop.dropdownSubtitle}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate('track')}
              className={`px-3 py-2 rounded-md font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ${
                route === 'track'
                  ? 'text-light-primary bg-light-surface-container-low'
                  : 'text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              Track Order
            </button>

            <button
              type="button"
              onClick={() => navigate(route, { hashSection: 'contact' })}
              className="px-3 py-2 rounded-md font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap shrink-0 transition-colors duration-state-change"
            >
              Contact
            </button>
          </nav>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label={`Open shopping cart with ${cartCount} items`}
              className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-light-primary" aria-hidden="true">
                shopping_cart
              </span>
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm tabular-nums"
              >
                {cartCount}
              </span>
            </button>

            <div className="relative hidden sm:block" ref={accountRef}>
              <button
                type="button"
                aria-expanded={accountOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setAccountOpen((prev) => !prev);
                  setShopsOpen(false);
                }}
                className={`inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full border font-label text-label-lg whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change ${
                  route === 'auth' || route === 'customer'
                    ? 'bg-light-secondary-container border-light-primary text-light-primary'
                    : 'bg-light-surface border-light-outline-variant text-light-primary hover:bg-light-surface-container-low'
                }`}
              >
                <span>{buttonLabel}</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  expand_more
                </span>
              </button>

              {accountOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-lg bg-light-surface border border-light-outline-variant shadow-lg p-2 z-40">
                  <button type="button" onClick={() => goFromAccount('auth')} className={menuItemClass}>
                    <span className="material-symbols-outlined text-light-primary text-[18px]" aria-hidden="true">
                      login
                    </span>
                    <span>{sessionUser ? 'Account & Sign out' : 'Sign in / Register'}</span>
                  </button>
                  {sessionUser && (
                    <button type="button" onClick={() => goFromAccount('customer')} className={menuItemClass}>
                      <span className="material-symbols-outlined text-light-primary text-[18px]" aria-hidden="true">
                        person
                      </span>
                      <span>Customer Dashboard</span>
                    </button>
                  )}
                  {isStaff && (
                    <button type="button" onClick={() => goFromAccount('staff')} className={menuItemClass}>
                      <span className="material-symbols-outlined text-accent-teal text-[18px]" aria-hidden="true">
                        badge
                      </span>
                      <span>Staff Portal</span>
                    </button>
                  )}
                  {isAdmin && (
                    <button type="button" onClick={() => goFromAccount('admin')} className={menuItemClass}>
                      <span className="material-symbols-outlined text-accent-pink text-[18px]" aria-hidden="true">
                        admin_panel_settings
                      </span>
                      <span>Super Admin</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-low text-light-primary hover:bg-light-surface-container transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-light-outline-variant py-4 flex flex-col gap-gutter-sm">
            <div className="px-3 py-1 font-label text-label-sm text-light-on-surface-variant">
              Shops
            </div>
            {SHOPS.map((shop) => (
              <button
                key={shop.id}
                type="button"
                onClick={() => handleShopSelect(shop.route)}
                className="flex items-center gap-gutter-sm px-3 py-2 rounded-md text-left font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
              >
                <span className={`w-2.5 h-2.5 rounded-full ${shop.dotClass}`} />
                <span>{shop.name}</span>
              </button>
            ))}
            <div className="border-t border-light-outline-variant my-1" />
            <button
              type="button"
              onClick={() => goFromMobile('track')}
              className="px-3 py-2 rounded-md text-left font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => goFromMobile('checkout')}
              className="px-3 py-2 rounded-md text-left font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
            >
              Checkout ({cartCount})
            </button>
            <button
              type="button"
              onClick={() => goFromMobile('auth')}
              className="px-3 py-2 rounded-md text-left font-label text-label-lg text-light-primary hover:bg-light-surface-container-low"
            >
              {sessionUser ? 'Account' : 'Login / Register'}
            </button>
            {sessionUser && (
              <button type="button" onClick={() => goFromMobile('customer')} className={mobileItemClass}>
                Customer Dashboard
              </button>
            )}
            {isStaff && (
              <button type="button" onClick={() => goFromMobile('staff')} className={mobileItemClass}>
                Staff Portal
              </button>
            )}
            {isAdmin && (
              <button type="button" onClick={() => goFromMobile('admin')} className={mobileItemClass}>
                Super Admin
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};