import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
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

async function runSeed(): Promise<void> {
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
    provider: 'razorpay',
    method: 'upi',
    razorpayOrderId: 'order_sample_hm1042',
    razorpayPaymentId: 'pay_sample_hm1042',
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
