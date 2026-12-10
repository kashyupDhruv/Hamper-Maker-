export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  displayOrder: number;
}

export interface ProductSize {
  label: string;
  priceDelta: number;
}

export interface Product {
  id: number;
  categoryId: number | null;
  categoryName?: string;
  categorySlug?: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  priceInr: number;
  discountPriceInr: number | null;
  stock: number;
  rating: string;
  reviewCount: number;
  occasion: string;
  isBestSeller: boolean;
  isTrending: boolean;
  isNewArrival: boolean;
  isActive: boolean;
  images: string[];
  sizes: ProductSize[];
  customOptions: string[];
}

export interface ReviewItem {
  id: number;
  productId: number;
  productName?: string;
  authorName: string;
  authorLocation: string;
  rating: number;
  comment: string;
  photoUrl: string | null;
  isVerified: boolean;
  isApproved: boolean;
  createdAt: string;
}

export interface StoreBanner {
  id: number;
  announcementText: string;
  headline: string;
  subtitle: string;
  ctaPrimaryText: string;
  ctaSecondaryText: string;
  imageUrl: string;
  isActive: boolean;
}

export interface CartItem {
  key: string;
  type: 'product' | 'custom_hamper';
  productId?: number;
  customHamperId?: number;
  slug?: string;
  title: string;
  imageUrl: string;
  unitPriceInr: number;
  quantity: number;
  sizeLabel: string;
  recipientName?: string;
  personalMessage?: string;
  deliveryDate?: string;
  customizationSummary?: string[];
  customHamperPayload?: {
    boxStyleId: string;
    boxStyleName: string;
    boxColorId: string;
    boxColorName: string;
    customMessage: string;
    referenceImageUrl?: string;
    addons: { id: string; category: string; name: string; priceInr: number; quantity: number }[];
  };
}

export interface CouponInfo {
  id: number;
  code: string;
  description: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr: number | null;
  usageLimit: number;
  usedCount: number;
  isActive: boolean;
}

export interface UserProfile {
  id: number;
  uid: string | null;
  email: string;
  fullName: string;
  phone: string | null;
  role: 'customer' | 'admin';
}

export interface SavedAddress {
  id: number;
  label: string;
  fullName: string;
  phone: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface OrderItemRecord {
  id: number;
  title: string;
  imageUrl: string;
  quantity: number;
  unitPriceInr: number;
  sizeLabel: string | null;
  recipientName: string | null;
  personalMessage: string | null;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  state: string;
  pincode: string;
  deliveryInstructions: string | null;
  deliveryDate: string | null;
  giftWrap: boolean;
  giftMessage: string | null;
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  giftWrapInr: number;
  totalInr: number;
  couponCode: string | null;
  paymentMethod: string;
  paymentStatus: string;
  upiTransactionRef?: string | null;
  status: string;
  trackingNumber: string | null;
  courierName: string | null;
  createdAt: string;
  items: OrderItemRecord[];
}

export interface PaymentConfig {
  upiEnabled: boolean;
  upiId: string;
  upiPayeeName: string;
  codEnabled: boolean;
}

export interface SavedCustomHamper {
  id: number;
  name: string;
  boxStyle: string;
  boxColor: string;
  customMessage: string;
  referenceImageUrl: string | null;
  totalPriceInr: number;
  status: string;
  createdAt: string;
  items: { id: number; category: string; itemName: string; priceInr: number; quantity: number }[];
}

export type PageRoute =
  | 'home'
  | 'shop'
  | 'product'
  | 'builder'
  | 'cart'
  | 'checkout'
  | 'tracking'
  | 'account'
  | 'admin'
  | 'contact'
  | 'faq'
  | 'policy';

export type PolicyKey = 'shipping' | 'returns' | 'privacy' | 'terms';
