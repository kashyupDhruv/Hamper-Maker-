export interface CartLineInput {
  unitPriceInr: number;
  quantity: number;
}

export interface CouponInput {
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr?: number | null;
  isActive: boolean;
  usageLimit: number;
  usedCount: number;
  expiresAt?: Date | string | null;
}

export interface CartTotals {
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  giftWrapInr: number;
  totalInr: number;
  freeShippingThresholdInr: number;
  amountToFreeShippingInr: number;
}

export const FREE_SHIPPING_THRESHOLD_INR = 2999;
export const STANDARD_SHIPPING_INR = 149;
export const LUXURY_GIFT_WRAP_INR = 199;

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function calculateCouponDiscount(
  subtotalInr: number,
  coupon: CouponInput | null | undefined,
  now: Date = new Date(),
): { valid: boolean; discountInr: number; reason?: string } {
  if (!coupon) {
    return { valid: false, discountInr: 0, reason: 'Coupon not found' };
  }
  if (!coupon.isActive) {
    return { valid: false, discountInr: 0, reason: 'This coupon is no longer active' };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < now.getTime()) {
    return { valid: false, discountInr: 0, reason: 'This coupon has expired' };
  }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discountInr: 0, reason: 'Coupon redemption limit reached' };
  }
  if (subtotalInr < coupon.minOrderInr) {
    return {
      valid: false,
      discountInr: 0,
      reason: `Minimum order of ${formatInr(coupon.minOrderInr)} required`,
    };
  }

  let discount = 0;
  if (coupon.discountType === 'percent') {
    discount = Math.round((subtotalInr * coupon.discountValue) / 100);
    if (coupon.maxDiscountInr && coupon.maxDiscountInr > 0) {
      discount = Math.min(discount, coupon.maxDiscountInr);
    }
  } else {
    discount = Math.round(coupon.discountValue);
  }
  discount = Math.max(0, Math.min(discount, subtotalInr));
  return { valid: true, discountInr: discount };
}

export function calculateCartTotals(
  items: CartLineInput[],
  options: {
    giftWrap?: boolean;
    coupon?: CouponInput | null;
    now?: Date;
  } = {},
): CartTotals {
  const subtotalInr = items.reduce((acc, item) => {
    const qty = Math.max(0, Math.floor(item.quantity));
    const price = Math.max(0, Math.round(item.unitPriceInr));
    return acc + qty * price;
  }, 0);

  if (subtotalInr === 0) {
    return {
      subtotalInr: 0,
      discountInr: 0,
      shippingInr: 0,
      giftWrapInr: 0,
      totalInr: 0,
      freeShippingThresholdInr: FREE_SHIPPING_THRESHOLD_INR,
      amountToFreeShippingInr: FREE_SHIPPING_THRESHOLD_INR,
    };
  }

  const couponResult = options.coupon
    ? calculateCouponDiscount(subtotalInr, options.coupon, options.now)
    : { valid: false, discountInr: 0 };
  const discountInr = couponResult.valid ? couponResult.discountInr : 0;
  const afterDiscount = Math.max(0, subtotalInr - discountInr);
  const shippingInr = afterDiscount >= FREE_SHIPPING_THRESHOLD_INR ? 0 : STANDARD_SHIPPING_INR;
  const giftWrapInr = options.giftWrap ? LUXURY_GIFT_WRAP_INR : 0;
  const totalInr = afterDiscount + shippingInr + giftWrapInr;
  const amountToFreeShippingInr = Math.max(0, FREE_SHIPPING_THRESHOLD_INR - afterDiscount);

  return {
    subtotalInr,
    discountInr,
    shippingInr,
    giftWrapInr,
    totalInr,
    freeShippingThresholdInr: FREE_SHIPPING_THRESHOLD_INR,
    amountToFreeShippingInr,
  };
}

export interface CustomHamperCatalogOption {
  id: string;
  category:
    | 'flowers'
    | 'chocolates'
    | 'perfumes'
    | 'jewellery'
    | 'accessories'
    | 'cards'
    | 'personalized';
  name: string;
  subtitle: string;
  priceInr: number;
}

