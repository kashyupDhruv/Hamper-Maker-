import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUpiPaymentUri,
  calculateCartTotals,
  calculateCouponDiscount,
  calculateCustomHamperPrice,
  checkPincodeServiceability,
  formatInr,
  getOrderStepIndex,
  sanitizeImageUrl,
  validateCheckoutInput,
  validateUpiUtr,
} from './pricing';
import { getFallbackStoreBootstrap } from '../data/catalogSeed';

test('formatInr formats Indian rupee currency accurately', () => {
  assert.equal(formatInr(2499), '₹2,499');
  assert.equal(formatInr(125000), '₹1,25,000');
});

test('calculateCouponDiscount handles percent with cap and minimum order', () => {
  const percentCoupon = {
    code: 'LOVE10',
    discountType: 'percent' as const,
    discountValue: 10,
    minOrderInr: 1500,
    maxDiscountInr: 500,
    isActive: true,
    usageLimit: 100,
    usedCount: 5,
  };

  assert.equal(calculateCouponDiscount(1000, percentCoupon).valid, false);
  assert.equal(calculateCouponDiscount(2500, percentCoupon).discountInr, 250);
  assert.equal(calculateCouponDiscount(8000, percentCoupon).discountInr, 500);
});

test('calculateCartTotals computes subtotal, discount, free shipping threshold, and gift wrap', () => {
  const belowThreshold = calculateCartTotals([{ unitPriceInr: 2000, quantity: 1 }], {
    giftWrap: true,
  });
  assert.equal(belowThreshold.subtotalInr, 2000);
  assert.equal(belowThreshold.shippingInr, 149);
  assert.equal(belowThreshold.giftWrapInr, 199);
  assert.equal(belowThreshold.totalInr, 2348);

  const aboveThreshold = calculateCartTotals([{ unitPriceInr: 3500, quantity: 1 }], {
    giftWrap: false,
  });
  assert.equal(aboveThreshold.shippingInr, 0);
  assert.equal(aboveThreshold.totalInr, 3500);
});

test('calculateCustomHamperPrice sums box style and selected addons', () => {
  const total = calculateCustomHamperPrice('velvet-chest', [
    { id: 'fl-blush-roses', quantity: 1 },
    { id: 'ch-belgian-12', quantity: 2 },
  ]);
  // 950 + 599 + 749*2 = 3047
  assert.equal(total, 3047);
});

test('checkPincodeServiceability identifies metros and rejects invalid pincodes', () => {
  assert.equal(checkPincodeServiceability('400001').serviceable, true);
  assert.equal(checkPincodeServiceability('400001').expressAvailable, true);
  assert.equal(checkPincodeServiceability('000123').serviceable, false);
  assert.equal(checkPincodeServiceability('1234').serviceable, false);
});

test('validateCheckoutInput rejects empty required fields and accepts complete forms', () => {
  const invalid = validateCheckoutInput({
    customerName: 'A',
    customerPhone: '123',
    customerEmail: 'bad',
    shippingAddress: 'short',
    city: '',
    state: '',
    pincode: '12',
    paymentMethod: 'crypto',
  });
  assert.equal(invalid.valid, false);
  assert.ok(Object.keys(invalid.errors).length >= 7);

  const valid = validateCheckoutInput({
    customerName: 'Ananya Sharma',
    customerPhone: '9876543210',
    customerEmail: 'ananya@example.com',
    shippingAddress: '14 Rose Villa, Bandra West',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400050',
    paymentMethod: 'upi',
  });
  assert.equal(valid.valid, true);
});

test('order tracking steps and URL sanitization protect against unsafe schemes', () => {
  assert.equal(getOrderStepIndex('order_placed'), 0);
  assert.equal(getOrderStepIndex('delivered'), 6);
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeImageUrl('/src/assets/images/test.jpg'), '/src/assets/images/test.jpg');
});

test('buildUpiPaymentUri encodes nissujaat@ptyes and exact INR amount cleanly', () => {
  const uri = buildUpiPaymentUri({
    upiId: 'nissujaat@ptyes',
    payeeName: 'HAMPER MAKER',
    amountInr: 2899,
    orderNumber: 'HM-2026-4455',
  });
  assert.ok(uri.startsWith('upi://pay?'));
  assert.ok(uri.includes('pa=nissujaat%40ptyes'));
  assert.ok(uri.includes('am=2899.00'));
  assert.ok(uri.includes('cu=INR'));
  assert.ok(uri.includes('HM-2026-4455'));
});

test('validateUpiUtr accepts valid 12-digit UTR and rejects malformed inputs', () => {
  assert.equal(validateUpiUtr('434512345678').valid, true);
  assert.equal(validateUtrCleaned(' 4345 1234 5678 '), '434512345678');
  assert.equal(validateUpiUtr('123').valid, false);
  assert.equal(validateUpiUtr('bad!utr#1234').valid, false);
});

function validateUtrCleaned(v: string): string {
  return validateUpiUtr(v).cleaned;
}

test('getFallbackStoreBootstrap returns complete catalog, coupons, and nissujaat@ptyes UPI config', () => {
  const payload = getFallbackStoreBootstrap();
  assert.equal(payload.categories.length, 8);
  assert.equal(payload.products.length, 8);
  assert.ok(payload.featuredCoupons.some((c) => c.code === 'LOVE10'));
  assert.equal(payload.paymentConfig.upiId, 'nissujaat@ptyes');
  assert.equal(payload.paymentConfig.upiEnabled, true);
});
