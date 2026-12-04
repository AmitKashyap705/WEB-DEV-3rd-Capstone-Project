# Kanso Market — Multi-Vendor Architectural Objects & Studio Hardware Platform

**Web Development 3 – Capstone Project**

Kanso Market is a full-stack, multi-vendor e-commerce and operations platform built for independent fabrication workshops, architectural object studios, and design-conscious buyers. It demonstrates end-to-end full-stack engineering: a React + TypeScript single-page application, an Express REST API server, relational SQLite persistence with atomic transactions, JWT Bearer authentication, strict Role-Based Access Control (RBAC), and interactive API documentation.

---

## A. Problem Statement

### The Problem
Independent design workshops and small-batch architectural hardware studios often rely on fragmented workflows—combining static social storefronts, manual spreadsheets for inventory tracking, and ad-hoc email threads for order fulfillment. At the same time, buyers looking for verified materials, exact object dimensions, and transparent fulfillment timelines struggle with generic mass-market marketplaces that obscure studio provenance.

### Target Users & Real-World Use Case
1. **Buyers / Customers**: Architects, interior designers, and studio buyers purchasing lighting, workspace hardware, tableware, and acoustic objects who need live stock visibility, verified material specifications, and transparent order tracking.
2. **Independent Vendors / Studios**: Makers and hardware workshops that need a self-service portal to publish SKUs, manage real-time stock quantities, and progress incoming orders from confirmation through delivery.
3. **Platform Administrators**: Marketplace operators responsible for user governance, vendor onboarding oversight, catalog moderation, and platform-wide gross merchandise value (GMV) monitoring.

### Why This Application Is Needed
A unified multi-actor marketplace enforces server-authoritative inventory locking (preventing overselling during concurrent checkouts), isolates vendor inventory and fulfillment queues by studio ownership, and provides centralized administrative governance—all backed by a clean, documented REST API.

---

## B. Solution & Technology Stack

### Proposed Solution
Kanso Market implements a three-actor web platform served from a unified Node.js + Express backend and React frontend:
- **Customer Storefront & Order Portal**: Searchable and category-filterable product catalog (`Lighting`, `Tableware`, `Workspace`, `Acoustics`), detailed product specification modal, slide-over shopping bag drawer, shipping verification checkout (`Cash on Delivery` or `Studio Invoice`), personal order tracking (`Pending` → `Confirmed` → `Shipped` → `Delivered` / `Cancelled`), and profile management.
- **Vendor Studio Portal**: Studio KPI overview (`Active Listings`, `Units in Stock`, `Vendor Orders`, `Studio Revenue`), full product CRUD (create, edit, archive/delete), and an order fulfillment queue with status progression.
- **Admin Governance Console**: Secure first-run administrator setup/claim (or environment `ADMIN_PASSCODE` login), platform-wide financial/operational metrics, user role & account status management (`active` / `suspended`), catalog moderation (`featured` / `active` toggles), and global order status oversight.
- **Interactive API Reference (`/api-docs` view)**: Built-in actor-wise endpoint explorer with live `/api/health` and `/api/products` test probes.

### Technology Stack & Purpose

| Layer | Technology | Role in Solving the Problem |
|---|---|---|
| **Frontend UI** | React 19, TypeScript, Tailwind CSS v4, Lucide Icons | Type-safe, responsive multi-view SPA for Storefront, Orders, Vendor Studio, Admin Console, and API Docs. |
| **Backend Server** | Node.js (v22+), Express 4, `tsx` | Serves RESTful `/api/*` endpoints, enforces RBAC middleware, and integrates Vite dev middleware or production static assets on port `3000`. |
| **Database** | SQLite (`node:sqlite` `DatabaseSync`) | Zero-config relational persistence (`users`, `products`, `orders`, `order_items`) with WAL mode, foreign keys, parameterized queries, and `BEGIN IMMEDIATE` transactions for atomic stock decrement. |
| **Authentication & Security** | `jsonwebtoken` (JWT), `bcryptjs`, `zod` | Stateless Bearer token auth held in client memory, salted bcrypt password hashing (cost 10), strict input validation, and ownership/role authorization guards. |
| **Build Tooling** | Vite 8, TypeScript Compiler (`tsc`) | Fast ES module bundling and static type verification (`npm run lint`). |

