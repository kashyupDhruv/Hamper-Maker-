import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db, isDatabaseConfigured } from './src/db/index.ts';
import {
  getFallbackStoreBootstrap,
  SEED_COUPONS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
} from './src/data/catalogSeed.ts';
import {
  addresses,
  banners,
  categories,
  contactMessages,
  coupons,
  customHamperItems,
  customHampers,
  newsletterSubscribers,
  orderItems,
  orders,
  payments,
  products,
  reviews,
  storeSettings,
  users,
  wishlists,
} from './src/db/schema.ts';
import { ensureSeeded, IMG_HERO } from './src/db/seed.ts';
import {
  hashPassword,
  optionalAuth,
  requireAdmin,
  requireAuth,
  signSessionToken,
  verifyPassword,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  buildUpiPaymentUri,
  calculateCartTotals,
  calculateCouponDiscount,
  calculateCustomHamperPrice,
  checkPincodeServiceability,
  CUSTOM_HAMPER_ADDONS,
  DEFAULT_UPI_ID,
  DEFAULT_UPI_PAYEE_NAME,
  HAMPER_BOX_COLORS,
  HAMPER_BOX_STYLES,
  sanitizeImageUrl,
  validateCheckoutInput,
  validateUpiUtr,
} from './src/lib/pricing.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env['PORT'] || 3000);
const IS_PROD = process.env['NODE_ENV'] === 'production';

function getUpiConfig() {
  const upiId = (process.env['UPI_ID'] || DEFAULT_UPI_ID).trim() || DEFAULT_UPI_ID;
  const payeeName =
    (process.env['UPI_PAYEE_NAME'] || DEFAULT_UPI_PAYEE_NAME).trim() || DEFAULT_UPI_PAYEE_NAME;
  return {
    upiId,
    payeeName,
    enabled: true,
  };
}

