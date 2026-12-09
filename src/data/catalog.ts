export type AppRoute =
  | 'home'
  | 'snapprint'
  | 'schoolmate'
  | 'stickers'
  | 'documents'
  | 'checkout'
  | 'track'
  | 'auth'
  | 'customer'
  | 'staff'
  | 'admin';

export type ShopName =
  | 'Document Printing'
  | 'SnapPrintPH'
  | 'SchoolMate Supplies'
  | 'Sticker & Tarpaulin'
  | 'Multi-Shop';

export type OrderStatus =
  | 'Verify Payment'
  | 'Queued'
  | 'Printing'
  | 'Ready'
  | 'Out for delivery'
  | 'Completed';

export interface PrintFileAsset { publicId: string; resourceType: 'image' | 'raw'; originalFilename: string; format?: string; }

export interface CartItem {
  id: string;
  shop: Exclude<ShopName, 'Multi-Shop'>;
  title: string;
  details: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  fileAssets?: PrintFileAsset[];
}

export interface TrackingOrder {
  orderId: string;
  customerName: string;
  shop: ShopName;
  summary: string;
  fulfillment: 'pickup' | 'delivery';
  fulfillmentLabel: string;
  deliveryAddress: string;
  paymentMethod: 'gcash' | 'maya' | 'bank' | 'card' | 'cash';
  paymentRef: string;
  total: number;
  status: OrderStatus;
  dateLabel: string;
  step1Desc: string;
  step1Time: string;
  step2Desc: string;
  step2Time: string;
  step3Desc: string;
  step3Time: string;
  step4Desc: string;
  step4Time: string;
  step3Done: boolean;
  step4Done: boolean;
}

export interface InventoryAlertItem {
  itemId: string;
  name: string;
  shop: string;
  branch: string;
  stockQty: number;
  unit: string;
  minThreshold: number;
  poStatus: 'None' | 'PO Drafted' | 'PO Approved';
}

export interface DirectoryMember {
  memberId: string;
  name: string;
  email: string;
  roleLabel: string;
  roleType: 'Staff' | 'Customer';
  branch: string;
  status: 'Active' | 'Suspended';
}


export const IMAGES = {
  hero: 'https://lh3.googleusercontent.com/aida/ALJJyrDr0fkFpYdKl1LufQjlZ8DVFUIpCHyMOYj2Wg388J7rTJgDxtr_dTF4XqzgnMwUFt_nZCBTL5BmoKrbWgicrXgZmNZIkvI-K_saMAJGbpMTUV0DcE93bQwx_5EFcUJp9kfcKKuQTlaqwinMZivFSarf-4g8dTujVD8DZW0k61bwQFoWf9yVO43yut7XAuYbxELzCebQSu_6nZYqGDV5bvhUg8QWT_qbEXugCFEUVSGGTy0tPcFTYw',
  snapprint:
    'https://lh3.googleusercontent.com/aida/ALJJyrDaPnTzF8BDsLOAQaeE-Ajt4U-VaJwm5hIFezXyM86T_cjsFAIcJuxcaVEXb2NTr3DKdQ75PB3fh15OtfX4gt-PgjYN73urKtLGUTDDYJK1i9Cucn5dUYaKTZFFd0hUEnBYy7w0Wl5ZEZ7GrZ0LSSu_-pcS1IRGFCYtG2k-tbDk3Z4mqTl1rzaW6ZDu8BBkCLDl-wXYJmFq2GuumKj016UByi2Zff0uxq-pwnX_y1syyxeysZIrDe8',
  schoolmate:
    'https://lh3.googleusercontent.com/aida/ALJJyrAi5YOE3ASbQ6JRe5p1IpIU-jZMHePn1IlEkgOnssSOPOC0kV1cUJ8UoZqLFYzFWAam35dE6AcM-G8YUhBfNMu5ecSleQ-7eylfJuzvS4JhAGmrXcwYEk1At3YfyI1_E-6SJzCKXQzMvSJyobw03OkDhexnQcg8hYZsFgDQyAku8AvYCxHyK6jvJBCMwbXNXV8Vs4kyCjlMuuDENKvNft5PO2AyJnthWmllgGV_9CwoQlaDh-rER-oWnQ',
  stickers:
    'https://lh3.googleusercontent.com/aida/ALJJyrA6zVSG_C8I5zcdvquqCvL7ycJ6wnFeXeQ-xoPTWexhwCFVHKzjZN40e40t_AsDrtXfqTTLgHvJTmUHumuO-NynidDSeF07iAwyFro2lZ1CeKWO-DhtMWGXBLDrsCusjlKx_xcxv75LNYyTsPi3cppcAGzThutly6H_qisxL9lL98RxW_YOQqXtVRzPiqPLQWhkHCOjVj_iTou9zHX0BZC9c-Q4cXbTM4qbuLYZVFzh2BYCbTsgXw',
  documents:
    'https://lh3.googleusercontent.com/aida/ALJJyrCrN_7mRi2BYCD0tXXs0PJzwua7TXFctlW5DzBgznd2C7fFRCDDvokAv3MJ5HxRkYZmxoHZjcFo8oDomJZVOzIwXIMQpQioS-9A1qQTzVVsHbH_9ZVKIYBOnqnNJtBS_XQWz8Cr1IYPzJlK_Ycglb3X1USRkp-FsicdGaXb58FnxhvQISbhTYIZUl-VsV4IFX218r0PFAFyr7JNxnB89Aou43HBBlT1nKkgs-atLMkVam8KJdum7w4',
} as const;