### Project Structure
```text
├── server.ts                        # Express server entry point (API + Vite/static serving)
├── src/
│   ├── server/
│   │   ├── db.ts                    # SQLite connection, schema DDL, and idempotent seeding
│   │   ├── types.ts                 # Backend database & JWT TypeScript interfaces
│   │   ├── middleware/
│   │   │   └── auth.ts              # JWT Bearer verification & RBAC (requireRole) guards
│   │   └── routes/
│   │       ├── auth.ts              # Registration, login, profile, admin claim & admin login
│   │       ├── products.ts          # Public catalog & vendor/admin product CRUD
│   │       ├── orders.ts            # Transactional order placement & status transitions
│   │       └── admin.ts             # Platform overview, user RBAC, and product moderation
│   ├── components/
│   │   ├── TopBar.tsx               # Primary navigation header
│   │   ├── StorefrontView.tsx       # Hero, search/filter controls, and product grid
│   │   ├── ProductDetailModal.tsx   # Specifications & purchase module
│   │   ├── ProductVisual.tsx        # Studio photography + SVG schematic fallback
│   │   ├── CartDrawer.tsx           # Slide-over shopping bag & checkout verification
│   │   ├── OrdersView.tsx           # Customer order history & profile editor
│   │   ├── VendorPortalView.tsx     # Vendor inventory CRUD & fulfillment queue
│   │   ├── AdminPortalView.tsx      # Admin claim/login & platform governance console
│   │   ├── ApiDocsView.tsx          # Interactive actor-wise API explorer
│   │   └── AuthModal.tsx            # Sign-in and customer/vendor registration dialog
│   ├── lib/api.ts                   # Typed fetch wrapper & formatters
│   ├── types.ts                     # Frontend domain models
│   ├── App.tsx                      # Root application state & routing
│   └── index.css                    # Tailwind CSS v4 theme configuration
├── .env.example                     # Environment variable template
├── package.json                     # Scripts and dependencies
└── README.md                        # Capstone documentation
```

---

## C. How to Run the Application

### Prerequisites
- **Node.js**: `v22.0.0` or higher (required for built-in `node:sqlite`)
- **npm**: `v10.0.0` or higher
- **Git**: For cloning the repository

### 1. Clone the Repository
```bash
git clone <your-github-repository-url>
cd kanso-market
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` in the project root:
```bash
cp .env.example .env
```
Available variables in `.env`:
- `PORT` *(optional, defaults to `3000`)* — Server listening port.
- `DB_PATH` *(optional, defaults to `./data/kanso_market.db`)* — SQLite database file path.
- `ADMIN_PASSCODE` *(optional)* — If set, unlocks Admin Governance login using this passcode. If left empty, the **Admin** tab displays a secure one-time **First-Run Admin Setup** form that hashes and persists your chosen admin credentials in SQLite and locks itself once claimed.
- `JWT_SECRET` *(optional)* — Signing secret for JWT tokens (falls back to a cryptographically secure runtime secret if unset).

### 4. Database Setup & Connection
No external database server installation is required. When the server starts, `src/server/db.ts` automatically:
1. Creates the `./data/` directory and initializes `./data/kanso_market.db` in WAL mode with foreign keys enabled.
2. Creates the `users`, `products`, `orders`, and `order_items` tables.
3. Seeds initial sample studios, 8 curated products, a sample customer account, and 2 historical orders if the catalog is empty.

**Seeded Non-Admin Evaluation Accounts** (also available via quick-fill in the Sign In modal):
- **Customer**: `maya@studio.example` / `CustomerDemo2026!`
- **Vendor**: `sora@atelier-kanso.example` / `VendorDemo2026!`

### 5. Run the Frontend and Backend
**Development Mode** (runs Express API + Vite dev middleware together on port `3000`):
```bash
npm run dev
```

**Production Build & Start**:
```bash
npm run build
npm start
```

**Type-Checking / Lint**:
```bash
npm run lint
```

### 6. Application Access URLs
- **Web Application (Frontend + API)**: `http://localhost:3000`
- **API Health Check**: `http://localhost:3000/api/health`
- **Interactive In-App API Docs**: Open `http://localhost:3000` and click **API Docs** in the top navigation bar.

---

## D. Actors / User Roles