function makeOrderNumber(): string {
  const year = new Date().getFullYear();
  const rand = crypto.randomInt(1000, 9999);
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `HM-${year}-${rand}${suffix.slice(0, 2)}`;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

async function getSetting(key: string): Promise<string | null> {
  const [row] = await db.select().from(storeSettings).where(eq(storeSettings.key, key)).limit(1);
  return row ? row.value : null;
}

async function setSetting(key: string, value: string): Promise<void> {
  await db
    .insert(storeSettings)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: storeSettings.key,
      set: { value, updatedAt: new Date() },
    });
}

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  // Ensure database is lazily seeded on first API request when DB is configured
  app.use('/api', async (_req, res, next) => {
    if (!isDatabaseConfigured()) {
      res.locals['dbUnavailable'] = true;
      next();
      return;
    }
    try {
      await ensureSeeded();
      next();
    } catch (error) {
      console.error('Database initialization error:', error);
      res.locals['dbUnavailable'] = true;
      next();
    }
  });

  // =========================================================================
  // PUBLIC STOREFRONT & CATALOG ROUTES
  // =========================================================================

  app.get('/api/store/bootstrap', async (_req, res) => {
    const upi = getUpiConfig();
    const whatsapp = (process.env['WHATSAPP_NUMBER'] || '919820456789').replace(/\D/g, '');
    if (res.locals['dbUnavailable']) {
      res.json(
        getFallbackStoreBootstrap({
          upiId: upi.upiId,
          upiPayeeName: upi.payeeName,
          whatsappNumber: whatsapp,
        }),
      );
      return;
    }
    try {
      const [allCategories, allProducts, activeBanners, approvedReviews, activeCoupons] =
        await Promise.all([
          db.select().from(categories).orderBy(asc(categories.displayOrder), asc(categories.id)),
          db
            .select()
            .from(products)
            .where(eq(products.isActive, true))
            .orderBy(desc(products.isBestSeller), asc(products.id)),
          db.select().from(banners).where(eq(banners.isActive, true)).limit(1),
          db
            .select({
              id: reviews.id,
              productId: reviews.productId,
              authorName: reviews.authorName,
              authorLocation: reviews.authorLocation,
              rating: reviews.rating,
              comment: reviews.comment,
              photoUrl: reviews.photoUrl,
              isVerified: reviews.isVerified,
              isApproved: reviews.isApproved,
              createdAt: reviews.createdAt,
            })
            .from(reviews)
            .where(eq(reviews.isApproved, true))
            .orderBy(desc(reviews.createdAt))
            .limit(12),
          db
            .select({
              id: coupons.id,
              code: coupons.code,
              description: coupons.description,
              discountType: coupons.discountType,
              discountValue: coupons.discountValue,
              minOrderInr: coupons.minOrderInr,
              maxDiscountInr: coupons.maxDiscountInr,
              usageLimit: coupons.usageLimit,
              usedCount: coupons.usedCount,
              isActive: coupons.isActive,
            })
            .from(coupons)
            .where(eq(coupons.isActive, true)),
        ]);

      const catMap = new Map(allCategories.map((c) => [c.id, c]));
      const prodMap = new Map(allProducts.map((p) => [p.id, p]));
      const enrichedProducts = allProducts.map((p) => {
        const cat = p.categoryId ? catMap.get(p.categoryId) : null;
        return {
          ...p,
          categoryName: cat?.name ?? 'Curated Hampers',
          categorySlug: cat?.slug ?? 'all',
        };
      });

      const enrichedReviews = approvedReviews.map((r) => ({
        ...r,
        productName: prodMap.get(r.productId)?.name ?? 'Signature Hamper',
      }));

      const codSetting = await getSetting('cod_enabled');
      const upi = getUpiConfig();

      res.json({
        categories: allCategories,
        products: enrichedProducts,
        banner: activeBanners[0] ?? {
          id: 0,
          announcementText: 'Make Every Moment Special ❤️',
          headline: 'Every Gift Tells A Beautiful Story',
          subtitle: 'Thoughtfully curated hampers, made with love for your special moments.',
          ctaPrimaryText: 'Shop Now',
          ctaSecondaryText: 'Create Your Own Hamper',
          imageUrl: IMG_HERO,
          isActive: true,
        },
        reviews: enrichedReviews,
        featuredCoupons: activeCoupons.slice(0, 3),
        paymentConfig: {
          upiEnabled: upi.enabled,
          upiId: upi.upiId,
          upiPayeeName: upi.payeeName,
          codEnabled: codSetting !== 'false',
        },
        whatsappNumber: (process.env['WHATSAPP_NUMBER'] || '919820456789').replace(/\D/g, ''),
      });
    } catch (error) {
      console.error('Bootstrap failed, serving fallback catalog:', error);
      res.json(
        getFallbackStoreBootstrap({
          upiId: upi.upiId,
          upiPayeeName: upi.payeeName,
          whatsappNumber: whatsapp,
        }),
      );
    }
  });

  app.get('/api/products', async (req, res) => {
    try {
      const categorySlug = typeof req.query['category'] === 'string' ? req.query['category'].trim() : '';
      const occasion = typeof req.query['occasion'] === 'string' ? req.query['occasion'].trim() : '';
      const search = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
      const minPrice = Number(req.query['minPrice'] || 0);
      const maxPrice = Number(req.query['maxPrice'] || 0);
      const sort = typeof req.query['sort'] === 'string' ? req.query['sort'] : 'popular';

      let list;
      if (res.locals['dbUnavailable']) {
        list = [...SEED_PRODUCTS];
      } else {
        const [allCategories, rows] = await Promise.all([
          db.select().from(categories),
          db.select().from(products).where(eq(products.isActive, true)),
        ]);
        const catMap = new Map(allCategories.map((c) => [c.id, c]));
        list = rows.map((p) => {
          const cat = p.categoryId ? catMap.get(p.categoryId) : null;
          return {
            ...p,
            categoryName: cat?.name ?? 'Curated Hampers',
            categorySlug: cat?.slug ?? 'all',
          };
        });
      }

      if (categorySlug && categorySlug !== 'all') {
        list = list.filter((p) => p.categorySlug === categorySlug);
      }
      if (occasion && occasion !== 'All') {
        list = list.filter((p) => p.occasion.toLowerCase() === occasion.toLowerCase());
      }
      if (search) {
        const q = search.toLowerCase();
        list = list.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.shortDescription.toLowerCase().includes(q) ||
            (p.categoryName || '').toLowerCase().includes(q) ||
            p.occasion.toLowerCase().includes(q),
        );
      }
      if (minPrice > 0) {
        list = list.filter((p) => (p.discountPriceInr ?? p.priceInr) >= minPrice);
      }
      if (maxPrice > 0) {
        list = list.filter((p) => (p.discountPriceInr ?? p.priceInr) <= maxPrice);
      }

      if (sort === 'price_asc') {
        list.sort((a, b) => (a.discountPriceInr ?? a.priceInr) - (b.discountPriceInr ?? b.priceInr));
      } else if (sort === 'price_desc') {
        list.sort((a, b) => (b.discountPriceInr ?? b.priceInr) - (a.discountPriceInr ?? a.priceInr));
      } else if (sort === 'newest') {
        list.sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival) || b.id - a.id);
      } else {
        list.sort((a, b) => Number(b.isBestSeller) - Number(a.isBestSeller) || b.reviewCount - a.reviewCount);
      }

      res.json({ products: list });
    } catch (error) {
      console.error('Fetch products error:', error);
      res.status(500).json({ error: 'Unable to fetch products.' });
    }
  });

  app.get('/api/products/:slug', async (req, res) => {
    try {
      const slug = req.params['slug'];
      if (res.locals['dbUnavailable']) {
        const product = SEED_PRODUCTS.find((p) => p.slug === slug);
        if (!product) {
          res.status(404).json({ error: 'Hamper not found.' });
          return;
        }
        res.json({
          product,
          reviews: SEED_REVIEWS.filter((r) => r.productId === product.id),
          related: SEED_PRODUCTS.filter((r) => r.id !== product.id).slice(0, 4),
        });
        return;
      }
      const [product] = await db.select().from(products).where(eq(products.slug, slug)).limit(1);
      if (!product) {
        res.status(404).json({ error: 'Hamper not found.' });
        return;
      }
      const [prodReviews, relatedRows, allCats] = await Promise.all([
        db
          .select()
          .from(reviews)
          .where(and(eq(reviews.productId, product.id), eq(reviews.isApproved, true)))
          .orderBy(desc(reviews.createdAt)),
        db
          .select()
          .from(products)
          .where(eq(products.isActive, true))
          .limit(8),
        db.select().from(categories),
      ]);
      const catMap = new Map(allCats.map((c) => [c.id, c]));
      const cat = product.categoryId ? catMap.get(product.categoryId) : null;

      res.json({
        product: {
          ...product,
          categoryName: cat?.name ?? 'Curated Hampers',
          categorySlug: cat?.slug ?? 'all',
        },
        reviews: prodReviews,
        related: relatedRows
          .filter((r) => r.id !== product.id)
          .slice(0, 4)
          .map((r) => ({
            ...r,
            categoryName: (r.categoryId ? catMap.get(r.categoryId)?.name : null) ?? 'Curated Hampers',
            categorySlug: (r.categoryId ? catMap.get(r.categoryId)?.slug : null) ?? 'all',
          })),
      });
    } catch (error) {
      console.error('Product detail error:', error);
      res.status(500).json({ error: 'Unable to load product details.' });
    }
  });

  app.get('/api/pincode/:code', (req, res) => {
    const result = checkPincodeServiceability(req.params['code'] || '');
    res.json(result);
  });

  app.post('/api/coupons/validate', async (req, res) => {
    try {
      const code = String(req.body?.code || '').trim().toUpperCase();
      const subtotalInr = Number(req.body?.subtotalInr || 0);
      if (!code) {
        res.status(400).json({ valid: false, error: 'Please enter a coupon code.' });
        return;
      }
      const coupon = res.locals['dbUnavailable']
        ? SEED_COUPONS.find((c) => c.code === code)
        : (await db.select().from(coupons).where(eq(coupons.code, code)).limit(1))[0];
      if (!coupon) {
        res.status(404).json({ valid: false, error: 'Invalid coupon code.' });
        return;
      }
      const check = calculateCouponDiscount(subtotalInr, {
        ...coupon,
        discountType: coupon.discountType === 'flat' ? 'flat' : 'percent',
      });
      if (!check.valid) {
        res.status(400).json({ valid: false, error: check.reason });
        return;
      }
      res.json({
        valid: true,
        coupon: {
          id: coupon.id,
          code: coupon.code,
          description: coupon.description,
          discountType: coupon.discountType,
          discountValue: coupon.discountValue,
          minOrderInr: coupon.minOrderInr,
          maxDiscountInr: coupon.maxDiscountInr,
          usageLimit: coupon.usageLimit,
          usedCount: coupon.usedCount,
          isActive: coupon.isActive,
        },
        discountInr: check.discountInr,
      });
    } catch (error) {
      console.error('Coupon validation error:', error);
      res.status(500).json({ valid: false, error: 'Unable to validate coupon.' });
    }
  });

  app.post('/api/newsletter', async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      await db
        .insert(newsletterSubscribers)
        .values({ email })
        .onConflictDoNothing({ target: newsletterSubscribers.email });
      res.json({ ok: true, message: 'Welcome to the HAMPER MAKER inner circle! Use code LOVE10 for 10% off.' });
    } catch (error) {
      console.error('Newsletter error:', error);
      res.status(500).json({ error: 'Unable to subscribe right now.' });
    }
  });

  app.post('/api/contact', async (req, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim();
      const phone = String(req.body?.phone || '').trim();
      const subject = String(req.body?.subject || 'General Inquiry').trim();
      const message = String(req.body?.message || '').trim();
      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 8) {
        res.status(400).json({ error: 'Please provide your name, valid email, and a message (min 8 characters).' });
        return;
      }
      await db.insert(contactMessages).values({ name, email, phone, subject, message });
      res.json({ ok: true, message: 'Thank you for reaching out! Our gifting concierge will respond within 2 hours.' });
    } catch (error) {
      console.error('Contact form error:', error);
      res.status(500).json({ error: 'Unable to submit your message.' });
    }
  });

  // =========================================================================
  // AUTHENTICATION ROUTES (Firebase Google Auth + Email/Password + Admin Gate)
  // =========================================================================

  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
    res.json({ user: req.authUser });
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const fullName = String(req.body?.fullName || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const phone = String(req.body?.phone || '').trim();
      const password = String(req.body?.password || '');

      if (fullName.length < 2) {
        res.status(400).json({ error: 'Please enter your full name.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters.' });
        return;
      }

      const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existing.length > 0) {
        res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
        return;
      }

      const ownerEmail = (process.env['ADMIN_EMAIL'] || 'devilkashyup@gmail.com').toLowerCase();
      const role = email === ownerEmail ? 'admin' : 'customer';
      const [created] = await db
        .insert(users)
        .values({
          email,
          fullName,
          phone,
          passwordHash: hashPassword(password),
          role,
        })
        .returning();

      const token = signSessionToken({
        userId: created.id,
        email: created.email,
        role: created.role === 'admin' ? 'admin' : 'customer',
      });

      res.status(201).json({
        token,
        user: {
          id: created.id,
          uid: created.uid,
          email: created.email,
          fullName: created.fullName,
          phone: created.phone,
          role: created.role,
        },
      });
    } catch (error) {
      console.error('Register error:', error);
      res.status(500).json({ error: 'Unable to create account.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      const [found] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (!found || !found.passwordHash || !verifyPassword(password, found.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signSessionToken({
        userId: found.id,
        email: found.email,
        role: found.role === 'admin' ? 'admin' : 'customer',
      });
      res.json({
        token,
        user: {
          id: found.id,
          uid: found.uid,
          email: found.email,
          fullName: found.fullName,
          phone: found.phone,
          role: found.role,
        },
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Unable to sign in.' });
    }
  });

  app.get('/api/auth/admin-status', async (_req, res) => {
    try {
      const envPasscode = (process.env['ADMIN_PASSCODE'] || '').trim();
      const claimedHash = await getSetting('admin_passcode_hash');
      res.json({
        envConfigured: Boolean(envPasscode),
        claimed: Boolean(envPasscode || claimedHash),
      });
    } catch (error) {
      console.error('Admin status error:', error);
      res.status(500).json({ error: 'Unable to inspect admin status.' });
    }
  });

  app.post('/api/auth/admin-claim', async (req, res) => {
    try {
      const envPasscode = (process.env['ADMIN_PASSCODE'] || '').trim();
      const existingHash = await getSetting('admin_passcode_hash');
      if (envPasscode || existingHash) {
        res.status(409).json({ error: 'Admin passcode is already configured. Please sign in.' });
        return;
      }
      const passcode = String(req.body?.passcode || '').trim();
      if (passcode.length < 8) {
        res.status(400).json({ error: 'Choose an admin passcode of at least 8 characters.' });
        return;
      }
      await setSetting('admin_passcode_hash', hashPassword(passcode));
      const ownerEmail = (process.env['ADMIN_EMAIL'] || 'devilkashyup@gmail.com').toLowerCase();
      const token = signSessionToken({ userId: 0, email: ownerEmail, role: 'admin' });
      res.status(201).json({
        token,
        user: {
          id: 0,
          uid: null,
          email: ownerEmail,
          fullName: 'Store Administrator',
          phone: '',
          role: 'admin',
        },
      });
    } catch (error) {
      console.error('Admin claim error:', error);
      res.status(500).json({ error: 'Unable to set up admin access.' });
    }
  });

  app.post('/api/auth/admin-login', async (req, res) => {
    try {
      const passcode = String(req.body?.passcode || '').trim();
      if (!passcode) {
        res.status(400).json({ error: 'Passcode is required.' });
        return;
      }
      const envPasscode = (process.env['ADMIN_PASSCODE'] || '').trim();
      let ok = false;
      if (envPasscode) {
        const a = Buffer.from(passcode);
        const b = Buffer.from(envPasscode);
        ok = a.length === b.length && crypto.timingSafeEqual(a, b);
      } else {
        const storedHash = await getSetting('admin_passcode_hash');
        ok = Boolean(storedHash && verifyPassword(passcode, storedHash));
      }
      if (!ok) {
        res.status(401).json({ error: 'Incorrect admin passcode.' });
        return;
      }
      const ownerEmail = (process.env['ADMIN_EMAIL'] || 'devilkashyup@gmail.com').toLowerCase();
      const token = signSessionToken({ userId: 0, email: ownerEmail, role: 'admin' });
      res.json({
        token,
        user: {
          id: 0,
          uid: null,
          email: ownerEmail,
          fullName: 'Store Administrator',
          phone: '',
          role: 'admin',
        },
      });
    } catch (error) {
      console.error('Admin login error:', error);
      res.status(500).json({ error: 'Unable to sign in to admin panel.' });
    }
  });

  // =========================================================================
  // CUSTOM HAMPER BUILDER ROUTES
  // =========================================================================

  app.post('/api/custom-hampers', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const name = String(req.body?.name || 'My Custom Luxury Hamper').trim().slice(0, 120);
      const boxStyleId = String(req.body?.boxStyleId || '').trim();
      const boxColorId = String(req.body?.boxColorId || '').trim();
      const customMessage = String(req.body?.customMessage || '').trim().slice(0, 500);
      const referenceImageUrl = sanitizeImageUrl(req.body?.referenceImageUrl);
      const addonsInput = Array.isArray(req.body?.addons) ? req.body.addons : [];

      const boxStyle = HAMPER_BOX_STYLES.find((b) => b.id === boxStyleId);
      const boxColor = HAMPER_BOX_COLORS.find((c) => c.id === boxColorId);
      if (!boxStyle || !boxColor) {
        res.status(400).json({ error: 'Please choose a valid hamper box style and color.' });
        return;
      }

      const validAddons: { id: string; category: string; name: string; priceInr: number; quantity: number }[] = [];
      for (const entry of addonsInput) {
        const found = CUSTOM_HAMPER_ADDONS.find((a) => a.id === entry?.id);
        if (found) {
          validAddons.push({
            id: found.id,
            category: found.category,
            name: found.name,
            priceInr: found.priceInr,
            quantity: Math.max(1, Math.min(10, Math.floor(Number(entry?.quantity || 1)))),
          });
        }
      }

      if (validAddons.length === 0) {
        res.status(400).json({ error: 'Please add at least one item to your custom hamper.' });
        return;
      }

      const totalPriceInr = calculateCustomHamperPrice(
        boxStyle.id,
        validAddons.map((a) => ({ id: a.id, quantity: a.quantity })),
      );

      const userId = req.authUser && req.authUser.id > 0 ? req.authUser.id : null;
      const [created] = await db
        .insert(customHampers)
        .values({
          userId,
          name,
          boxStyle: boxStyle.name,
          boxColor: boxColor.name,
          customMessage,
          referenceImageUrl,
          totalPriceInr,
          status: 'saved',
        })
        .returning();

      const insertedItems = await db
        .insert(customHamperItems)
        .values(
          validAddons.map((a) => ({
            customHamperId: created.id,
            category: a.category,
            itemName: a.name,
            priceInr: a.priceInr,
            quantity: a.quantity,
          })),
        )
        .returning();

      res.status(201).json({
        hamper: { ...created, items: insertedItems },
      });
    } catch (error) {
      console.error('Save custom hamper error:', error);
      res.status(500).json({ error: 'Unable to save your custom hamper.' });
    }
  });

  // =========================================================================
  // CHECKOUT, ORDERS & RAZORPAY VERIFICATION
  // =========================================================================

  app.post('/api/orders', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body || {};
      const validation = validateCheckoutInput({
        customerName: String(body.customerName || ''),
        customerPhone: String(body.customerPhone || ''),
        customerEmail: String(body.customerEmail || ''),
        shippingAddress: String(body.shippingAddress || ''),
        city: String(body.city || ''),
        state: String(body.state || ''),
        pincode: String(body.pincode || ''),
        paymentMethod: String(body.paymentMethod || ''),
      });
      if (!validation.valid) {
        res.status(400).json({ error: 'Please check your delivery details.', fieldErrors: validation.errors });
        return;
      }

      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (rawItems.length === 0) {
        res.status(400).json({ error: 'Your shopping bag is empty.' });
        return;
      }

      const codEnabled = (await getSetting('cod_enabled')) !== 'false';
      const paymentMethod = String(body.paymentMethod);
      const upi = getUpiConfig();

      if (paymentMethod === 'cod' && !codEnabled) {
        res.status(400).json({ error: 'Cash on Delivery is currently disabled.' });
        return;
      }

      // Server-side price recomputation from authoritative DB catalog & builder catalog
      const verifiedLines: {
        productId: number | null;
        customHamperId: number | null;
        title: string;
        imageUrl: string;
        quantity: number;
        unitPriceInr: number;
        sizeLabel: string;
        recipientName: string;
        personalMessage: string;
        customizationDetails: Record<string, unknown> | null;
      }[] = [];

      for (const item of rawItems) {
        const qty = Math.max(1, Math.min(20, Math.floor(Number(item?.quantity || 1))));
        if (item?.type === 'custom_hamper') {
          let customId: number | null = item.customHamperId ? Number(item.customHamperId) : null;
          let unitPrice = 0;
          let title = String(item.title || 'Custom Luxury Hamper').slice(0, 140);
          let details: Record<string, unknown> = {};

          if (customId) {
            const [saved] = await db
              .select()
              .from(customHampers)
              .where(eq(customHampers.id, customId))
              .limit(1);
            if (!saved) {
              res.status(400).json({ error: 'Referenced custom hamper was not found.' });
              return;
            }
            unitPrice = saved.totalPriceInr;
            title = saved.name;
            details = { boxStyle: saved.boxStyle, boxColor: saved.boxColor, customMessage: saved.customMessage };
          } else if (item.customHamperPayload) {
            const p = item.customHamperPayload;
            const boxStyle = HAMPER_BOX_STYLES.find((b) => b.id === p.boxStyleId);
            const boxColor = HAMPER_BOX_COLORS.find((c) => c.id === p.boxColorId);
            const addons = Array.isArray(p.addons) ? p.addons : [];
            if (!boxStyle || !boxColor || addons.length === 0) {
              res.status(400).json({ error: 'Invalid custom hamper configuration.' });
              return;
            }
            unitPrice = calculateCustomHamperPrice(
              boxStyle.id,
              addons.map((a: { id: string; quantity?: number }) => ({
                id: String(a.id),
                quantity: Number(a.quantity || 1),
              })),
            );
            const userId = req.authUser && req.authUser.id > 0 ? req.authUser.id : null;
            const [insertedCustom] = await db
              .insert(customHampers)
              .values({
                userId,
                name: title,
                boxStyle: boxStyle.name,
                boxColor: boxColor.name,
                customMessage: String(p.customMessage || '').slice(0, 500),
                referenceImageUrl: sanitizeImageUrl(p.referenceImageUrl),
                totalPriceInr: unitPrice,
                status: 'ordered',
              })
              .returning();
            customId = insertedCustom.id;
            const addonRows: (typeof customHamperItems.$inferInsert)[] = [];
            for (const a of addons as { id: string; quantity?: number }[]) {
              const found = CUSTOM_HAMPER_ADDONS.find((c) => c.id === a.id);
              if (found) {
                addonRows.push({
                  customHamperId: insertedCustom.id,
                  category: found.category,
                  itemName: found.name,
                  priceInr: found.priceInr,
                  quantity: Math.max(1, Math.floor(Number(a.quantity || 1))),
                });
              }
            }
            if (addonRows.length > 0) {
              await db.insert(customHamperItems).values(addonRows);
            }
            details = { boxStyle: boxStyle.name, boxColor: boxColor.name, addonsCount: addons.length };
          } else {
            res.status(400).json({ error: 'Custom hamper payload missing.' });
            return;
          }

          verifiedLines.push({
            productId: null,
            customHamperId: customId,
            title,
            imageUrl: IMG_HERO,
            quantity: qty,
            unitPriceInr: unitPrice,
            sizeLabel: String(item.sizeLabel || 'Bespoke Box'),
            recipientName: String(item.recipientName || '').slice(0, 100),
            personalMessage: String(item.personalMessage || '').slice(0, 400),
            customizationDetails: details,
          });
        } else {
          const prodId = Number(item?.productId);
          const [prod] = await db.select().from(products).where(eq(products.id, prodId)).limit(1);
          if (!prod || !prod.isActive) {
            res.status(400).json({ error: 'One of the hampers in your bag is no longer available.' });
            return;
          }
          if (prod.stock < qty) {
            res.status(400).json({ error: `Only ${prod.stock} units remaining for "${prod.name}".` });
            return;
          }
          const sizeLabel = String(item?.sizeLabel || 'Standard');
          const matchedSize = (prod.sizes || []).find((s) => s.label === sizeLabel);
          const basePrice = prod.discountPriceInr ?? prod.priceInr;
          const unitPriceInr = basePrice + (matchedSize ? matchedSize.priceDelta : 0);

          verifiedLines.push({
            productId: prod.id,
            customHamperId: null,
            title: prod.name,
            imageUrl: prod.images?.[0] || IMG_HERO,
            quantity: qty,
            unitPriceInr,
            sizeLabel: matchedSize ? matchedSize.label : 'Standard',
            recipientName: String(item?.recipientName || '').slice(0, 100),
            personalMessage: String(item?.personalMessage || '').slice(0, 400),
            customizationDetails: item?.deliveryDate ? { deliveryDate: String(item.deliveryDate) } : null,
          });
        }
      }

      const couponCodeRaw = String(body.couponCode || '').trim().toUpperCase();
      let appliedCoupon = null;
      if (couponCodeRaw) {
        const [foundCoupon] = await db
          .select()
          .from(coupons)
          .where(eq(coupons.code, couponCodeRaw))
          .limit(1);
        if (foundCoupon) {
          appliedCoupon = {
            ...foundCoupon,
            discountType: (foundCoupon.discountType === 'flat' ? 'flat' : 'percent') as 'flat' | 'percent',
          };
        }
      }

      const totals = calculateCartTotals(
        verifiedLines.map((l) => ({ unitPriceInr: l.unitPriceInr, quantity: l.quantity })),
        {
          giftWrap: Boolean(body.giftWrap),
          coupon: appliedCoupon,
        },
      );

      const orderNumber = makeOrderNumber();
      const userId = req.authUser && req.authUser.id > 0 ? req.authUser.id : null;
      const isCod = paymentMethod === 'cod';

      const [createdOrder] = await db
        .insert(orders)
        .values({
          orderNumber,
          userId,
          customerName: String(body.customerName).trim(),
          customerEmail: String(body.customerEmail).trim().toLowerCase(),
          customerPhone: String(body.customerPhone).replace(/\D/g, '').slice(-10),
          shippingAddress: String(body.shippingAddress).trim(),
          city: String(body.city).trim(),
          state: String(body.state).trim(),
          pincode: String(body.pincode).trim(),
          deliveryInstructions: String(body.deliveryInstructions || '').trim().slice(0, 300),
          deliveryDate: String(body.deliveryDate || '').trim().slice(0, 20),
          giftWrap: Boolean(body.giftWrap),
          giftMessage: String(body.giftMessage || '').trim().slice(0, 400),
          subtotalInr: totals.subtotalInr,
          discountInr: totals.discountInr,
          shippingInr: totals.shippingInr,
          giftWrapInr: totals.giftWrapInr,
          totalInr: totals.totalInr,
          couponCode: totals.discountInr > 0 && appliedCoupon ? appliedCoupon.code : null,
          paymentMethod,
          paymentStatus: isCod ? 'cod_pending' : 'pending',
          status: 'order_placed',
        })
        .returning();

      const insertedItems = await db
        .insert(orderItems)
        .values(
          verifiedLines.map((l) => ({
            orderId: createdOrder.id,
            productId: l.productId,
            customHamperId: l.customHamperId,
            title: l.title,
            imageUrl: l.imageUrl,
            quantity: l.quantity,
            unitPriceInr: l.unitPriceInr,
            sizeLabel: l.sizeLabel,
            recipientName: l.recipientName,
            personalMessage: l.personalMessage,
            customizationDetails: l.customizationDetails,
          })),
        )
        .returning();

      if (appliedCoupon && totals.discountInr > 0) {
        await db
          .update(coupons)
          .set({ usedCount: sql`${coupons.usedCount} + 1` })
          .where(eq(coupons.id, appliedCoupon.id));
      }

      // Decrement product stock for COD orders immediately; for online payments decrement on verified payment
      if (isCod) {
        for (const line of verifiedLines) {
          if (line.productId) {
            await db
              .update(products)
              .set({ stock: sql`GREATEST(${products.stock} - ${line.quantity}, 0)` })
              .where(eq(products.id, line.productId));
          }
        }
        await db.insert(payments).values({
          orderId: createdOrder.id,
          provider: 'cod',
          method: 'cod',
          amountInr: createdOrder.totalInr,
          currency: 'INR',
          status: 'cod_pending',
        });

        res.status(201).json({
          order: { ...createdOrder, items: insertedItems },
          paymentRequired: false,
        });
        return;
      }

      // Direct UPI QR Scanner Payment (server builds exact NPCI URI for configured UPI ID)
      const upiUri = buildUpiPaymentUri({
        upiId: upi.upiId,
        payeeName: upi.payeeName,
        amountInr: createdOrder.totalInr,
        orderNumber: createdOrder.orderNumber,
      });

      await db.insert(payments).values({
        orderId: createdOrder.id,
        provider: 'upi_qr',
        method: paymentMethod,
        razorpayOrderId: createdOrder.orderNumber,
        amountInr: createdOrder.totalInr,
        currency: 'INR',
        status: 'awaiting_scan',
      });

      res.status(201).json({
        order: { ...createdOrder, upiTransactionRef: null, items: insertedItems },
        paymentRequired: true,
        upiPayment: {
          upiId: upi.upiId,
          payeeName: upi.payeeName,
          amountInr: createdOrder.totalInr,
          orderNumber: createdOrder.orderNumber,
          upiUri,
        },
      });
    } catch (error) {
      console.error('Create order error:', error);
      res.status(500).json({ error: 'Unable to place your order right now.' });
    }
  });

  app.post('/api/payments/upi/submit-utr', async (req, res) => {
    try {
      const orderId = Number(req.body?.orderId);
      const orderNumber = String(req.body?.orderNumber || '').trim().toUpperCase();
      const utrCheck = validateUpiUtr(String(req.body?.utr || ''));

      if (!orderId || !orderNumber) {
        res.status(400).json({ error: 'Order reference is required.' });
        return;
      }
      if (!utrCheck.valid) {
        res.status(400).json({ error: utrCheck.error || 'Please enter a valid UPI UTR reference ID.' });
        return;
      }

      const [existingOrder] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.orderNumber, orderNumber)))
        .limit(1);

      if (!existingOrder) {
        res.status(404).json({ error: 'Matching order not found.' });
        return;
      }

      const [paymentRecord] = await db
        .select()
        .from(payments)
        .where(and(eq(payments.orderId, orderId), eq(payments.provider, 'upi_qr')))
        .limit(1);

      if (!paymentRecord) {
        res.status(404).json({ error: 'Matching UPI payment session not found.' });
        return;
      }

      const wasFirstSubmission = paymentRecord.status === 'awaiting_scan';

      // Store UTR and move order into verification_pending (never auto-mark paid without admin check)
      await db
        .update(payments)
        .set({
          razorpayPaymentId: utrCheck.cleaned,
          status: 'verification_pending',
        })
        .where(eq(payments.id, paymentRecord.id));

      const [updatedOrder] = await db
        .update(orders)
        .set({
          paymentStatus: existingOrder.paymentStatus === 'paid' ? 'paid' : 'verification_pending',
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId))
        .returning();

      const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      if (wasFirstSubmission) {
        for (const item of items) {
          if (item.productId) {
            await db
              .update(products)
              .set({ stock: sql`GREATEST(${products.stock} - ${item.quantity}, 0)` })
              .where(eq(products.id, item.productId));
          }
        }
      }

      res.json({
        submitted: true,
        order: { ...updatedOrder, upiTransactionRef: utrCheck.cleaned, items },
      });
    } catch (error) {
      console.error('UPI UTR submission error:', error);
      res.status(500).json({ error: 'Unable to submit UPI reference right now.' });
    }
  });

  // =========================================================================
  // ORDER TRACKING (Order ID + Registered Mobile Number)
  // =========================================================================

  app.get('/api/orders/track', async (req, res) => {
    try {
      const orderNumber = String(req.query['orderNumber'] || '').trim().toUpperCase();
      const mobile = String(req.query['mobile'] || '').replace(/\D/g, '').slice(-10);

      if (!orderNumber || mobile.length < 10) {
        res.status(400).json({ error: 'Enter both your Order ID (e.g. HM-2026-1042) and 10-digit registered mobile number.' });
        return;
      }

      const [found] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.orderNumber, orderNumber), eq(orders.customerPhone, mobile)))
        .limit(1);

      if (!found) {
        res.status(404).json({ error: 'No order matched that Order ID and mobile number.' });
        return;
      }

      const [items, paymentRows] = await Promise.all([
        db.select().from(orderItems).where(eq(orderItems.orderId, found.id)),
        db.select().from(payments).where(eq(payments.orderId, found.id)).limit(1),
      ]);
      const paymentRow = paymentRows[0];
      const upiTransactionRef =
        paymentRow && paymentRow.provider === 'upi_qr' ? paymentRow.razorpayPaymentId : null;
      res.json({ order: { ...found, upiTransactionRef, items } });
    } catch (error) {
      console.error('Order tracking error:', error);
      res.status(500).json({ error: 'Unable to track order right now.' });
    }
  });

  // =========================================================================
  // CUSTOMER ACCOUNT ROUTES (Protected)
  // =========================================================================

  app.get('/api/me/dashboard', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      if (user.id <= 0) {
        res.json({ user, orders: [], addresses: [], wishlistIds: [], customHampers: [] });
        return;
      }
      const [userOrders, userAddresses, userWishlist, userHampers] = await Promise.all([
        db
          .select()
          .from(orders)
          .where(or(eq(orders.userId, user.id), eq(orders.customerEmail, user.email)))
          .orderBy(desc(orders.createdAt)),
        db.select().from(addresses).where(eq(addresses.userId, user.id)).orderBy(desc(addresses.isDefault)),
        db.select().from(wishlists).where(eq(wishlists.userId, user.id)),
        db
          .select()
          .from(customHampers)
          .where(eq(customHampers.userId, user.id))
          .orderBy(desc(customHampers.createdAt)),
      ]);

      const orderIds = userOrders.map((o) => o.id);
      const allOrderItems = orderIds.length
        ? await db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds))
        : [];
      const hamperIds = userHampers.map((h) => h.id);
      const allHamperItems = hamperIds.length
        ? await db.select().from(customHamperItems).where(inArray(customHamperItems.customHamperId, hamperIds))
        : [];

      res.json({
        user,
        orders: userOrders.map((o) => ({
          ...o,
          items: allOrderItems.filter((i) => i.orderId === o.id),
        })),
        addresses: userAddresses,
        wishlistIds: userWishlist.map((w) => w.productId),
        customHampers: userHampers.map((h) => ({
          ...h,
          items: allHamperItems.filter((i) => i.customHamperId === h.id),
        })),
      });
    } catch (error) {
      console.error('Customer dashboard error:', error);
      res.status(500).json({ error: 'Unable to load your account dashboard.' });
    }
  });

  app.patch('/api/me/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      if (user.id <= 0) {
        res.status(400).json({ error: 'Profile updates require a customer account.' });
        return;
      }
      const fullName = String(req.body?.fullName || '').trim();
      const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
      if (fullName.length < 2) {
        res.status(400).json({ error: 'Please enter a valid full name.' });
        return;
      }
      const [updated] = await db
        .update(users)
        .set({ fullName, phone })
        .where(eq(users.id, user.id))
        .returning();
      res.json({
        user: {
          id: updated.id,
          uid: updated.uid,
          email: updated.email,
          fullName: updated.fullName,
          phone: updated.phone,
          role: updated.role,
        },
      });
    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({ error: 'Unable to update profile.' });
    }
  });

  app.post('/api/me/addresses', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      if (user.id <= 0) {
        res.status(400).json({ error: 'Sign in with a customer account to save addresses.' });
        return;
      }
      const label = String(req.body?.label || 'Home').trim();
      const fullName = String(req.body?.fullName || '').trim();
      const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
      const addressLine = String(req.body?.addressLine || '').trim();
      const city = String(req.body?.city || '').trim();
      const state = String(req.body?.state || '').trim();
      const pincode = String(req.body?.pincode || '').trim();
      if (!fullName || phone.length < 10 || addressLine.length < 5 || !city || !state || !/^[1-9][0-9]{5}$/.test(pincode)) {
        res.status(400).json({ error: 'Please complete all address fields with a valid 6-digit pincode.' });
        return;
      }
      const [created] = await db
        .insert(addresses)
        .values({
          userId: user.id,
          label,
          fullName,
          phone,
          addressLine,
          city,
          state,
          pincode,
          isDefault: Boolean(req.body?.isDefault),
        })
        .returning();
      res.status(201).json({ address: created });
    } catch (error) {
      console.error('Save address error:', error);
      res.status(500).json({ error: 'Unable to save address.' });
    }
  });

  app.delete('/api/me/addresses/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      const id = Number(req.params['id']);
      await db.delete(addresses).where(and(eq(addresses.id, id), eq(addresses.userId, user.id)));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete address error:', error);
      res.status(500).json({ error: 'Unable to remove address.' });
    }
  });

  app.post('/api/me/wishlist/:productId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      const productId = Number(req.params['productId']);
      if (user.id <= 0 || !productId) {
        res.status(400).json({ error: 'Invalid wishlist request.' });
        return;
      }
      const existing = await db
        .select()
        .from(wishlists)
        .where(and(eq(wishlists.userId, user.id), eq(wishlists.productId, productId)))
        .limit(1);
      if (existing.length > 0) {
        await db.delete(wishlists).where(eq(wishlists.id, existing[0].id));
        res.json({ wishlisted: false });
        return;
      }
      await db.insert(wishlists).values({ userId: user.id, productId });
      res.json({ wishlisted: true });
    } catch (error) {
      console.error('Wishlist toggle error:', error);
      res.status(500).json({ error: 'Unable to update wishlist.' });
    }
  });

  app.post('/api/reviews', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      const productId = Number(req.body?.productId);
      const rating = Math.max(1, Math.min(5, Math.floor(Number(req.body?.rating || 5))));
      const comment = String(req.body?.comment || '').trim();
      const authorLocation = String(req.body?.authorLocation || 'India').trim().slice(0, 60);
      const photoUrl = sanitizeImageUrl(req.body?.photoUrl);

      if (!productId || comment.length < 10) {
        res.status(400).json({ error: 'Please select a rating and write at least 10 characters.' });
        return;
      }

      const [created] = await db
        .insert(reviews)
        .values({
          productId,
          userId: user.id > 0 ? user.id : null,
          authorName: user.fullName || user.email.split('@')[0],
          authorLocation,
          rating,
          comment,
          photoUrl,
          isVerified: true,
          isApproved: true,
        })
        .returning();

      const allForProduct = await db
        .select({ rating: reviews.rating })
        .from(reviews)
        .where(and(eq(reviews.productId, productId), eq(reviews.isApproved, true)));
      const avg =
        allForProduct.reduce((s, r) => s + r.rating, 0) / Math.max(1, allForProduct.length);
      await db
        .update(products)
        .set({ rating: avg.toFixed(2), reviewCount: allForProduct.length })
        .where(eq(products.id, productId));

      res.status(201).json({ review: created });
    } catch (error) {
      console.error('Create review error:', error);
      res.status(500).json({ error: 'Unable to post review.' });
    }
  });

  // =========================================================================
  // ADMIN DASHBOARD ROUTES (Protected by requireAdmin)
  // =========================================================================

  app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
    try {
      const [allOrders, allProducts, allCategories, allUsers, allCoupons, allReviews, allHampers, activeBanners] =
        await Promise.all([
          db.select().from(orders).orderBy(desc(orders.createdAt)),
          db.select().from(products).orderBy(desc(products.id)),
          db.select().from(categories).orderBy(asc(categories.displayOrder)),
          db
            .select({
              id: users.id,
              email: users.email,
              fullName: users.fullName,
              phone: users.phone,
              role: users.role,
              createdAt: users.createdAt,
            })
            .from(users)
            .orderBy(desc(users.createdAt)),
          db.select().from(coupons).orderBy(desc(coupons.id)),
          db.select().from(reviews).orderBy(desc(reviews.createdAt)),
          db.select().from(customHampers).orderBy(desc(customHampers.createdAt)),
          db.select().from(banners).orderBy(desc(banners.id)).limit(1),
        ]);

      const orderIds = allOrders.map((o) => o.id);
      const [allOrderItems, allPayments] = orderIds.length
        ? await Promise.all([
            db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
            db.select().from(payments).where(inArray(payments.orderId, orderIds)),
          ])
        : [[], []];
      const paymentByOrderId = new Map(allPayments.map((p) => [p.orderId, p]));
      const hamperIds = allHampers.map((h) => h.id);
      const allHamperItems = hamperIds.length
        ? await db.select().from(customHamperItems).where(inArray(customHamperItems.customHamperId, hamperIds))
        : [];

      const validRevenueOrders = allOrders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded');
      const totalSalesInr = validRevenueOrders.reduce((sum, o) => sum + o.totalInr, 0);
      const pendingOrders = allOrders.filter(
        (o) => !['delivered', 'cancelled', 'refunded'].includes(o.status),
      ).length;
      const completedOrders = allOrders.filter((o) => o.status === 'delivered').length;
      const codEnabled = (await getSetting('cod_enabled')) !== 'false';
      const upi = getUpiConfig();

      // Build revenue by payment method & status for reports
      const revenueByMethod: Record<string, number> = {};
      for (const o of validRevenueOrders) {
        revenueByMethod[o.paymentMethod] = (revenueByMethod[o.paymentMethod] || 0) + o.totalInr;
      }

      res.json({
        metrics: {
          totalSalesInr,
          totalOrders: allOrders.length,
          pendingOrders,
          completedOrders,
          totalCustomers: allUsers.length,
          averageOrderValueInr: validRevenueOrders.length
            ? Math.round(totalSalesInr / validRevenueOrders.length)
            : 0,
        },
        revenueByMethod,
        codEnabled,
        upiId: upi.upiId,
        orders: allOrders.map((o) => {
          const pay = paymentByOrderId.get(o.id);
          return {
            ...o,
            upiTransactionRef: pay && pay.provider === 'upi_qr' ? pay.razorpayPaymentId : null,
            items: allOrderItems.filter((i) => i.orderId === o.id),
          };
        }),
        products: allProducts,
        categories: allCategories,
        customers: allUsers,
        coupons: allCoupons,
        reviews: allReviews,
        customHampers: allHampers.map((h) => ({
          ...h,
          items: allHamperItems.filter((i) => i.customHamperId === h.id),
        })),
        banner: activeBanners[0] ?? null,
      });
    } catch (error) {
      console.error('Admin overview error:', error);
      res.status(500).json({ error: 'Unable to load admin dashboard.' });
    }
  });

  app.post('/api/admin/products', requireAdmin, async (req, res) => {
    try {
      const b = req.body || {};
      const name = String(b.name || '').trim();
      const description = String(b.description || '').trim();
      const priceInr = Math.max(99, Math.floor(Number(b.priceInr || 0)));
      const discountPriceInr = b.discountPriceInr ? Math.max(99, Math.floor(Number(b.discountPriceInr))) : null;
      const stock = Math.max(0, Math.floor(Number(b.stock ?? 20)));
      const categoryId = b.categoryId ? Number(b.categoryId) : null;
      const occasion = String(b.occasion || 'Celebration').trim();

      if (name.length < 3 || description.length < 10) {
        res.status(400).json({ error: 'Product name and description are required.' });
        return;
      }

      const rawImages = Array.isArray(b.images) ? b.images : b.imageUrl ? [b.imageUrl] : [IMG_HERO];
      const cleanImages = rawImages
        .map((u: string) => sanitizeImageUrl(u))
        .filter((u: string) => Boolean(u));

      const slug = `${slugify(name)}-${crypto.randomBytes(2).toString('hex')}`;
      const [created] = await db
        .insert(products)
        .values({
          name,
          slug,
          categoryId,
          shortDescription: String(b.shortDescription || description.slice(0, 120)).trim(),
          description,
          priceInr,
          discountPriceInr,
          stock,
          occasion,
          isBestSeller: Boolean(b.isBestSeller),
          isTrending: Boolean(b.isTrending),
          isNewArrival: b.isNewArrival !== false,
          isActive: true,
          images: cleanImages.length ? cleanImages : [IMG_HERO],
          sizes:
            Array.isArray(b.sizes) && b.sizes.length
              ? b.sizes
              : [
                  { label: 'Classic Box', priceDelta: 0 },
                  { label: 'Grand Luxury Upgrade', priceDelta: 900 },
                ],
          customOptions: ['Handwritten Calligraphy Note', 'Gold-Foil Name on Lid'],
        })
        .returning();

      res.status(201).json({ product: created });
    } catch (error) {
      console.error('Admin create product error:', error);
      res.status(500).json({ error: 'Unable to create product.' });
    }
  });

  app.patch('/api/admin/products/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params['id']);
      const b = req.body || {};
      const updates: Partial<typeof products.$inferInsert> = {};
      if (typeof b.name === 'string' && b.name.trim()) updates.name = b.name.trim();
      if (typeof b.shortDescription === 'string') updates.shortDescription = b.shortDescription.trim();
      if (typeof b.description === 'string' && b.description.trim()) updates.description = b.description.trim();
      if (b.priceInr !== undefined) updates.priceInr = Math.max(99, Math.floor(Number(b.priceInr)));
      if (b.discountPriceInr !== undefined) {
        updates.discountPriceInr = b.discountPriceInr ? Math.max(99, Math.floor(Number(b.discountPriceInr))) : null;
      }
      if (b.stock !== undefined) updates.stock = Math.max(0, Math.floor(Number(b.stock)));
      if (b.categoryId !== undefined) updates.categoryId = b.categoryId ? Number(b.categoryId) : null;
      if (typeof b.occasion === 'string') updates.occasion = b.occasion.trim();
      if (typeof b.isBestSeller === 'boolean') updates.isBestSeller = b.isBestSeller;
      if (typeof b.isTrending === 'boolean') updates.isTrending = b.isTrending;
      if (typeof b.isNewArrival === 'boolean') updates.isNewArrival = b.isNewArrival;
      if (typeof b.isActive === 'boolean') updates.isActive = b.isActive;
      if (Array.isArray(b.images)) {
        const clean = b.images.map((u: string) => sanitizeImageUrl(u)).filter(Boolean);
        if (clean.length) updates.images = clean;
      }

      const [updated] = await db.update(products).set(updates).where(eq(products.id, id)).returning();
      if (!updated) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product: updated });
    } catch (error) {
      console.error('Admin update product error:', error);
      res.status(500).json({ error: 'Unable to update product.' });
    }
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params['id']);
      await db.delete(products).where(eq(products.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Admin delete product error:', error);
      res.status(500).json({ error: 'Unable to delete product.' });
    }
  });

  app.post('/api/admin/categories', requireAdmin, async (req, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const description = String(req.body?.description || '').trim();
      const imageUrl = sanitizeImageUrl(req.body?.imageUrl) || IMG_HERO;
      if (name.length < 2) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }
      const [created] = await db
        .insert(categories)
        .values({ name, slug: slugify(name), description, imageUrl, displayOrder: 99 })
        .returning();
      res.status(201).json({ category: created });
    } catch (error) {
      console.error('Admin create category error:', error);
      res.status(500).json({ error: 'Unable to add category.' });
    }
  });

  app.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params['id']);
      const b = req.body || {};
      const allowedStatuses = [
        'order_placed',
        'payment_confirmed',
        'processing',
        'packaging',
        'shipped',
        'out_for_delivery',
        'delivered',
        'cancelled',
        'refunded',
      ];
      const allowedPayStatuses = [
        'pending',
        'verification_pending',
        'paid',
        'cod_pending',
        'failed',
        'refunded',
      ];

      const updates: Partial<typeof orders.$inferInsert> = { updatedAt: new Date() };
      if (typeof b.status === 'string' && allowedStatuses.includes(b.status)) {
        updates.status = b.status;
      }
      if (typeof b.paymentStatus === 'string' && allowedPayStatuses.includes(b.paymentStatus)) {
        updates.paymentStatus = b.paymentStatus;
      }
      if (typeof b.trackingNumber === 'string') updates.trackingNumber = b.trackingNumber.trim().slice(0, 80);
      if (typeof b.courierName === 'string') updates.courierName = b.courierName.trim().slice(0, 80);

      const [updated] = await db.update(orders).set(updates).where(eq(orders.id, id)).returning();
      if (!updated) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      if (updates.paymentStatus === 'paid') {
        await db
          .update(payments)
          .set({ status: 'verified', verifiedAt: new Date() })
          .where(eq(payments.orderId, updated.id));
      }
      const [items, paymentRows] = await Promise.all([
        db.select().from(orderItems).where(eq(orderItems.orderId, updated.id)),
        db.select().from(payments).where(eq(payments.orderId, updated.id)).limit(1),
      ]);
      const pay = paymentRows[0];
      res.json({
        order: {
          ...updated,
          upiTransactionRef: pay && pay.provider === 'upi_qr' ? pay.razorpayPaymentId : null,
          items,
        },
      });
    } catch (error) {
      console.error('Admin update order error:', error);
      res.status(500).json({ error: 'Unable to update order.' });
    }
  });

  app.post('/api/admin/coupons', requireAdmin, async (req, res) => {
    try {
      const code = String(req.body?.code || '').trim().toUpperCase();
      const description = String(req.body?.description || '').trim();
      const discountType = req.body?.discountType === 'flat' ? 'flat' : 'percent';
      const discountValue = Math.max(1, Math.floor(Number(req.body?.discountValue || 10)));
      const minOrderInr = Math.max(0, Math.floor(Number(req.body?.minOrderInr || 0)));
      const maxDiscountInr = req.body?.maxDiscountInr ? Math.floor(Number(req.body.maxDiscountInr)) : null;

      if (code.length < 3) {
        res.status(400).json({ error: 'Coupon code must be at least 3 characters.' });
        return;
      }
      const [created] = await db
        .insert(coupons)
        .values({ code, description, discountType, discountValue, minOrderInr, maxDiscountInr, isActive: true })
        .returning();
      res.status(201).json({ coupon: created });
    } catch (error) {
      console.error('Admin create coupon error:', error);
      res.status(500).json({ error: 'Coupon code already exists or could not be saved.' });
    }
  });

  app.patch('/api/admin/coupons/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params['id']);
      const isActive = Boolean(req.body?.isActive);
      const [updated] = await db.update(coupons).set({ isActive }).where(eq(coupons.id, id)).returning();
      res.json({ coupon: updated });
    } catch (error) {
      console.error('Admin toggle coupon error:', error);
      res.status(500).json({ error: 'Unable to update coupon.' });
    }
  });

  app.delete('/api/admin/coupons/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params['id']);
      await db.delete(coupons).where(eq(coupons.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Admin delete coupon error:', error);
      res.status(500).json({ error: 'Unable to delete coupon.' });
    }
  });

  app.patch('/api/admin/reviews/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params['id']);
      const isApproved = Boolean(req.body?.isApproved);
      const [updated] = await db.update(reviews).set({ isApproved }).where(eq(reviews.id, id)).returning();
      res.json({ review: updated });
    } catch (error) {
      console.error('Admin review toggle error:', error);
      res.status(500).json({ error: 'Unable to moderate review.' });
    }
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params['id']);
      await db.delete(reviews).where(eq(reviews.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Admin delete review error:', error);
      res.status(500).json({ error: 'Unable to delete review.' });
    }
  });

  app.put('/api/admin/banner', requireAdmin, async (req, res) => {
    try {
      const announcementText = String(req.body?.announcementText || 'Make Every Moment Special ❤️').trim();
      const headline = String(req.body?.headline || 'Every Gift Tells A Beautiful Story').trim();
      const subtitle = String(req.body?.subtitle || '').trim();
      const ctaPrimaryText = String(req.body?.ctaPrimaryText || 'Shop Now').trim();
      const ctaSecondaryText = String(req.body?.ctaSecondaryText || 'Create Your Own Hamper').trim();
      const imageUrl = sanitizeImageUrl(req.body?.imageUrl) || IMG_HERO;

      const existing = await db.select().from(banners).limit(1);
      if (existing.length > 0) {
        const [updated] = await db
          .update(banners)
          .set({
            announcementText,
            headline,
            subtitle,
            ctaPrimaryText,
            ctaSecondaryText,
            imageUrl,
            updatedAt: new Date(),
          })
          .where(eq(banners.id, existing[0].id))
          .returning();
        res.json({ banner: updated });
      } else {
        const [created] = await db
          .insert(banners)
          .values({ announcementText, headline, subtitle, ctaPrimaryText, ctaSecondaryText, imageUrl, isActive: true })
          .returning();
        res.json({ banner: created });
      }
    } catch (error) {
      console.error('Admin update banner error:', error);
      res.status(500).json({ error: 'Unable to save homepage banner.' });
    }
  });

  app.put('/api/admin/settings/cod', requireAdmin, async (req, res) => {
    try {
      const enabled = Boolean(req.body?.enabled);
      await setSetting('cod_enabled', enabled ? 'true' : 'false');
      res.json({ codEnabled: enabled });
    } catch (error) {
      console.error('Update COD setting error:', error);
      res.status(500).json({ error: 'Unable to update COD setting.' });
    }
  });

  return app;
}

export const app = createApiApp();
export default app;

// =========================================================================
// LOCAL / CLOUD RUN SERVER STARTUP (Skipped on Vercel Serverless)
// =========================================================================

async function startLocalServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HAMPER MAKER server listening on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env['VERCEL']) {
  startLocalServer();
}
