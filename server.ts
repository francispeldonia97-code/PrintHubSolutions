import 'dotenv/config';
import 'express-async-errors';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { clearSessionCookie, requireAdmin, requireAuth, requireStaff, setSessionCookie, verifySessionUser } from './server/auth.ts';
import type { AuthenticatedRequest } from './server/auth.ts';
import { registerAccountLinks } from './server/accountLinks.ts';
import { CONTENT_TYPES, MAX_UPLOAD_BYTES, openFile, saveFile } from './server/files.ts';
import { AdminExistsError, checkDbConnection, dbStore, DbRuleError, DuplicateEmailError, normalizeShopName } from './server/db.ts';
import type { StoredOrderItem, StoredOrderRecord } from './server/db.ts';
import type { OrderStatus } from './src/data/catalog.ts';

const VALID_ORDER_CODE = /^[A-Z0-9-]{4,32}$/;
const VALID_SAFE_ID = /^[a-zA-Z0-9_-]{3,64}$/;
const VALID_PAYMENT_METHODS = new Set(['gcash', 'maya', 'bank', 'card', 'cash']);
const ALLOWED_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus | null> = {
  'Verify Payment': 'Queued',
  Queued: 'Printing',
  Printing: 'Ready',
  Ready: 'Completed',
  'Out for delivery': 'Completed',
  Completed: null,
};

/** Stock problems must never block an order, so errors are logged and the order carries on. */
async function takeStockForOrder(items: StoredOrderItem[] | undefined) {
  if (!items || items.length === 0) return [];
  try {
    return await dbStore.deductOrderStock(items.map((i) => ({ itemId: i.itemId, title: i.title, quantity: i.quantity })));
  } catch (error) {
    console.error('Could not update stock for order:', error);
    return [];
  }
}

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeNumber(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < min || value > max) return null;
  return Number(value.toFixed(2));
}

function sanitizeAccountType(
  raw: unknown
): 'Student' | 'Teacher / Faculty' | 'Parent / Guardian' | undefined {
  if (raw === 'Student' || raw === 'Teacher / Faculty' || raw === 'Parent / Guardian') {
    return raw;
  }
  return undefined;
}

function createCode(prefix: string): string {
  const year = new Date().getFullYear();
  const suffix = randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}

function paymentLabelForMethod(method: 'gcash' | 'maya' | 'bank' | 'card' | 'cash'): string {
  switch (method) {
    case 'gcash':
      return 'GCash';
    case 'maya':
      return 'Maya';
    case 'bank':
      return 'Bank Transfer';
    case 'card':
      return 'Card';
    case 'cash':
      return 'Cash on Pickup / Delivery';
  }
}

function parseNewAdminBody(body: Record<string, unknown> | undefined):
  | { ok: true; displayName: string; email: string; phone: string; password: string }
  | { ok: false } {
  const displayName = sanitizeString(body?.displayName, 100);
  const email = sanitizeString(body?.email, 160).toLowerCase();
  const phone = sanitizeString(body?.phone, 40);
  const password = typeof body?.password === 'string' ? body.password : '';
  if (
    !displayName ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    password.length < 8 ||
    new TextEncoder().encode(password).length > 72
  ) {
    return { ok: false };
  }
  return { ok: true, displayName, email, phone, password };
}

