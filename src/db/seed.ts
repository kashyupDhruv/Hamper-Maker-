import { count, eq, sql } from 'drizzle-orm';
import { db, getExternalDatabaseUrl } from './index.ts';
import {
  banners,
  categories,
  coupons,
  orderItems,
  orders,
  payments,
  products,
  reviews,
} from './schema.ts';

export const IMG_HERO = '/src/assets/images/hero_luxury_hamper_1796883681992.jpg';
export const IMG_BIRTHDAY = '/src/assets/images/hamper_birthday_blush_1796883681359.jpg';
export const IMG_ANNIVERSARY = '/src/assets/images/hamper_anniversary_rose_1796883681132.jpg';
export const IMG_CHOCOLATE = '/src/assets/images/hamper_chocolate_gold_1796883683088.jpg';
export const IMG_LUXURY = '/src/assets/images/hamper_luxury_soiree_1796883681916.jpg';
export const IMG_BFF = '/src/assets/images/hamper_personalized_bff_1796883685902.jpg';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    throw err;
  });
  return seedPromise;
}

async function ensureExternalSchema(): Promise<void> {
  if (!getExternalDatabaseUrl()) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      uid TEXT UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      full_name TEXT NOT NULL DEFAULT 'Guest',
      phone TEXT DEFAULT '',
      role TEXT NOT NULL DEFAULT 'customer',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      short_description TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      price_inr INTEGER NOT NULL,
      discount_price_inr INTEGER,
      stock INTEGER NOT NULL DEFAULT 20,
      rating NUMERIC(3,2) NOT NULL DEFAULT '4.90',
      review_count INTEGER NOT NULL DEFAULT 0,
      occasion TEXT NOT NULL DEFAULT 'All Occasions',
      is_best_seller BOOLEAN NOT NULL DEFAULT FALSE,
      is_trending BOOLEAN NOT NULL DEFAULT FALSE,
      is_new_arrival BOOLEAN NOT NULL DEFAULT FALSE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      images JSONB NOT NULL DEFAULT '[]'::jsonb,
      sizes JSONB NOT NULL DEFAULT '[]'::jsonb,
      custom_options JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS custom_hampers (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL DEFAULT 'My Signature Hamper',
      box_style TEXT NOT NULL,
      box_color TEXT NOT NULL,
      custom_message TEXT NOT NULL DEFAULT '',
      reference_image_url TEXT DEFAULT '',
      total_price_inr INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'saved',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS custom_hamper_items (
      id SERIAL PRIMARY KEY,
      custom_hamper_id INTEGER NOT NULL REFERENCES custom_hampers(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      item_name TEXT NOT NULL,
      price_inr INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      pincode TEXT NOT NULL,
      delivery_instructions TEXT DEFAULT '',
      delivery_date TEXT DEFAULT '',
      gift_wrap BOOLEAN NOT NULL DEFAULT FALSE,
      gift_message TEXT DEFAULT '',
      subtotal_inr INTEGER NOT NULL,
      discount_inr INTEGER NOT NULL DEFAULT 0,
      shipping_inr INTEGER NOT NULL DEFAULT 0,
      gift_wrap_inr INTEGER NOT NULL DEFAULT 0,
      total_inr INTEGER NOT NULL,
      coupon_code TEXT,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'pending',
      status TEXT NOT NULL DEFAULT 'order_placed',
      tracking_number TEXT DEFAULT '',
      courier_name TEXT DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      custom_hamper_id INTEGER REFERENCES custom_hampers(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price_inr INTEGER NOT NULL,
      size_label TEXT DEFAULT 'Standard',
      recipient_name TEXT DEFAULT '',
      personal_message TEXT DEFAULT '',
      customization_details JSONB
    );
    CREATE TABLE IF NOT EXISTS payments (
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      provider TEXT NOT NULL,
      method TEXT NOT NULL,
      razorpay_order_id TEXT,
      razorpay_payment_id TEXT,
      razorpay_signature TEXT,
      amount_inr INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'created',
      verified_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS addresses (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL DEFAULT 'Home',
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address_line TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      pincode TEXT NOT NULL,
      is_default BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS reviews (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      author_location TEXT NOT NULL DEFAULT 'Mumbai',
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      photo_url TEXT DEFAULT '',
      is_verified BOOLEAN NOT NULL DEFAULT TRUE,
      is_approved BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS coupons (
      id SERIAL PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      discount_type TEXT NOT NULL DEFAULT 'percent',
      discount_value INTEGER NOT NULL,
      min_order_inr INTEGER NOT NULL DEFAULT 0,
      max_discount_inr INTEGER,
      usage_limit INTEGER NOT NULL DEFAULT 500,
      used_count INTEGER NOT NULL DEFAULT 0,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      expires_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS wishlists (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS wishlists_user_product_idx ON wishlists(user_id, product_id);
    CREATE TABLE IF NOT EXISTS banners (
      id SERIAL PRIMARY KEY,
      announcement_text TEXT NOT NULL DEFAULT 'Make Every Moment Special ❤️',
      headline TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      cta_primary_text TEXT NOT NULL DEFAULT 'Shop Now',
      cta_secondary_text TEXT NOT NULL DEFAULT 'Create Your Own Hamper',
      image_url TEXT NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS contact_messages (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT DEFAULT '',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
}

async function runSeed(): Promise<void> {
  await ensureExternalSchema();
  const [{ total: categoryCount }] = await db.select({ total: count() }).from(categories);
  if (categoryCount > 0) return;

  const seededCategories = await db
    .insert(categories)
    .values([
      {
        name: 'Birthday Hampers',
        slug: 'birthday-hampers',
        description: 'Macarons, blooms, and celebratory keepsakes wrapped in blush satin.',
        imageUrl: IMG_BIRTHDAY,
        displayOrder: 1,
      },
      {
        name: 'Anniversary Hampers',
        slug: 'anniversary-hampers',
        description: 'Eternal roses, fine fragrances, and heirloom jewelry chests for milestone love.',
        imageUrl: IMG_ANNIVERSARY,
        displayOrder: 2,
      },
      {
        name: 'Romantic Surprises',
        slug: 'romantic-surprises',
        description: 'Wax-sealed letters, heart pralines, and poetic gestures crafted to enchant.',
        imageUrl: IMG_HERO,
        displayOrder: 3,
      },
      {
        name: 'Chocolate Hampers',
        slug: 'chocolate-hampers',
        description: 'Hand-tempered Belgian truffles, ruby pistachio bark, and artisanal dragees.',
        imageUrl: IMG_CHOCOLATE,
        displayOrder: 4,
      },
      {
        name: 'Luxury Hampers',
        slug: 'luxury-hampers',
        description: 'Statement leatherette trunks with niche perfumes, pearls, and hand-tied peonies.',
        imageUrl: IMG_LUXURY,
        displayOrder: 5,
      },
      {
        name: 'Personalized Gifts',
        slug: 'personalized-gifts',
        description: 'Monogrammed keepsakes, foil-stamped box lids, and bespoke memory prints.',
        imageUrl: IMG_BFF,
        displayOrder: 6,
      },
      {
        name: 'Festival Hampers',
        slug: 'festival-hampers',
        description: 'Champagne-gold festive curation for Diwali, Rakhi, weddings, and soirées.',
        imageUrl: IMG_CHOCOLATE,
        displayOrder: 7,
      },
      {
        name: 'Best Friend Hampers',
        slug: 'best-friend-hampers',
        description: 'Playful botanical teas, silk scarves, bath rituals, and heartfelt notes.',
        imageUrl: IMG_BFF,
        displayOrder: 8,
      },
    ])
    .returning();

  const catId = (slug: string) =>
    seededCategories.find((c) => c.slug === slug)?.id ?? seededCategories[0].id;

  const seededProducts = await db
    .insert(products)
    .values([
      {
        categoryId: catId('birthday-hampers'),
        name: 'Blush Macaron & Rose Birthday Keepsake',
        slug: 'blush-macaron-rose-birthday-keepsake',
        shortDescription: 'French macarons, frosted rose candle, silk scrunchie & peach blooms in a magnetic blush box.',
        description:
          'Celebrate their milestone with our signature blush magnetic keepsake box tied in champagne satin. Inside awaits a hand-packed box of six French pastel macarons, a hand-poured Rose & Blush frosted soy candle, a 22-momme mulberry silk scrunchie, and a fresh arrangement of peach garden roses and dried bunny tails.',
        priceInr: 3499,
        discountPriceInr: 2899,
        stock: 28,
        rating: '4.95',
        reviewCount: 42,
        occasion: 'Birthday',
        isBestSeller: true,
        isTrending: true,
        isNewArrival: false,
        images: [IMG_BIRTHDAY, IMG_HERO, IMG_BFF],
        sizes: [
          { label: 'Classic Box', priceDelta: 0 },
          { label: 'Grand Deluxe (+6 Roses & Mini Perfume)', priceDelta: 900 },
          { label: 'Royal Trunk Upgrade', priceDelta: 1600 },
        ],
        customOptions: ['Gold-Foil Name on Lid', 'Handwritten Calligraphy Card', 'Fresh Floral Upgrade'],
      },
      {
        categoryId: catId('anniversary-hampers'),
        name: 'Eternal Velvet Rose Anniversary Chest',
        slug: 'eternal-velvet-rose-anniversary-chest',
        shortDescription: 'Dusty-rose velvet chest with preserved roses, heart truffles, locket case & rose quartz roller.',
        description:
          'Designed for unforgettable anniversaries, this plush dusty-rose velvet chest opens to satin cream lining cradling preserved blush and crimson roses, artisanal dark heart truffles, an 18k gold-plated dainty heart pendant in a velvet ring box, a natural rose-quartz facial roller, and your message sealed in botanical burgundy wax.',
        priceInr: 5999,
        discountPriceInr: 4999,
        stock: 16,
        rating: '4.98',
        reviewCount: 64,
        occasion: 'Anniversary',
        isBestSeller: true,
        isTrending: true,
        isNewArrival: false,
        images: [IMG_ANNIVERSARY, IMG_LUXURY, IMG_HERO],
        sizes: [
          { label: 'Velvet Keepsake Chest', priceDelta: 0 },
          { label: 'Heirloom Suite (+Eau de Parfum)', priceDelta: 1200 },
        ],
        customOptions: ['Wax-Sealed Love Letter', 'Monogrammed Initials', 'Custom Anniversary Date'],
      },
      {
        categoryId: catId('luxury-hampers'),
        name: 'La Maison Ivory Leatherette Luxury Trunk',
        slug: 'la-maison-ivory-leatherette-luxury-trunk',
        shortDescription: 'Ivory leatherette trunk with Peony & Silk EDP, pearl drop earrings, silk sleep mask & bouquet.',
        description:
          'Our crowning couture gift trunk. Handcrafted in ivory vegan leatherette with brushed champagne-gold clasps, featuring our signature Peony & Silk Eau de Parfum, freshwater pearl drop earrings in a blush velvet case, pure blush silk sleep mask, Peony Blossom hand-poured candle, and a lush pastel florist bouquet.',
        priceInr: 8999,
        discountPriceInr: 7499,
        stock: 12,
        rating: '5.00',
        reviewCount: 38,
        occasion: 'Luxury',
        isBestSeller: true,
        isTrending: false,
        isNewArrival: true,
        images: [IMG_LUXURY, IMG_HERO, IMG_ANNIVERSARY],
        sizes: [
          { label: 'Signature Trunk', priceDelta: 0 },
          { label: 'Bespoke Couture (+Belgian Pralines)', priceDelta: 1100 },
        ],
        customOptions: ['Brass Nameplate Engraving', 'Custom Scent Selection', 'Luxury Satin Ribbon'],
      },
      {
        categoryId: catId('chocolate-hampers'),
        name: 'Artisan Belgian & Ruby Rose Chocolate Box',
        slug: 'artisan-belgian-ruby-rose-chocolate-box',
        shortDescription: '16 Belgian gold-dusted pralines, ruby pistachio rose bark & hazelnut dragee apothecary jars.',
        description:
          'A gourmet indulgence for discerning chocolate lovers. Presented in a textured champagne-cream keepsake box tied with silk satin ribbon, featuring sixteen hand-tempered Belgian ganache pralines, ruby pink chocolate bark studded with roasted Iranian pistachios and dried rose petals, and twin apothecary jars of dark hazelnut dragees.',
        priceInr: 3299,
        discountPriceInr: 2699,
        stock: 34,
        rating: '4.92',
        reviewCount: 51,
        occasion: 'Celebration',
        isBestSeller: true,
        isTrending: true,
        isNewArrival: false,
        images: [IMG_CHOCOLATE, IMG_BIRTHDAY, IMG_HERO],
        sizes: [
          { label: 'Signature Box (550g)', priceDelta: 0 },
          { label: 'Grand Tasting Box (950g)', priceDelta: 950 },
        ],
        customOptions: ['100% Eggless Gourmet', 'Gold-Foil Gift Sleeve', 'Personal Note Card'],
      },
      {
        categoryId: catId('best-friend-hampers'),
        name: 'Soul Sister Parisian Hatbox Ritual',
        slug: 'soul-sister-parisian-hatbox-ritual',
        shortDescription: 'Blush hatbox with bone-china teacup, rose bath salts, silk scarf, hand cream & rose tea.',
        description:
          'Made for the friend who knows your heart. Nestled inside a Parisian round rose-blush hatbox with champagne satin bow: a gold-rimmed floral teacup and saucer, botanical rose & Himalayan bath salts, a pastel printed silk scarf, rose-geranium luxury hand cream, gourmet rose petal tea tin, and clouds of fresh baby’s breath.',
        priceInr: 3799,
        discountPriceInr: 3199,
        stock: 22,
        rating: '4.94',
        reviewCount: 29,
        occasion: 'Best Friend',
        isBestSeller: false,
        isTrending: true,
        isNewArrival: true,
        images: [IMG_BFF, IMG_BIRTHDAY, IMG_LUXURY],
        sizes: [
          { label: 'Classic Hatbox', priceDelta: 0 },
          { label: 'Deluxe Hatbox (+4 Memory Polaroids)', priceDelta: 450 },
        ],
        customOptions: ['Custom Name on Cup', '4 Printed Polaroids', 'Personalized Ribbon'],
      },
      {
        categoryId: catId('romantic-surprises'),
        name: 'Parisian Rose & Crystal Perfume Story Box',
        slug: 'parisian-rose-crystal-perfume-story-box',
        shortDescription: 'Signature blush keepsake box overflowing with garden roses, crystal perfume & rose-gold truffles.',
        description:
          'Inspired by quiet sunlit mornings in Paris. Our signature hinged blush box features a radiant cluster of fresh blush and cream garden roses paired with our faceted Eclat de Rose perfume flacon, rose-gold wrapped hazelnut chocolates, and a gold-bordered stationery card bearing your personal note.',
        priceInr: 4999,
        discountPriceInr: 4299,
        stock: 19,
        rating: '4.96',
        reviewCount: 47,
        occasion: 'Romantic',
        isBestSeller: true,
        isTrending: false,
        isNewArrival: true,
        images: [IMG_HERO, IMG_ANNIVERSARY, IMG_LUXURY],
        sizes: [
          { label: 'Medium Box', priceDelta: 0 },
          { label: 'Grand Bouquet Box', priceDelta: 1100 },
        ],
        customOptions: ['Gold-Foiled Message Card', 'Satin Ribbon Monogram', 'Midnight Delivery'],
      },
      {
        categoryId: catId('personalized-gifts'),
        name: 'Monogrammed Tea & Self-Care Keepsake',
        slug: 'monogrammed-tea-self-care-keepsake',
        shortDescription: 'Personalized ceramic mug, botanical bath ritual, rose tea & silk scarf in a rose hatbox.',
        description:
          'A deeply personal gifting experience tailored with their name and favourite ritual. Includes a custom monogrammed ceramic teacup, aromatic botanical bath soak, rose-geranium butter cream, silky scarf, and loose-leaf rose tea curated inside a keepsake round box.',
        priceInr: 2999,
        discountPriceInr: 2499,
        stock: 31,
        rating: '4.89',
        reviewCount: 24,
        occasion: 'Personalized',
        isBestSeller: false,
        isTrending: false,
        isNewArrival: true,
        images: [IMG_BFF, IMG_HERO, IMG_BIRTHDAY],
        sizes: [
          { label: 'Standard Keepsake', priceDelta: 0 },
          { label: 'With Soy Candle', priceDelta: 550 },
        ],
        customOptions: ['Custom Initial Engraving', 'Personalized Gift Tag', 'Photo Keepsake'],
      },
      {
        categoryId: catId('festival-hampers'),
        name: 'Champagne Gold Festive Indulgence Trunk',
        slug: 'champagne-gold-festive-indulgence-trunk',
        shortDescription: 'Festive Belgian pralines, rose pistachio bark, scented peony candle & satin gold packaging.',
        description:
          'Elevate festive gifting for Diwali, weddings, and housewarmings with an opulent champagne-gold hamper filled with artisan pralines, rose-pistachio chocolate bark, glazed hazelnut jars, and a frosted peony candle wrapped in celebratory satin.',
        priceInr: 4499,
        discountPriceInr: 3899,
        stock: 40,
        rating: '4.91',
        reviewCount: 33,
        occasion: 'Festival',
        isBestSeller: false,
        isTrending: true,
        isNewArrival: true,
        images: [IMG_CHOCOLATE, IMG_LUXURY, IMG_HERO],
        sizes: [
          { label: 'Festive Classic', priceDelta: 0 },
          { label: 'Corporate / Family Grand', priceDelta: 1200 },
        ],
        customOptions: ['Custom Family / Brand Card', 'Gold Satin Wrapping', 'Bulk Gifting Ready'],
      },
    ])
    .returning();

  // Seed verified customer reviews
  await db.insert(reviews).values([
    {
      productId: seededProducts[0].id,
      authorName: 'Meera Kapoor',
      authorLocation: 'South Mumbai',
      rating: 5,
      comment:
        'My sister literally teared up opening the Blush Macaron Keepsake box. The fresh peach roses looked straight out of a Paris florist and the calligraphy note felt so personal.',
      photoUrl: IMG_BIRTHDAY,
      isVerified: true,
      isApproved: true,
    },
    {
      productId: seededProducts[1].id,
      authorName: 'Rohan Malhotra',
      authorLocation: 'Bengaluru',
      rating: 5,
      comment:
        'Ordered the Eternal Velvet Rose Chest for our 5th anniversary. The velvet finish, wax-sealed letter, and heart pendant made it the finest gift I have ever sent online.',
      photoUrl: IMG_ANNIVERSARY,
      isVerified: true,
      isApproved: true,
    },
    {
      productId: seededProducts[2].id,
      authorName: 'Aishwarya Nair',
      authorLocation: 'New Delhi',
      rating: 5,
      comment:
        'Everything about HAMPER MAKER feels couture. The ivory leatherette trunk arrived in temperature-safe packaging right on the chosen date, smelling subtly of peony.',
      photoUrl: IMG_LUXURY,
      isVerified: true,
      isApproved: true,
    },
    {
      productId: seededProducts[3].id,
      authorName: 'Devika Sengupta',
      authorLocation: 'Pune',
      rating: 5,
      comment:
        'The ruby rose pistachio bark and Belgian pralines vanished in one evening! Worth every rupee for the presentation alone.',
      photoUrl: IMG_CHOCOLATE,
      isVerified: true,
      isApproved: true,
    },
  ]);

  // Seed coupons
  await db.insert(coupons).values([
    {
      code: 'LOVE10',
      description: '10% off on your luxury hamper order above ₹1,500 (max ₹600)',
      discountType: 'percent',
      discountValue: 10,
      minOrderInr: 1500,
      maxDiscountInr: 600,
      usageLimit: 1000,
      usedCount: 14,
      isActive: true,
    },
    {
      code: 'BLUSH500',
      description: 'Flat ₹500 off on luxury orders above ₹3,500',
      discountType: 'flat',
      discountValue: 500,
      minOrderInr: 3500,
      maxDiscountInr: 500,
      usageLimit: 500,
      usedCount: 7,
      isActive: true,
    },
    {
      code: 'WELCOME15',
      description: '15% off first bespoke gifting order above ₹2,000 (max ₹800)',
      discountType: 'percent',
      discountValue: 15,
      minOrderInr: 2000,
      maxDiscountInr: 800,
      usageLimit: 1000,
      usedCount: 21,
      isActive: true,
    },
  ]);

  // Seed active homepage banner
  await db.insert(banners).values({
    announcementText: 'Make Every Moment Special ❤️',
    headline: 'Every Gift Tells A Beautiful Story',
    subtitle: 'Thoughtfully curated hampers, made with love for your special moments.',
    ctaPrimaryText: 'Shop Now',
    ctaSecondaryText: 'Create Your Own Hamper',
    imageUrl: IMG_HERO,
    isActive: true,
  });

  // Seed one realistic sample order so order tracking & admin analytics have real records immediately
  const [sampleOrder] = await db
    .insert(orders)
    .values({
      orderNumber: 'HM-2026-1042',
      customerName: 'Ananya Verma',
      customerEmail: 'ananya.verma@example.com',
      customerPhone: '9876543210',
      shippingAddress: '402, Rose Terrace, Pali Hill, Bandra West',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400050',
      deliveryInstructions: 'Call 10 mins before arrival, surprise gift.',
      deliveryDate: '2026-12-14',
      giftWrap: true,
      giftMessage: 'Happy Birthday to the brightest soul in my life!',
      subtotalInr: 4999,
      discountInr: 500,
      shippingInr: 0,
      giftWrapInr: 199,
      totalInr: 4698,
      couponCode: 'BLUSH500',
      paymentMethod: 'upi',
      paymentStatus: 'paid',
      status: 'packaging',
      trackingNumber: 'BD-LUX-884120',
      courierName: 'BlueDart Luxury Express',
    })
    .returning();

  await db.insert(orderItems).values({
    orderId: sampleOrder.id,
    productId: seededProducts[1].id,
    title: seededProducts[1].name,
    imageUrl: IMG_ANNIVERSARY,
    quantity: 1,
    unitPriceInr: 4999,
    sizeLabel: 'Velvet Keepsake Chest',
    recipientName: 'Rhea',
    personalMessage: 'Happy Anniversary my love!',
  });

  await db.insert(payments).values({
    orderId: sampleOrder.id,
    provider: 'upi_qr',
    method: 'upi',
    razorpayOrderId: 'HM-2026-1042',
    razorpayPaymentId: '434510429876',
    amountInr: 4698,
    currency: 'INR',
    status: 'verified',
    verifiedAt: new Date(),
  });
}

export async function getActiveBanner() {
  const rows = await db.select().from(banners).where(eq(banners.isActive, true)).limit(1);
  return rows[0] ?? null;
}
