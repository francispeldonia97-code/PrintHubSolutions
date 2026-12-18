import React, { useState } from 'react';
import { formatPeso } from '../data/catalog';
import { useApp } from '../context/AppContext';
import { ShopPhoto } from '../components/ShopPhoto';
import { uploadPrintFile } from '../lib/uploads';

export const StickerTarpaulinPage: React.FC = () => {
  const { navigate, submitQuoteRequest, userProfile, addToCart } = useApp();

  const [artworkMode, setArtworkMode] = useState<'upload' | 'layout'>('upload');
  const [artworkName, setArtworkName] = useState('');
  const [artworkAsset, setArtworkAsset] = useState<{ publicId: string; resourceType: 'image' | 'raw'; originalFilename: string; format?: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [layoutNotes, setLayoutNotes] = useState('');
  const [productType, setProductType] = useState<'tarpaulin' | 'sticker'>('tarpaulin');
  const [width, setWidth] = useState<number>(4);
  const [height, setHeight] = useState<number>(3);
  const [qty, setQty] = useState<number>(2);
  const [submitting, setSubmitting] = useState(false);
  const [submittedQuoteId, setSubmittedQuoteId] = useState<string | null>(null);

  const unit: 'ft' | 'in' = productType === 'sticker' ? 'in' : 'ft';
  const safeW = Math.max(1, width || 1);
  const safeH = Math.max(1, height || 1);
  const safeQty = Math.max(1, qty || 1);

  const baseEstimate =
    productType === 'sticker'
      ? safeQty * Math.max(45, safeW * safeH * 4)
      : safeQty * (safeW * safeH * 18);
  const layoutFee = artworkMode === 'layout' ? 150 : 0;
  const total = baseEstimate + layoutFee;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const uploaded = await uploadPrintFile(file);
      setArtworkName(file.name);
      setArtworkAsset({ publicId: uploaded.publicId, resourceType: uploaded.resourceType, originalFilename: uploaded.originalFilename, format: uploaded.format });
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading) { setUploadError('Please wait for the upload to finish.'); return; }
    if (artworkMode === 'upload' && !artworkAsset) { setUploadError('Please upload your artwork before submitting.'); return; }
    setSubmitting(true);
    try {
      const id = await submitQuoteRequest({
        customerName: userProfile.displayName,
        productType,
        artworkMode,
        artworkName,
        artworkPublicId: artworkAsset?.publicId || '',
        layoutNotes,
        width: safeW,
        height: safeH,
        unit,
        quantity: safeQty,
        estimatedTotal: total,
      });
      setSubmittedQuoteId(id);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddGuideToCart = () => {
    addToCart({
      shop: 'Sticker & Tarpaulin',
      title: 'Sticker & Tarpaulin',
      details: `${productType === 'sticker' ? 'Die-Cut Stickers' : 'Tarpaulin Banner'} · ${safeW} × ${safeH} ${unit} × ${safeQty}`,
      quantity: 1,
      unitPrice: total,
    });
    navigate('checkout');
  };

  return (
    <main id="top" className="flex-1 bg-light-surface-container-low">
      {/* Shop Banner (Pink Accent) */}
      <section className="bg-light-surface border-b border-light-outline-variant">
        <div className="h-2 w-full bg-accent-pink" />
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
                  className="inline-flex items-center px-3 py-1 rounded-full bg-accent-pink-container text-on-accent-pink-container font-label text-label-sm"
                >
                  Stickers &amp; Tarpaulin
                </span>
              </div>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary text-balance">
                Sticker &amp; Tarpaulin Order
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-prose text-pretty">
                Upload print-ready artwork or request a custom school event layout, set your
                dimensions, and request a quotation.
              </p>
            </div>

            <div className="inline-flex items-center gap-gutter-sm px-4 py-3 rounded-lg bg-accent-pink-container text-on-accent-pink-container self-start md:self-center">
              <span className="material-symbols-outlined" aria-hidden="true">
                brush
              </span>
              <div className="flex flex-col">
                <span className="font-label text-label-md">Free basic layout check</span>
                <span className="font-body text-body-sm">
                  Weatherproof vinyl &amp; 10oz tarpaulin
                </span>
              </div>
            </div>
          </div>

          <ShopPhoto slot="stickers" />
        </div>
      </section>

      {/* Order Form + Quotation Summary */}
      <section className="py-8 md:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 lg:grid-cols-12 items-start gap-gutter-xl"
          >
            {/* Left Column: Custom Specs */}
            <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
              {/* 1. Artwork Upload or Layout Request */}
              <section className="rounded-xl bg-light-surface border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-accent-pink-container text-on-accent-pink-container">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      design_services
                    </span>
                  </span>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    1. Artwork or layout request
                  </h2>
                </div>

                {/* Mode Switcher */}
                <div
                  className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md"
                  role="radiogroup"
                  aria-label="Artwork option"
                >
                  <label className="cursor-pointer">
                    <input
                      type="radio"
                      name="artwork_mode"
                      value="upload"
                      checked={artworkMode === 'upload'}
                      onChange={() => setArtworkMode('upload')}
                      className="sr-only"
                    />
                    <span
                      className={`flex items-center gap-gutter-sm p-gutter-md rounded-lg border transition-colors duration-state-change ${
                        artworkMode === 'upload'
                          ? 'border-accent-pink bg-accent-pink-container'
                          : 'border-light-outline-variant bg-light-surface'
                      }`}
                    >
                      <span
                        className="material-symbols-outlined text-on-accent-pink-container"
                        aria-hidden="true"
                      >
                        upload_file
                      </span>
                      <span className="flex flex-col">
                        <span className="font-label text-label-lg text-light-on-surface">
                          Upload artwork
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          I have a print-ready file
                        </span>
                      </span>
                    </span>
                  </label>
                  <label className="cursor-pointer">
                    <input
                      type="radio"
                      name="artwork_mode"
                      value="layout"
                      checked={artworkMode === 'layout'}
                      onChange={() => setArtworkMode('layout')}
                      className="sr-only"
                    />
                    <span
                      className={`flex items-center gap-gutter-sm p-gutter-md rounded-lg border transition-colors duration-state-change ${
                        artworkMode === 'layout'
                          ? 'border-accent-pink bg-accent-pink-container'
                          : 'border-light-outline-variant bg-light-surface'
                      }`}
                    >
                      <span
                        className="material-symbols-outlined text-on-accent-pink-container"
                        aria-hidden="true"
                      >
                        edit_note
                      </span>
                      <span className="flex flex-col">
                        <span className="font-label text-label-lg text-light-on-surface">
                          Request layout
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Have our team design it
                        </span>
                      </span>
                    </span>
                  </label>
                </div>

                {artworkMode === 'upload' ? (
                  <div className="flex flex-col gap-gutter-md">
                    <label
                      htmlFor="artwork-file-input"
                      className="flex flex-col items-center justify-center gap-gutter-sm rounded-lg border-2 border-dashed border-light-outline-variant bg-light-surface-container-low px-gutter-lg py-8 text-center cursor-pointer hover:border-accent-pink hover:bg-accent-pink-container transition-colors duration-state-change"
                    >
                      <span
                        className="material-symbols-outlined text-on-accent-pink-container"
                        style={{ fontSize: '36px' }}
                        aria-hidden="true"
                      >
                        cloud_upload
                      </span>
                      <span className="font-title text-title-md text-light-on-surface">
                        Drop your artwork file here or browse
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        PNG, PDF, AI, or high-res JPG
                      </span>
                      <input
                        id="artwork-file-input"
                        type="file"
                        accept=".png,.jpg,.jpeg,.pdf"
                        onChange={handleFileChange}
                        className="sr-only"
                      />
                    </label>

                    <div className="flex items-center gap-gutter-md p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant">
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-accent-pink-container text-on-accent-pink-container shrink-0">
                        <span className="material-symbols-outlined" aria-hidden="true">
                          image
                        </span>
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-lg text-light-on-surface truncate">
                          {artworkName || 'No artwork uploaded'}{uploading ? ' · Uploading...' : ''}{uploadError && <span className="text-light-error text-xs">{uploadError}</span>}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Ready for pre-flight check
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-gutter-sm">
                    <label
                      htmlFor="layout-notes"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Describe your layout
                    </label>
                    <textarea
                      id="layout-notes"
                      rows={4}
                      value={layoutNotes}
                      onChange={(e) => setLayoutNotes(e.target.value)}
                      placeholder="Example: School Intramurals tarpaulin with our school logo, event title, date, and blue & yellow colors."
                      className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                    />
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Simple text &amp; logo layouts start at ₱150.00. We send a proof before
                      printing.
                    </span>
                  </div>
                )}
              </section>

              {/* 2. Dimensions & Quantity */}
              <section className="rounded-xl bg-light-surface border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
                <div className="flex items-center gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-accent-pink-container text-on-accent-pink-container">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      straighten
                    </span>
                  </span>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    2. Size &amp; quantity
                  </h2>
                </div>

                {/* Product Type */}
                <div className="flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Product type
                  </span>
                  <div
                    className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md"
                    role="radiogroup"
                    aria-label="Product type"
                  >
                    <label className="cursor-pointer">
                      <input
                        type="radio"
                        name="product_type"
                        value="tarpaulin"
                        checked={productType === 'tarpaulin'}
                        onChange={() => setProductType('tarpaulin')}
                        className="sr-only"
                      />
                      <span
                        className={`flex flex-col gap-gutter-xs p-gutter-md rounded-lg border transition-colors duration-state-change ${
                          productType === 'tarpaulin'
                            ? 'border-accent-pink bg-accent-pink-container'
                            : 'border-light-outline-variant bg-light-surface'
                        }`}
                      >
                        <span className="font-label text-label-lg text-light-on-surface">
                          Tarpaulin Banner
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                          Measured in feet (₱18.00 / sq ft)
                        </span>
                      </span>
                    </label>
                    <label className="cursor-pointer">
                      <input
                        type="radio"
                        name="product_type"
                        value="sticker"
                        checked={productType === 'sticker'}
                        onChange={() => setProductType('sticker')}
                        className="sr-only"
                      />
                      <span
                        className={`flex flex-col gap-gutter-xs p-gutter-md rounded-lg border transition-colors duration-state-change ${
                          productType === 'sticker'
                            ? 'border-accent-pink bg-accent-pink-container'
                            : 'border-light-outline-variant bg-light-surface'
                        }`}
                      >
                        <span className="font-label text-label-lg text-light-on-surface">
                          Die-Cut Vinyl Stickers
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                          Measured in inches (from ₱45.00 / sheet)
                        </span>
                      </span>
                    </label>
                  </div>
                </div>

                {/* Width and Height */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="dim-width"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Width ({unit})
                    </label>
                    <input
                      id="dim-width"
                      type="number"
                      min={1}
                      max={500}
                      step={0.5}
                      value={width}
                      onChange={(e) => setWidth(Math.max(1, parseFloat(e.target.value || '1')))}
                      className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-2.5 font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-light-primary"
                    />
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="dim-height"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Height ({unit})
                    </label>
                    <input
                      id="dim-height"
                      type="number"
                      min={1}
                      max={500}
                      step={0.5}
                      value={height}
                      onChange={(e) => setHeight(Math.max(1, parseFloat(e.target.value || '1')))}
                      className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-2.5 font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-light-primary"
                    />
                  </div>
                </div>

                {/* Quantity */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md pt-2 border-t border-light-outline-variant">
                  <div className="flex flex-col">
                    <label
                      htmlFor="sticker-qty-input"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Quantity
                    </label>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Number of banners or sticker sheets
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-gutter-sm self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-light-outline-variant bg-light-surface text-light-primary hover:bg-light-surface-container-low transition-colors"
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        remove
                      </span>
                    </button>
                    <input
                      id="sticker-qty-input"
                      type="number"
                      min={1}
                      max={500}
                      value={qty}
                      onChange={(e) =>
                        setQty(Math.min(500, Math.max(1, parseInt(e.target.value || '1', 10))))
                      }
                      className="w-20 text-center rounded-md border border-light-outline-variant bg-light-surface py-2 font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-light-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(500, q + 1))}
                      aria-label="Increase quantity"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-light-outline-variant bg-light-surface text-light-primary hover:bg-light-surface-container-low transition-colors"
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        add
                      </span>
                    </button>
                  </div>
                </div>
              </section>
            </div>

            {/* Right Column: Quotation Request Summary */}
            <aside className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="rounded-xl bg-light-surface border border-light-outline-variant overflow-hidden">
                <div className="h-1.5 w-full bg-accent-pink" />
                <div className="p-gutter-lg flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <h2 className="font-title text-title-lg text-light-primary">
                      Quotation summary
                    </h2>
                    <span className="font-label text-label-sm px-2.5 py-1 rounded-full bg-accent-pink-container text-on-accent-pink-container">
                      Custom print
                    </span>
                  </div>

                  <div className="flex flex-col gap-gutter-sm py-gutter-md border-y border-light-outline-variant">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {productType === 'sticker' ? 'Die-Cut Stickers' : 'Tarpaulin Banner'} ·{' '}
                        {safeW} × {safeH} {unit}
                      </span>
                      <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                        Qty: {safeQty}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {artworkMode === 'layout'
                          ? 'Artwork: Layout request'
                          : 'Artwork: Print-ready file'}
                      </span>
                      <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                        {formatPeso(layoutFee)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex flex-col">
                      <span className="font-title text-title-md text-light-on-surface">
                        Estimated guide price
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        Final quote confirmed within 1 hour
                      </span>
                    </div>
                    <span className="font-headline text-headline-md text-light-primary tabular-nums">
                      {formatPeso(total)}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-gutter-sm w-full px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change"
                  >
                    <span>{submitting ? 'Sending request...' : 'Request quotation'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAddGuideToCart}
                    className="inline-flex items-center justify-center gap-gutter-sm w-full px-gutter-lg py-2.5 rounded-full bg-light-surface border border-light-outline-variant text-light-primary font-label text-label-md hover:bg-light-surface-container-low transition-colors"
                  >
                    <span>Add estimated job to cart</span>
                  </button>

                  {submittedQuoteId && (
                    <div
                      role="status"
                      className="flex items-center gap-gutter-sm p-gutter-md rounded-lg bg-accent-pink-container text-on-accent-pink-container"
                    >
                      <span
                        className="material-symbols-outlined"
                        style={{ fontSize: '20px' }}
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                      <span className="font-body text-body-sm">
                        Quotation request <span className="font-mono">{submittedQuoteId}</span>{' '}
                        sent. We will message you shortly.
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </form>
        </div>
      </section>
    </main>
  );
};