| Actor | Role Key | Responsibilities & Permissions |
|---|---|---|
| **Guest (Unauthenticated)** | — | Browse active catalog products, search/filter by category or price, inspect product specifications, inspect public API documentation, and register as a Customer or Vendor. |
| **Customer** | `customer` | Sign in, update personal profile & shipping details, add in-stock items to the shopping bag, place transactional orders, view personal order history (`my-orders`), and cancel orders while status is `Pending` (automatically restoring product stock). |
| **Vendor / Seller** | `vendor` | Inherit Customer capabilities plus publish new products (`POST /api/products`), update/delete/archive products belonging exclusively to their studio, view incoming orders containing their products (`vendor-orders`), and advance order fulfillment (`Pending` → `Confirmed` → `Shipped` → `Delivered`). |
| **Admin** | `admin` | Full platform governance: claim initial admin account (or authenticate via `ADMIN_PASSCODE`), inspect platform GMV and operational KPIs, view all users, promote/demote user roles, suspend/reactivate accounts, moderate catalog visibility (`featured` / `active`), and override any order status. |

---

## E. Actor-Wise API Documentation

All protected routes require an `Authorization: Bearer <token>` header returned by `/api/users/login`, `/api/users/register`, `/api/admin/claim`, or `/api/admin/login`.

---

### Actor: Public (Unauthenticated)

| Method | Endpoint | Purpose | Auth Required |
|---|---|---|---|
| `GET` | `/api/health` | Check API server health and timestamp | None |
| `GET` | `/api/products` | Browse active products (`?search=&category=&sort=&vendorId=`) | Optional JWT |
| `GET` | `/api/products/:id` | Retrieve single product specifications | None |
| `GET` | `/api/admin/claim-status` | Check whether Admin has been claimed or configured via env | None |

**Example API Request:** `GET /api/products?category=Lighting&sort=price_asc`

**Example Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "prd_cantilever_brass_lamp",
      "sku": "KNS-LMP-01",
      "vendorId": "usr_vendor_lindqvist",
      "vendorName": "Atelier Lindqvist",
      "name": "Nero Brass Task Lamp",
      "category": "Lighting",
      "price": 285,
      "stock": 18,
      "materials": "Brushed Solid Brass, Anodized Aluminum",
      "dimensions": "420 × 180 × 460 mm",
      "featured": true,
      "active": true
    }
  ]
}
```

---

### Actor: Customer (`customer`)

| Method | Endpoint | Purpose | Auth / Role |
|---|---|---|---|
| `POST` | `/api/users/register` | Register a new `customer` or `vendor` account | Public |
| `POST` | `/api/users/login` | Authenticate user and receive JWT | Public |
| `GET` | `/api/users/profile` | View authenticated user profile | Bearer JWT (Any active user) |
| `PUT` | `/api/users/profile` | Update name, phone, store name, or shipping address | Bearer JWT (Any active user) |
| `POST` | `/api/orders` | Place a new order (verifies & decrements stock atomically) | Bearer JWT (Authenticated) |
| `GET` | `/api/orders/my-orders` | View personal orders and line items | Bearer JWT (Authenticated) |
| `PATCH` | `/api/orders/:id/status` | Cancel own order when status is `Pending` (restores stock) | Bearer JWT (Order owner) |

**Example API Request:** `POST /api/users/register`
```json
{
  "email": "elena@design.example",
  "password": "StudioPassword2026!",
  "fullName": "Elena Rostova",
  "role": "customer",
  "phone": "+1 (415) 555-0190",
  "shippingAddress": "742 Evergreen Terrace, San Francisco, CA"
}
```

**Example Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Account registered successfully",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "usr_a1b2c3d4e5f6",
      "email": "elena@design.example",
      "fullName": "Elena Rostova",
      "role": "customer",
      "status": "active"
    }
  }
}
```

**Example API Request:** `POST /api/orders`
```json
{
  "items": [
    { "productId": "prd_cantilever_brass_lamp", "quantity": 1 },
    { "productId": "prd_fluted_stoneware_carafe", "quantity": 2 }
  ],
  "shippingName": "Maya Lin",
  "shippingPhone": "+1 (212) 555-0174",
  "shippingAddress": "88 Mercer Street, Apt 4B, New York, NY",
  "postalCode": "10012",
  "paymentMethod": "Cash on Delivery"
}
```

