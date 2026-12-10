import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  fullName: text('full_name').notNull().default('Guest'),
  phone: text('phone').default(''),
  role: text('role').notNull().default('customer'), // 'customer' | 'admin'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull().default(''),
  imageUrl: text('image_url').notNull(),
  displayOrder: integer('display_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  categoryId: integer('category_id')
    .references(() => categories.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  shortDescription: text('short_description').notNull().default(''),
  description: text('description').notNull(),
  priceInr: integer('price_inr').notNull(),
  discountPriceInr: integer('discount_price_inr'),
  stock: integer('stock').notNull().default(20),
  rating: numeric('rating', { precision: 3, scale: 2 }).notNull().default('4.90'),
  reviewCount: integer('review_count').notNull().default(0),
  occasion: text('occasion').notNull().default('All Occasions'),
  isBestSeller: boolean('is_best_seller').notNull().default(false),
  isTrending: boolean('is_trending').notNull().default(false),
  isNewArrival: boolean('is_new_arrival').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  images: jsonb('images').$type<string[]>().notNull().default([]),
  sizes: jsonb('sizes')
    .$type<{ label: string; priceDelta: number }[]>()
    .notNull()
    .default([]),
  customOptions: jsonb('custom_options').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customHampers = pgTable('custom_hampers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  name: text('name').notNull().default('My Signature Hamper'),
  boxStyle: text('box_style').notNull(),
  boxColor: text('box_color').notNull(),
  customMessage: text('custom_message').notNull().default(''),
  referenceImageUrl: text('reference_image_url').default(''),
  totalPriceInr: integer('total_price_inr').notNull(),
  status: text('status').notNull().default('saved'), // 'saved' | 'ordered'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customHamperItems = pgTable('custom_hamper_items', {
  id: serial('id').primaryKey(),
  customHamperId: integer('custom_hamper_id')
    .references(() => customHampers.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull(),
  itemName: text('item_name').notNull(),
  priceInr: integer('price_inr').notNull(),
  quantity: integer('quantity').notNull().default(1),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  customerPhone: text('customer_phone').notNull(),
  shippingAddress: text('shipping_address').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  pincode: text('pincode').notNull(),
  deliveryInstructions: text('delivery_instructions').default(''),
  deliveryDate: text('delivery_date').default(''),
  giftWrap: boolean('gift_wrap').notNull().default(false),
  giftMessage: text('gift_message').default(''),
  subtotalInr: integer('subtotal_inr').notNull(),
  discountInr: integer('discount_inr').notNull().default(0),
  shippingInr: integer('shipping_inr').notNull().default(0),
  giftWrapInr: integer('gift_wrap_inr').notNull().default(0),
  totalInr: integer('total_inr').notNull(),
  couponCode: text('coupon_code'),
  paymentMethod: text('payment_method').notNull(), // 'upi' | 'gpay' | 'phonepe' | 'paytm' | 'card' | 'netbanking' | 'cod'
  paymentStatus: text('payment_status').notNull().default('pending'), // 'pending' | 'paid' | 'cod_pending' | 'failed' | 'refunded'
  status: text('status').notNull().default('order_placed'), // 'order_placed' | 'payment_confirmed' | 'processing' | 'packaging' | 'shipped' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'refunded'
  trackingNumber: text('tracking_number').default(''),
  courierName: text('courier_name').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  customHamperId: integer('custom_hamper_id').references(() => customHampers.id, {
    onDelete: 'set null',
  }),
  title: text('title').notNull(),
  imageUrl: text('image_url').notNull().default(''),
  quantity: integer('quantity').notNull().default(1),
  unitPriceInr: integer('unit_price_inr').notNull(),
  sizeLabel: text('size_label').default('Standard'),
  recipientName: text('recipient_name').default(''),
  personalMessage: text('personal_message').default(''),
  customizationDetails: jsonb('customization_details').$type<Record<string, unknown>>(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  provider: text('provider').notNull(), // 'razorpay' | 'cod'
  method: text('method').notNull(),
  razorpayOrderId: text('razorpay_order_id'),
  razorpayPaymentId: text('razorpay_payment_id'),
  razorpaySignature: text('razorpay_signature'),
  amountInr: integer('amount_inr').notNull(),
  currency: text('currency').notNull().default('INR'),
  status: text('status').notNull().default('created'), // 'created' | 'verified' | 'cod_pending' | 'failed' | 'refunded'
  verifiedAt: timestamp('verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const addresses = pgTable('addresses', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull().default('Home'),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  addressLine: text('address_line').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  pincode: text('pincode').notNull(),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  authorName: text('author_name').notNull(),
  authorLocation: text('author_location').notNull().default('Mumbai'),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull(),
  photoUrl: text('photo_url').default(''),
  isVerified: boolean('is_verified').notNull().default(true),
  isApproved: boolean('is_approved').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description').notNull().default(''),
  discountType: text('discount_type').notNull().default('percent'), // 'percent' | 'flat'
  discountValue: integer('discount_value').notNull(),
  minOrderInr: integer('min_order_inr').notNull().default(0),
  maxDiscountInr: integer('max_discount_inr'),
  usageLimit: integer('usage_limit').notNull().default(500),
  usedCount: integer('used_count').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const wishlists = pgTable(
  'wishlists',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('wishlists_user_product_idx').on(table.userId, table.productId)],
);

export const banners = pgTable('banners', {
  id: serial('id').primaryKey(),
  announcementText: text('announcement_text').notNull().default('Make Every Moment Special ❤️'),
  headline: text('headline').notNull(),
  subtitle: text('subtitle').notNull(),
  ctaPrimaryText: text('cta_primary_text').notNull().default('Shop Now'),
  ctaSecondaryText: text('cta_secondary_text').notNull().default('Create Your Own Hamper'),
  imageUrl: text('image_url').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').default(''),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const storeSettings = pgTable('store_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  reviews: many(reviews),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  items: many(orderItems),
  payments: many(payments),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
}));

export const customHampersRelations = relations(customHampers, ({ many }) => ({
  items: many(customHamperItems),
}));

export const customHamperItemsRelations = relations(customHamperItems, ({ one }) => ({
  hamper: one(customHampers, {
    fields: [customHamperItems.customHamperId],
    references: [customHampers.id],
  }),
}));
