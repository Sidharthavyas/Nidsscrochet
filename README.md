# Nidsscrochet Full-Stack Technical Reference

This document serves as the comprehensive file-by-file and architectural technical reference for the Nidsscrochet e-commerce application. It covers **every facet of the system**, from root configurations and security middleware to global styling, frontend pages, backend services, Mongoose data models, and API endpoints.

---

## 1. Root Configuration & Security Architecture

At the root of the project, these files dictate the build process, deployment settings, application environments, and edge security guards.

*   `package.json`: Defines project dependencies (`mongoose`, `@clerk/nextjs`, `razorpay`, `resend`, `framer-motion`, `cloudinary`, `canvas-confetti`, `validator`) and scripts (`dev`, `build`, `start`, `lint`).
*   `vercel.json`: Vercel deployment configurations. Defines strict security headers, CORS headers (allowing `X-Checkout-Token`, `X-Order-Access-Token`), cache-control rules, and serverless runtime settings.
*   `next.config.mjs`: Next.js compiler settings. Handles domain whitelists for remote images (Cloudinary, Clerk avatars, Unsplash), custom HTTP security headers (HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy), and disabled default body parsers for multipart form endpoints.
*   `middleware.js`: Edge Middleware. Secures the entire application by enforcing Content Security Policy (CSP) with dynamic nonces, verifying Admin JWT validity natively before serverless execution, applying security headers, and validating CORS origins.
*   `.env.local`: Schema mapping for all environment secrets (MongoDB URI, Razorpay API keys & webhook secrets, Cloudinary credentials, Clerk auth keys, Resend API key, Admin credentials, and Cron secrets).
*   `eslint.config.mjs` & `jsconfig.json`: Code linting rules tailored to Next.js and compiler module alias resolutions for clean imports across the project.
*   `test-email.cjs`: Diagnostic CommonJS script used to test and verify Resend email deliverability.

---

## 2. Public Assets, Favicons & PWA Branding (`/public`)

Multi-platform branding and asset delivery configured for browser tabs, mobile bookmarks, and PWA integration:

*   `favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`: Multi-resolution browser favicons.
*   `apple-touch-icon.png`: High-resolution touch icon for iOS Safari home screen bookmarks.
*   `icon-192.png` & `icon-512.png`: Standard PWA app icons for Android and Progressive Web App manifests.
*   `manifest.json`: Web App Manifest specifying app metadata, start URL, display mode (`standalone`), theme colors, and icons.

---

## 3. Shared Library & Backend Services (`/lib`)

The core business logic, security helpers, and external service integrations:

*   `security.js`: Centralized security utilities including timing-safe string comparison (`timingSafeEqual`), XSS input sanitization (`sanitizeInput`), MongoDB query injection sanitization, and cryptographic helpers.
*   `rateLimit.js`: In-memory rate limiting engine with client IP detection to protect sensitive endpoints (checkout, authentication, order tracking, review submissions, and coupon validations) from brute-force and DDoS attacks.
*   `authMiddleware.js`: Unified API authentication and authorization middleware. Validates Admin JWT tokens with timing-safe checks, extracts Clerk user sessions, and verifies user authorization.
*   `orderAccess.js`: Cryptographically signed, short-lived HMAC order access tokens (`X-Order-Access-Token`). Secures guest and user order confirmation and tracking flows against Insecure Direct Object References (IDOR).
*   `cartValidation.js`: Server-side cart validation and price calculation engine. Recalculates product prices, discounts, sub-totals, and delivery thresholds directly from MongoDB to prevent client-side price tampering.
*   `orderService.js`: Transactional order lifecycle engine handling atomic stock reservations, order state transitions (`pending`, `paid`, `confirmed`, `shipped`, `delivered`, `cancelled`), automatic inventory rollbacks on payment failure or cancellation, and automated Razorpay refunds.
*   `razorpay.js`: Encapsulated Razorpay SDK client providing order creation, webhook and payment signature verification, and automated refund processing.
*   `email.js`: Transactional email service powered by Resend for order placement confirmations (Online & COD), shipment updates with courier tracking links, and cancellation notices.
*   `shipping.js`: Centralized shipping fee calculations and free delivery thresholds.
*   `mongodb.js`: Cached Mongoose connection pool manager ensuring efficient MongoDB connection reuse across serverless function invocations.

