import React, { useState } from 'react';
import { formatPeso } from '../data/catalog';
import { useApp } from '../context/AppContext';
import { ShopPhoto } from '../components/ShopPhoto';
import { uploadPrintFile } from '../lib/uploads';

type PaperSize = 'short' | 'a4' | 'long';
type ColorMode = 'bw' | 'color';

const PAPER_LABELS: Record<PaperSize, string> = {
  short: 'Short (Letter)',
  a4: 'A4 Standard',
  long: 'Long (Legal)',
};

export const DocumentPrintingPage: React.FC = () => {
  const { navigate, addToCart } = useApp();

  const [fileName, setFileName] = useState('');
  const [fileAsset, setFileAsset] = useState<{ publicId: string; resourceType: 'image' | 'raw'; originalFilename: string; format?: string } | null>(null);
  const [fileMeta, setFileMeta] = useState('No file selected');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [pages, setPages] = useState<number>(24);
  const [paperSize, setPaperSize] = useState<PaperSize>('a4');
  const [colorMode, setColorMode] = useState<ColorMode>('bw');
  const [copies, setCopies] = useState<number>(3);
  const [spiralBinding, setSpiralBinding] = useState<boolean>(true);
  const [lamination, setLamination] = useState<boolean>(false);
  const [addedFeedback, setAddedFeedback] = useState<boolean>(false);

  const safePages = Math.max(1, pages || 1);
  const safeCopies = Math.max(1, copies || 1);
  const totalPages = safePages * safeCopies;

  const baseRate = colorMode === 'color' ? 6 : 2;
  const sizeSurcharge = paperSize === 'long' ? 0.5 : 0;

  const printCost = totalPages * baseRate;
  const paperCost = totalPages * sizeSurcharge;

  let finishingUnit = 0;
  const finishingParts: string[] = [];
  if (spiralBinding) {
    finishingUnit += 45;
    finishingParts.push('Spiral binding');
  }
  if (lamination) {
    finishingUnit += 25;
    finishingParts.push('Lamination');
  }
  const finishingCost = safeCopies * finishingUnit;
  const totalEstimate = printCost + paperCost + finishingCost;

  const finishingLabel =
    finishingParts.length > 0
      ? `${finishingParts.join(' + ')} (${safeCopies} ${safeCopies === 1 ? 'copy' : 'copies'})`
      : 'No finishing selected';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError('');
    setFileAsset(null);
    try {
      const uploaded = await uploadPrintFile(file);
      setFileName(file.name);
      setFileAsset({ publicId: uploaded.publicId, resourceType: uploaded.resourceType, originalFilename: uploaded.originalFilename, format: uploaded.format });
      const sizeMb = Math.max(0.1, file.size / (1024 * 1024)).toFixed(1);
      setFileMeta(`${sizeMb} MB · Uploaded securely`);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Upload failed.');
      setFileMeta('Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading) { setUploadError('Please wait for the upload to finish.'); return; }
    if (!fileAsset) { setUploadError('Please upload your document before adding it to the cart.'); return; }
    const finishSuffix = finishingParts.length > 0 ? `, ${finishingParts.join(' & ')}` : '';
    addToCart({
      shop: 'Document Printing',
      title: 'Document Printing',
      details: `${fileName} · ${safePages}p × ${safeCopies} ${safeCopies === 1 ? 'copy' : 'copies'}, ${PAPER_LABELS[paperSize]}, ${colorMode === 'color' ? 'Color' : 'B&W'}${finishSuffix}`,
      quantity: 1,
      unitPrice: totalEstimate,
      fileAssets: [fileAsset],
    });
    setAddedFeedback(true);
  };

  return (
    <main id="top" className="flex-1 bg-light-surface-container-low">
      {/* Shop Banner (Teal Accent) */}
      <section className="bg-light-surface border-b border-light-outline-variant">
        <div className="h-2 w-full bg-accent-teal" />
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
                  className="inline-flex items-center px-3 py-1 rounded-full bg-accent-teal-container text-on-accent-teal-container font-label text-label-sm"
                >
                  Document Printing
                </span>
              </div>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary text-balance">
                Document Printing Order
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-prose text-pretty">
                Upload your PDF or Word files for fast, crisp A4, Short, or Long printing—with
                optional spiral binding and lamination.
              </p>
            </div>

            <div className="inline-flex items-center gap-gutter-sm px-4 py-3 rounded-lg bg-accent-teal-container text-on-accent-teal-container self-start md:self-center">
              <span className="material-symbols-outlined" aria-hidden="true">
                schedule
              </span>
              <div className="flex flex-col">
                <span className="font-label text-label-md">Same-day pickup</span>
                <span className="font-body text-body-sm">
                  Ready in 30–60 mins for orders before 5:00 PM
                </span>
              </div>
            </div>
          </div>

          <ShopPhoto slot="documents" />
        </div>
      </section>

      {/* Order Form + Live Price Estimate Panel */}
      <section className="py-8 md:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 lg:grid-cols-12 items-start gap-gutter-xl"
          >
            {/* Left Column: Print Configuration */}
            <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
              {/* 1. File Upload Card */}
              <section className="rounded-xl bg-light-surface border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-accent-teal-container text-on-accent-teal-container">
                      <span className="material-symbols-outlined" aria-hidden="true">
                        upload_file
                      </span>
                    </span>
                    <h2 className="font-title text-title-lg text-light-on-surface">
                      1. Upload your document
                    </h2>
                  </div>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    PDF, DOCX up to 4 MB
                  </span>
                </div>

                <label
                  htmlFor="doc-file-input"
                  className="flex flex-col items-center justify-center gap-gutter-sm rounded-lg border-2 border-dashed border-light-outline-variant bg-light-surface-container-low px-gutter-lg py-8 text-center cursor-pointer hover:border-accent-teal hover:bg-accent-teal-container transition-colors duration-state-change"
                >
                  <span
                    className="material-symbols-outlined text-on-accent-teal-container"
                    style={{ fontSize: '36px' }}
                    aria-hidden="true"
                  >
                    cloud_upload
                  </span>
                  <span className="font-title text-title-md text-light-on-surface">
                    Drop your file here or browse
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    We keep your page order and margins intact.
                  </span>
                  <input
                    id="doc-file-input"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant">
                  <div className="flex items-center gap-gutter-md min-w-0">
                    <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-accent-teal-container text-on-accent-teal-container shrink-0">
                      <span className="material-symbols-outlined" aria-hidden="true">
                        description
                      </span>
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-label-lg text-light-on-surface truncate">
                        {fileName}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        {uploading ? 'Uploading file(s)...' : fileMeta}{uploadError && <span className="text-light-error text-xs">{uploadError}</span>}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-gutter-sm shrink-0">
                    <label
                      htmlFor="page-count-input"
                      className="font-label text-label-md text-light-on-surface-variant"
                    >
                      Pages:
                    </label>
                    <input
                      id="page-count-input"
                      type="number"
                      min={1}
                      max={1000}
                      value={pages}
                      onChange={(e) => setPages(Math.max(1, parseInt(e.target.value || '1', 10)))}
                      className="w-20 rounded-md border border-light-outline-variant bg-light-surface px-3 py-1.5 font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-light-primary"
                    />
                  </div>
                </div>
              </section>

              {/* 2. Paper Size & Print Color */}
              <section className="rounded-xl bg-light-surface border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
                <div className="flex items-center gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-accent-teal-container text-on-accent-teal-container">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      tune
                    </span>
                  </span>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    2. Print specifications
                  </h2>
                </div>

                {/* Paper Size */}
                <div className="flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-lg text-light-on-surface">Paper size</span>
                  <div
                    className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md"
                    role="radiogroup"
                    aria-label="Paper size"
                  >
                    {(
                      [
                        { value: 'short', title: 'Short (Letter)', sub: '8.5" × 11" · +₱0.00' },
                        { value: 'a4', title: 'A4 Standard', sub: '8.27" × 11.69" · +₱0.00' },
                        { value: 'long', title: 'Long (Legal)', sub: '8.5" × 13" · +₱0.50/pg' },
                      ] as const
                    ).map((opt) => {
                      const active = paperSize === opt.value;
                      return (
                        <label key={opt.value} className="cursor-pointer">
                          <input
                            type="radio"
                            name="paper_size"
                            value={opt.value}
                            checked={active}
                            onChange={() => setPaperSize(opt.value)}
                            className="sr-only"
                          />
                          <span
                            className={`flex flex-col gap-gutter-xs p-gutter-md rounded-lg border transition-colors duration-state-change ${
                              active
                                ? 'border-accent-teal bg-accent-teal-container'
                                : 'border-light-outline-variant bg-light-surface'
                            }`}
                          >
                            <span className="font-label text-label-lg text-light-on-surface">
                              {opt.title}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                              {opt.sub}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Color vs Black & White */}
                <div className="flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-lg text-light-on-surface">Color mode</span>
                  <div
                    className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md"
                    role="radiogroup"
                    aria-label="Color mode"
                  >
                    {(
                      [
                        {
                          value: 'bw',
                          title: 'Black & White',
                          sub: 'Crisp text & handouts',
                          rate: '₱2.00 / pg',
                        },
                        {
                          value: 'color',
                          title: 'Full Color',
                          sub: 'Charts, photos & covers',
                          rate: '₱6.00 / pg',
                        },
                      ] as const
                    ).map((opt) => {
                      const active = colorMode === opt.value;
                      return (
                        <label key={opt.value} className="cursor-pointer">
                          <input
                            type="radio"
                            name="color_mode"
                            value={opt.value}
                            checked={active}
                            onChange={() => setColorMode(opt.value)}
                            className="sr-only"
                          />
                          <span
                            className={`flex items-center justify-between gap-gutter-sm p-gutter-md rounded-lg border transition-colors duration-state-change ${
                              active
                                ? 'border-accent-teal bg-accent-teal-container'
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
                              {opt.rate}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Number of Copies */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md pt-2 border-t border-light-outline-variant">
                  <div className="flex flex-col">
                    <label
                      htmlFor="copies-input"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Number of copies
                    </label>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      How many complete sets do you need?
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-gutter-sm self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => setCopies((c) => Math.max(1, c - 1))}
                      aria-label="Decrease number of copies"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-light-outline-variant bg-light-surface text-light-primary hover:bg-light-surface-container-low transition-colors"
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        remove
                      </span>
                    </button>
                    <input
                      id="copies-input"
                      type="number"
                      min={1}
                      max={500}
                      value={copies}
                      onChange={(e) =>
                        setCopies(Math.min(500, Math.max(1, parseInt(e.target.value || '1', 10))))
                      }
                      className="w-20 text-center rounded-md border border-light-outline-variant bg-light-surface py-2 font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-light-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setCopies((c) => Math.min(500, c + 1))}
                      aria-label="Increase number of copies"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-light-outline-variant bg-light-surface text-light-primary hover:bg-light-surface-container-low transition-colors"
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        add
                      </span>
                    </button>
                  </div>
                </div>
              </section>

              {/* 3. Finishing Options */}
              <section className="rounded-xl bg-light-surface border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-accent-teal-container text-on-accent-teal-container">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      menu_book
                    </span>
                  </span>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    3. Finishing options
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <label className="cursor-pointer">
                    <input
                      type="checkbox"
                      checked={spiralBinding}
                      onChange={(e) => setSpiralBinding(e.target.checked)}
                      className="sr-only"
                    />
                    <span
                      className={`flex items-start justify-between gap-gutter-sm p-gutter-md rounded-lg border transition-colors duration-state-change ${
                        spiralBinding
                          ? 'border-accent-teal bg-accent-teal-container'
                          : 'border-light-outline-variant bg-light-surface'
                      }`}
                    >
                      <span className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-lg text-light-on-surface">
                          Spiral binding
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Clear acetate front &amp; black back cover
                        </span>
                      </span>
                      <span className="font-label text-label-md text-light-primary tabular-nums shrink-0">
                        +₱45.00 / copy
                      </span>
                    </span>
                  </label>

                  <label className="cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lamination}
                      onChange={(e) => setLamination(e.target.checked)}
                      className="sr-only"
                    />
                    <span
                      className={`flex items-start justify-between gap-gutter-sm p-gutter-md rounded-lg border transition-colors duration-state-change ${
                        lamination
                          ? 'border-accent-teal bg-accent-teal-container'
                          : 'border-light-outline-variant bg-light-surface'
                      }`}
                    >
                      <span className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-lg text-light-on-surface">
                          Lamination
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Glossy 250mic protective cover sheet
                        </span>
                      </span>
                      <span className="font-label text-label-md text-light-primary tabular-nums shrink-0">
                        +₱25.00 / copy
                      </span>
                    </span>
                  </label>
                </div>
              </section>
            </div>

            {/* Right Column: Live Price Estimate Panel */}
            <aside className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="rounded-xl bg-light-surface border border-light-outline-variant overflow-hidden">
                <div className="h-1.5 w-full bg-accent-teal" />
                <div className="p-gutter-lg flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <h2 className="font-title text-title-lg text-light-primary">
                      Live price estimate
                    </h2>
                    <span className="font-label text-label-sm px-2.5 py-1 rounded-full bg-accent-teal-container text-on-accent-teal-container">
                      Instant quote
                    </span>
                  </div>

                  <div className="flex flex-col gap-gutter-sm py-gutter-md border-y border-light-outline-variant">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {safePages} {safePages === 1 ? 'page' : 'pages'} × {safeCopies}{' '}
                        {safeCopies === 1 ? 'copy' : 'copies'} ({totalPages} total)
                      </span>
                      <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                        {formatPeso(printCost)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        Paper size: {PAPER_LABELS[paperSize]} ·{' '}
                        {colorMode === 'color' ? 'Full Color' : 'B&W'}
                      </span>
                      <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                        {formatPeso(paperCost)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {finishingLabel}
                      </span>
                      <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                        {formatPeso(finishingCost)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex flex-col">
                      <span className="font-title text-title-md text-light-on-surface">
                        Estimated total
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        Includes VAT · Pay at checkout
                      </span>
                    </div>
                    <span className="font-headline text-headline-md text-light-primary tabular-nums">
                      {formatPeso(totalEstimate)}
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
                      className="flex items-center justify-between gap-gutter-sm p-gutter-md rounded-lg bg-accent-teal-container text-on-accent-teal-container"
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
                          Added to your Campus Print cart.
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