export interface BoxStyleOption {
  id: string;
  name: string;
  description: string;
  priceInr: number;
}

export interface BoxColorOption {
  id: string;
  name: string;
  hex: string;
  ribbonHex: string;
}

export const HAMPER_BOX_STYLES: BoxStyleOption[] = [
  {
    id: 'magnetic-keepsake',
    name: 'Signature Magnetic Keepsake Box',
    description: 'Rigid linen-wrapped box with champagne satin bow',
    priceInr: 550,
  },
  {
    id: 'velvet-chest',
    name: 'Velvet Keepsake Chest',
    description: 'Plush velvet chest with gold clasp and cream satin lining',
    priceInr: 950,
  },
  {
    id: 'hatbox-round',
    name: 'Parisian Round Hatbox',
    description: 'Sculptural circular florist box with ribbon handles',
    priceInr: 750,
  },
  {
    id: 'leatherette-trunk',
    name: 'Ivory Leatherette Trunk',
    description: 'Heirloom travel-inspired gift trunk with brass hardware',
    priceInr: 1450,
  },
];

export const HAMPER_BOX_COLORS: BoxColorOption[] = [
  { id: 'blush-pink', name: 'Blush Pink', hex: '#F8DDE5', ribbonHex: '#D6B16D' },
  { id: 'dusty-rose', name: 'Dusty Rose', hex: '#E9A8BA', ribbonHex: '#FFF9F5' },
  { id: 'champagne-cream', name: 'Champagne Cream', hex: '#F7EFE6', ribbonHex: '#D6B16D' },
  { id: 'ivory-pearl', name: 'Ivory Pearl', hex: '#FFFFFF', ribbonHex: '#E9A8BA' },
  { id: 'mauve-velvet', name: 'Mauve Velvet', hex: '#C68CA0', ribbonHex: '#D6B16D' },
];

export const CUSTOM_HAMPER_ADDONS: CustomHamperCatalogOption[] = [
  // Flowers
  { id: 'fl-blush-roses', category: 'flowers', name: 'Fresh Blush Garden Roses (6 stems)', subtitle: 'Hand-conditioned & hydrated', priceInr: 599 },
  { id: 'fl-eternal-roses', category: 'flowers', name: 'Preserved Eternal Rose Duo', subtitle: 'Lasts up to 12 months', priceInr: 899 },
  { id: 'fl-dried-pampas', category: 'flowers', name: 'Dried Bunny Tails & Baby’s Breath', subtitle: 'Pastel everlasting bouquet', priceInr: 399 },
  // Chocolates
  { id: 'ch-belgian-12', category: 'chocolates', name: 'Belgian Assorted Pralines (12 pcs)', subtitle: 'Gold-dusted ganache collection', priceInr: 749 },
  { id: 'ch-ruby-bark', category: 'chocolates', name: 'Ruby Rose & Pistachio Chocolate Bark', subtitle: 'Artisanal Belgian ruby cacao', priceInr: 499 },
  { id: 'ch-macarons', category: 'chocolates', name: 'French Pastel Macarons (6 pcs)', subtitle: 'Rose, pistachio, vanilla bean', priceInr: 549 },
  // Perfumes
  { id: 'pf-peony-silk', category: 'perfumes', name: 'Peony & Silk Eau de Parfum (30ml)', subtitle: 'Notes of white peony & cashmere', priceInr: 1299 },
  { id: 'pf-rose-oud', category: 'perfumes', name: 'Velvet Rose & Amber Mist (50ml)', subtitle: 'Warm evening floral mist', priceInr: 899 },
  // Jewellery
  { id: 'jw-pearl-drops', category: 'jewellery', name: '18k Gold-Plated Pearl Drop Earrings', subtitle: 'Presented in blush velvet case', priceInr: 1199 },
  { id: 'jw-heart-locket', category: 'jewellery', name: 'Dainty Champagne Heart Pendant', subtitle: 'Anti-tarnish heirloom finish', priceInr: 1399 },
  // Accessories
  { id: 'ac-silk-mask', category: 'accessories', name: 'Mulberry Blush Silk Eye Mask & Scrunchie', subtitle: '100% pure 22-momme silk', priceInr: 699 },
  { id: 'ac-rose-roller', category: 'accessories', name: 'Rose Quartz Facial Roller', subtitle: 'Natural cooling stone', priceInr: 649 },
  { id: 'ac-peony-candle', category: 'accessories', name: 'Hand-Poured Peony Soy Candle', subtitle: '45-hour clean floral burn', priceInr: 599 },
  // Greeting Cards
  { id: 'cd-gold-foil', category: 'cards', name: 'Gold-Foiled Keepsake Card', subtitle: 'Hand-calligraphed note inside', priceInr: 149 },
  { id: 'cd-wax-seal', category: 'cards', name: 'Deckle-Edge Wax-Sealed Love Letter', subtitle: 'Burgundy botanical wax seal', priceInr: 249 },
  // Personalized Gifts
  { id: 'ps-monogram-mug', category: 'personalized', name: 'Monogrammed Gold-Rim Ceramic Cup', subtitle: 'Custom initial in 24k gold glaze', priceInr: 599 },
  { id: 'ps-ribbon-name', category: 'personalized', name: 'Custom Foil-Printed Name on Box Lid', subtitle: 'Recipient’s name in gold foil', priceInr: 299 },
  { id: 'ps-polaroid-strip', category: 'personalized', name: 'Printed Memory Polaroids (Set of 4)', subtitle: 'Matte archival keepsake prints', priceInr: 249 },
];

