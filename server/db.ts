import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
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

function clean(value: string | undefined): string {
  return (value || '').trim().replace(/^['"]|['"]$/g, '').trim();
}

function redactSecrets(message: string): string {
  return message.replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[redacted-key]');
}

const SERVICE_KEY_HELP =
  'Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (the secret service_role key, not the publishable/anon key) in the Vercel project environment variables, then redeploy.';

function resolveSupabaseUrl(): string {
  return clean(process.env.SUPABASE_URL) || clean(process.env.NEXT_PUBLIC_SUPABASE_URL) || clean(process.env.VITE_SUPABASE_URL);
}

function resolveServiceKey(): string {
  return clean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/** Returns a human-readable problem with the configured key, or null if it looks usable. Never returns the key. */
function describeKeyProblem(key: string): string | null {
  if (key.startsWith('sb_publishable_')) {
    return 'SUPABASE_SERVICE_ROLE_KEY contains a publishable key. Use the secret service_role key.';
  }
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as { role?: string };
      if (payload.role && payload.role !== 'service_role') {
        return `SUPABASE_SERVICE_ROLE_KEY has role "${payload.role}". Use the service_role key.`;
      }
    } catch {
      // not a decodable JWT; let Supabase decide
    }
  }
  return null;
}

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = resolveSupabaseUrl();
  const key = resolveServiceKey();
  if (!url || !key) {
    connectionError = `Supabase is not configured. ${SERVICE_KEY_HELP}`;
    throw new Error(connectionError);
  }
  const keyProblem = describeKeyProblem(key);
  if (keyProblem) {
    connectionError = keyProblem;
    throw new Error(keyProblem);
  }
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}

export async function checkDbConnection(): Promise<{ configured: boolean; connected: boolean; error: string | null }> {
  const configured = Boolean(resolveSupabaseUrl() && resolveServiceKey());
  if (!configured) {
    return { configured, connected: false, error: `Supabase is not configured. ${SERVICE_KEY_HELP}` };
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

function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(`Supabase error: ${result.error.message}`);
  return result.data;
}

// ---------------------------------------------------------------------------
// Data access
// ---------------------------------------------------------------------------

export const dbStore = {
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

  async createAuthAccount(account: StoredAuthAccount): Promise<void> {
    check(await getSupabase().from('auth_accounts').insert(toRow(account)));
  },

  async deleteAuthAccount(uid: string): Promise<void> {
    check(await getSupabase().from('auth_accounts').delete().eq('uid', uid));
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
    const now = new Date().toISOString();
    const email = updates.email.trim().toLowerCase();
    const db = getSupabase();
    check(await db.from('auth_accounts').update({ email }).eq('uid', uid));
    const data = check(
      await db
        .from('users')
        .update({
          display_name: updates.displayName,
          email,
          phone: updates.phone,
          address: updates.address,
          preferred_branch: updates.preferredBranch,
          branch: updates.preferredBranch,
          updated_at: now,
        })
        .eq('uid', uid)
        .select('*')
        .maybeSingle()
    );
    return fromRow<StoredUserRecord>(data);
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

  async listInventory(): Promise<InventoryAlertItem[]> {
    const data = check(await getSupabase().from('inventory').select('*').limit(100));
    return fromRows<InventoryAlertItem>(data);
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
    return fromRows<DirectoryMember>(data);
  },

  async createTeamMember(member: DirectoryMember): Promise<DirectoryMember> {
    check(await getSupabase().from('team_members').insert(toRow(member)));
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
      check(
        await db
          .from('users')
          .update({ status, updated_at: now })
          .eq('email', existing.email.trim().toLowerCase())
      );
    }
    return fromRow<DirectoryMember>(updated);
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
