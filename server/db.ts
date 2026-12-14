import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import 'dotenv/config';
import type {
  DirectoryMember,
  InventoryAlertItem,
  OrderStatus,
  ShopName,
  TrackingOrder,
} from '../src/data/catalog.ts';

export interface StoredUserRecord {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  address: string;
  preferredBranch: string;
  role: 'customer' | 'staff' | 'admin';
  accountType: 'Student' | 'Teacher / Faculty' | 'Parent / Guardian' | 'Staff' | 'Super Admin';
  branch: string;
  status: 'Active' | 'Suspended';
  createdAt: string;
  updatedAt: string;
}

export interface StoredAuthAccount {
  uid: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface StoredOrderItem {
  itemId: string;
  shop: string;
  title: string;
  details: string;
  quantity: number;
  lineTotal: number;
  fileAssets?: Array<{ publicId: string; resourceType: 'image' | 'raw'; originalFilename: string; format?: string }>;
}

export interface StoredOrderRecord extends TrackingOrder {
  ownerId: string;
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  items: StoredOrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface StoredQuoteRecord {
  quoteId: string;
  ownerId: string;
  customerName: string;
  productType: 'tarpaulin' | 'sticker';
  artworkMode: 'upload' | 'layout';
  artworkName: string;
  artworkPublicId: string;
  layoutNotes: string;
  width: number;
  height: number;
  unit: 'ft' | 'in';
  quantity: number;
  estimatedTotal: number;
  status: 'Pending Review';
  createdAt: string;
  updatedAt: string;
}

export interface StoredBulkInquiryRecord {
  inquiryId: string;
  ownerId: string;
  contact: string;
  status: 'New';
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Supabase client (server-only, uses the service role key)
// ---------------------------------------------------------------------------

let client: SupabaseClient | null = null;
let connectionError: string | null = null;

function  clean(value: string | undefined): string {
  return (value || '').trim().replace(/^['"]|['"]$/g, '').trim();
}

function redactSecrets(message: string): string {
  return message.replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[redacted-key]');
}
export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    connectionError = 'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not configured.';
    throw new Error('Database unavailable. Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before using Campus Print.');
  }
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}

export async function checkDbConnection(): Promise<{ configured: boolean; connected: boolean; error: string | null }> {
  const configured = Boolean(clean(process.env.SUPABASE_URL) && clean(process.env.SUPABASE_SERVICE_ROLE_KEY));
  if (!configured) {
    return { configured, connected: false, error: 'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not configured.' };
  }
  try {
    const { error } = await getSupabase().from('users').select('uid', { head: true, count: 'exact' }).limit(1);
    if (error) throw error;
    connectionError = null;
    return { configured, connected: true, error: null };
  } catch (err) {
    const raw = err instanceof Error ? err.message : (err as { message?: string })?.message || 'Supabase connection failed';
    connectionError = redactSecrets(raw);
    console.error(`[Supabase] Connection unavailable (${connectionError}).`);
    return { configured, connected: false, error: connectionError };
  }
}

// ---------------------------------------------------------------------------
// camelCase <-> snake_case mapping (top-level keys only; JSONB contents untouched)
// ---------------------------------------------------------------------------

type Row = Record<string, unknown>;

const toSnakeKey = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamelKey = (key: string) => key.replace(/_([a-z])/g, (_m, c: string) => c.toUpperCase());
const TIMESTAMP_KEYS = new Set(['createdAt', 'updatedAt']);

function toRow(obj: object): Row {
  const out: Row = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) out[toSnakeKey(key)] = value;
  }
  return out;
}

function fromRow<T>(row: Row | null | undefined): T | null {
  if (!row) return null;
  const out: Row = {};
  for (const [key, value] of Object.entries(row)) {
    const camel = toCamelKey(key);
    out[camel] =
      TIMESTAMP_KEYS.has(camel) && typeof value === 'string' ? new Date(value).toISOString() : value;
  }
  return out as T;
}

function fromRows<T>(rows: Row[] | null | undefined): T[] {
  return (rows || []).map((row) => fromRow<T>(row) as T);
}

export class DuplicateEmailError extends Error {
  constructor() {
    super('An account with this email already exists.');
    this.name = 'DuplicateEmailError';
  }
}

export class DbRuleError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'DbRuleError';
    this.status = status;
  }
}

export class AdminExistsError extends Error {
  constructor() {
    super('An administrator already exists.');
    this.name = 'AdminExistsError';
  }
}

