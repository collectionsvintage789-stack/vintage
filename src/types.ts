export type CategoryId = 'all' | string;

export type UserRole = 'client' | 'attendant' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type SaleSource = 'whatsapp' | 'in_store';
export type SaleStatus =
  | 'pending'
  | 'confirmed'
  | 'paid'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export interface ProductVariant {
  id: string;
  colorName: string;
  colorHex: string;
  image: string;
  gallery: string[];
}

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  categoryLabel: string;
  price: number;
  originalPrice?: number;
  stock?: number;
  lowStockThreshold?: number;
  sku?: string;
  active?: boolean;
  rating?: number;
  reviewCount?: number;
  description: string;
  fabricCare: string;
  sizes: string[];
  variants: ProductVariant[];
}

export interface CategoryRecord {
  id: string;
  label: string;
  sortOrder: number;
  active: boolean;
}

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  categoryLabel: string;
  price: number;
  variantId: string;
  colorName: string;
  colorHex: string;
  size: string;
  image: string;
  quantity: number;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  requestedRole: UserRole;
  status: AccountStatus;
  attendantApproved: boolean;
  phone?: string;
  deliveryLocation?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendantInvite {
  id: string;
  email: string;
  name: string;
  active: boolean;
  createdByUid: string;
  createdAt?: unknown;
}

export interface SaleItem {
  productId: string;
  name: string;
  colorName: string;
  size: string;
  quantity: number;
  unitPrice: number;
}

export interface SaleRecord {
  id: string;
  orderRef: string;
  customerUid: string;
  customerName: string;
  customerPhone?: string;
  deliveryLocation?: string;
  items: SaleItem[];
  totalAmount: number;
  source: SaleSource;
  status: SaleStatus;
  paymentMethod?: string;
  notes?: string;
  handledByUid?: string;
  handledByName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
