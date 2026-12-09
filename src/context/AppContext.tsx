import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AppRoute,
  CartItem,
  DirectoryMember,
  InventoryAlertItem,
  OrderStatus,
  StaffOrderRow,
  TrackingOrder,
} from '../data/catalog';

export interface UserProfileData {
  uid: string;
  displayName: string;
  role: 'customer' | 'staff' | 'admin';
  accountType: 'Student' | 'Teacher / Faculty' | 'Parent / Guardian' | 'Staff' | 'Super Admin';
  branch: string;
  status: 'Active' | 'Suspended';
}

export interface UserPrivateData {
  uid: string;
  email: string;
  phone: string;
  address: string;
  preferredBranch: string;
}

export interface PlaceOrderInput {
  customerName: string;
  phone: string;
  fulfillment: 'pickup' | 'delivery';
  deliveryAddress: string;
  paymentMethod: 'gcash' | 'maya' | 'bank' | 'card' | 'cash';
  paymentRef: string;
}

export interface QuoteSubmissionInput {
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
}

export interface SessionUser { uid: string; email: string; authenticated: boolean; }

interface BootstrapResponse {
  user: UserProfileData & UserPrivateData;
  orders?: TrackingOrder[];
  staffOrders?: Array<TrackingOrder & { paymentRef?: string; fileAssets?: Array<{ publicId: string; resourceType: 'image' | 'raw'; originalFilename: string; format?: string }> }>;
  inventory?: InventoryAlertItem[];
  teamMembers?: DirectoryMember[];
}

interface AppContextValue {
  route: AppRoute;
  navigate: (nextRoute: AppRoute, options?: { trackingCode?: string; hashSection?: string }) => void;
  activeTrackingCode: string;
  setActiveTrackingCode: (code: string) => void;
  lookupTrackingOrder: (code: string) => Promise<TrackingOrder | null>;

  sessionUser: SessionUser | null;
  authReady: boolean;
  authError: string | null;
  userProfile: UserProfileData;
  userPrivate: UserPrivateData;
  isSuperAdmin: boolean;
  isStaffUser: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (input: { displayName: string; email: string; phone: string; password: string; accountType: UserProfileData['accountType'] }) => Promise<void>;
  signOutUser: () => Promise<void>;
  saveUserProfile: (updates: {
    displayName: string;
    email: string;
    phone: string;
    preferredBranch: string;
    address: string;
  }) => Promise<void>;

  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  addToCart: (item: Omit<CartItem, 'id' | 'lineTotal'>) => void;
  updateCartQty: (id: string, delta: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;

  trackingOrders: Record<string, TrackingOrder>;
  customerOrders: TrackingOrder[];
  placeOrder: (input: PlaceOrderInput) => Promise<string>;

  submitQuoteRequest: (input: QuoteSubmissionInput) => Promise<string>;
  submitBulkInquiry: (contact: string) => Promise<string>;

  staffOrders: StaffOrderRow[];
  advanceStaffOrderStatus: (orderId: string) => Promise<void>;

  inventoryItems: InventoryAlertItem[];
  draftPurchaseOrder: (itemId: string) => Promise<void>;
  approvePurchaseOrder: (itemId: string) => Promise<void>;

  teamMembers: DirectoryMember[];
  addTeamMember: (input: { name: string; email: string; branch: string }) => Promise<void>;
  toggleTeamMemberStatus: (memberId: string) => Promise<void>;
}

const VALID_ROUTES: AppRoute[] = [
  'home',
  'snapprint',
  'schoolmate',
  'stickers',
  'documents',
  'checkout',
  'track',
  'auth',
  'customer',
  'staff',
  'admin',
];

const CART_STORAGE_KEY = 'printhub_cart_v1';

const DEFAULT_PROFILE: UserProfileData = {
  uid: '',
  displayName: 'Guest',
  role: 'customer',
  accountType: 'Student',
  branch: 'Main Branch',
  status: 'Active',
};

const DEFAULT_PRIVATE: UserPrivateData = {
  uid: '',
  email: '',
  phone: '',
  address: '',
  preferredBranch: 'Main Branch',
};

function getInitialRoute(): AppRoute {
  const hash = window.location.hash.replace('#', '').split('?')[0] as AppRoute;
  return VALID_ROUTES.includes(hash) ? hash : 'home';
}

function loadCartFromStorage(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return [];
  } catch {
    return [];
  }
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60) || 'id-item';
}


