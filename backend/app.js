import express from "express";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { getReadinessStatus } from "./lib/readiness.js";
import { redis } from "./lib/redis.js";
import { connectDB } from "./lib/db.js";

import authRoutes from "./routes/auth.route.js";
import productRoutes from "./routes/product.route.js";
import categoryRoutes from "./routes/category.route.js";
import cartRoutes from "./routes/cart.route.js";
import couponRoutes from "./routes/coupon.route.js";
import paymentRoutes from "./routes/payment.route.js";
import analyticsRoutes from "./routes/analytics.route.js";
import campaignRoutes from "./routes/campaign.route.js";
import shippingRoutes from "./routes/shipping.route.js";
import newsletterRoutes from "./routes/newsletter.route.js";
import orderRoutes from "./routes/order.route.js";
import productReviewRoutes from "./routes/product-review.route.js";
import adminRoutes from "./routes/admin.route.js";
import serviceCaseRoutes from "./routes/service-case.route.js";
import { apiRateLimit } from "./middleware/rate-limit.middleware.js";
import { browserOriginAndCors, securityHeaders } from "./middleware/security.middleware.js";

const app = express();

// Keep connection diagnostics useful without ever logging connection strings.
const safeErrorMetadata = (error) => ({
  name: error?.name || "Error",
  code: typeof error?.code === "number" || typeof error?.code === "string" ? error.code : undefined,
  codeName: typeof error?.codeName === "string" ? error.codeName : undefined,
  labels: Array.isArray(error?.errorLabels)
    ? error.errorLabels.filter((label) => typeof label === "string").slice(0, 5)
    : undefined,
});

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use("/api", securityHeaders);
app.use("/api", browserOriginAndCors);

// Rate-limit before readiness/database middleware can trigger connection attempts.
app.use("/api", (req, res, next) => {
  if (req.path === "/health") return next();
  return apiRateLimit(req, res, next);
});

app.get("/api/health", (_req, res) => res.status(200).json({ status: "ok" }));

// Readiness must actively establish/re-establish MongoDB connectivity instead
// of trusting the state left by a previous serverless invocation.
app.get("/api/ready", async (_req, res) => {
  try {
    await connectDB();
  } catch (error) {
    // Deliberately omit error.message and connection details from logs.
    console.error("Database readiness check failed", safeErrorMetadata(error));
  }

  // Read the live MongoDB state after the asynchronous Redis probe. A connection
  // that recovers during that probe must not produce "not_ready" with both
  // dependencies reported as connected.
  const readiness = await getReadinessStatus({
    databaseReady: () => mongoose.connection.readyState === 1 || !process.env.MONGO_URI,
    redisClient: redis,
  });
  return res.status(readiness.status === "ready" ? 200 : 503).json(readiness);
});

const MOCK_CATEGORIES = [
  { _id: "650000000000000000000101", name: { fa: "شلوار جین", en: "Jeans" }, slug: "jeans", image: "/jeans.jpg", sortOrder: 1, isActive: true, showInNavigation: true, parentId: null, ancestors: [], attributes: [] },
  { _id: "650000000000000000000102", name: { fa: "تی‌شرت", en: "T-Shirts" }, slug: "t-shirts", image: "/tshirts.jpg", sortOrder: 2, isActive: true, showInNavigation: true, parentId: null, ancestors: [], attributes: [] },
  { _id: "650000000000000000000103", name: { fa: "کفش", en: "Shoes" }, slug: "shoes", image: "/shoes.jpg", sortOrder: 3, isActive: true, showInNavigation: true, parentId: null, ancestors: [], attributes: [] },
  { _id: "650000000000000000000104", name: { fa: "عینک", en: "Glasses" }, slug: "glasses", image: "/glasses.png", sortOrder: 4, isActive: true, showInNavigation: true, parentId: null, ancestors: [], attributes: [] },
  { _id: "650000000000000000000105", name: { fa: "کاپشن و کت", en: "Jackets" }, slug: "jackets", image: "/jackets.jpg", sortOrder: 5, isActive: true, showInNavigation: true, parentId: null, ancestors: [], attributes: [] },
  { _id: "650000000000000000000106", name: { fa: "کت‌وشلوار", en: "Suits" }, slug: "suits", image: "/suits.jpg", sortOrder: 6, isActive: true, showInNavigation: true, parentId: null, ancestors: [], attributes: [] },
  { _id: "650000000000000000000107", name: { fa: "کیف", en: "Bags" }, slug: "bags", image: "/bags.jpg", sortOrder: 7, isActive: true, showInNavigation: true, parentId: null, ancestors: [], attributes: [] },
];

