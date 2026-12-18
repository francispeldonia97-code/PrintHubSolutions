import React, { useState } from 'react';
import { PHOTOS, formatPeso } from '../data/catalog';
import { useApp } from '../context/AppContext';
import { ShopPhoto } from '../components/ShopPhoto';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { uploadPrintFile } from '../lib/uploads';

type PrintSize = '3R' | '4R' | '5R' | 'ID';
type PaperType = 'Glossy' | 'Matte' | 'Satin Silk';

const PRINT_SIZES: {
  value: PrintSize;
  title: string;
  sub: string;
  price: number;
  label: string;
}[] = [
  { value: '3R', title: '3R Wallet / Album', sub: '3.5" × 5"', price: 8, label: '3R Wallet' },
  { value: '4R', title: '4R Standard', sub: '4" × 6"', price: 12, label: '4R Standard' },
  { value: '5R', title: '5R Portrait', sub: '5" × 7"', price: 25, label: '5R Portrait' },
  { value: 'ID', title: 'ID Package', sub: '4 pcs 2×2 + 4 pcs 1×1', price: 60, label: 'ID Package' },
];

const PAPER_TYPES: {
  value: PaperType;
  sub: string;
  surcharge: number;
}[] = [
  { value: 'Glossy', sub: 'Vibrant shine · +₱0.00', surcharge: 0 },
  { value: 'Matte', sub: 'Glare-free · +₱0.00', surcharge: 0 },
  { value: 'Satin Silk', sub: 'Textured · +₱3.00/pc', surcharge: 3 },
];