export function calculateCustomHamperPrice(
  boxStyleId: string,
  selectedAddonIds: { id: string; quantity: number }[],
): number {
  const box = HAMPER_BOX_STYLES.find((b) => b.id === boxStyleId);
  const boxPrice = box ? box.priceInr : 0;
  const addonsTotal = selectedAddonIds.reduce((sum, entry) => {
    const addon = CUSTOM_HAMPER_ADDONS.find((a) => a.id === entry.id);
    if (!addon) return sum;
    return sum + addon.priceInr * Math.max(1, Math.floor(entry.quantity));
  }, 0);
  return boxPrice + addonsTotal;
}

export interface PincodeServiceability {
  serviceable: boolean;
  pincode: string;
  cityHint: string;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  expressAvailable: boolean;
  codAvailable: boolean;
  message: string;
}

export function checkPincodeServiceability(rawPincode: string): PincodeServiceability {
  const pincode = rawPincode.trim();
  if (!/^[1-9][0-9]{5}$/.test(pincode)) {
    return {
      serviceable: false,
      pincode,
      cityHint: '',
      estimatedDaysMin: 0,
      estimatedDaysMax: 0,
      expressAvailable: false,
      codAvailable: false,
      message: 'Please enter a valid 6-digit Indian pincode.',
    };
  }

  const prefix2 = pincode.slice(0, 2);
  const metroMap: Record<string, string> = {
    '11': 'Delhi NCR',
    '12': 'Gurugram / NCR',
    '20': 'Noida / NCR',
    '40': 'Mumbai',
    '41': 'Pune',
    '50': 'Hyderabad',
    '56': 'Bengaluru',
    '60': 'Chennai',
    '70': 'Kolkata',
    '38': 'Ahmedabad',
    '30': 'Jaipur',
  };

  const metroCity = metroMap[prefix2];
  if (metroCity) {
    return {
      serviceable: true,
      pincode,
      cityHint: metroCity,
      estimatedDaysMin: 1,
      estimatedDaysMax: 2,
      expressAvailable: true,
      codAvailable: true,
      message: `Express 1–2 day luxury courier & same-day gifting available in ${metroCity}.`,
    };
  }

  return {
    serviceable: true,
    pincode,
    cityHint: 'Pan-India Courier',
    estimatedDaysMin: 3,
    estimatedDaysMax: 5,
    expressAvailable: false,
    codAvailable: true,
    message: 'Standard temperature-controlled delivery in 3–5 business days across India.',
  };
}