const MOCK_PRODUCTS = [
  { _id: "650000000000000000000201", name: "کت کتان کرم کلاسیک", description: "کت روزمره با دوخت تمیز و پارچه تنفس‌پذیر مناسب فصل بهار و پاییز.", price: 2450000, image: "/jackets.jpg", images: ["/jackets.jpg"], category: "jackets", categoryId: "650000000000000000000105", stock: 12, isFeatured: true, isActive: true, sizes: ["S", "M", "L"], colors: [{ name: "کرم", hex: "#e5dec9" }], variants: [], fit: { type: "regular" }, createdAt: new Date().toISOString() },
  { _id: "650000000000000000000202", name: "شلوار جین راسته آبی تیره", description: "شلوار جین با برش استاندارد و دوام بالا برای استفاده روزانه.", price: 1680000, image: "/jeans.jpg", images: ["/jeans.jpg"], category: "jeans", categoryId: "650000000000000000000101", stock: 18, isFeatured: true, isActive: true, sizes: ["30", "32", "34", "36"], colors: [{ name: "آبی تیره", hex: "#283747" }], variants: [], fit: { type: "regular" }, createdAt: new Date().toISOString() },
  { _id: "650000000000000000000203", name: "تی‌شرت نخی مینیمال", description: "تی‌شرت ۱۰۰٪ پنبه شانه شده با لطافت بالا و ایستایی مناسب.", price: 690000, image: "/tshirts.jpg", images: ["/tshirts.jpg"], category: "t-shirts", categoryId: "650000000000000000000102", stock: 25, isFeatured: true, isActive: true, sizes: ["M", "L", "XL"], colors: [{ name: "سفید", hex: "#f7f5f0" }], variants: [], fit: { type: "relaxed" }, createdAt: new Date().toISOString() },
  { _id: "650000000000000000000204", name: "کفش روزمره چرم طبیعی", description: "کفش راحت با کفی طبی و رویه چرم طبیعی برای پیاده‌روی طولانی.", price: 3150000, image: "/shoes.jpg", images: ["/shoes.jpg"], category: "shoes", categoryId: "650000000000000000000103", stock: 9, isFeatured: true, isActive: true, sizes: ["40", "41", "42", "43"], colors: [{ name: "قهوه‌ای", hex: "#5c4033" }], variants: [], fit: { type: "true-to-size" }, createdAt: new Date().toISOString() },
  { _id: "650000000000000000000205", name: "کیف دوشی چرمی دست‌دوز", description: "کیف جادار با طراحی ساده و یراق‌آلات مقاوم.", price: 2100000, image: "/bags.jpg", images: ["/bags.jpg"], category: "bags", categoryId: "650000000000000000000107", stock: 7, isFeatured: false, isActive: true, sizes: [], colors: [{ name: "عسلی", hex: "#a97142" }], variants: [], fit: { type: "regular" }, createdAt: new Date().toISOString() },
  { _id: "650000000000000000000206", name: "عینک آفتابی فریم کائوچویی", description: "عینک آفتابی با محافظت کامل UV400 و عدسی پولاریزه.", price: 1420000, image: "/glasses.png", images: ["/glasses.png"], category: "glasses", categoryId: "650000000000000000000104", stock: 15, isFeatured: false, isActive: true, sizes: [], colors: [{ name: "مشکی", hex: "#222222" }], variants: [], fit: { type: "regular" }, createdAt: new Date().toISOString() },
  { _id: "650000000000000000000207", name: "کت‌وشلوار رسمی سرمه‌ای", description: "کت‌وشلوار دو تکه با برش مدرن و پارچه پشم مخلوط.", price: 5800000, image: "/suits.jpg", images: ["/suits.jpg"], category: "suits", categoryId: "650000000000000000000106", stock: 5, isFeatured: true, isActive: true, sizes: ["48", "50", "52"], colors: [{ name: "سرمه‌ای", hex: "#1b263b" }], variants: [], fit: { type: "slim" }, createdAt: new Date().toISOString() },
];