export const SnapPrintPage: React.FC = () => {
  const { navigate, addToCart } = useApp();

  const [batchName, setBatchName] = useState('');
  const [batchAssets, setBatchAssets] = useState<Array<{ publicId: string; resourceType: 'image' | 'raw'; originalFilename: string; format?: string }>>([]);
  const [batchMeta, setBatchMeta] = useState('No photos selected');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [printSize, setPrintSize] = useState<PrintSize>('4R');
  const [paperType, setPaperType] = useState<PaperType>('Glossy');
  const [qty, setQty] = useState<number>(10);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const safeQty = Math.max(1, qty || 1);
  const sizeObj = PRINT_SIZES.find((s) => s.value === printSize) || PRINT_SIZES[1];
  const paperObj = PAPER_TYPES.find((p) => p.value === paperType) || PAPER_TYPES[0];

  const baseTotal = safeQty * sizeObj.price;
  const surchargeTotal = safeQty * paperObj.surcharge;
  const total = baseTotal + surchargeTotal;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setUploadError('');
    setBatchAssets([]);
    try {
      const uploaded = await Promise.all(files.map(uploadPrintFile));
      setBatchName(files.length === 1 ? files[0].name : `${files.length} photos selected`);
      setBatchAssets(uploaded.map((file) => ({ publicId: file.publicId, resourceType: file.resourceType, originalFilename: file.originalFilename, format: file.format })));
      setBatchMeta(`${files.length} file(s) uploaded securely`);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Upload failed.');
      setBatchMeta('Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading) { setUploadError('Please wait for the upload to finish.'); return; }
    if (!batchAssets.length) { setUploadError('Please upload at least one photo before adding it to the cart.'); return; }
    addToCart({
      shop: 'SnapPrintPH',
      title: 'SnapPrintPH',
      details: `${sizeObj.label} (${paperType}) × ${safeQty} ${safeQty === 1 ? 'print' : 'prints'} · ${batchName}`,
      quantity: 1,
      unitPrice: total,
      fileAssets: batchAssets,
    });
    setAddedFeedback(true);
  };

  return (
    <main id="top" className="flex-1 bg-light-surface-container-low">
      {/* Shop Banner (Orange Accent) */}
      <section className="bg-light-surface border-b border-light-outline-variant">
        <div className="h-2 w-full bg-accent-orange" />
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
                  className="inline-flex items-center px-3 py-1 rounded-full bg-accent-orange-container text-on-accent-orange-container font-label text-label-sm"
                >
                  Photo Printing
                </span>
              </div>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary text-balance">
                SnapPrintPH Photo Order
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-prose text-pretty">
                Upload your favorite photos or ID shots and pick your print size, paper finish, and
                quantity.
              </p>
            </div>

            <div className="inline-flex items-center gap-gutter-sm px-4 py-3 rounded-lg bg-accent-orange-container text-on-accent-orange-container self-start md:self-center">
              <span className="material-symbols-outlined" aria-hidden="true">
                photo_library
              </span>
              <div className="flex flex-col">
                <span className="font-label text-label-md">True-color lab prints</span>
                <span className="font-body text-body-sm">
                  Smudge-proof ink on 260gsm photo paper
                </span>
              </div>
            </div>
          </div>

          <ShopPhoto slot="snapprint" />
        </div>
      </section>

      {/* Order Form + Summary */}
      <section className="py-8 md:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 lg:grid-cols-12 items-start gap-gutter-xl"
          >
            {/* Left Column: Photo Configuration */}
            <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
              {/* 1. Photo Upload */}
              <section className="rounded-xl bg-light-surface border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-accent-orange-container text-on-accent-orange-container">
                      <span className="material-symbols-outlined" aria-hidden="true">
                        add_photo_alternate
                      </span>
                    </span>
                    <h2 className="font-title text-title-lg text-light-on-surface">
                      1. Upload your photos
                    </h2>
                  </div>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    JPG, PNG up to 4 MB each
                  </span>
                </div>

                <label
                  htmlFor="photo-file-input"
                  className="flex flex-col items-center justify-center gap-gutter-sm rounded-lg border-2 border-dashed border-light-outline-variant bg-light-surface-container-low px-gutter-lg py-8 text-center cursor-pointer hover:border-accent-orange hover:bg-accent-orange-container transition-colors duration-state-change"
                >
                  <span
                    className="material-symbols-outlined text-on-accent-orange-container"
                    style={{ fontSize: '36px' }}
                    aria-hidden="true"
                  >
                    cloud_upload
                  </span>
                  <span className="font-title text-title-md text-light-on-surface">
                    Select photos from your phone or laptop
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Upload one or multiple images in a single batch.
                  </span>
                  <input
                    id="photo-file-input"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant">
                  <div className="flex items-center gap-gutter-md min-w-0">
                    <ImageWithFallback
                      src={PHOTOS.snapprint.src}
                      fallbackSrc={PHOTOS.snapprint.fallbackSrc}
                      icon="photo_camera"
                      iconSize={20}
                      alt="Selected photo batch preview"
                      className="w-12 h-12 rounded-md object-cover border border-light-outline-variant shrink-0"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-label-lg text-light-on-surface truncate">
                        {batchName}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {uploading ? 'Uploading file(s)...' : batchMeta}{uploadError && <span className="text-light-error text-xs">{uploadError}</span>}
                      </span>
                    </div>
                  </div>
                  <span className="font-label text-label-sm px-2.5 py-1 rounded-full bg-accent-orange-container text-on-accent-orange-container self-start sm:self-center shrink-0">
                    300 DPI verified
                  </span>
                </div>
              </section>

              {/* 2. Print Size & Paper Type */}
              <section className="rounded-xl bg-light-surface border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
                <div className="flex items-center gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-accent-orange-container text-on-accent-orange-container">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      aspect_ratio
                    </span>
                  </span>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    2. Print size &amp; paper
                  </h2>
                </div>

                {/* Print Size */}
                <div className="flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-lg text-light-on-surface">Print size</span>
                  <div
                    className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md"
                    role="radiogroup"
                    aria-label="Print size"
                  >
                    {PRINT_SIZES.map((opt) => {
                      const active = printSize === opt.value;
                      return (
                        <label key={opt.value} className="cursor-pointer">
                          <input
                            type="radio"
                            name="print_size"
                            value={opt.value}
                            checked={active}
                            onChange={() => setPrintSize(opt.value)}
                            className="sr-only"
                          />
                          <span
                            className={`flex items-center justify-between gap-gutter-sm p-gutter-md rounded-lg border transition-colors duration-state-change ${
                              active
                                ? 'border-accent-orange bg-accent-orange-container'
                                : 'border-light-outline-variant bg-light-surface'
                            }`}
                          >
                            <span className="flex flex-col">
                              <span className="font-label text-label-lg text-light-on-surface">
                                {opt.title}
                              </span>
                              <span className="font-body text-body-sm text-light-on-surface-variant">
                                {opt.sub}
                              </span>
                            </span>
                            <span className="font-label text-label-md text-light-primary tabular-nums">
                              {formatPeso(opt.price)}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Paper Type */}
                <div className="flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-lg text-light-on-surface">Paper type</span>
                  <div
                    className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md"
                    role="radiogroup"
                    aria-label="Paper type"
                  >
                    {PAPER_TYPES.map((opt) => {
                      const active = paperType === opt.value;
                      return (
                        <label key={opt.value} className="cursor-pointer">
                          <input
                            type="radio"
                            name="paper_type"
                            value={opt.value}
                            checked={active}
                            onChange={() => setPaperType(opt.value)}
                            className="sr-only"
                          />
                          <span
                            className={`flex flex-col gap-gutter-xs p-gutter-md rounded-lg border transition-colors duration-state-change ${
                              active
                                ? 'border-accent-orange bg-accent-orange-container'
                                : 'border-light-outline-variant bg-light-surface'
                            }`}
                          >
                            <span className="font-label text-label-lg text-light-on-surface">
                              {opt.value}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant">
                              {opt.sub}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Quantity */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md pt-2 border-t border-light-outline-variant">
                  <div className="flex flex-col">
                    <label
                      htmlFor="photo-qty-input"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Quantity
                    </label>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Total prints in this order
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-gutter-sm self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease photo quantity"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-light-outline-variant bg-light-surface text-light-primary hover:bg-light-surface-container-low transition-colors"
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        remove
                      </span>
                    </button>
                    <input
                      id="photo-qty-input"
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
                      aria-label="Increase photo quantity"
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

            {/* Right Column: Order Summary */}
            <aside className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="rounded-xl bg-light-surface border border-light-outline-variant overflow-hidden">
                <div className="h-1.5 w-full bg-accent-orange" />
                <div className="p-gutter-lg flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <h2 className="font-title text-title-lg text-light-primary">Order summary</h2>
                    <span className="font-label text-label-sm px-2.5 py-1 rounded-full bg-accent-orange-container text-on-accent-orange-container">
                      SnapPrintPH
                    </span>
                  </div>

                  <div className="flex flex-col gap-gutter-sm py-gutter-md border-y border-light-outline-variant">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {sizeObj.label} × {safeQty} {safeQty === 1 ? 'print' : 'prints'}
                      </span>
                      <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                        {formatPeso(baseTotal)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        Paper: {paperType}
                      </span>
                      <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                        {formatPeso(surchargeTotal)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex flex-col">
                      <span className="font-title text-title-md text-light-on-surface">
                        Estimated total
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        Ready for pickup or delivery
                      </span>
                    </div>
                    <span className="font-headline text-headline-md text-light-primary tabular-nums">
                      {formatPeso(total)}
                    </span>
                  </div>

                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-gutter-sm w-full px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change"
                  >
                    <span>Add to cart</span>
                  </button>

                  {addedFeedback && (
                    <div
                      role="status"
                      className="flex items-center justify-between gap-gutter-sm p-gutter-md rounded-lg bg-accent-orange-container text-on-accent-orange-container"
                    >
                      <div className="flex items-center gap-gutter-sm">
                        <span
                          className="material-symbols-outlined"
                          style={{ fontSize: '20px' }}
                          aria-hidden="true"
                        >
                          check_circle
                        </span>
                        <span className="font-body text-body-sm">
                          Added photo prints to your Campus Print cart.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('checkout')}
                        className="font-label text-label-sm underline shrink-0"
                      >
                        Checkout
                      </button>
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