**Example Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Order placed successfully",
  "data": {
    "id": "ord_9f8e7d6c5b",
    "orderNumber": "ORD-1003",
    "status": "Pending",
    "totalAmount": 473,
    "paymentMethod": "Cash on Delivery",
    "items": [
      {
        "productId": "prd_cantilever_brass_lamp",
        "productName": "Nero Brass Task Lamp",
        "unitPrice": 285,
        "quantity": 1
      },
      {
        "productId": "prd_fluted_stoneware_carafe",
        "productName": "Fluted Stoneware Carafe Set",
        "unitPrice": 94,
        "quantity": 2
      }
    ]
  }
}
```

---

### Actor: Vendor / Seller (`vendor`)

| Method | Endpoint | Purpose | Auth / Role |
|---|---|---|---|
| `POST` | `/api/products` | Publish a new product under the vendor's studio | Bearer JWT (`vendor` or `admin`) |
| `PUT` | `/api/products/:id` | Update product price, stock, or specifications | Bearer JWT (Owning `vendor` or `admin`) |
| `DELETE` | `/api/products/:id` | Delete unreferenced product or archive ordered product | Bearer JWT (Owning `vendor` or `admin`) |
| `GET` | `/api/orders/vendor-orders` | List orders containing items belonging to this vendor | Bearer JWT (`vendor` or `admin`) |
| `PATCH` | `/api/orders/:id/status` | Advance fulfillment (`Pending` → `Confirmed` → `Shipped` → `Delivered`) | Bearer JWT (Owning `vendor` or `admin`) |

**Example API Request:** `POST /api/products`
```json
{
  "sku": "KNS-WRK-99",
  "name": "Milled Steel Bookends",
  "category": "Workspace",
  "price": 120,
  "stock": 14,
  "materials": "Brushed Stainless Steel, Natural Cork",
  "dimensions": "140 × 120 × 160 mm",
  "description": "Precision laser-cut architectural bookends weighted with high-density steel core.",
  "imageUrl": "schematic:valet-tray"
}
```

**Example Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Product created successfully",
  "data": {
    "id": "prd_4c5d6e7f8a",
    "sku": "KNS-WRK-99",
    "vendorName": "Atelier Lindqvist",
    "name": "Milled Steel Bookends",
    "price": 120,
    "stock": 14,
    "active": true
  }
}
```

**Example API Request:** `PATCH /api/orders/ord_seed_1002/status`
```json
{
  "status": "Confirmed"
}
```

**Example Response:**
```json
{
  "success": true,
  "message": "Order ORD-1002 updated to Confirmed",
  "data": {
    "id": "ord_seed_1002",
    "orderNumber": "ORD-1002",
    "status": "Confirmed"
  }
}
```

---

### Actor: Admin (`admin`)

| Method | Endpoint | Purpose | Auth / Role |
|---|---|---|---|
| `POST` | `/api/admin/claim` | One-time first-run Admin account setup (locks after claim) | Public (only when unclaimed & no `ADMIN_PASSCODE`) |
| `POST` | `/api/admin/login` | Authenticate Admin via env passcode or claimed credentials | Public |
| `GET` | `/api/admin/overview` | Platform GMV, order counts, active catalog, and user stats | Bearer JWT (`admin`) |
| `GET` | `/api/admin/users` | List all registered accounts and roles | Bearer JWT (`admin`) |
| `PATCH` | `/api/admin/users/:id` | Update user role (`customer`/`vendor`/`admin`) or status (`active`/`suspended`) | Bearer JWT (`admin`) |
| `PATCH` | `/api/admin/products/:id/moderate` | Toggle product `featured` highlight or `active` catalog visibility | Bearer JWT (`admin`) |
| `GET` | `/api/orders` | List all platform-wide orders across all vendors and customers | Bearer JWT (`admin`) |

**Example API Request:** `GET /api/admin/overview`

**Example Response:**
```json
{
  "success": true,
  "data": {
    "totalUsers": 4,
    "totalVendors": 2,
    "totalCustomers": 1,
    "totalProducts": 8,
    "activeProducts": 8,
    "totalUnitsInStock": 142,
    "totalOrders": 2,
    "grossMerchandiseValue": 544,
    "pendingOrders": 1
  }
}
```

**Example API Request:** `PATCH /api/admin/users/usr_customer_maya`
```json
{
  "role": "vendor",
  "status": "active"
}
```

**Example Response:**
```json
{
  "success": true,
  "message": "Updated Maya Lin (vendor, active)"
}
```
