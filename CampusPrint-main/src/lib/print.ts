import { StaffOrderRow, TrackingOrder, formatPeso } from '../data/catalog';

export interface PrintableFile {
  publicId: string;
  resourceType: 'image' | 'raw';
  originalFilename?: string;
  format?: string;
}

const PRINTABLE_IN_BROWSER = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp']);
const IMAGE_FORMATS = new Set(['jpg', 'jpeg', 'png', 'webp']);

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fileUrl(file: PrintableFile, inline: boolean): string {
  const params = new URLSearchParams({
    publicId: file.publicId,
    resourceType: file.resourceType,
    format: file.format || '',
  });
  if (inline) params.set('inline', '1');
  return `/api/uploads/access?${params.toString()}`;
}

/** Prints an HTML or URL source through a hidden iframe (no popup needed), then cleans up. */
function printInHiddenFrame(source: { srcdoc: string } | { src: string }): Promise<void> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    let done = false;
    const cleanup = () => {
      if (done) return;
      done = true;
      window.setTimeout(() => frame.remove(), 1000);
    };
    frame.onload = () => {
      // Give PDFs and images a moment to render before opening the print dialog.
      window.setTimeout(() => {
        try {
          frame.contentWindow?.focus();
          frame.contentWindow?.addEventListener('afterprint', cleanup);
          frame.contentWindow?.print();
          window.setTimeout(cleanup, 120000);
          resolve();
        } catch (error) {
          cleanup();
          reject(error instanceof Error ? error : new Error('Unable to open the print dialog.'));
        }
      }, 400);
    };
    frame.onerror = () => {
      cleanup();
      reject(new Error('Unable to load the file for printing.'));
    };
    if ('srcdoc' in source) frame.srcdoc = source.srcdoc;
    else frame.src = source.src;
    document.body.appendChild(frame);
  });
}

const PAGE_STYLE = `
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 24px; font-size: 13px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .muted { color: #555; }
  .code { font-family: 'Courier New', monospace; font-size: 22px; font-weight: bold; letter-spacing: 1px; }
  table { width: 100%; border-collapse: collapse; margin-top: 14px; }
  td { padding: 7px 0; border-bottom: 1px solid #ddd; vertical-align: top; }
  td.k { width: 36%; color: #555; }
  .total { font-size: 18px; font-weight: bold; }
  .box { border: 2px solid #111; padding: 14px; margin-top: 16px; }
  @page { margin: 12mm; }
`;

function pageHtml(title: string, body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PAGE_STYLE}</style></head><body>${body}</body></html>`;
}

function row(label: string, value: unknown): string {
  return `<tr><td class="k">${esc(label)}</td><td>${esc(value)}</td></tr>`;
}

const PAYMENT_NAMES: Record<TrackingOrder['paymentMethod'], string> = {
  gcash: 'GCash',
  maya: 'Maya',
  bank: 'Bank Transfer',
  card: 'Card',
  cash: 'Cash',
};

/** Customer-facing order receipt. */
export function printReceipt(order: TrackingOrder): Promise<void> {
  const body = `
    <h1>Campus Print</h1>
    <div class="muted">Order receipt</div>
    <div class="box">
      <div class="muted">Tracking code</div>
      <div class="code">${esc(order.orderId)}</div>
    </div>
    <table>
      ${row('Date', order.dateLabel)}
      ${row('Customer', order.customerName)}
      ${row('Shop', order.shop)}
      ${row('Items', order.summary)}
      ${row('Fulfillment', order.fulfillmentLabel)}
      ${order.fulfillment === 'delivery' ? row('Delivery address', order.deliveryAddress) : ''}
      ${row('Payment method', PAYMENT_NAMES[order.paymentMethod] || order.paymentMethod)}
      ${order.paymentRef ? row('Payment reference', order.paymentRef) : ''}
      ${row('Status', order.status)}
      <tr><td class="k">Total</td><td class="total">${esc(formatPeso(order.total))}</td></tr>
    </table>
    <p class="muted" style="margin-top:20px">Track this order anytime with your tracking code. Thank you for printing with Campus Print.</p>`;
  return printInHiddenFrame({ srcdoc: pageHtml(`Receipt ${order.orderId}`, body) });
}

/** Staff job ticket to attach to the physical print job. */
export function printJobTicket(order: StaffOrderRow): Promise<void> {
  const files = (order.fileAssets || []).map((f) => f.originalFilename || 'file').join(', ');
  const body = `
    <h1>Campus Print job ticket</h1>
    <div class="box">
      <div class="muted">Order</div>
      <div class="code">${esc(order.orderId)}</div>
    </div>
    <table>
      ${row('Customer', order.customerName)}
      ${row('Shop', order.shop)}
      ${row('Job', order.jobItems)}
      ${row('Files', files || 'No files attached')}
      ${row('Payment', order.paymentLabel)}
      ${row('Status', order.status)}
      <tr><td class="k">Total</td><td class="total">${esc(formatPeso(order.total))}</td></tr>
    </table>`;
  return printInHiddenFrame({ srcdoc: pageHtml(`Job ticket ${order.orderId}`, body) });
}

/**
 * Prints a customer's uploaded file. PDFs and common images print straight from the
 * browser. Word, HEIC and TIFF files can't be rendered by browsers, so they are
 * downloaded instead and the function returns a message telling the user to open and
 * print them from their own app.
 */
export async function printUploadedFile(file: PrintableFile): Promise<string | null> {
  const format = (file.format || '').toLowerCase();

  if (!PRINTABLE_IN_BROWSER.has(format)) {
    const link = document.createElement('a');
    link.href = fileUrl(file, false);
    link.download = file.originalFilename || 'print-file';
    document.body.appendChild(link);
    link.click();
    link.remove();
    return `.${format || 'this'} files can't be printed from the browser. The file was downloaded: open it in Word or an image viewer and print from there.`;
  }

  if (IMAGE_FORMATS.has(format)) {
    const srcdoc = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(file.originalFilename || 'Print')}</title>
      <style>html,body{margin:0;height:100%}img{display:block;max-width:100%;max-height:100vh;margin:0 auto;object-fit:contain}@page{margin:0}</style></head>
      <body><img src="${esc(fileUrl(file, true))}" alt=""></body></html>`;
    await printInHiddenFrame({ srcdoc });
    return null;
  }

  await printInHiddenFrame({ src: fileUrl(file, true) });
  return null;
}