export function formatPeso(amount: number): string {
  return (
    '₱' +
    amount.toLocaleString('en-PH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export interface ShopCardMeta {
  id: string;
  route: AppRoute;
  name: string;
  dropdownSubtitle: string;
  badgeLabel: string;
  description: string;
  priceFrom: string;
  image: string;
  imageAlt: string;
  accentBarClass: string;
  dotClass: string;
  badgeContainerClass: string;
}

export const SHOPS: ShopCardMeta[] = [
  {
    id: 'shop-snapprint',
    route: 'snapprint',
    name: 'SnapPrintPH',
    dropdownSubtitle: 'Photo printing',
    badgeLabel: 'Photo Printing',
    description:
      'Crisp 3R/4R prints, rush ID photos, and Polaroid-style keepsakes on glossy or matte paper.',
    priceFrom: 'From ₱8.00 / print',
    image: IMAGES.snapprint,
    imageAlt: 'Glossy 4R photo prints, ID pictures, and Polaroid-style prints',
    accentBarClass: 'bg-accent-orange',
    dotClass: 'bg-accent-orange',
    badgeContainerClass: 'bg-accent-orange-container text-on-accent-orange-container',
  },
  {
    id: 'shop-schoolmate',
    route: 'schoolmate',
    name: 'SchoolMate Supplies',
    dropdownSubtitle: 'School supplies store',
    badgeLabel: 'School Supplies',
    description:
      'Notebooks, pens, bond paper reams, art kits, and classroom essentials ready to pack.',
    priceFrom: 'From ₱15.00 / item',
    image: IMAGES.schoolmate,
    imageAlt: 'Notebooks, gel pens, highlighters, and student stationery supplies',
    accentBarClass: 'bg-accent-yellow',
    dotClass: 'bg-accent-yellow',
    badgeContainerClass: 'bg-accent-yellow-container text-on-accent-yellow-container',
  },
  {
    id: 'shop-stickers',
    route: 'stickers',
    name: 'Sticker & Tarpaulin Printing',
    dropdownSubtitle: 'Custom decals & banners',
    badgeLabel: 'Stickers & Tarpaulin',
    description:
      'Waterproof vinyl stickers, org decals, and vibrant event tarpaulins with eyelets.',
    priceFrom: 'From ₱45.00 / sheet',
    image: IMAGES.stickers,
    imageAlt: 'Custom die-cut vinyl stickers and rolled tarpaulin banner',
    accentBarClass: 'bg-accent-pink',
    dotClass: 'bg-accent-pink',
    badgeContainerClass: 'bg-accent-pink-container text-on-accent-pink-container',
  },
  {
    id: 'shop-documents',
    route: 'documents',
    name: 'Document Printing',
    dropdownSubtitle: 'Modules, thesis & PDFs',
    badgeLabel: 'Document Printing',
    description:
      'A4, Short, and Long printing, thesis binding, and class modules in black or full color.',
    priceFrom: 'From ₱2.00 / page',
    image: IMAGES.documents,
    imageAlt: 'Printed A4 thesis pages, ring-bound modules, and document folders',
    accentBarClass: 'bg-accent-teal',
    dotClass: 'bg-accent-teal',
    badgeContainerClass: 'bg-accent-teal-container text-on-accent-teal-container',
  },
];

export const DEFAULT_CART_ITEMS: CartItem[] = [
  {
    id: 'default-doc-1',
    shop: 'Document Printing',
    title: 'Document Printing',
    details: 'BIO101_Lab_Manual.pdf · 3 copies, Spiral',
    quantity: 1,
    unitPrice: 279,
    lineTotal: 279,
  },
  {
    id: 'default-school-2',
    shop: 'SchoolMate Supplies',
    title: 'SchoolMate Supplies',
    details: 'Gel Pens (0.5mm, 6 pcs) × 1',
    quantity: 1,
    unitPrice: 95,
    lineTotal: 95,
  },
];

export interface SchoolMateBundle {
  id: string;
  gradeLabel: string;
  title: string;
  description: string;
  price: number;
}

export const SCHOOLMATE_BUNDLES: SchoolMateBundle[] = [
  {
    id: 'bundle-elem',
    gradeLabel: 'Grades 1–6',
    title: 'Elementary Starter Pack',
    description:
      '6 composition notebooks, 3 pencils, 16-color crayons, scissors, glue stick, and plastic envelope.',
    price: 349,
  },
  {
    id: 'bundle-jhs',
    gradeLabel: 'Grades 7–10',
    title: 'Junior High Pack',
    description:
      '8 spiral notebooks, 3 gel pens, 2 highlighters, intermediate pad, ruler, and scientific folder.',
    price: 485,
  },
  {
    id: 'bundle-shs',
    gradeLabel: 'SHS & College',
    title: 'Senior High & College Kit',
    description:
      '4 B5 grid notebooks, 100 sheets A4 bond paper, 4 pastel highlighters, correction tape, and mesh pouch.',
    price: 620,
  },
];

export interface SchoolMateProduct {
  id: string;
  category: 'notebooks' | 'pens' | 'art' | 'organizers';
  categoryLabel: string;
  title: string;
  description: string;
  price: number;
}

export const SCHOOLMATE_PRODUCTS: SchoolMateProduct[] = [
  {
    id: 'sm-a4-bond',
    category: 'notebooks',
    categoryLabel: 'Notebooks & Paper',
    title: 'A4 Bond Paper (80gsm)',
    description: '1 ream (500 sheets), bright white for crisp printing.',
    price: 215,
  },
  {
    id: 'sm-spiral-nb',
    category: 'notebooks',
    categoryLabel: 'Notebooks & Paper',
    title: 'Spiral Notebooks (5 pcs)',
    description: '80 leaves each, smooth ruled pages with sturdy cover.',
    price: 165,
  },
  {
    id: 'sm-gel-pens',
    category: 'pens',
    categoryLabel: 'Pens & Markers',
    title: 'Gel Pens (0.5mm, 6 pcs)',
    description: 'Quick-dry black and blue ink for neat note-taking.',
    price: 95,
  },
  {
    id: 'sm-highlighters',
    category: 'pens',
    categoryLabel: 'Pens & Markers',
    title: 'Pastel Highlighters (6 pcs)',
    description: 'Soft chisel-tip markers that do not bleed through paper.',
    price: 120,
  },
  {
    id: 'sm-oil-pastel',
    category: 'art',
    categoryLabel: 'Art & Craft',
    title: 'Oil Pastel & Crayon (24s)',
    description: 'Non-toxic, rich pigments for school posters and projects.',
    price: 145,
  },
  {
    id: 'sm-cartolina',
    category: 'art',
    categoryLabel: 'Art & Craft',
    title: 'Assorted Cartolina (10s)',
    description: 'Vibrant standard sheets for classroom charts and reports.',
    price: 85,
  },
  {
    id: 'sm-clear-env',
    category: 'organizers',
    categoryLabel: 'Organizers',
    title: 'Clear Envelope (Long)',
    description: 'Water-resistant snap envelope with 6 subject dividers.',
    price: 75,
  },
  {
    id: 'sm-mesh-pouch',
    category: 'organizers',
    categoryLabel: 'Organizers',
    title: 'Mesh Pencil Pouch',
    description: 'Fits pens, calculator, ruler, and flash drives neatly.',
    price: 65,
  },
];

export const INITIAL_TRACKING_ORDERS: Record<string, TrackingOrder> = {
  'PH-2026-8419': {
    orderId: 'PH-2026-8419',
    customerName: 'Maria Santos',
    shop: 'Document Printing',
    summary: '24p Lab Manual · Spiral Bound',
    fulfillment: 'pickup',
    fulfillmentLabel: 'Store Pickup · Katipunan Ave',
    deliveryAddress: '',
    paymentMethod: 'gcash',
    paymentRef: '892410394',
    total: 374,
    status: 'Printing',
    dateLabel: 'Dec 8, 2026',
    step1Desc: 'Order received for Document Printing & SchoolMate Supplies.',
    step1Time: 'Dec 8 · 9:15 AM',
    step2Desc: 'GCash payment verified (Ref: 892410394).',
    step2Time: 'Dec 8 · 9:18 AM',
    step3Desc: 'Printing & spiral binding your 24-page lab manual.',
    step3Time: 'In progress',
    step4Desc: 'Estimated ready for counter pickup by 10:15 AM.',
    step4Time: 'Upcoming',
    step3Done: false,
    step4Done: false,
  },
  'PH-2026-7902': {
    orderId: 'PH-2026-7902',
    customerName: 'Juan Dela Cruz',
    shop: 'SchoolMate Supplies',
    summary: 'SnapPrintPH (4R prints) & Elementary Pack',
    fulfillment: 'delivery',
    fulfillmentLabel: 'Metro Manila Delivery · QC',
    deliveryAddress: '28 Esteban Abada St, Loyola Heights, QC',
    paymentMethod: 'maya',
    paymentRef: '441098212',
    total: 560,
    status: 'Out for delivery',
    dateLabel: 'Dec 8, 2026',
    step1Desc: 'Order received for SnapPrintPH (4R prints) & Elementary Pack.',
    step1Time: 'Dec 8 · 8:05 AM',
    step2Desc: 'Maya payment verified (Ref: 441098212).',
    step2Time: 'Dec 8 · 8:07 AM',
    step3Desc: 'Printed, checked, and sealed in protective pouch.',
    step3Time: 'Dec 8 · 8:42 AM',
    step4Desc: 'Rider picked up order — arriving in ~20 mins.',
    step4Time: 'In transit',
    step3Done: true,
    step4Done: true,
  },
  'PH-2026-8395': {
    orderId: 'PH-2026-8395',
    customerName: 'Maria Santos',
    shop: 'SnapPrintPH',
    summary: '2×2 ID Package (12 pcs) + 4R Glossy (10 pcs)',
    fulfillment: 'pickup',
    fulfillmentLabel: 'Store Pickup · Katipunan Ave',
    deliveryAddress: '',
    paymentMethod: 'gcash',
    paymentRef: '882104911',
    total: 230,
    status: 'Ready',
    dateLabel: 'Dec 8, 2026',
    step1Desc: 'Order received for SnapPrintPH ID & Glossy Prints.',
    step1Time: 'Dec 8 · 8:20 AM',
    step2Desc: 'GCash payment verified (Ref: 882104911).',
    step2Time: 'Dec 8 · 8:22 AM',
    step3Desc: 'Color-calibrated prints trimmed and sleeved.',
    step3Time: 'Dec 8 · 8:50 AM',
    step4Desc: 'Ready at Counter 2 — present tracking code upon pickup.',
    step4Time: 'Ready now',
    step3Done: true,
    step4Done: true,
  },
};

export interface CustomerHistoryRow {
  orderId: string;
  shop: Exclude<ShopName, 'Multi-Shop'>;
  items: string;
  date: string;
  total: number;
  reorderRoute: AppRoute;
}

export const CUSTOMER_HISTORY_SEED: CustomerHistoryRow[] = [
  {
    orderId: 'PH-2026-7902',
    shop: 'SchoolMate Supplies',
    items: 'Elementary Starter Bundle + Pilot G2 Pens',
    date: 'Dec 1, 2026',
    total: 685,
    reorderRoute: 'schoolmate',
  },
  {
    orderId: 'PH-2026-7514',
    shop: 'Sticker & Tarpaulin',
    items: 'Org Week Tarpaulin (4×6 ft) + 50 Die-Cut Stickers',
    date: 'Nov 24, 2026',
    total: 1120,
    reorderRoute: 'stickers',
  },
  {
    orderId: 'PH-2026-7180',
    shop: 'Document Printing',
    items: 'Thesis Draft (A4, 88 pages, Ring Bound)',
    date: 'Nov 12, 2026',
    total: 490,
    reorderRoute: 'documents',
  },
  {
    orderId: 'PH-2026-6891',
    shop: 'SnapPrintPH',
    items: '5R Matte Prints (15 pcs)',
    date: 'Oct 29, 2026',
    total: 315,
    reorderRoute: 'snapprint',
  },
];

export interface InvoiceRecord {
  invoiceId: string;
  title: string;
  subtitle: string;
  total: number;
  status: 'Paid' | 'Pending';
}

export const CUSTOMER_INVOICES_SEED: InvoiceRecord[] = [
  {
    invoiceId: 'INV-2026-0841',
    title: 'Document Printing · Order PH-2026-8419',
    subtitle: 'Paid via GCash (Ref: 892410394) · Dec 8, 2026',
    total: 374,
    status: 'Paid',
  },
  {
    invoiceId: 'INV-2026-0812',
    title: 'SchoolMate Supplies · Order PH-2026-7902',
    subtitle: 'Paid via Maya (Ref: 441098212) · Dec 1, 2026',
    total: 685,
    status: 'Paid',
  },
  {
    invoiceId: 'INV-2026-0765',
    title: 'Sticker & Tarpaulin · Order PH-2026-7514',
    subtitle: 'Paid via BPI Bank Transfer · Nov 24, 2026',
    total: 1120,
    status: 'Paid',
  },
  {
    invoiceId: 'INV-2026-0710',
    title: 'Document Printing · Order PH-2026-7180',
    subtitle: 'Paid via GCash (Ref: 774120983) · Nov 12, 2026',
    total: 490,
    status: 'Paid',
  },
];

export interface StaffOrderRow {
  orderId: string;
  customerName: string;
  shop: Exclude<ShopName, 'Multi-Shop'>;
  jobItems: string;
  paymentLabel: string;
  total: number;
  status: OrderStatus;
  fileAssets?: PrintFileAsset[];
}

export const INITIAL_STAFF_ORDERS: StaffOrderRow[] = [
  {
    orderId: 'PH-2026-8419',
    customerName: 'Maria Santos',
    shop: 'Document Printing',
    jobItems: '24p Lab Manual · Spiral Bound',
    paymentLabel: 'GCash · Ref 892410394',
    total: 374,
    status: 'Printing',
  },
  {
    orderId: 'PH-2026-8420',
    customerName: 'Carlo Mendoza',
    shop: 'Sticker & Tarpaulin',
    jobItems: '3×5 ft Intramurals Tarpaulin',
    paymentLabel: 'Maya · Ref 510293844',
    total: 450,
    status: 'Verify Payment',
  },
  {
    orderId: 'PH-2026-8421',
    customerName: 'Elena Ramos',
    shop: 'SchoolMate Supplies',
    jobItems: 'Grade 4 Bundle (15 sets, bulk)',
    paymentLabel: 'BPI · Ref 994012831',
    total: 4125,
    status: 'Verify Payment',
  },
  {
    orderId: 'PH-2026-8422',
    customerName: 'Juan Dela Cruz',
    shop: 'SnapPrintPH',
    jobItems: '4R Satin Silk (25 pcs)',
    paymentLabel: 'GCash · Ref 330192841',
    total: 325,
    status: 'Queued',
  },
  {
    orderId: 'PH-2026-8423',
    customerName: 'Ana Villanueva',
    shop: 'Document Printing',
    jobItems: 'Long Reviewer (40p B&W, 3 copies)',
    paymentLabel: 'Cash on Pickup',
    total: 240,
    status: 'Queued',
  },
];

export const INITIAL_INVENTORY: InventoryAlertItem[] = [
  {
    itemId: 'inv-a4-bond-80',
    name: 'A4 Bond Paper 80gsm (Sub 24)',
    shop: 'Document Printing',
    branch: 'Katipunan',
    stockQty: 4,
    unit: 'reams',
    minThreshold: 15,
    poStatus: 'None',
  },
  {
    itemId: 'inv-glossy-4r-260',
    name: 'Glossy Photo Paper 4R (260gsm)',
    shop: 'SnapPrintPH',
    branch: 'Katipunan',
    stockQty: 1,
    unit: 'pack',
    minThreshold: 8,
    poStatus: 'None',
  },
  {
    itemId: 'inv-spiral-coils-16',
    name: 'Spiral Binding Coils (16mm Black)',
    shop: 'Binding & Supplies',
    branch: 'España',
    stockQty: 18,
    unit: 'pcs',
    minThreshold: 50,
    poStatus: 'None',
  },
];

export const INITIAL_TEAM_MEMBERS: DirectoryMember[] = [
  {
    memberId: 'mem-andrea-robles',
    name: 'Andrea Robles',
    email: 'andrea@printhub.ph',
    roleLabel: 'Super Admin',
    roleType: 'Staff',
    branch: 'All Branches',
    status: 'Active',
  },
  {
    memberId: 'mem-marco-reyes',
    name: 'Marco Reyes',
    email: 'marco@printhub.ph',
    roleLabel: 'Staff · Shift Lead',
    roleType: 'Staff',
    branch: 'Katipunan Ave',
    status: 'Active',
  },
  {
    memberId: 'mem-liza-villanueva',
    name: 'Liza Villanueva',
    email: 'liza@printhub.ph',
    roleLabel: 'Staff · Print Tech',
    roleType: 'Staff',
    branch: 'España Blvd',
    status: 'Active',
  },
  {
    memberId: 'mem-maria-santos',
    name: 'Maria Santos',
    email: 'maria.santos@up.edu.ph',
    roleLabel: 'Customer · Student',
    roleType: 'Customer',
    branch: 'Katipunan Ave',
    status: 'Active',
  },
  {
    memberId: 'mem-elena-ramos',
    name: 'Elena Ramos',
    email: 'elena.ramos@deped.gov.ph',
    roleLabel: 'Customer · Teacher',
    roleType: 'Customer',
    branch: 'Taft Ave',
    status: 'Active',
  },
];

export const ADMIN_PERIOD_DATA = {
  month: {
    label: 'Live analytics will appear after orders are recorded',
    total: 0,
    turnaround: '—',
    turnaroundNote: 'No completed orders yet',
    doc: 0,
    docMeta: '0 orders',
    school: 0,
    schoolMeta: '0 orders',
    sticker: 0,
    stickerMeta: '0 orders',
    snap: 0,
    snapMeta: '0 orders',
  },
  week: {
    label: 'Live analytics will appear after orders are recorded',
    total: 0,
    turnaround: '—',
    turnaroundNote: 'No completed orders yet',
    doc: 0,
    docMeta: '0 orders',
    school: 0,
    schoolMeta: '0 orders',
    sticker: 0,
    stickerMeta: '0 orders',
    snap: 0,
    snapMeta: '0 orders',
  },
  today: {
    label: 'Live analytics will appear after orders are recorded',
    total: 0,
    turnaround: '—',
    turnaroundNote: 'No completed orders yet',
    doc: 0,
    docMeta: '0 orders',
    school: 0,
    schoolMeta: '0 orders',
    sticker: 0,
    stickerMeta: '0 orders',
    snap: 0,
    snapMeta: '0 orders',
  },
} as const;

export const ADMIN_BEST_SELLERS: { rank: number; title: string; meta: string; revenue: number }[] = [];