function throwDbError(error: { message: string; code?: string }): never {
  if (error.code === '23505') throw new DuplicateEmailError();
  if (error.code === 'PH001') throw new AdminExistsError();
  if (error.code === 'PH002') throw new DbRuleError('Team member not found.', 404);
  if (error.code === 'PH003') throw new DbRuleError('Only staff members can have a login.', 400);
  if (error.code === 'PH004') throw new DbRuleError('A temporary password is required to create this login.', 400);
  throw new Error(`Supabase error: ${error.message}`);
}

/** Marks which team entries have a real login account (matched by email). */
async function attachLoginFlag(members: DirectoryMember[]): Promise<DirectoryMember[]> {
  if (members.length === 0) return members;
  const emails = [...new Set(members.map((m) => m.email.trim().toLowerCase()))];
  const { data, error } = await getSupabase().from('users').select('email').in('email', emails);
  if (error) throw new Error(`Supabase error: ${error.message}`);
  const withLogin = new Set(((data as Array<{ email: string }>) || []).map((row) => row.email.trim().toLowerCase()));
  return members.map((m) => ({ ...m, hasLogin: withLogin.has(m.email.trim().toLowerCase()) }));
}

function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(`Supabase error: ${result.error.message}`);
  return result.data;
}

// ---------------------------------------------------------------------------
// Data access
// ---------------------------------------------------------------------------