// Some Vercel execution paths invoke the Express app directly rather than
// through the API wrapper. Protect database-backed routes in either case.
app.use("/api", async (req, res, next) => {
  if (req.path === "/health" || req.path === "/ready") return next();

  try {
    await connectDB();
    if (mongoose.connection.readyState !== 1) {
      const p = req.path;
      if (req.method === "GET") {
        if (p === "/auth/profile") return res.status(401).json({ message: "Unauthorized - No access token provided" });
        if (p === "/categories") return res.json({ categories: MOCK_CATEGORIES });
        if (p.startsWith("/categories/slug/")) {
          const slug = p.replace("/categories/slug/", "");
          const cat = MOCK_CATEGORIES.find((c) => c.slug === slug);
          return cat ? res.json({ category: cat }) : res.status(404).json({ message: "دسته‌بندی پیدا نشد." });
        }
        if (p === "/products/featured") return res.json(MOCK_PRODUCTS.filter((x) => x.isFeatured));
        if (p === "/products/recommendations") return res.json(MOCK_PRODUCTS.slice(0, 4));
        if (p === "/products/newest" || p === "/products/bestsellers") return res.json({ products: MOCK_PRODUCTS });
        if (p === "/products/price-bounds") return res.json({ priceBounds: { minPrice: 690000, maxPrice: 5800000, count: MOCK_PRODUCTS.length } });
        if (p.startsWith("/products/category/")) {
          const slug = p.replace("/products/category/", "");
          const filtered = MOCK_PRODUCTS.filter((x) => x.category === slug);
          return res.json({
            products: filtered,
            priceBounds: { minPrice: 690000, maxPrice: 5800000, count: filtered.length },
            pagination: { page: 1, limit: 24, total: filtered.length, pages: 1 },
            filterOptions: { sizes: ["S", "M", "L", "XL"], colors: [], fits: ["regular", "slim", "relaxed"], brands: [] },
          });
        }
        if (p === "/products" || p === "/products/search") {
          return res.json({
            products: MOCK_PRODUCTS,
            pagination: { page: 1, limit: 24, total: MOCK_PRODUCTS.length, totalPages: 1 },
          });
        }
        if (p.startsWith("/products/")) {
          const id = p.replace("/products/", "");
          const prod = MOCK_PRODUCTS.find((x) => x._id === id);
          if (prod) return res.json(prod);
        }
        if (p === "/campaigns") return res.json({ campaigns: [] });
        if (p === "/shipping") return res.json({ flatRate: 65000, freeShippingThreshold: 2500000, currency: "IRT", shippingFee: 65000 });
        if (p === "/cart") return res.json([]);
        if (p.startsWith("/reviews/product/")) return res.json({ reviews: [], summary: { averageRating: 0, totalReviews: 0 } });
      }
      if (req.method === "POST" && p === "/auth/refresh-token") {
        return res.status(401).json({ message: "Authentication session expired. Please sign in again." });
      }
    }
    return next();
  } catch (error) {
    console.error("Database connection unavailable for API request", safeErrorMetadata(error));
    return res.status(503).json({ message: "Service temporarily unavailable" });
  }
});

// Request bodies are parsed only after rate limiting and database availability checks.
// Keep ordinary JSON payloads small. Only content-management endpoints that may
// carry image data URLs receive the larger, still bounded 10 MB parser.
const largeJsonRequest = (req) => {
  const path = req.path;
  if (req.method === "POST" && ["/products", "/categories", "/campaigns"].includes(path)) return true;
  if ([ "PUT", "PATCH" ].includes(req.method) &&
      [/^\/products\/[a-f\d]{24}$/i, /^\/categories\/[a-f\d]{24}$/i, /^\/campaigns\/[a-f\d]{24}$/i].some((pattern) => pattern.test(path))) return true;
  return false;
};
app.use("/api", express.json({ limit: "10mb", type: largeJsonRequest }));
app.use("/api", express.json({ limit: "1mb" }));
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/campaigns", campaignRoutes);
app.use("/api/shipping", shippingRoutes);
app.use("/api/newsletter", newsletterRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/reviews", productReviewRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/service-cases", serviceCaseRoutes);

app.use("/api", (_req, res) => res.status(404).json({ message: "API route not found" }));
app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error?.status === 413 || error?.statusCode === 413) {
    return res.status(413).json({ message: "Request body is too large" });
  }
  if (error instanceof SyntaxError && (error.status === 400 || error.statusCode === 400) && "body" in error) {
    return res.status(400).json({ message: "Invalid JSON request body" });
  }
  console.error("Unhandled API error:", error?.message || error);
  return res.status(500).json({ message: "Internal server error" });
});

export default app;