function setupKeyMatches(provided: unknown): boolean {
  const expected = process.env.ADMIN_SETUP_KEY || '';
  if (!expected || typeof provided !== 'string') return false;
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(typeof value === 'string' ? value : '', 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

/** Secret-key guard for the read-only reports API used by the other website's server. */
function requireReportsKey(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env.REPORTS_API_KEY || '';
  if (!expected) {
    res.status(503).json({ error: 'The reports API is disabled. Set REPORTS_API_KEY on the server.' });
    return;
  }
  const header = req.get('authorization') || '';
  const provided = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : (req.get('x-api-key') || '').trim();
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(expected).digest();
  if (!provided || !timingSafeEqual(a, b)) {
    res.status(401).json({ error: 'Invalid or missing API key.' });
    return;
  }
  res.set('Cache-Control', 'no-store');
  next();
}

export async function createApp(): Promise<express.Express> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  // Separate limits so registering and logging in don't use up each other's allowance.
  // Successful logins aren't counted; only failed attempts count toward the limit.
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many failed login attempts. Please wait 15 minutes and try again.' },
  });
  const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many sign-up attempts. Please wait 15 minutes and try again.' },
  });
  app.use('/api/auth/login', loginLimiter);
  app.use('/api/auth/register', registerLimiter);
  app.use('/api/setup', registerLimiter);
  registerAccountLinks(app);
  app.use('/api/reports', rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false }));

  // Supabase is called lazily by the first data operation. No in-memory production fallback.

  // Health & DB status endpoint (never exposes URI or secrets)
  app.get('/api/health', async (_req: Request, res: Response) => {
    const status = await checkDbConnection();
    res.status(status.connected ? 200 : 503).json({
      ok: status.connected,
      database: status.connected ? 'supabase' : 'unavailable',
      configured: status.configured,
      reason: status.connected ? null : status.error,
    });
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const displayName = sanitizeString(req.body?.displayName, 100);
      const email = sanitizeString(req.body?.email, 160).toLowerCase();
      const phone = sanitizeString(req.body?.phone, 40);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const accountType = sanitizeAccountType(req.body?.accountType) || 'Student';
      if (!displayName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || new TextEncoder().encode(password).length > 72) {
        res.status(400).json({ error: 'Enter a valid name and email, and a password with 8–72 bytes.' });
        return;
      }
      if (await dbStore.findAuthAccountByEmail(email)) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      // New registrations are always customers; the database function enforces this.
      const uid = randomUUID();
      const passwordHash = await bcrypt.hash(password, 12);
      const profile = await dbStore.createAccount({ uid, email, passwordHash, displayName, phone, accountType });
      await setSessionCookie(res, uid);
      res.status(201).json({ user: profile });
    } catch (error) {
      if (error instanceof DuplicateEmailError) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
      console.error('Registration failed:', error);
      res.status(503).json({ error: 'Registration is temporarily unavailable. Please try again.' });
    }
  });

  // ---- Read-only reports API (secret key, totals only, no customer data) ----
  app.get('/api/reports/summary', requireReportsKey, async (req: Request, res: Response) => {
    try {
      const days = clampInt(req.query.days, 30, 1, 365);
      res.json({ days, generatedAt: new Date().toISOString(), ...(await dbStore.reportSummary(days)) });
    } catch (error) {
      console.error('Reports summary failed:', error);
      res.status(503).json({ error: 'Report unavailable. Please try again.' });
    }
  });

  app.get('/api/reports/top-products', requireReportsKey, async (req: Request, res: Response) => {
    try {
      const days = clampInt(req.query.days, 30, 1, 365);
      const limit = clampInt(req.query.limit, 10, 1, 100);
      res.json({ days, limit, generatedAt: new Date().toISOString(), products: await dbStore.reportTopProducts(days, limit) });
    } catch (error) {
      console.error('Reports top-products failed:', error);
      res.status(503).json({ error: 'Report unavailable. Please try again.' });
    }
  });

  app.get('/api/reports/sales-by-day', requireReportsKey, async (req: Request, res: Response) => {
    try {
      const days = clampInt(req.query.days, 30, 1, 365);
      res.json({ days, generatedAt: new Date().toISOString(), timezone: 'Asia/Manila', rows: await dbStore.reportSalesByDay(days) });
    } catch (error) {
      console.error('Reports sales-by-day failed:', error);
      res.status(503).json({ error: 'Report unavailable. Please try again.' });
    }
  });

  app.get('/api/reports/sales-by-shop', requireReportsKey, async (req: Request, res: Response) => {
    try {
      const days = clampInt(req.query.days, 30, 1, 365);
      res.json({ days, generatedAt: new Date().toISOString(), rows: await dbStore.reportSalesByShop(days) });
    } catch (error) {
      console.error('Reports sales-by-shop failed:', error);
      res.status(503).json({ error: 'Report unavailable. Please try again.' });
    }
  });

  // One-time setup: is the very first admin account still to be created?
  app.get('/api/setup/status', async (_req: Request, res: Response) => {
    try {
      const exists = await dbStore.adminExists();
      res.json({ needsSetup: !exists, setupKeyConfigured: Boolean(process.env.ADMIN_SETUP_KEY) });
    } catch (error) {
      console.error('Setup status failed:', error);
      res.json({ needsSetup: false, setupKeyConfigured: false });
    }
  });

  // One-time setup: create the first admin. Works only while no admin exists.
  app.post('/api/setup/admin', async (req: Request, res: Response) => {
    try {
      if (!process.env.ADMIN_SETUP_KEY) {
        res.status(503).json({ error: 'First-time setup is disabled. Set ADMIN_SETUP_KEY on the server first.' });
        return;
      }
      if (await dbStore.adminExists()) {
        res.status(409).json({ error: 'Setup is already complete. An administrator already exists.' });
        return;
      }
      if (!setupKeyMatches(req.body?.setupKey)) {
        res.status(403).json({ error: 'Invalid setup key.' });
        return;
      }
      const parsed = parseNewAdminBody(req.body);
      if (!parsed.ok) {
        res.status(400).json({ error: 'Enter a valid name and email, and a password with 8–72 bytes.' });
        return;
      }
      const uid = randomUUID();
      const passwordHash = await bcrypt.hash(parsed.password, 12);
      const user = await dbStore.createAdminAccount(
        { uid, email: parsed.email, passwordHash, displayName: parsed.displayName, phone: parsed.phone },
        true
      );
      await setSessionCookie(res, uid);
      res.status(201).json({ user });
    } catch (error) {
      if (error instanceof AdminExistsError) {
        res.status(409).json({ error: 'Setup is already complete. An administrator already exists.' });
        return;
      }
      if (error instanceof DuplicateEmailError) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
      console.error('Admin setup failed:', error);
      res.status(503).json({ error: 'Setup is temporarily unavailable. Please try again.' });
    }
  });

  // Admin-only: create another admin account.
  app.post('/api/admin/admins', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = parseNewAdminBody(req.body);
      if (!parsed.ok) {
        res.status(400).json({ error: 'Enter a valid name and email, and a password with 8–72 bytes.' });
        return;
      }
      const uid = randomUUID();
      const passwordHash = await bcrypt.hash(parsed.password, 12);
      const user = await dbStore.createAdminAccount(
        { uid, email: parsed.email, passwordHash, displayName: parsed.displayName, phone: parsed.phone },
        false
      );
      const member = await dbStore.findTeamMemberById(`mem-${user.uid}`);
      res.status(201).json({ user, member });
    } catch (error) {
      if (error instanceof DuplicateEmailError) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
      console.error('Create admin failed:', error);
      res.status(503).json({ error: 'Could not create the admin account. Please try again.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const email = sanitizeString(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const account = await dbStore.findAuthAccountByEmail(email);
      if (!account || !(await bcrypt.compare(password, account.passwordHash))) {
        res.status(401).json({ error: 'Incorrect email or password.' });
        return;
      }
      const user = await dbStore.findUserByUid(account.uid);
      if (!user || user.status !== 'Active') {
        res.status(403).json({ error: 'This account is unavailable. Contact the administrator.' });
        return;
      }
      await setSessionCookie(res, user.uid);
      res.json({ user });
    } catch (error) {
      console.error('Login failed:', error);
      res.status(503).json({ error: 'Sign-in is temporarily unavailable. Please try again.' });
    }
  });

  app.get('/api/auth/me', async (req: Request, res: Response) => {
    try {
      const user = await verifySessionUser(req);
      if (!user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      res.json({ user });
    } catch {
      res.status(401).json({ error: 'Invalid or expired session' });
    }
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    clearSessionCookie(res);
    res.status(204).end();
  });

  const uploadLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false });
  const readUpload = express.raw({ type: 'application/octet-stream', limit: MAX_UPLOAD_BYTES });

  app.post('/api/uploads', uploadLimiter, requireAuth, readUpload, async (req: AuthenticatedRequest, res: Response) => {
    const filename = sanitizeString(req.query.filename, 160);
    const extension = filename.split('.').pop()?.toLowerCase() || '';
    if (!filename.includes('.') || !Object.hasOwn(CONTENT_TYPES, extension)) {
      res.status(400).json({ error: 'Choose a PDF, Word document, or supported image file.' });
      return;
    }
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      res.status(400).json({ error: 'The uploaded file is empty.' });
      return;
    }
    const publicId = await saveFile(req.authUser!.uid, filename, extension, req.body);
    res.status(201).json({
      publicId,
      resourceType: extension === 'doc' || extension === 'docx' ? 'raw' : 'image',
      originalFilename: filename,
      bytes: req.body.length,
      format: extension,
    });
  });

  app.get('/api/uploads/access', requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
    const file = await openFile(sanitizeString(req.query.publicId, 250));
    if (!file) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    // ?inline=1 lets staff preview/print PDFs and common images in the browser.
    // Other types (Word, HEIC, TIFF) always download.
    const INLINE_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
    if (req.query.inline === '1' && INLINE_TYPES.has(file.contentType)) {
      res.set('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.filename)}`);
    } else {
      res.attachment(file.filename);
    }
    res.set({
      'Content-Type': file.contentType,
      'Content-Length': String(file.length),
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    });
    file.stream.on('error', (error) => {
      console.error('File download failed:', error);
      res.destroy();
    });
    file.stream.pipe(res);
  });

  // Public tracking lookup by validated tracking code (safe fields only)
  app.get('/api/orders/track/:orderId', async (req: Request, res: Response) => {
    const orderId = sanitizeString(req.params.orderId, 32).toUpperCase();
    if (!VALID_ORDER_CODE.test(orderId)) {
      res.status(400).json({ error: 'Invalid tracking code format' });
      return;
    }

    const order = await dbStore.findOrderById(orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    res.json({
      orderId: order.orderId,
      customerName: order.customerName,
      shop: order.shop,
      summary: order.summary,
      fulfillment: order.fulfillment,
      fulfillmentLabel: order.fulfillmentLabel,
      deliveryAddress: '',
      paymentMethod: order.paymentMethod,
      paymentRef: order.paymentRef ? `••••${order.paymentRef.slice(-4)}` : '',
      total: order.total,
      status: order.status,
      dateLabel: order.dateLabel,
      step1Desc: order.step1Desc,
      step1Time: order.step1Time,
      step2Desc: order.step2Desc,
      step2Time: order.step2Time,
      step3Desc: order.step3Desc,
      step3Time: order.step3Time,
      step4Desc: order.step4Desc,
      step4Time: order.step4Time,
      step3Done: order.step3Done,
      step4Done: order.step4Done,
    });
  });

  // Bootstrap authenticated user session, orders, and role-scoped portal collections
  app.post('/api/bootstrap', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    let user = req.authUser!;
    const requestedType = sanitizeAccountType(req.body?.preferredAccountType);
    if (requestedType && user.role === 'customer' && user.accountType !== requestedType) {
      const updated = await dbStore.upsertUser({
        ...user,
        accountType: requestedType,
        updatedAt: new Date().toISOString(),
      });
      user = updated;
    }

    const myOrders = await dbStore.findOrdersByOwner(user.uid);
    const isStaff = user.role === 'staff' || user.role === 'admin';
    const isAdmin = user.role === 'admin';

    const staffOrders = isStaff ? (await dbStore.listAllOrders()).map((order) => ({ ...order, fileAssets: order.items.flatMap((item) => item.fileAssets || []) })) : undefined;
    const inventory = isStaff ? await dbStore.listInventory() : undefined;
    const teamMembers = isAdmin ? await dbStore.listTeamMembers() : undefined;
    const quotes = isStaff ? await dbStore.listAllQuotes() : undefined;
    const inquiries = isStaff ? await dbStore.listAllBulkInquiries() : undefined;

    res.json({
      user,
      orders: myOrders,
      staffOrders,
      inventory,
      teamMembers,
      quotes,
      inquiries,
    });
  });

  // Update caller's profile settings (never permits role/status escalation)
  app.patch('/api/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const displayName = sanitizeString(req.body?.displayName, 100);
    const email = sanitizeString(req.body?.email, 160);
    const phone = sanitizeString(req.body?.phone, 40);
    const preferredBranch = sanitizeString(req.body?.preferredBranch, 100);
    const address = sanitizeString(req.body?.address, 250);

    if (!displayName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !phone || !preferredBranch) {
      res.status(400).json({ error: 'Name, email, phone, and preferred branch are required' });
      return;
    }

    try {
      const updated = await dbStore.updateUserProfileFields(user.uid, {
        displayName,
        email,
        phone,
        address,
        preferredBranch,
      });
      res.json({ user: updated });
    } catch (error) {
      if (error instanceof DuplicateEmailError) {
        res.status(409).json({ error: 'That email is already used by another account.' });
        return;
      }
      throw error;
    }
  });

  // Place a new order
  app.post('/api/orders', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const customerName = sanitizeString(req.body?.customerName, 100);
    const fulfillment = req.body?.fulfillment === 'delivery' ? 'delivery' : 'pickup';
    const deliveryAddress = sanitizeString(req.body?.deliveryAddress, 250);
    const paymentMethodRaw = sanitizeString(req.body?.paymentMethod, 20);
    const paymentRef = sanitizeString(req.body?.paymentRef, 80);

    if (!customerName) {
      res.status(400).json({ error: 'Customer name is required' });
      return;
    }
    if (fulfillment === 'delivery' && !deliveryAddress) {
      res.status(400).json({ error: 'Delivery address is required for Metro Manila delivery' });
      return;
    }
    if (!VALID_PAYMENT_METHODS.has(paymentMethodRaw)) {
      res.status(400).json({ error: 'Invalid payment method' });
      return;
    }
    const paymentMethod = paymentMethodRaw as StoredOrderRecord['paymentMethod'];

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    if (rawItems.length === 0 || rawItems.length > 50) {
      res.status(400).json({ error: 'Order must contain between 1 and 50 items' });
      return;
    }

    const sanitizedItems: StoredOrderItem[] = [];
    for (let idx = 0; idx < rawItems.length; idx++) {
      const entry = rawItems[idx];
      if (!entry || typeof entry !== 'object') {
        res.status(400).json({ error: 'Invalid cart item format' });
        return;
      }
      const title = sanitizeString(entry.title, 160);
      const details = sanitizeString(entry.details, 250);
      const shop = normalizeShopName(sanitizeString(entry.shop, 60));
      const quantity = sanitizeNumber(entry.quantity, 1, 1000);
      const unitPrice = sanitizeNumber(entry.unitPrice, 0, 100000);
      if (!title || quantity === null || unitPrice === null) {
        res.status(400).json({ error: 'Invalid item fields' });
        return;
      }
      sanitizedItems.push({
        itemId: `item-${idx + 1}`,
        shop,
        title,
        details,
        quantity: Math.round(quantity),
        lineTotal: Number((unitPrice * Math.round(quantity)).toFixed(2)),
        fileAssets: Array.isArray(entry.fileAssets) ? entry.fileAssets.filter((asset: any) => asset && typeof asset.publicId === 'string' && asset.publicId.startsWith(`printhub/${user.uid}/`) && (asset.resourceType === 'image' || asset.resourceType === 'raw')).slice(0, 10).map((asset: any) => ({ publicId: sanitizeString(asset.publicId, 250), resourceType: asset.resourceType, originalFilename: sanitizeString(asset.originalFilename, 160), format: sanitizeString(asset.format, 12) })) : [],
      });
    }

    const subtotal = Number(
      sanitizedItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)
    );
    const deliveryFee = fulfillment === 'delivery' ? 75 : 0;
    const total = Number((subtotal + deliveryFee).toFixed(2));
    const uniqueShops = Array.from(new Set(sanitizedItems.map((i) => i.shop)));
    const shop = uniqueShops.length === 1 ? normalizeShopName(uniqueShops[0]) : 'Multi-Shop';
    const summary = sanitizedItems
      .map((i) => `${i.title} (${i.details})`)
      .join(' + ')
      .slice(0, 295);

    const needsVerify =
      paymentMethod === 'gcash' || paymentMethod === 'maya' || paymentMethod === 'bank';
    const initialStatus: OrderStatus = needsVerify ? 'Verify Payment' : 'Queued';
    const fulfillmentLabel =
      fulfillment === 'pickup' ? 'Store Pickup · Katipunan Ave' : 'Metro Manila Delivery';
    const orderId = createCode('PH');
    const now = new Date().toISOString();

    const newOrder: StoredOrderRecord = {
      orderId,
      ownerId: user.uid,
      customerName,
      shop,
      summary,
      fulfillment,
      fulfillmentLabel,
      deliveryAddress,
      paymentMethod,
      paymentRef,
      subtotal,
      deliveryFee,
      total,
      status: initialStatus,
      dateLabel: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' }),
      step1Desc: `Order received for ${uniqueShops.join(' & ')}.`,
      step1Time: 'Just now',
      step2Desc: paymentRef
        ? `${paymentLabelForMethod(paymentMethod)} reference ${paymentRef} received.`
        : `${paymentLabelForMethod(paymentMethod)} confirmed.`,
      step2Time: needsVerify ? 'Verifying' : 'Confirmed',
      step3Desc: `Preparing ${summary}.`,
      step3Time: needsVerify ? 'Pending ref check' : 'In queue',
      step4Desc:
        fulfillment === 'pickup'
          ? 'Estimated ready for counter pickup at 142 Katipunan Ave.'
          : `Delivery to ${deliveryAddress}.`,
      step4Time: 'Upcoming',
      step3Done: false,
      step4Done: false,
      itemCount: sanitizedItems.length,
      items: sanitizedItems,
      createdAt: now,
      updatedAt: now,
    };

    await dbStore.createOrder(newOrder);
    // Orders that need no payment check are confirmed straight away, so their stock comes out now.
    // Orders waiting on a payment check take their stock when staff verify the payment.
    if (initialStatus === 'Queued') await takeStockForOrder(newOrder.items);
    res.status(201).json({ order: newOrder });
  });

  // Submit Sticker & Tarpaulin quotation request
  app.post('/api/quotes', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const customerName = sanitizeString(req.body?.customerName, 100) || user.displayName;
    const productType = req.body?.productType === 'sticker' ? 'sticker' : 'tarpaulin';
    const artworkMode = req.body?.artworkMode === 'layout' ? 'layout' : 'upload';
    const artworkName = sanitizeString(req.body?.artworkName, 160);
    const artworkPublicId = sanitizeString(req.body?.artworkPublicId, 250);
    if (artworkMode === 'upload' && (!artworkPublicId.startsWith(`printhub/${user.uid}/`))) {
      res.status(400).json({ error: 'Please upload your artwork before submitting.' });
      return;
    }
    const layoutNotes = sanitizeString(req.body?.layoutNotes, 600);
    const unit = req.body?.unit === 'in' ? 'in' : 'ft';
    const width = sanitizeNumber(req.body?.width, 1, 500);
    const height = sanitizeNumber(req.body?.height, 1, 500);
    const quantity = sanitizeNumber(req.body?.quantity, 1, 500);
    const estimatedTotal = sanitizeNumber(req.body?.estimatedTotal, 0, 500000);

    if (width === null || height === null || quantity === null || estimatedTotal === null) {
      res.status(400).json({ error: 'Invalid dimensions or quantity' });
      return;
    }

    const quoteId = createCode('QT');
    const now = new Date().toISOString();
    const quote = await dbStore.createQuote({
      quoteId,
      ownerId: user.uid,
      customerName,
      productType,
      artworkMode,
      artworkName,
      artworkPublicId,
      layoutNotes,
      width,
      height,
      unit,
      quantity: Math.round(quantity),
      estimatedTotal,
      status: 'Pending Review',
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json({ quote });
  });

  // Submit SchoolMate bulk inquiry
  app.post(
    '/api/bulk-inquiries',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const user = req.authUser!;
      const contact = sanitizeString(req.body?.contact, 160);
      if (!contact) {
        res.status(400).json({ error: 'Contact email or mobile number is required' });
        return;
      }

      const inquiryId = createCode('BLK');
      const now = new Date().toISOString();
      const inquiry = await dbStore.createBulkInquiry({
        inquiryId,
        ownerId: user.uid,
        contact,
        status: 'New',
        createdAt: now,
        updatedAt: now,
      });

      res.status(201).json({ inquiry });
    }
  );

  // Staff: Advance order status along allowed state transitions
  app.patch(
    '/api/staff/orders/:orderId/status',
    requireAuth,
    requireStaff,
    async (req: AuthenticatedRequest, res: Response) => {
      const orderId = sanitizeString(req.params.orderId, 32).toUpperCase();
      if (!VALID_ORDER_CODE.test(orderId)) {
        res.status(400).json({ error: 'Invalid order ID' });
        return;
      }

      const existing = await dbStore.findOrderById(orderId);
      if (!existing) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      // Delivery orders go out for delivery before they are completed.
      const nextStatus = existing.status === 'Ready' && existing.fulfillment === 'delivery'
        ? 'Out for delivery'
        : ALLOWED_STATUS_TRANSITIONS[existing.status];
      if (!nextStatus) {
        res.status(400).json({ error: 'Order is already completed' });
        return;
      }

      const updated = await dbStore.updateOrderStatus(orderId, nextStatus);
      // Payment verified: the order is now confirmed, so take its items out of stock (this happens once per order).
      const inventory = nextStatus === 'Queued' ? await takeStockForOrder(existing.items) : [];
      res.json({ order: updated, inventory });
    }
  );

  // Staff: update the status of a quote request or bulk inquiry
  const requestStatuses = {
    quotes: ['Pending Review', 'Approved', 'Declined'],
    'bulk-inquiries': ['New', 'Contacted', 'Closed'],
  } as const;
  for (const kind of ['quotes', 'bulk-inquiries'] as const) {
    app.patch(`/api/staff/${kind}/:id/status`, requireAuth, requireStaff, async (req: AuthenticatedRequest, res: Response) => {
      const id = sanitizeString(req.params.id, 64);
      const status = sanitizeString(req.body?.status, 32);
      if (!VALID_SAFE_ID.test(id) || !(requestStatuses[kind] as readonly string[]).includes(status)) {
        res.status(400).json({ error: 'Invalid request or status' });
        return;
      }
      try {
        if (!(await dbStore.updateRequestStatus(kind, id, status))) {
          res.status(404).json({ error: 'Request not found' });
          return;
        }
        res.json({ id, status });
      } catch (error) {
        console.error('Request status update failed:', error);
        res.status(503).json({ error: 'Could not update the status. Please try again.' });
      }
    });
  }

  // Staff: Draft purchase order for low-stock item
  app.post(
    '/api/staff/inventory/:itemId/draft-po',
    requireAuth,
    requireStaff,
    async (req: AuthenticatedRequest, res: Response) => {
      const itemId = sanitizeString(req.params.itemId, 64);
      if (!VALID_SAFE_ID.test(itemId)) {
        res.status(400).json({ error: 'Invalid inventory item ID' });
        return;
      }

      const updated = await dbStore.updateInventoryPoStatus(itemId, 'PO Drafted');
      if (!updated) {
        res.status(404).json({ error: 'Inventory item not found' });
        return;
      }
      res.json({ item: updated });
    }
  );

  // Super Admin: Approve purchase order
  app.post(
    '/api/admin/inventory/:itemId/approve-po',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      const itemId = sanitizeString(req.params.itemId, 64);
      if (!VALID_SAFE_ID.test(itemId)) {
        res.status(400).json({ error: 'Invalid inventory item ID' });
        return;
      }

      const updated = await dbStore.updateInventoryPoStatus(itemId, 'PO Approved');
      if (!updated) {
        res.status(404).json({ error: 'Inventory item not found' });
        return;
      }
      res.json({ item: updated });
    }
  );

  // Super Admin: Receive stock for an approved purchase order
  app.post(
    '/api/admin/inventory/:itemId/receive',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      const itemId = sanitizeString(req.params.itemId, 64);
      const quantity = Number(req.body?.quantity);
      if (!VALID_SAFE_ID.test(itemId)) {
        res.status(400).json({ error: 'Invalid inventory item ID' });
        return;
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100000) {
        res.status(400).json({ error: 'Enter a whole number of at least 1.' });
        return;
      }
      const updated = await dbStore.receiveInventoryStock(itemId, quantity);
      if (!updated) {
        res.status(404).json({ error: 'Inventory item not found' });
        return;
      }
      if (updated === 'not_approved') {
        res.status(400).json({ error: 'Approve the purchase order before receiving stock.' });
        return;
      }
      res.json({ item: updated });
    }
  );

  // Super Admin: Add staff directory account
  app.post(
    '/api/admin/team',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const branch = sanitizeString(req.body?.branch, 100);
        const parsed = parseNewAdminBody({
          displayName: req.body?.name,
          email: req.body?.email,
          password: req.body?.password,
        });
        if (!parsed.ok || !branch) {
          res.status(400).json({ error: 'Enter a name, a valid email, a branch, and a password with 8–72 bytes.' });
          return;
        }

        const uid = randomUUID();
        const passwordHash = await bcrypt.hash(parsed.password, 12);
        const user = await dbStore.createStaffAccount({
          uid,
          email: parsed.email,
          passwordHash,
          displayName: parsed.displayName,
          branch,
        });
        const member = await dbStore.findTeamMemberById(`mem-${user.uid}`);
        res.status(201).json({ user, member });
      } catch (error) {
        if (error instanceof DuplicateEmailError) {
          res.status(409).json({ error: 'An account with this email already exists.' });
          return;
        }
        console.error('Create staff failed:', error);
        res.status(503).json({ error: 'Could not create the staff account. Please try again.' });
      }
    }
  );

  // Super Admin: give a login-less team entry a real staff login (or link an account that already exists)
  app.post(
    '/api/admin/team/:memberId/login',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      const memberId = sanitizeString(req.params.memberId, 64);
      if (!VALID_SAFE_ID.test(memberId)) {
        res.status(400).json({ error: 'Invalid member ID' });
        return;
      }
      try {
        const password = typeof req.body?.password === 'string' ? req.body.password : '';
        if (password && (password.length < 8 || new TextEncoder().encode(password).length > 72)) {
          res.status(400).json({ error: 'The password must be 8–72 bytes.' });
          return;
        }
        const passwordHash = password ? await bcrypt.hash(password, 12) : null;
        const member = await dbStore.createLoginForMember(memberId, randomUUID(), passwordHash);
        res.status(201).json({ member });
      } catch (error) {
        if (error instanceof DbRuleError) {
          res.status(error.status).json({ error: error.message });
          return;
        }
        if (error instanceof DuplicateEmailError) {
          res.status(409).json({ error: 'An account with this email already exists.' });
          return;
        }
        console.error('Create login for member failed:', error);
        res.status(503).json({ error: 'Could not create the login. Please try again.' });
      }
    }
  );

  // Super Admin: Toggle Active / Suspended status for a non-owner member
  app.patch(
    '/api/admin/team/:memberId/status',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      const memberId = sanitizeString(req.params.memberId, 64);
      if (!VALID_SAFE_ID.test(memberId)) {
        res.status(400).json({ error: 'Invalid member ID' });
        return;
      }

      const members = await dbStore.listTeamMembers();
      const target = members.find((m) => m.memberId === memberId);
      if (!target) {
        res.status(404).json({ error: 'Member not found' });
        return;
      }
      if (target.memberId === `mem-${req.authUser!.uid}`) {
        res.status(400).json({ error: 'You cannot suspend your own account' });
        return;
      }
      if (target.roleLabel === 'Super Admin') {
        res.status(400).json({ error: 'Cannot suspend Super Admin owner account' });
        return;
      }

      const nextStatus: 'Active' | 'Suspended' =
        target.status === 'Active' ? 'Suspended' : 'Active';
      try {
        const updated = await dbStore.updateTeamMemberStatus(memberId, nextStatus);
        res.json({ member: updated });
      } catch (error) {
        console.error('Updating team member status failed:', error);
        res.status(503).json({ error: 'Could not update this team member in the database. Please try again.' });
      }
    }
  );

  app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(error);
    if ((error as { type?: string })?.type === 'entity.too.large') {
      res.status(413).json({ error: 'The upload is too large. Files must be 4 MB or smaller.' });
      return;
    }
    console.error('Unhandled API error:', error);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}

if (!process.env.VERCEL) {
  void (async () => {
    const app = await createApp();
    if (process.env.NODE_ENV !== 'production') {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
      app.use(vite.middlewares);
    } else {
      const { default: fs } = await import('node:fs');
      const { default: path } = await import('node:path');
      const distDir = path.resolve(process.cwd(), 'dist');
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        const indexFile = path.join(distDir, 'index.html');
        if (fs.existsSync(indexFile)) res.sendFile(indexFile);
        else res.status(404).send('Build output not found');
      });
    }
    const port = Number(process.env.PORT) || 3000;
    app.listen(port, '0.0.0.0', () => console.log(`Campus Print server running on port ${port}`));
  })();
}