---

## 4. Global Styling & CSS Modules (`/styles`)

Bespoke CSS architecture avoiding utility-class overhead to maintain fine-grained aesthetic control:

*   `globals.css`: Foundational stylesheet with CSS custom properties (brand color palettes, typography), Poppins font integration, resets, scrollbar styles, and modal overflow locks.
*   `Home.module.css`: Styles for the landing page (`pages/index.js`), hero banner carousels, category selectors, and responsive product grids.
*   `Cart.module.css`: Sliding off-canvas cart drawer styles, animations, and cart item layout.
*   `Admin.module.css`: Admin Dashboard styling for catalog data tables, modal forms, order management views, stats counters, and sidebar navigation.
*   `Orders.module.css`: Styles for the customer order history dashboard, status badge pills, timeline steppers, and tracking cards.

---

## 5. Frontend Document Hierarchy (`/pages`)

Next.js page routes mapping to storefront, user account, and administrative interfaces:

### 5.1 Core Setup & Roots
*   `_app.js`: Global root wrapper initializing `ClerkProvider` (Auth), `CartProvider` (State), Google Analytics, Toast notifications, and global layout wrappers.
*   `_document.js`: Custom HTML document injecting favicon sets, Apple touch icons, PWA manifest links, meta tags, and language attributes.
*   `404.js`: Custom branded 404 error page.
*   `sitemap.xml.js`: Dynamically generates SEO-compliant XML sitemaps referencing active products and categories.
*   `privacy-policy.js`: Store terms of service, privacy policy, and return policy page.

### 5.2 Storefront & Commerce
*   `index.js`: Main storefront landing page featuring dynamic banners, category filters, and searchable product catalog.
*   `cart.js`: Standalone cart page with subtotal summaries and checkout navigation.
*   `checkout.js`: Secure multi-step checkout supporting Online Payment (Razorpay) and Cash on Delivery (COD). Features in-flight submission locking, idempotent checkout tokens (`X-Checkout-Token`), order access tokens, and payment failure/dismissal recovery.
*   `order-success.js`: Post-checkout confirmation screen displaying order details, delivery summary, and celebratory animations, protected by `X-Order-Access-Token`.
*   `orders.js`: Authenticated customer order portal displaying order history, status timeline badges, invoice summaries, and courier tracking links.
*   `product/[id].js`: Dynamic product detail page with Cloudinary image galleries, stock status indicators, customer review forms, and related items.

### 5.3 Authentication (`/login` & `/signup`)
*   `login/index.js` & `signup/index.js`: Custom branded auth pages embedding Clerk `<SignIn>` and `<SignUp>` components.
*   `login/sso-callback.js` & `signup/sso-callback.js`: OAuth callback routes for third-party authentication flows.

### 5.4 Admin Dashboard (`/admin`)
*   `admin/index.js`: Dedicated administrator login portal with rate-limited credential authentication.
*   `admin/dashboard.js`: Unified administrative management interface for product catalogs, category hierarchies, coupon codes, order dispatching & tracking management, and banner promotions.

---

## 6. UI Components & Context (`/components` & `/context`)

Modular components and state management providers:

### 6.1 State Management
*   `CartContext.js`: Global React context managing cart state, item quantities, local storage persistence, server-side cart synchronization, and dynamic subtotal calculations.

### 6.2 Components
*   `Cart.js`: Slide-out shopping cart drawer overlay.
*   `CartItem.js`: Individual cart line-item component with quantity adjusters and image previews.
*   `CartButton.js`: Floating interactive cart trigger with live item count badge.
*   `ProtectedRoute.js`: Higher-order component verifying Admin JWT authentication before rendering protected administrative routes.
*   `Navbar.js` & `Footer.js`: Site navigation and footer links.
*   `Toast.js`: Global toast notification alerts for user feedback.

---

## 7. Backend Mongoose Architecture (`/models`)

