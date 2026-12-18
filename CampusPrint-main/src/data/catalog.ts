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
  /** True when this person has a real login account. Entries made by the old form do not. */
  hasLogin?: boolean;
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

export type PhotoSlot = 'hero' | 'documents' | 'snapprint' | 'stickers' | 'schoolmate';

/**
 * Photo slots. Put your own photos in /public/images (see public/images/README.md).
 * If a local photo is missing, the older hosted image is tried, then a designed placeholder.
 */
export const PHOTOS: Record<PhotoSlot, { src: string; fallbackSrc: string; alt: string; label: string; icon: string }> = {
  hero: {
    src: '/images/home/hero.jpg',
    fallbackSrc: IMAGES.hero,
    alt: 'Printed photos, stickers, notebooks and study handouts arranged on a clean desk',
    label: 'Campus Print',
    icon: 'print',
  },
  documents: {
    src: '/images/shops/documents.jpg',
    fallbackSrc: IMAGES.documents,
    alt: 'Printed A4 thesis pages, ring-bound modules and document folders',
    label: 'Document Printing',
    icon: 'description',
  },
  snapprint: {
    src: '/images/shops/snapprint.jpg',
    fallbackSrc: IMAGES.snapprint,
    alt: 'Glossy 4R photo prints, ID pictures and Polaroid-style prints',
    label: 'SnapPrintPH',
    icon: 'photo_camera',
  },
  stickers: {
    src: '/images/shops/stickers.jpg',
    fallbackSrc: IMAGES.stickers,
    alt: 'Custom die-cut vinyl stickers and a rolled tarpaulin banner',
    label: 'Sticker & Tarpaulin Printing',
    icon: 'sell',
  },
  schoolmate: {
    src: '/images/shops/schoolmate.jpg',
    fallbackSrc: IMAGES.schoolmate,
    alt: 'Notebooks, gel pens, highlighters and student stationery',
    label: 'SchoolMate Supplies',
    icon: 'edit_note',
  },
};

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
  imageFallback: string;
  imageIcon: string;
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
    image: PHOTOS.snapprint.src,
    imageFallback: PHOTOS.snapprint.fallbackSrc,
    imageIcon: PHOTOS.snapprint.icon,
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
    image: PHOTOS.schoolmate.src,
    imageFallback: PHOTOS.schoolmate.fallbackSrc,
    imageIcon: PHOTOS.schoolmate.icon,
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
    image: PHOTOS.stickers.src,
    imageFallback: PHOTOS.stickers.fallbackSrc,
    imageIcon: PHOTOS.stickers.icon,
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
    image: PHOTOS.documents.src,
    imageFallback: PHOTOS.documents.fallbackSrc,
    imageIcon: PHOTOS.documents.icon,
    imageAlt: 'Printed A4 thesis pages, ring-bound modules, and document folders',
    accentBarClass: 'bg-accent-teal',
    dotClass: 'bg-accent-teal',
    badgeContainerClass: 'bg-accent-teal-container text-on-accent-teal-container',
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

export interface StaffOrderRow {
  orderId: string;
  customerName: string;
  shop: Exclude<ShopName, 'Multi-Shop'>;
  jobItems: string;
  paymentLabel: string;
  total: number;
  status: OrderStatus;
  fileAssets?: PrintFileAsset[];
  dateLabel: string;
  createdAt?: string;
  paymentMethod?: TrackingOrder['paymentMethod'];
  fulfillment?: TrackingOrder['fulfillment'];
  itemCount?: number;
}


