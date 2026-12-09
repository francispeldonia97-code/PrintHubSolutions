import { MongoClient } from 'mongodb';
import type { Collection, Db } from 'mongodb';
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

interface MemoryStore {
  users: Map<string, StoredUserRecord>;
  orders: Map<string, StoredOrderRecord>;
  quotes: Map<string, StoredQuoteRecord>;
  bulkInquiries: Map<string, StoredBulkInquiryRecord>;
  inventory: Map<string, InventoryAlertItem>;
  teamMembers: Map<string, DirectoryMember>;
}

const memoryStore: MemoryStore = {
  users: new Map<string, StoredUserRecord>(),
  orders: new Map<string, StoredOrderRecord>(),
  quotes: new Map<string, StoredQuoteRecord>(),
  bulkInquiries: new Map<string, StoredBulkInquiryRecord>(),
  inventory: new Map<string, InventoryAlertItem>(),
  teamMembers: new Map<string, DirectoryMember>(),
};

let mongoClient: MongoClient | null = null;
let mongoDb: Db | null = null;
let mongoConnectionPromise: Promise<Db | null> | null = null;
let connectionError: string | null = null;

function redactSecrets(message: string): string {
  return message.replace(/mongodb(\+srv)?:\/\/[^\s"']+/gi, '[redacted-uri]');
}

async function seedMongoIfEmpty(db: Db): Promise<void> {
  const ordersCol = db.collection<StoredOrderRecord>('orders');
  const invCol = db.collection<InventoryAlertItem>('inventory');
  const teamCol = db.collection<DirectoryMember>('teamMembers');
  const usersCol = db.collection<StoredUserRecord>('users');

  await Promise.all([
    usersCol.createIndex({ uid: 1 }, { unique: true }),
    db.collection<StoredAuthAccount>('authAccounts').createIndex({ email: 1 }, { unique: true }),
    ordersCol.createIndex({ orderId: 1 }, { unique: true }),
    ordersCol.createIndex({ ownerId: 1 }),
    invCol.createIndex({ itemId: 1 }, { unique: true }),
    teamCol.createIndex({ memberId: 1 }, { unique: true }),
  ]);


}

export async function getMongoDb(): Promise<Db | null> {
  if (mongoDb) return mongoDb;
  if (mongoConnectionPromise) return mongoConnectionPromise;

  const rawUri = process.env.MONGODB_URI?.trim() || '';
  const uri = rawUri.replace(/^['"]|['"]$/g, '').trim();
  if (!uri) {
    connectionError = 'MONGODB_URI is not configured.';
    return null;
  }

  const dbName = process.env.MONGODB_DB_NAME?.trim() || 'printhub_solutions';
  mongoConnectionPromise = (async () => {
    try {
      const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
      await client.connect();
      const db = client.db(dbName);
      await db.command({ ping: 1 });
      await seedMongoIfEmpty(db);
      mongoClient = client;
      mongoDb = db;
      connectionError = null;
      console.log(`[MongoDB] Connected to database "${dbName}".`);
      return db;
    } catch (err) {
      const rawMsg = err instanceof Error ? `${err.name}: ${err.message}` : 'MongoDB connection failed';
      connectionError = redactSecrets(rawMsg);
      console.error(`[MongoDB] Connection unavailable (${connectionError}).`);
      if (mongoClient) {
        await mongoClient.close().catch(() => {});
        mongoClient = null;
      }
      return null;
    } finally {
      mongoConnectionPromise = null;
    }
  })();
  return mongoConnectionPromise;
}

export function getDbStatus(): { configured: boolean; connected: boolean; error: string | null } {
  const configured = Boolean(process.env.MONGODB_URI?.trim());
  return {
    configured,
    connected: Boolean(mongoDb),
    error: connectionError,
  };
}

async function getRequiredMongoDb(): Promise<Db> {
  const db = await getMongoDb();
  if (!db) throw new Error('Database unavailable. Configure MONGODB_URI before using PrintHub.');
  return db;
}

export const dbStore = {
  async findAuthAccountByEmail(email: string): Promise<StoredAuthAccount | null> {
    const db = await getRequiredMongoDb();
    return db.collection<StoredAuthAccount>('authAccounts').findOne(
      { email: email.trim().toLowerCase() },
      { projection: { _id: 0 } }
    );
  },

  async createAuthAccount(account: StoredAuthAccount): Promise<void> {
    const db = await getRequiredMongoDb();
    await db.collection<StoredAuthAccount>('authAccounts').insertOne({ ...account });
  },


  async findUserByUid(uid: string): Promise<StoredUserRecord | null> {
    const db = await getRequiredMongoDb();
    if (db) {
      const col: Collection<StoredUserRecord> = db.collection('users');
      return col.findOne({ uid }, { projection: { _id: 0 } });
    }
    return memoryStore.users.get(uid) || null;
  },

  async findMemberByEmail(email: string): Promise<DirectoryMember | null> {
    const normalized = email.trim().toLowerCase();
    const db = await getRequiredMongoDb();
    if (db) {
      const members = await db
        .collection<DirectoryMember>('teamMembers')
        .find({}, { projection: { _id: 0 } })
        .limit(100)
        .toArray();
      return members.find((m) => m.email.toLowerCase() === normalized) || null;
    }
    for (const m of memoryStore.teamMembers.values()) {
      if (m.email.toLowerCase() === normalized) return m;
    }
    return null;
  },

  async upsertUser(user: StoredUserRecord): Promise<StoredUserRecord> {
    const db = await getRequiredMongoDb();
    if (db) {
      await db.collection<StoredUserRecord>('users').updateOne(
        { uid: user.uid },
        {
          $set: {
            uid: user.uid,
            displayName: user.displayName,
            email: user.email,
            phone: user.phone,
            address: user.address,
            preferredBranch: user.preferredBranch,
            role: user.role,
            accountType: user.accountType,
            branch: user.branch,
            status: user.status,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
          },
        },
        { upsert: true }
      );
      return user;
    }
    memoryStore.users.set(user.uid, user);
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
    const db = await getRequiredMongoDb();
    if (db) {
      await db.collection<StoredAuthAccount>('authAccounts').updateOne(
        { uid },
        { $set: { email: updates.email.trim().toLowerCase() } }
      );
      await db.collection<StoredUserRecord>('users').updateOne(
        { uid },
        {
          $set: {
            displayName: updates.displayName,
            email: updates.email.trim().toLowerCase(),
            phone: updates.phone,
            address: updates.address,
            preferredBranch: updates.preferredBranch,
            branch: updates.preferredBranch,
            updatedAt: now,
          },
        }
      );
      return db.collection<StoredUserRecord>('users').findOne({ uid }, { projection: { _id: 0 } });
    }
    const existing = memoryStore.users.get(uid);
    if (!existing) return null;
    const next: StoredUserRecord = {
      ...existing,
      displayName: updates.displayName,
      email: updates.email,
      phone: updates.phone,
      address: updates.address,
      preferredBranch: updates.preferredBranch,
      branch: updates.preferredBranch,
      updatedAt: now,
    };
    memoryStore.users.set(uid, next);
    return next;
  },

  async findOrdersByOwner(ownerId: string): Promise<StoredOrderRecord[]> {
    const db = await getRequiredMongoDb();
    if (db) {
      return db
        .collection<StoredOrderRecord>('orders')
        .find({ ownerId }, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .limit(50)
        .toArray();
    }
    return Array.from(memoryStore.orders.values())
      .filter((o) => o.ownerId === ownerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findOrderById(orderId: string): Promise<StoredOrderRecord | null> {
    const db = await getRequiredMongoDb();
    if (db) {
      return db
        .collection<StoredOrderRecord>('orders')
        .findOne({ orderId }, { projection: { _id: 0 } });
    }
    return memoryStore.orders.get(orderId) || null;
  },

  async listAllOrders(): Promise<StoredOrderRecord[]> {
    const db = await getRequiredMongoDb();
    if (db) {
      return db
        .collection<StoredOrderRecord>('orders')
        .find({}, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();
    }
    return Array.from(memoryStore.orders.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  },

  async createOrder(order: StoredOrderRecord): Promise<StoredOrderRecord> {
    const db = await getRequiredMongoDb();
    if (db) {
      await db.collection<StoredOrderRecord>('orders').insertOne({ ...order });
      return order;
    }
    memoryStore.orders.set(order.orderId, order);
    return order;
  },

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<StoredOrderRecord | null> {
    const now = new Date().toISOString();
    const step3Done = status === 'Ready' || status === 'Out for delivery' || status === 'Completed';
    const step4Done = status === 'Ready' || status === 'Out for delivery' || status === 'Completed';
    const step2Time = status === 'Verify Payment' ? 'Verifying' : 'Verified';
    const step3Time =
      status === 'Printing' ? 'In progress' : step3Done ? 'Completed' : 'Queued';
    const step4Time =
      status === 'Ready' || status === 'Out for delivery'
        ? 'Ready now'
        : status === 'Completed'
          ? 'Delivered'
          : 'Upcoming';

    const db = await getRequiredMongoDb();
    if (db) {
      await db.collection<StoredOrderRecord>('orders').updateOne(
        { orderId },
        {
          $set: {
            status,
            step2Time,
            step3Time,
            step4Time,
            step3Done,
            step4Done,
            updatedAt: now,
          },
        }
      );
      return db
        .collection<StoredOrderRecord>('orders')
        .findOne({ orderId }, { projection: { _id: 0 } });
    }

    const existing = memoryStore.orders.get(orderId);
    if (!existing) return null;
    const updated: StoredOrderRecord = {
      ...existing,
      status,
      step2Time,
      step3Time,
      step4Time,
      step3Done,
      step4Done,
      updatedAt: now,
    };
    memoryStore.orders.set(orderId, updated);
    return updated;
  },

  async createQuote(quote: StoredQuoteRecord): Promise<StoredQuoteRecord> {
    const db = await getRequiredMongoDb();
    if (db) {
      await db.collection<StoredQuoteRecord>('quotes').insertOne({ ...quote });
      return quote;
    }
    memoryStore.quotes.set(quote.quoteId, quote);
    return quote;
  },

  async createBulkInquiry(inquiry: StoredBulkInquiryRecord): Promise<StoredBulkInquiryRecord> {
    const db = await getRequiredMongoDb();
    if (db) {
      await db.collection<StoredBulkInquiryRecord>('bulkInquiries').insertOne({ ...inquiry });
      return inquiry;
    }
    memoryStore.bulkInquiries.set(inquiry.inquiryId, inquiry);
    return inquiry;
  },

  async listInventory(): Promise<InventoryAlertItem[]> {
    const db = await getRequiredMongoDb();
    if (db) {
      return db
        .collection<InventoryAlertItem>('inventory')
        .find({}, { projection: { _id: 0 } })
        .limit(100)
        .toArray();
    }
    return Array.from(memoryStore.inventory.values());
  },

  async updateInventoryPoStatus(
    itemId: string,
    poStatus: InventoryAlertItem['poStatus']
  ): Promise<InventoryAlertItem | null> {
    const db = await getRequiredMongoDb();
    if (db) {
      await db
        .collection<InventoryAlertItem>('inventory')
        .updateOne({ itemId }, { $set: { poStatus } });
      return db
        .collection<InventoryAlertItem>('inventory')
        .findOne({ itemId }, { projection: { _id: 0 } });
    }
    const existing = memoryStore.inventory.get(itemId);
    if (!existing) return null;
    const updated = { ...existing, poStatus };
    memoryStore.inventory.set(itemId, updated);
    return updated;
  },

  async listTeamMembers(): Promise<DirectoryMember[]> {
    const db = await getRequiredMongoDb();
    if (db) {
      return db
        .collection<DirectoryMember>('teamMembers')
        .find({}, { projection: { _id: 0 } })
        .limit(100)
        .toArray();
    }
    return Array.from(memoryStore.teamMembers.values());
  },

  async createTeamMember(member: DirectoryMember): Promise<DirectoryMember> {
    const db = await getRequiredMongoDb();
    if (db) {
      await db.collection<DirectoryMember>('teamMembers').insertOne({ ...member });
      return member;
    }
    memoryStore.teamMembers.set(member.memberId, member);
    return member;
  },

  async updateTeamMemberStatus(
    memberId: string,
    status: 'Active' | 'Suspended'
  ): Promise<DirectoryMember | null> {
    const now = new Date().toISOString();
    const db = await getRequiredMongoDb();
    if (db) {
      const existing = await db.collection<DirectoryMember>('teamMembers').findOne({ memberId });
      await db.collection<DirectoryMember>('teamMembers').updateOne({ memberId }, { $set: { status } });
      if (existing?.roleType === 'Staff') {
        await db.collection<StoredUserRecord>('users').updateOne(
          { email: existing.email.trim().toLowerCase() },
          { $set: { status, updatedAt: now } }
        );
      }
      return db
        .collection<DirectoryMember>('teamMembers')
        .findOne({ memberId }, { projection: { _id: 0 } });
    }
    const existing = memoryStore.teamMembers.get(memberId);
    if (!existing) return null;
    const updated = { ...existing, status };
    memoryStore.teamMembers.set(memberId, updated);
    return updated;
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