Schema definitions and database indexes governing MongoDB collections:

*   `Product.js`: Product schema with pricing, sale prices, stock counts, category references, Cloudinary image arrays, COD availability flags, and text search indexes.
*   `Order.js`: Transactional order schema capturing line items, customer delivery details, pricing breakdown, payment status state machine, Razorpay identifiers, tracking details (courier name, tracking number, tracking URL), order timeline history, and access tokens.
*   `Cart.js`: Persistent server-side cart schema supporting guest sessions and authenticated user cart syncing.
*   `UserProfile.js`: User profile schema storing default delivery addresses and contact information.
*   `Coupon.js`: Promo coupon schema with percentage/flat discounts, minimum order value constraints, usage caps, and validity windows.
*   `Review.js`: Product review schema with star ratings, comments, and compound unique indexes (`{ productId: 1, clerkUserId: 1 }`) preventing duplicate reviews.
*   `Category.js`: Product category schema with slug indexing and display sort ordering.
*   `Banner.js`: Promotional banner schema with images, link destinations, and display priority sequence.

---

## 8. Backend API Controllers (`/pages/api`)

Serverless API routes handling data operations, security enforcement, and payment processing:

### 8.1 Orders & Payments
*   `razorpay/create-order.js`: Creates Razorpay payment orders with server-side cart recalculation, stock reservation, idempotency protection (`X-Checkout-Token`), and rate limiting.
*   `razorpay/verify-payment.js`: Verifies Razorpay HMAC payment signatures, atomically commits stock decrements, generates signed order access tokens, dispatches confirmation emails, and triggers automated refunds if fulfillment fails.
*   `razorpay/get-order.js`: Retrieves order details for order confirmation screens, guarded by `X-Order-Access-Token` to prevent IDOR vulnerabilities.
*   `orders/create-cod.js`: Validates and creates Cash on Delivery orders with server-side price validation, atomic stock deduction, rate limiting, and email notifications.
*   `orders/cancel.js`: Secure order cancellation endpoint releasing reserved inventory, guarded by order access tokens.
*   `orders/track.js`: Public and authenticated order tracking endpoint matching order IDs with customer email/phone with rate limiting.
*   `orders/user.js`: Authenticated endpoint returning order history for the logged-in user.
*   `orders/index.js`: Admin order management endpoint supporting pagination, search filters, status updates, courier tracking updates, and dispatch notifications.
*   `webhooks/razorpay.js`: Asynchronous Razorpay webhook handler for capturing offline payment confirmations and signature verifications.
*   `cron/expire-orders.js`: Background cron job that cleans up stale pending online orders and restores reserved inventory.

### 8.2 Products & Catalog
*   `products.js`: Public catalog search and retrieval (`GET`), and admin-only multipart product uploads/updates (`POST`, `PUT`, `DELETE`) with Cloudinary integration.
*   `products/inventory.js`: Real-time stock validation endpoint for checkout and cart screens.
*   `categories.js`: Category listing (`GET`) and administrative category management (`POST`, `PUT`, `DELETE`).
*   `banner.js`: Public banner feed and administrative banner management.
*   `revalidate.js`: On-demand ISR (Incremental Static Regeneration) cache revalidation for updated products and categories.

### 8.3 Cart & User Profiles
*   `cart.js`: Server-side cart fetch, add, update, and clear operations.
*   `cart/merge.js`: Merges anonymous guest carts into user accounts upon login.
*   `user-profile.js`: Retrieves and updates saved shipping addresses for authenticated users.

### 8.4 Discounts & Reviews
*   `coupons.js`: Admin coupon creation, listing, and removal.
*   `coupons/validate.js`: Public, rate-limited coupon validation against current cart contents.
*   `reviews.js`: Anti-spam rate-limited review submission with XSS sanitization and average rating aggregation.

### 8.5 Admin & Security
*   `auth.js`: Admin authentication verifying credentials against environment secrets with rate limiting and JWT issuance.
*   `users.js`: Admin user management connecting to Clerk's Backend SDK for user directory insights.

---

## 9. Production Deployment

To deploy updates to production:
```bash
git push origin main
```