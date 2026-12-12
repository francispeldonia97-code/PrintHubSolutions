import React from 'react';
import { SHOPS, PHOTOS } from '../data/catalog';
import { useApp } from '../context/AppContext';
import { ImageWithFallback } from '../components/ImageWithFallback';

const HOW_IT_WORKS_STEPS = [
  {
    icon: 'upload_file',
    title: 'Order',
    description:
      'Pick a shop, upload your files or photos, or add school supplies to your cart.',
  },
  {
    icon: 'payments',
    title: 'Pay',
    description:
      'Checkout in Philippine Peso (₱) via GCash, Maya, card, or cash on pickup.',
  },
  {
    icon: 'print',
    title: 'We prepare',
    description:
      'We print, cut, bind, and pack your items—and notify you as soon as they are ready.',
  },
  {
    icon: 'local_shipping',
    title: 'Pick up or delivery',
    description:
      'Claim at our counter with your order code or book same-day courier delivery.',
  },
];

export const HomePage: React.FC = () => {
  const { navigate } = useApp();

  const scrollToShops = () => {
    const el = document.getElementById('shops');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <main id="top" className="flex-1">
      {/* Hero Section */}
      <section className="bg-light-surface py-12 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-gutter-xl">
            <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <span className="inline-flex items-center gap-gutter-sm px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                  <span
                    className="material-symbols-outlined text-light-primary"
                    style={{ fontSize: '16px' }}
                    aria-hidden="true"
                  >
                    school
                  </span>
                  <span>Built for Philippine students &amp; teachers</span>
                </span>
              </div>

              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-primary text-balance">
                Print it, stick it, pack it. All in one place.
              </h1>

              <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
                Order photo prints, school supplies, custom stickers, tarpaulins, and bound
                documents across four specialized shops—with transparent ₱ pricing and fast
                pickup or delivery.
              </p>

              <div className="flex flex-wrap items-center gap-gutter-md pt-1">
                <button
                  type="button"
                  onClick={scrollToShops}
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change"
                >
                  <span>Start an order</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('track')}
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-surface border border-light-outline-variant text-light-primary font-label text-label-lg hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change"
                >
                  <span>Track order</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low">
                <ImageWithFallback
                  src={PHOTOS.hero.src}
                  fallbackSrc={PHOTOS.hero.fallbackSrc}
                  alt={PHOTOS.hero.alt}
                  label={PHOTOS.hero.label}
                  icon={PHOTOS.hero.icon}
                  priority
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Four Shops Section */}
      <section
        id="shops"
        className="bg-light-surface-container-low py-12 md:py-20 border-y border-light-outline-variant"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-gutter-xl">
          <div className="flex flex-col gap-gutter-sm max-w-2xl">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary text-balance">
              Four shops, one simple checkout
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              Pick the shop you need today. Every storefront shares the same easy ordering flow and
              cart.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 items-stretch gap-gutter-lg">
            {SHOPS.map((shop) => (
              <article
                key={shop.id}
                id={shop.id}
                className="h-full rounded-xl bg-light-surface border border-light-outline-variant overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow duration-surface-enter ease-surface-enter"
              >
                <div>
                  <div className={`h-1.5 w-full ${shop.accentBarClass}`} />
                  <ImageWithFallback
                    src={shop.image}
                    fallbackSrc={shop.imageFallback}
                    alt={shop.imageAlt}
                    label={shop.name}
                    icon={shop.imageIcon}
                    className="w-full h-44 object-cover"
                  />
                  <div className="p-gutter-lg flex flex-col gap-gutter-sm">
                    <span
                      role="status"
                      className={`inline-flex items-center self-start px-3 py-1 rounded-full font-label text-label-sm ${shop.badgeContainerClass}`}
                    >
                      <span>{shop.badgeLabel}</span>
                    </span>
                    <h3 className="font-title text-title-md text-light-on-surface">{shop.name}</h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                      {shop.description}
                    </p>
                    <p className="font-label text-label-md text-light-primary tabular-nums pt-1">
                      {shop.priceFrom}
                    </p>
                  </div>
                </div>
                <footer className="px-gutter-lg pb-gutter-lg">
                  <button
                    type="button"
                    onClick={() => navigate(shop.route)}
                    className="inline-flex items-center justify-center gap-gutter-sm w-full px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change"
                  >
                    <span>Order now</span>
                  </button>
                </footer>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="bg-light-surface py-12 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-gutter-xl">
          <div className="flex flex-col gap-gutter-sm max-w-2xl">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary text-balance">
              How it works
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              From uploading your files to receiving your order—four straightforward steps.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 items-stretch gap-gutter-lg">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <article
                key={step.title}
                className="h-full rounded-lg bg-light-surface border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
              >
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-md bg-light-secondary-container text-light-primary">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {step.icon}
                  </span>
                </div>
                <header className="flex flex-col gap-gutter-xs">
                  <h3 className="font-title text-title-md text-light-on-surface">{step.title}</h3>
                </header>
                <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                  {step.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};