function paymentLabelForMethod(method: PlaceOrderInput['paymentMethod']): string {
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

async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const res = await fetch(path, {
    method: options.method || 'GET',
    headers,
    credentials: 'same-origin',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    let errMessage = `Request failed (${res.status})`;
    try {
      const parsed = (await res.json()) as { error?: string };
      if (parsed.error) errMessage = parsed.error;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(errMessage);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const [activeTrackingCode, setActiveTrackingCode] = useState<string>('');
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [userProfile, setUserProfile] = useState<UserProfileData>(DEFAULT_PROFILE);
  const [userPrivate, setUserPrivate] = useState<UserPrivateData>(DEFAULT_PRIVATE);

  const [cart, setCart] = useState<CartItem[]>(loadCartFromStorage);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  const [trackingOrders, setTrackingOrders] = useState<Record<string, TrackingOrder>>({});
  const [customerOrders, setCustomerOrders] = useState<TrackingOrder[]>([]);
  const [staffOrders, setStaffOrders] = useState<StaffOrderRow[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryAlertItem[]>([]);
  const [teamMembers, setTeamMembers] = useState<DirectoryMember[]>([]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(getInitialRoute());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const bootstrapFromMongoApi = useCallback(
    async (_user: SessionUser) => {
      const data = await apiFetch<BootstrapResponse>('/api/bootstrap', { method: 'POST', body: {} });
      setUserProfile({
        uid: data.user.uid,
        displayName: data.user.displayName,
        role: data.user.role,
        accountType: data.user.accountType,
        branch: data.user.branch,
        status: data.user.status,
      });
      setUserPrivate({
        uid: data.user.uid,
        email: data.user.email,
        phone: data.user.phone,
        address: data.user.address,
        preferredBranch: data.user.preferredBranch,
      });
      const nextMap: Record<string, TrackingOrder> = {};
      (data.orders || []).forEach((order) => { nextMap[order.orderId] = order; });
      setTrackingOrders(nextMap);
      setCustomerOrders(data.orders || []);
      const liveRows: StaffOrderRow[] = (data.staffOrders || []).map((order) => ({
        orderId: order.orderId,
        customerName: order.customerName,
        shop: order.shop === 'Multi-Shop' ? 'Document Printing' : order.shop,
        jobItems: order.summary,
        paymentLabel: order.paymentRef
          ? `${paymentLabelForMethod(order.paymentMethod)} · Ref ${order.paymentRef}`
          : paymentLabelForMethod(order.paymentMethod),
        total: Number(order.total || 0),
        status: order.status,
        fileAssets: order.fileAssets || [],
      }));
      setStaffOrders(liveRows);
      setInventoryItems(data.inventory || []);
      setTeamMembers(data.teamMembers || []);
      return data.user;
    },
    []
  );

  useEffect(() => {
    let active = true;
    apiFetch<{ user: UserProfileData & UserPrivateData }>('/api/auth/me')
      .then(async ({ user }) => {
        if (!active) return;
        const sessionUser: SessionUser = { uid: user.uid, email: user.email, authenticated: true };
        setSessionUser(sessionUser);
        await bootstrapFromMongoApi(sessionUser);
      })
      .catch(() => {
        if (!active) return;
        setSessionUser(null);
        setUserProfile(DEFAULT_PROFILE);
        setUserPrivate(DEFAULT_PRIVATE);
      })
      .finally(() => { if (active) setAuthReady(true); });
    return () => { active = false; };
  }, [bootstrapFromMongoApi]);

  const isSuperAdmin = useMemo(
    () =>
      Boolean(
        sessionUser && userProfile.role === 'admin'
      ),
    [sessionUser, userProfile.role]
  );

  const isStaffUser = useMemo(
    () => isSuperAdmin || (Boolean(sessionUser?.authenticated) && userProfile.role === 'staff'),
    [sessionUser, isSuperAdmin, userProfile.role]
  );

  const navigate = useCallback(
    (nextRoute: AppRoute, options?: { trackingCode?: string; hashSection?: string }) => {
      if (options?.trackingCode) {
        setActiveTrackingCode(options.trackingCode);
      }
      setRoute(nextRoute);
      window.location.hash = `#${nextRoute}`;
      setCartDrawerOpen(false);
      if (options?.hashSection) {
        window.setTimeout(() => {
          const target = document.getElementById(options.hashSection!);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    []
  );

  const lookupTrackingOrder = useCallback(
    async (code: string): Promise<TrackingOrder | null> => {
      const cleaned = code.trim().toUpperCase();
      if (!cleaned) return null;
      if (trackingOrders[cleaned]) return trackingOrders[cleaned];

      try {
        const order = await apiFetch<TrackingOrder>(
          `/api/orders/track/${encodeURIComponent(cleaned)}`
        );
        setTrackingOrders((prev) => ({ ...prev, [order.orderId]: order }));
        return order;
      } catch {
        return null;
      }
    },
    [trackingOrders]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      try {
        const { user } = await apiFetch<{ user: UserProfileData & UserPrivateData }>('/api/auth/login', {
          method: 'POST', body: { email, password },
        });
        const sessionUser: SessionUser = { uid: user.uid, email: user.email, authenticated: true };
        setSessionUser(sessionUser);
        const synced = await bootstrapFromMongoApi(sessionUser);
        navigate(synced?.role === 'admin' ? 'admin' : synced?.role === 'staff' ? 'staff' : 'customer');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to sign in right now.';
        setAuthError(message);
        throw err;
      }
    },
    [bootstrapFromMongoApi, navigate]
  );

  const registerWithEmail = useCallback(
    async (input: { displayName: string; email: string; phone: string; password: string; accountType: UserProfileData['accountType'] }) => {
      setAuthError(null);
      try {
        const { user } = await apiFetch<{ user: UserProfileData & UserPrivateData }>('/api/auth/register', {
          method: 'POST', body: input,
        });
        const sessionUser: SessionUser = { uid: user.uid, email: user.email, authenticated: true };
        setSessionUser(sessionUser);
        const synced = await bootstrapFromMongoApi(sessionUser);
        navigate(synced?.role === 'admin' ? 'admin' : synced?.role === 'staff' ? 'staff' : 'customer');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to create your account right now.';
        setAuthError(message);
        throw err;
      }
    },
    [bootstrapFromMongoApi, navigate]
  );

  const signOutUser = useCallback(async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setSessionUser(null);
    setUserProfile(DEFAULT_PROFILE);
    setUserPrivate(DEFAULT_PRIVATE);
    navigate('home');
  }, [navigate]);

  const saveUserProfile = useCallback(
    async (updates: {
      displayName: string;
      email: string;
      phone: string;
      preferredBranch: string;
      address: string;
    }) => {
      setUserProfile((prev) => ({
        ...prev,
        displayName: updates.displayName,
        branch: updates.preferredBranch,
      }));
      setUserPrivate((prev) => ({
        ...prev,
        email: updates.email,
        phone: updates.phone,
        preferredBranch: updates.preferredBranch,
        address: updates.address,
      }));

      if (sessionUser?.authenticated) {
        await apiFetch('/api/profile', {
          method: 'PATCH',
          body: updates,
        });
      }
    },
    [sessionUser]
  );

  const addToCart = useCallback((item: Omit<CartItem, 'id' | 'lineTotal'>) => {
    const lineTotal = Number((item.unitPrice * item.quantity).toFixed(2));
    const newItem: CartItem = {
      ...item,
      id: `${sanitizeId(item.shop)}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      lineTotal,
    };
    setCart((prev) => [...prev, newItem]);
  }, []);

  const updateCartQty = useCallback((id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return {
            ...item,
            quantity: nextQty,
            lineTotal: Number((item.unitPrice * nextQty).toFixed(2)),
          };
        })
        .filter((x): x is CartItem => x !== null)
    );
  }, []);

  const removeFromCart = useCallback((id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.lineTotal, 0),
    [cart]
  );

  const placeOrder = useCallback(
    async (input: PlaceOrderInput): Promise<string> => {
      if (!sessionUser) throw new Error('Please sign in before placing an order.');
      if (cart.length === 0) throw new Error('Your cart is empty.');
      const { order } = await apiFetch<{ order: TrackingOrder }>('/api/orders', {
        method: 'POST',
        body: {
          customerName: input.customerName,
          fulfillment: input.fulfillment,
          deliveryAddress: input.deliveryAddress,
          paymentMethod: input.paymentMethod,
          paymentRef: input.paymentRef,
          items: cart.map((item) => ({
            shop: item.shop,
            title: item.title,
            details: item.details,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            fileAssets: item.fileAssets || [],
          })),
        },
      });

      setTrackingOrders((prev) => ({ ...prev, [order.orderId]: order }));
      setCustomerOrders((prev) => [order, ...prev]);
      setStaffOrders((prev) => [
        {
          orderId: order.orderId,
          customerName: order.customerName,
          shop: order.shop === 'Multi-Shop' ? 'Document Printing' : order.shop,
          jobItems: order.summary,
          paymentLabel: order.paymentRef
            ? `${paymentLabelForMethod(order.paymentMethod)} · Ref ${order.paymentRef}`
            : paymentLabelForMethod(order.paymentMethod),
          total: order.total,
          status: order.status,
        },
        ...prev,
      ]);
      setActiveTrackingCode(order.orderId);
      return order.orderId;
    },
    [cart, sessionUser]
  );

  const submitQuoteRequest = useCallback(
    async (input: QuoteSubmissionInput): Promise<string> => {
      if (sessionUser?.authenticated) {
        const { quote } = await apiFetch<{ quote: { quoteId: string } }>('/api/quotes', {
          method: 'POST',
          body: input,
        });
        return quote.quoteId;
      }
      throw new Error('Please sign in before submitting a quotation request.');
    },
    [sessionUser]
  );

  const submitBulkInquiry = useCallback(
    async (contact: string): Promise<string> => {
      if (sessionUser?.authenticated) {
        const { inquiry } = await apiFetch<{ inquiry: { inquiryId: string } }>(
          '/api/bulk-inquiries',
          {
            method: 'POST',
            body: { contact },
          }
        );
        return inquiry.inquiryId;
      }
      throw new Error('Please sign in before submitting a bulk inquiry.');
    },
    [sessionUser]
  );

  const advanceStaffOrderStatus = useCallback(
    async (orderId: string) => {
      const target = staffOrders.find((r) => r.orderId === orderId);
      if (!target) return;

      let nextStatus: OrderStatus = 'Ready';
      if (target.status === 'Verify Payment') nextStatus = 'Queued';
      else if (target.status === 'Queued') nextStatus = 'Printing';
      else if (target.status === 'Printing') nextStatus = 'Ready';
      else if (target.status === 'Ready') nextStatus = 'Completed';
      else return;

      setStaffOrders((prev) =>
        prev.map((row) => (row.orderId === orderId ? { ...row, status: nextStatus } : row))
      );

      setTrackingOrders((prev) => {
        const existing = prev[orderId];
        if (!existing) return prev;
        return {
          ...prev,
          [orderId]: {
            ...existing,
            status: nextStatus,
            step3Done: nextStatus === 'Ready' || nextStatus === 'Completed',
            step4Done: nextStatus === 'Ready' || nextStatus === 'Completed',
          },
        };
      });

      if (sessionUser?.authenticated && isStaffUser) {
        await apiFetch(`/api/staff/orders/${encodeURIComponent(orderId)}/status`, {
          method: 'PATCH',
        }).catch((err) => {
          console.error('Unable to update order status in MongoDB:', err);
        });
      }
    },
    [sessionUser, isStaffUser, staffOrders]
  );

  const draftPurchaseOrder = useCallback(
    async (itemId: string) => {
      setInventoryItems((prev) =>
        prev.map((item) =>
          item.itemId === itemId ? { ...item, poStatus: 'PO Drafted' } : item
        )
      );

      if (sessionUser?.authenticated && isStaffUser) {
        await apiFetch(`/api/staff/inventory/${encodeURIComponent(itemId)}/draft-po`, {
          method: 'POST',
        }).catch((err) => {
          console.error('Unable to draft PO in MongoDB:', err);
        });
      }
    },
    [sessionUser, isStaffUser]
  );

  const approvePurchaseOrder = useCallback(
    async (itemId: string) => {
      setInventoryItems((prev) =>
        prev.map((item) =>
          item.itemId === itemId ? { ...item, poStatus: 'PO Approved' } : item
        )
      );

      if (sessionUser?.authenticated && isSuperAdmin) {
        await apiFetch(`/api/admin/inventory/${encodeURIComponent(itemId)}/approve-po`, {
          method: 'POST',
        }).catch((err) => {
          console.error('Unable to approve PO in MongoDB:', err);
        });
      }
    },
    [sessionUser, isSuperAdmin]
  );

  const addTeamMember = useCallback(
    async (input: { name: string; email: string; branch: string }) => {
      if (sessionUser?.authenticated && isSuperAdmin) {
        const { member } = await apiFetch<{ member: DirectoryMember }>('/api/admin/team', {
          method: 'POST',
          body: input,
        });
        setTeamMembers((prev) => [member, ...prev]);
        return;
      }

      const memberId = sanitizeId(`mem-${input.name.toLowerCase()}-${Date.now()}`);
      const newMember: DirectoryMember = {
        memberId,
        name: input.name.trim(),
        email: input.email.trim(),
        roleLabel: 'Staff · Associate',
        roleType: 'Staff',
        branch: input.branch,
        status: 'Active',
      };
      setTeamMembers((prev) => [newMember, ...prev]);
    },
    [sessionUser, isSuperAdmin]
  );

  const toggleTeamMemberStatus = useCallback(
    async (memberId: string) => {
      const target = teamMembers.find((m) => m.memberId === memberId);
      if (!target) return;
      const nextStatus: 'Active' | 'Suspended' =
        target.status === 'Active' ? 'Suspended' : 'Active';

      setTeamMembers((prev) =>
        prev.map((m) => (m.memberId === memberId ? { ...m, status: nextStatus } : m))
      );

      if (sessionUser?.authenticated && isSuperAdmin) {
        await apiFetch(`/api/admin/team/${encodeURIComponent(memberId)}/status`, {
          method: 'PATCH',
        }).catch((err) => {
          console.error('Unable to toggle member status in MongoDB:', err);
        });
      }
    },
    [sessionUser, isSuperAdmin, teamMembers]
  );

  const value: AppContextValue = {
    route,
    navigate,
    activeTrackingCode,
    setActiveTrackingCode,
    lookupTrackingOrder,
    sessionUser,
    authReady,
    authError,
    userProfile,
    userPrivate,
    isSuperAdmin,
    isStaffUser,
    signInWithEmail,
    registerWithEmail,
    signOutUser,
    saveUserProfile,
    cart,
    cartCount,
    cartSubtotal,
    cartDrawerOpen,
    setCartDrawerOpen,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    trackingOrders,
    customerOrders,
    placeOrder,
    submitQuoteRequest,
    submitBulkInquiry,
    staffOrders,
    advanceStaffOrderStatus,
    inventoryItems,
    draftPurchaseOrder,
    approvePurchaseOrder,
    teamMembers,
    addTeamMember,
    toggleTeamMemberStatus,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