export const dbStore = {
  async updatePasswordHash(uid: string, passwordHash: string): Promise<void> {
    check(await getSupabase().from('auth_accounts').update({ password_hash: passwordHash }).eq('uid', uid));
  },

  async markEmailVerified(uid: string): Promise<void> {
    check(await getSupabase().from('auth_accounts').update({ email_verified_at: new Date().toISOString() }).eq('uid', uid));
  },

  async saveAccountRequest(email: string, purpose: 'reset' | 'verify'): Promise<void> {
    check(await getSupabase().from('account_requests').upsert({ email, purpose, requested_at: new Date().toISOString() }));
  },

  async listAccountRequests(): Promise<Array<{ email: string; purpose: 'reset' | 'verify'; requested_at: string }>> {
    const data = check(await getSupabase().from('account_requests').select('*').order('requested_at').limit(50));
    return (data || []) as Array<{ email: string; purpose: 'reset' | 'verify'; requested_at: string }>;
  },

  async deleteAccountRequest(email: string, purpose: 'reset' | 'verify'): Promise<void> {
    check(await getSupabase().from('account_requests').delete().eq('email', email).eq('purpose', purpose));
  },

  async findAuthAccountByEmail(email: string): Promise<StoredAuthAccount | null> {
    const data = check(
      await getSupabase()
        .from('auth_accounts')
        .select('*')
        .eq('email', email.trim().toLowerCase())
        .maybeSingle()
    );
    return fromRow<StoredAuthAccount>(data);
  },

  /** Creates the login and profile rows in one transaction. Throws DuplicateEmailError if the email is taken. */
  async createAccount(input: {
    uid: string;
    email: string;
    passwordHash: string;
    displayName: string;
    phone: string;
    accountType: StoredUserRecord['accountType'];
  }): Promise<StoredUserRecord> {
    const result = await getSupabase().rpc('create_account', {
      p_uid: input.uid,
      p_email: input.email.trim().toLowerCase(),
      p_password_hash: input.passwordHash,
      p_display_name: input.displayName,
      p_phone: input.phone,
      p_account_type: input.accountType,
    });
    if (result.error) throwDbError(result.error);
    return fromRow<StoredUserRecord>(result.data as Row) as StoredUserRecord;
  },

  /** Aggregate-only report queries for the secret-key reports API. Never returns customer data. */
  async reportSummary(days: number) {
    const db = getSupabase();
    const [summary, statuses] = await Promise.all([
      db.rpc('report_summary', { p_days: days }),
      db.rpc('report_orders_by_status', { p_days: days }),
    ]);
    if (summary.error) throwDbError(summary.error);
    if (statuses.error) throwDbError(statuses.error);
    const row = ((summary.data as Row[]) || [])[0] || {};
    return {
      orders: Number(row.orders) || 0,
      completedOrders: Number(row.completed_orders) || 0,
      revenue: Number(row.revenue) || 0,
      averageOrderValue: Number(row.avg_order_value) || 0,
      itemsSold: Number(row.items_sold) || 0,
      byStatus: ((statuses.data as Row[]) || []).map((r) => ({ status: String(r.status), orders: Number(r.orders) || 0 })),
    };
  },

  async reportTopProducts(days: number, limit: number) {
    const { data, error } = await getSupabase().rpc('report_top_products', { p_days: days, p_limit: limit });
    if (error) throwDbError(error);
    return ((data as Row[]) || []).map((r) => ({ name: String(r.name), quantity: Number(r.quantity) || 0, revenue: Number(r.revenue) || 0 }));
  },

  async reportSalesByDay(days: number) {
    const { data, error } = await getSupabase().rpc('report_sales_by_day', { p_days: days });
    if (error) throwDbError(error);
    return ((data as Row[]) || []).map((r) => ({
      date: String(r.day),
      orders: Number(r.orders) || 0,
      completedOrders: Number(r.completed_orders) || 0,
      revenue: Number(r.revenue) || 0,
    }));
  },

  async reportSalesByShop(days: number) {
    const { data, error } = await getSupabase().rpc('report_sales_by_shop', { p_days: days });
    if (error) throwDbError(error);
    return ((data as Row[]) || []).map((r) => ({
      shop: String(r.shop),
      orders: Number(r.orders) || 0,
      completedOrders: Number(r.completed_orders) || 0,
      revenue: Number(r.revenue) || 0,
    }));
  },

  async adminExists(): Promise<boolean> {
    const { count, error } = await getSupabase()
      .from('users')
      .select('uid', { head: true, count: 'exact' })
      .eq('role', 'admin');
    if (error) throw new Error(`Supabase error: ${error.message}`);
    return (count ?? 0) > 0;
  },

  /**
   * Creates an admin account (login + profile + team row) in one transaction.
   * With firstOnly, it throws AdminExistsError if any admin already exists.
   */
  async createAdminAccount(
    input: { uid: string; email: string; passwordHash: string; displayName: string; phone: string },
    firstOnly: boolean
  ): Promise<StoredUserRecord> {
    const result = await getSupabase().rpc('create_admin_account', {
      p_uid: input.uid,
      p_email: input.email.trim().toLowerCase(),
      p_password_hash: input.passwordHash,
      p_display_name: input.displayName,
      p_phone: input.phone,
      p_first_only: firstOnly,
    });
    if (result.error) throwDbError(result.error);
    return fromRow<StoredUserRecord>(result.data as Row) as StoredUserRecord;
  },

  /** Creates a staff login, profile and team-directory row in one transaction. */
  async createStaffAccount(input: {
    uid: string;
    email: string;
    passwordHash: string;
    displayName: string;
    branch: string;
  }): Promise<StoredUserRecord> {
    const result = await getSupabase().rpc('create_staff_account', {
      p_uid: input.uid,
      p_email: input.email.trim().toLowerCase(),
      p_password_hash: input.passwordHash,
      p_display_name: input.displayName,
      p_branch: input.branch,
    });
    if (result.error) throwDbError(result.error);
    return fromRow<StoredUserRecord>(result.data as Row) as StoredUserRecord;
  },

  async findTeamMemberById(memberId: string): Promise<DirectoryMember | null> {
    const data = check(await getSupabase().from('team_members').select('*').eq('member_id', memberId).maybeSingle());
    const member = fromRow<DirectoryMember>(data);
    return member ? (await attachLoginFlag([member]))[0] : null;
  },

  async findUserByUid(uid: string): Promise<StoredUserRecord | null> {
    const data = check(await getSupabase().from('users').select('*').eq('uid', uid).maybeSingle());
    return fromRow<StoredUserRecord>(data);
  },

  async findMemberByEmail(email: string): Promise<DirectoryMember | null> {
    const normalized = email.trim().toLowerCase();
    const members = await this.listTeamMembers();
    return members.find((m) => m.email.toLowerCase() === normalized) || null;
  },

  async upsertUser(user: StoredUserRecord): Promise<StoredUserRecord> {
    check(await getSupabase().from('users').upsert(toRow(user), { onConflict: 'uid' }));
    return user;
  },

  async updateUserProfileFields(
    uid: string,
    updates: {
      displayName: string;
      email: string;
      phone: string;
      address: string;
      preferredBranch: string;
    }
  ): Promise<StoredUserRecord | null> {
    const result = await getSupabase().rpc('update_user_profile', {
      p_uid: uid,
      p_display_name: updates.displayName,
      p_email: updates.email.trim().toLowerCase(),
      p_phone: updates.phone,
      p_address: updates.address,
      p_preferred_branch: updates.preferredBranch,
    });
    if (result.error) throwDbError(result.error);
    return fromRow<StoredUserRecord>(result.data as Row | null);
  },

  async findOrdersByOwner(ownerId: string): Promise<StoredOrderRecord[]> {
    const data = check(
      await getSupabase()
        .from('orders')
        .select('*')
        .eq('owner_id', ownerId)
        .order('created_at', { ascending: false })
        .limit(50)
    );
    return fromRows<StoredOrderRecord>(data);
  },

  async findOrderById(orderId: string): Promise<StoredOrderRecord | null> {
    const data = check(await getSupabase().from('orders').select('*').eq('order_id', orderId).maybeSingle());
    return fromRow<StoredOrderRecord>(data);
  },

  async listAllOrders(): Promise<StoredOrderRecord[]> {
    const data = check(
      await getSupabase().from('orders').select('*').order('created_at', { ascending: false }).limit(100)
    );
    return fromRows<StoredOrderRecord>(data);
  },

  async createOrder(order: StoredOrderRecord): Promise<StoredOrderRecord> {
    check(await getSupabase().from('orders').insert(toRow(order)));
    return order;
  },

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<StoredOrderRecord | null> {
    const now = new Date().toISOString();
    const step3Done = status === 'Ready' || status === 'Out for delivery' || status === 'Completed';
    const step4Done = status === 'Ready' || status === 'Out for delivery' || status === 'Completed';
    const step2Time = status === 'Verify Payment' ? 'Verifying' : 'Verified';
    const step3Time = status === 'Printing' ? 'In progress' : step3Done ? 'Completed' : 'Queued';
    const step4Time =
      status === 'Ready' || status === 'Out for delivery'
        ? 'Ready now'
        : status === 'Completed'
          ? 'Delivered'
          : 'Upcoming';

    const data = check(
      await getSupabase()
        .from('orders')
        .update({
          status,
          step2_time: step2Time,
          step3_time: step3Time,
          step4_time: step4Time,
          step3_done: step3Done,
          step4_done: step4Done,
          updated_at: now,
        })
        .eq('order_id', orderId)
        .select('*')
        .maybeSingle()
    );
    return fromRow<StoredOrderRecord>(data);
  },

  async createQuote(quote: StoredQuoteRecord): Promise<StoredQuoteRecord> {
    check(await getSupabase().from('quotes').insert(toRow(quote)));
    return quote;
  },

  async createBulkInquiry(inquiry: StoredBulkInquiryRecord): Promise<StoredBulkInquiryRecord> {
    check(await getSupabase().from('bulk_inquiries').insert(toRow(inquiry)));
    return inquiry;
  },

  async updateRequestStatus(kind: 'quotes' | 'bulk-inquiries', id: string, status: string): Promise<boolean> {
    const [table, key] = kind === 'quotes' ? ['quotes', 'quote_id'] : ['bulk_inquiries', 'inquiry_id'];
    const data = check(
      await getSupabase().from(table).update({ status, updated_at: new Date().toISOString() }).eq(key, id).select(key),
    ) as unknown[] | null;
    return Boolean(data?.length);
  },

  async listAllQuotes(): Promise<StoredQuoteRecord[]> {
    const data = check(await getSupabase().from('quotes').select('*').order('created_at', { ascending: false }).limit(100));
    return fromRows<StoredQuoteRecord>(data);
  },

  async listAllBulkInquiries(): Promise<StoredBulkInquiryRecord[]> {
    const data = check(await getSupabase().from('bulk_inquiries').select('*').order('created_at', { ascending: false }).limit(100));
    return fromRows<StoredBulkInquiryRecord>(data);
  },

  async listInventory(): Promise<InventoryAlertItem[]> {
    const data = check(await getSupabase().from('inventory').select('*').limit(100));
    return fromRows<InventoryAlertItem>(data);
  },

  /** Adds (or removes, with a negative delta) stock. Never goes below zero; retries if another request changed it first. */
  async adjustInventoryStock(itemId: string, delta: number): Promise<InventoryAlertItem | null> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const current = check(
        await getSupabase().from('inventory').select('stock_qty').eq('item_id', itemId).maybeSingle()
      ) as { stock_qty: number | string } | null;
      if (!current) return null;
      const before = Number(current.stock_qty);
      const after = Math.max(0, Number((before + delta).toFixed(2)));
      const rows = check(
        await getSupabase()
          .from('inventory')
          .update({ stock_qty: after })
          .eq('item_id', itemId)
          .eq('stock_qty', current.stock_qty)
          .select('*')
      ) as Row[];
      if (rows.length > 0) return fromRow<InventoryAlertItem>(rows[0]);
    }
    throw new Error('Stock was changing too quickly to update. Please try again.');
  },

  /** Takes the ordered quantities out of stock. Items match an inventory row by id, or by the same name. */
  async deductOrderStock(
    items: Array<{ itemId: string; title: string; quantity: number }>
  ): Promise<InventoryAlertItem[]> {
    const rows = fromRows<InventoryAlertItem>(check(await getSupabase().from('inventory').select('*').limit(500)));
    const changed = new Map<string, InventoryAlertItem>();
    for (const entry of items) {
      const title = entry.title.trim().toLowerCase();
      const match =
        rows.find((row) => row.itemId === entry.itemId) ||
        rows.find((row) => row.name.trim().toLowerCase() === title);
      if (!match) continue;
      const updated = await dbStore.adjustInventoryStock(match.itemId, -entry.quantity);
      if (updated) changed.set(updated.itemId, updated);
    }
    return [...changed.values()];
  },

  /** Stock arrived for an approved purchase order: add it and close the purchase order. */
  async receiveInventoryStock(itemId: string, quantity: number): Promise<InventoryAlertItem | 'not_approved' | null> {
    const row = fromRow<InventoryAlertItem>(
      check(await getSupabase().from('inventory').select('*').eq('item_id', itemId).maybeSingle())
    );
    if (!row) return null;
    if (row.poStatus !== 'PO Approved') return 'not_approved';
    await dbStore.adjustInventoryStock(itemId, quantity);
    return dbStore.updateInventoryPoStatus(itemId, 'None');
  },

  async updateInventoryPoStatus(
    itemId: string,
    poStatus: InventoryAlertItem['poStatus']
  ): Promise<InventoryAlertItem | null> {
    const data = check(
      await getSupabase()
        .from('inventory')
        .update({ po_status: poStatus })
        .eq('item_id', itemId)
        .select('*')
        .maybeSingle()
    );
    return fromRow<InventoryAlertItem>(data);
  },

  async listTeamMembers(): Promise<DirectoryMember[]> {
    const data = check(await getSupabase().from('team_members').select('*').limit(100));
    return attachLoginFlag(fromRows<DirectoryMember>(data));
  },

  /** Gives a login-less team entry a real staff login (or links an account that already exists). */
  async createLoginForMember(memberId: string, uid: string, passwordHash: string | null): Promise<DirectoryMember | null> {
    const result = await getSupabase().rpc('create_login_for_member', {
      p_uid: uid,
      p_member_id: memberId,
      p_password_hash: passwordHash,
    });
    if (result.error) throwDbError(result.error);
    const member = fromRow<DirectoryMember>(
      check(await getSupabase().from('team_members').select('*').eq('member_id', memberId).maybeSingle())
    );
    return member ? (await attachLoginFlag([member]))[0] : null;
  },

  async createTeamMember(member: DirectoryMember): Promise<DirectoryMember> {
    check(await getSupabase().from('team_members').insert(toRow({ ...member, email: member.email.trim().toLowerCase() })));
    return member;
  },

  async updateTeamMemberStatus(
    memberId: string,
    status: 'Active' | 'Suspended'
  ): Promise<DirectoryMember | null> {
    const now = new Date().toISOString();
    const db = getSupabase();
    const existing = fromRow<DirectoryMember>(
      check(await db.from('team_members').select('*').eq('member_id', memberId).maybeSingle())
    );
    if (!existing) return null;

    const updated = check(
      await db.from('team_members').update({ status }).eq('member_id', memberId).select('*').maybeSingle()
    );
    if (existing.roleType === 'Staff') {
      // Block (or restore) the login by email, and also by account id when the team entry was
      // created together with the login (member ids look like "mem-<account id>"). The id match
      // still works if the email on the team entry differs from the one the person signs in with.
      check(
        await db
          .from('users')
          .update({ status, updated_at: now })
          .eq('email', existing.email.trim().toLowerCase())
      );
      if (memberId.startsWith('mem-')) {
        check(
          await db
            .from('users')
            .update({ status, updated_at: now })
            .eq('uid', memberId.slice(4))
        );
      }
    }
    const member = fromRow<DirectoryMember>(updated);
    return member ? (await attachLoginFlag([member]))[0] : null;
  },
};

export function normalizeShopName(shop: string): ShopName {
  switch (shop) {
    case 'Document Printing':
    case 'SnapPrintPH':
    case 'SchoolMate Supplies':
    case 'Sticker & Tarpaulin':
    case 'Multi-Shop':
      return shop;
    default:
      return 'Document Printing';
  }
}