export interface CheckoutFormInput {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: string;
}

export function validateCheckoutInput(input: CheckoutFormInput): {
  valid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  if (!input.customerName || input.customerName.trim().length < 2) {
    errors.customerName = 'Please enter the recipient or buyer full name.';
  }
  const digits = (input.customerPhone || '').replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 12) {
    errors.customerPhone = 'Please enter a valid 10-digit mobile number.';
  }
  if (!input.customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.customerEmail.trim())) {
    errors.customerEmail = 'Please enter a valid email address.';
  }
  if (!input.shippingAddress || input.shippingAddress.trim().length < 8) {
    errors.shippingAddress = 'Please enter your complete street address and flat/house number.';
  }
  if (!input.city || input.city.trim().length < 2) {
    errors.city = 'Please enter your city.';
  }
  if (!input.state || input.state.trim().length < 2) {
    errors.state = 'Please enter your state.';
  }
  if (!/^[1-9][0-9]{5}$/.test((input.pincode || '').trim())) {
    errors.pincode = 'Please enter a valid 6-digit pincode.';
  }
  const allowedMethods = ['upi', 'gpay', 'phonepe', 'paytm', 'cod'];
  if (!allowedMethods.includes(input.paymentMethod)) {
    errors.paymentMethod = 'Please choose a valid payment method.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export const DEFAULT_UPI_ID = 'nissujaat@ptyes';
export const DEFAULT_UPI_PAYEE_NAME = 'HAMPER MAKER';

export function buildUpiPaymentUri(params: {
  upiId?: string;
  payeeName?: string;
  amountInr: number;
  orderNumber: string;
}): string {
  const pa = (params.upiId || DEFAULT_UPI_ID).trim();
  const pn = (params.payeeName || DEFAULT_UPI_PAYEE_NAME).trim();
  const safeAmount = Math.max(1, Math.round(params.amountInr));
  const am = safeAmount.toFixed(2);
  const tn = `HAMPER MAKER Order ${params.orderNumber}`.slice(0, 50);
  const query = new URLSearchParams({
    pa,
    pn,
    am,
    cu: 'INR',
    tn,
  });
  return `upi://pay?${query.toString()}`;
}

export function validateUpiUtr(rawUtr: string): { valid: boolean; cleaned: string; error?: string } {
  const cleaned = rawUtr.trim().replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z0-9]{8,24}$/.test(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: 'Please enter a valid 12-digit UPI UTR / Transaction Reference ID (8–24 alphanumeric characters).',
    };
  }
  return { valid: true, cleaned };
}

export const ORDER_TRACKING_STEPS = [
  { key: 'order_placed', label: 'Order Placed', description: 'We have received your gifting order.' },
  { key: 'payment_confirmed', label: 'Payment Confirmed', description: 'Payment verified or COD confirmed.' },
  { key: 'processing', label: 'Order Processing', description: 'Our gift stylists are preparing your items.' },
  { key: 'packaging', label: 'Luxury Packaging', description: 'Hand-wrapped with satin ribbon & calligraphy note.' },
  { key: 'shipped', label: 'Shipped', description: 'Dispatched with temperature-safe luxury courier.' },
  { key: 'out_for_delivery', label: 'Out for Delivery', description: 'Our courier partner is on the way.' },
  { key: 'delivered', label: 'Delivered', description: 'Delivered safely with love.' },
] as const;

export function getOrderStepIndex(status: string): number {
  const idx = ORDER_TRACKING_STEPS.findIndex((s) => s.key === status);
  return idx;
}

export function sanitizeImageUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  if (trimmed.startsWith('data:image/jpeg;base64,') || trimmed.startsWith('data:image/png;base64,') || trimmed.startsWith('data:image/webp;base64,')) {
    return trimmed.length <= 2_500_000 ? trimmed : '';
  }
  return '';
}
