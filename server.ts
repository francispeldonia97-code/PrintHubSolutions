import 'dotenv/config';
import 'express-async-errors';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
import { clearSessionCookie, requireAdmin, requireAuth, requireStaff, setSessionCookie, verifySessionUser } from './server/auth.ts';
import type { AuthenticatedRequest } from './server/auth.ts';
import { CONTENT_TYPES, MAX_UPLOAD_BYTES, openFile, saveFile } from './server/files.ts';
import { checkDbConnection, dbStore, getSupabase, normalizeShopName } from './server/db.ts';
import type { StoredOrderItem, StoredOrderRecord, StoredUserRecord } from './server/db.ts';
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

export async function createApp(): Promise<express.Express> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);

  // Supabase is called lazily by the first data operation. No in-memory production fallback.

  // Health & DB status endpoint (never exposes URI or secrets)
  app.get('/api/health', async (_req: Request, res: Response) => {
    const status = await checkDbConnection();
    const sessionSecretOk = (process.env.SESSION_SECRET || '').trim().length >= 32;
    const problems: string[] = [];
    if (!sessionSecretOk) problems.push('SESSION_SECRET is missing or shorter than 32 characters (login sessions cannot be created).');
    const tables: Record<string, string> = {};
    let bucket = 'unchecked';
    if (status.connected) {
      const db = getSupabase();
      for (const t of ['users', 'auth_accounts', 'orders', 'quotes', 'bulk_inquiries', 'inventory', 'team_members', 'print_files']) {
        const { error } = await db.from(t).select('*', { head: true, count: 'exact' }).limit(1);
        tables[t] = error ? `error: ${error.message}` : 'ok';
        if (error) problems.push(`Table ${t}: ${error.message}`);
      }
      const { data, error } = await db.storage.getBucket('print-files');
      bucket = error || !data ? `error: ${error?.message || 'not found'}` : 'ok';
      if (bucket !== 'ok') problems.push(`Storage bucket print-files: ${error?.message || 'not found'}`);
    } else if (status.error) {
      problems.push(status.error);
    }
    const ok = status.connected && problems.length === 0;
    res.status(ok ? 200 : 503).json({
      ok,
      database: status.connected ? 'supabase' : 'unavailable',
      configured: status.configured,
      sessionSecretOk,
      tables,
      bucket,
      reason: ok ? null : problems.join(' | '),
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
      const existingAccount = await dbStore.findAuthAccountByEmail(email);
      if (existingAccount) {
        // An account row with no profile is a leftover from a registration that failed halfway; clear it so the user can retry.
        if (await dbStore.findUserByUid(existingAccount.uid)) {
          res.status(409).json({ error: 'An account with this email already exists.' });
          return;
        }
        await dbStore.deleteAuthAccount(existingAccount.uid);
      }

      const role: StoredUserRecord['role'] = 'customer';
      const finalAccountType: StoredUserRecord['accountType'] = accountType;
      const uid = randomUUID();
      const now = new Date().toISOString();
      const profile: StoredUserRecord = {
        uid, displayName, email, phone, address: '', preferredBranch: 'Main Branch',
        role, accountType: finalAccountType, branch: 'Main Branch',
        status: 'Active', createdAt: now, updatedAt: now,
      };
      const passwordHash = await bcrypt.hash(password, 12);
      await dbStore.createAuthAccount({ uid, email, passwordHash, createdAt: now });
      try {
        await dbStore.upsertUser(profile);
      } catch (profileError) {
        await dbStore.deleteAuthAccount(uid).catch(() => {});
        throw profileError;
      }
      await setSessionCookie(res, uid);
      res.status(201).json({ user: profile });
    } catch (error) {
      console.error('Registration failed:', error);
      res.status(503).json({ error: 'Registration is temporarily unavailable. Please try again.' });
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
    res.attachment(file.filename);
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

    res.json({
      user,
      orders: myOrders,
      staffOrders,
      inventory,
      teamMembers,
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

    const updated = await dbStore.updateUserProfileFields(user.uid, {
      displayName,
      email,
      phone,
      address,
      preferredBranch,
    });

    res.json({ user: updated });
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

      const nextStatus = ALLOWED_STATUS_TRANSITIONS[existing.status];
      if (!nextStatus) {
        res.status(400).json({ error: 'Order is already completed' });
        return;
      }

      const updated = await dbStore.updateOrderStatus(orderId, nextStatus);
      res.json({ order: updated });
    }
  );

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

  // Super Admin: Add staff directory account
  app.post(
    '/api/admin/team',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      const name = sanitizeString(req.body?.name, 100);
      const email = sanitizeString(req.body?.email, 160);
      const branch = sanitizeString(req.body?.branch, 100);

      if (!name || !email || !branch) {
        res.status(400).json({ error: 'Name, email, and branch are required' });
        return;
      }

      const safeSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30) || 'staff';
      const memberId = `mem-${safeSlug}-${Date.now()}`;
      const member = await dbStore.createTeamMember({
        memberId,
        name,
        email,
        roleLabel: 'Staff · Associate',
        roleType: 'Staff',
        branch,
        status: 'Active',
      });

      res.status(201).json({ member });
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
      if (target.roleLabel === 'Super Admin') {
        res.status(400).json({ error: 'Cannot suspend Super Admin owner account' });
        return;
      }

      const nextStatus: 'Active' | 'Suspended' =
        target.status === 'Active' ? 'Suspended' : 'Active';
      const updated = await dbStore.updateTeamMemberStatus(memberId, nextStatus);
      res.json({ member: updated });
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
    app.listen(port, '0.0.0.0', () => console.log(`PrintHub Solutions server running on port ${port}`));
  })();
}
