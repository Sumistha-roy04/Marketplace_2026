<div align="center">

<img src="docs/screenshots/home.png" alt="Marketplace home page" width="100%" />

# Marketplace

**Buy and sell anything near you. Search in plain English, chat with sellers in real time, and check out with prices the server works out.**

[![Live demo](https://img.shields.io/badge/Live_demo-marketplace--frontend--i4em.onrender.com-6366f1?style=for-the-badge&logo=render&logoColor=white)](https://marketplace-frontend-i4em.onrender.com)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=000)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socketdotio&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-e2e-2EAD33?logo=playwright&logoColor=white)
[![CI](https://github.com/Sumistha-roy04/Marketplace_2026/actions/workflows/ci.yml/badge.svg)](https://github.com/Sumistha-roy04/Marketplace_2026/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

<sub>Hosted on Render's free tier, so the first load can take up to a minute while the API wakes up. A banner on the site tells you while it does.</sub>

</div>

## 🎬 Demo

<div align="center">
  <img src="docs/demo.gif" alt="Searching for 'cheap bike under 2 lakh', opening a listing and messaging the seller" width="100%" />
  <br />
  <sub>Type "cheap bike under 2 lakh", smart search turns it into filters, open the Royal Enfield and message the seller. <a href="docs/demo.mp4">Watch as MP4</a>.</sub>
</div>

## 📑 Table of contents

- [Features](#-features)
- [Screenshots](#-screenshots)
- [Tech stack](#️-tech-stack)
- [Architecture](#️-architecture)
- [Getting started](#-getting-started)
- [Environment variables](#-environment-variables)
- [API reference](#-api-reference)
- [Testing](#-testing)
- [Project structure](#-project-structure)
- [Deployment](#️-deployment)
- [Roadmap](#️-roadmap)
- [Team](#-team)
- [License](#-license)

## ✨ Features

| Area | What you get |
|---|---|
| **Smart search** | Type a sentence like "cheap bike under 2 lakh in Pune" and it becomes filters: category, price range, city, condition, sort order and keyword synonyms (bike, bicycle, motorcycle). The filters show as chips you can remove, with a one-click switch back to an exact keyword search. A free rule-based parser understands Indian price words (k, lakh, crore) and city names, so it works with no API key. Add an `ANTHROPIC_API_KEY` and Claude takes over with structured outputs, falling back to the rules if the call fails. Results are cached for an hour and rate limited per IP |
| **Browsing** | Categories, server-side filters for price, condition and sort, 12 listings per page with infinite scroll, saved searches and recently viewed items |
| **Listings** | Product pages with up to 10 photos (uploaded to Cloudinary), specifications, ratings and reviews. View counts that don't count the seller's own visits |
| **Chat** | Real-time buyer and seller messages over Socket.IO, saved in MongoDB, with unread badges and typing indicators |
| **Cart and checkout** | Cart and wishlist saved to your account, so they follow you across devices. The server recalculates prices, delivery fee, platform fee and 5% GST, so a tampered cart can't change the total. Saved addresses, order tracking and a PDF invoice |
| **Payments** | Razorpay in test mode: the server creates the order and checks the payment signature (and webhook) before marking it paid. Cash on delivery works with no keys |
| **Seller dashboard** | Views, active and sold counts, revenue and incoming orders. Edit, mark as sold, relist or delete, with ownership checked by the API |
| **Admin panel** | Overview stats, hide or archive listings, choose featured deals, suspend users and update order status and tracking |
| **Security** | JWT auth with bcrypt-hashed passwords, admin-only routes, rate-limited login and register, validated input and escaped search patterns |
| **Everywhere** | Responsive down to phones, dark mode and an INR / USD / EUR currency switch |

## 📸 Screenshots

| Smart search | Product page |
|---|---|
| <img src="docs/screenshots/smart-search.png" alt="Smart search turning 'cheap bike under 2 lakh' into filter chips" /> | <img src="docs/screenshots/product.png" alt="Product page for a Royal Enfield with price, delivery options and chat button" /> |
| **Listings with infinite scroll** | **Buyer and seller chat** |
| <img src="docs/screenshots/listings.png" alt="Category chips and a grid of listings" /> | <img src="docs/screenshots/chat.png" alt="Real-time chat about a listing" /> |
| **Seller dashboard** | **Admin panel** |
| <img src="docs/screenshots/seller-dashboard.png" alt="Seller dashboard with views, orders and revenue" /> | <img src="docs/screenshots/admin.png" alt="Admin listings table with status and featured toggles" /> |

<details>
<summary><b>Dark mode and mobile</b></summary>
<br />
<p align="center">
  <img src="docs/screenshots/dark.png" alt="Smart search results in dark mode" width="100%" />
</p>
<p align="center">
  <img src="docs/screenshots/mobile-home.png" alt="Home page on a phone" width="300" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-product.png" alt="Product page on a phone" width="300" />
</p>
</details>

## 🛠️ Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, axios, socket.io-client, lucide-react |
| Backend | Node.js, Express, Mongoose, Socket.IO, JSON Web Tokens, bcrypt, express-rate-limit, multer |
| Data and files | MongoDB Atlas, Cloudinary for photos |
| AI | Rule-based query parser, optional Claude via the Anthropic SDK with zod structured outputs |
| Payments | Razorpay (test mode), cash on delivery |
| Testing and tooling | node:test + supertest, Playwright, ESLint, GitHub Actions |
| Hosting | Render (static site + web service) |

## 🏗️ Architecture

```mermaid
flowchart LR
    U[Browser<br/>React SPA] -->|REST + JWT| R[Express API]
    U <-->|Socket.IO: chat, typing, unread| R
    R --> M[(MongoDB Atlas)]
    R -->|photo uploads| C[Cloudinary]
    R -->|optional| A[Claude API]
    R -->|test-mode orders, signature check| P[Razorpay]
```

How a smart search works:

1. **Ask.** When the search box holds a sentence rather than a single word, the site calls `POST /api/ai/search-intent`.
2. **Understand.** The API checks its cache, then asks Claude for structured filters if a key is set. Otherwise, or if that call fails, the rule-based parser reads the price, city, condition, sort and item words.
3. **Search.** The site requests `/api/products` with those filters. Keywords match whole words across titles, descriptions and tags, so "bike" finds bicycles and motorcycles but not a biker jacket.
4. **Explain.** The results page shows what it understood as chips. Removing a chip or choosing "exact words" re-runs the search.

## 🚀 Getting started

### Prerequisites

- Node.js 20 or newer
- MongoDB, either local or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster

### Run locally

```bash
git clone https://github.com/Sumistha-roy04/Marketplace_2026.git
cd Marketplace_2026

# Backend on http://localhost:2000
cd backend
cp .env.example .env      # set MONGODB_URI and JWT_SECRET, plus Cloudinary keys to post ads
npm install
npm run seed              # optional: 29 demo listings with photos
npm run dev

# Frontend on http://localhost:5173 (in a second terminal)
cd frontend_marketplace
echo "VITE_API_URL=http://localhost:2000/api" > .env.local
npm install
npm run dev
```

Open http://localhost:5173, register, and try a search like "iphone under 40k in kolkata". To try chat, open a listing in a private window as a second user and press **Chat with seller**.

To make your account an admin, run `npm run make-admin -- you@example.com` in `backend/`. On a host without a shell, set `ADMIN_EMAIL` and restart instead. `npm run seed -- --reset` deletes all products and reviews before seeding.

## 🔐 Environment variables

Create `backend/.env` from [`backend/.env.example`](backend/.env.example).

| Variable | Needed | Description |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Long random string used to sign tokens |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | To post ads | Photo uploads |
| `ORIGIN_1`, `ORIGIN_2` | In production | Extra frontend origins allowed by CORS |
| `ADMIN_EMAIL` | | Gives this existing account the admin role on startup |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | | Turns on "Pay online" with Razorpay test keys. Without them checkout is cash on delivery only |
| `RAZORPAY_WEBHOOK_SECRET` | | Lets Razorpay confirm payments even if the buyer closes the tab (`payment.captured`, `payment.failed` to `/api/payments/razorpay/webhook`) |
| `ANTHROPIC_API_KEY` | | Uses Claude for smart search instead of the free parser |
| `AI_MODEL`, `AI_SEARCH_RATE_LIMIT` | | Claude model to use, and smart searches per IP per hour (default 60) |
| `JWT_EXPIRY`, `AUTH_RATE_LIMIT`, `PORT` | | Token lifetime (default `7d`), login attempts per IP per 15 minutes (default 20), API port (default 2000) |

Frontend: set `VITE_API_URL` at build time to point at your API.

## 🔌 API reference

All routes are under `/api`. 🔒 means a JWT is required, and 🛡️ means the user must be an admin.

#### Accounts, cart and wishlist

| Method | Route | Description |
| --- | --- | --- |
| POST | `/users/register` | Create an account and get a token |
| POST | `/users/login` | Log in and get a token |
| GET / PUT | `/users/profile` 🔒 | Read or update your profile |
| GET / POST | `/users/addresses` 🔒 | List or add saved addresses |
| PUT / DELETE | `/users/addresses/:id` 🔒 | Update or remove an address |
| PATCH | `/users/addresses/:id/default` 🔒 | Set the default address |
| GET / PUT | `/users/cart` 🔒 | Read or replace your saved cart (`items: [{ id, qty }]`) |
| POST | `/users/cart/merge` 🔒 | Merge a browser cart into your saved cart after login |
| GET / PUT | `/users/wishlist` 🔒 | Read or replace your saved wishlist (`productIds`) |
| POST | `/users/wishlist/merge` 🔒 | Merge a browser wishlist into your saved one |
| GET | `/users` 🛡️ | List all users |

#### Listings

| Method | Route | Description |
| --- | --- | --- |
| GET | `/products` | Paginated product list. Filters: `category`, `condition`, `location`, `featured`, `search`, `minPrice`, `maxPrice`. Paging: `page`, `limit` (max 48), `sort` (`newest`, `oldest`, `price_asc`, `price_desc`). Returns `total`, `totalPages` and `hasMore`. |
| GET | `/products/dashboard` 🔒 | Seller dashboard: stats, your listings with view counts, and orders for your items |
| GET | `/products/:id` | Product details (counts a view unless you are the seller) |
| GET | `/products/seller/:sellerId` | A seller's listings |
| POST | `/products` 🔒 | Create a listing (multipart, field `photos`) |
| PUT / DELETE | `/products/:id` 🔒 | Edit or delete your own listing |

#### Orders

| Method | Route | Description |
| --- | --- | --- |
| POST | `/orders/preview` 🔒 | Get server-side totals without saving |
| POST | `/orders` 🔒 | Place an order |
| GET | `/orders` 🔒 | Your orders |
| GET | `/orders/:id` 🔒 | One of your orders |
| GET | `/orders/admin/all` 🛡️ | All orders |
| PUT | `/orders/:id` 🛡️ | Update order status and tracking number |

#### Payments (Razorpay test mode)

| Method | Route | Description |
| --- | --- | --- |
| GET | `/payments/config` | Whether online payment is on, and the public Razorpay key id |
| POST | `/payments/razorpay/order` 🔒 | Price the cart on the server and create a Razorpay order |
| POST | `/payments/razorpay/verify` 🔒 | Check Razorpay's signature and mark the order paid |
| POST | `/payments/razorpay/cancel` 🔒 | Cancel an unpaid order when the buyer closes the payment window |
| POST | `/payments/razorpay/webhook` | Razorpay webhook (`payment.captured`, `payment.failed`), signature checked over the raw body |

#### Chat

| Method | Route | Description |
| --- | --- | --- |
| GET / POST | `/chats` 🔒 | List your conversations, or start one about a listing (`productId`) |
| GET / POST | `/chats/:id/messages` 🔒 | Read messages (30 at a time, `before` for older) or send one. New messages are pushed live over Socket.IO |
| POST | `/chats/:id/read` 🔒 | Mark a conversation as read |

#### Smart search

| Method | Route | Description |
| --- | --- | --- |
| GET | `/ai/status` | Smart search is always on; `ai` says whether Claude is used |
| POST | `/ai/search-intent` | Turn a plain-English search into catalogue filters (`keywords`, `category`, `minPrice`, `maxPrice`, `location`, `condition`, `sort`) |

#### Reviews

| Method | Route | Description |
| --- | --- | --- |
| GET | `/reviews/product/:productId` | A product's reviews |
| POST | `/reviews` 🔒 | Add a review |
| PUT / DELETE | `/reviews/:id` 🔒 | Edit or delete your own review |

#### Admin

| Method | Route | Description |
| --- | --- | --- |
| GET | `/admin/stats` 🛡️ | Counts of users, listings and orders by status, plus revenue |
| GET / PATCH | `/admin/products`, `/admin/products/:id` 🛡️ | List any listing (`status`, `search`, `page`), change its status or feature it |
| GET / PATCH | `/admin/users`, `/admin/users/:id` 🛡️ | List users (`search`, `page`), suspend or restore an account |
| GET | `/admin/orders` 🛡️ | List orders (`status`, `page`) |

#### Socket.IO events

| Event | Direction | Purpose |
|---|---|---|
| `message` | server → user | A new chat message, pushed to every open tab of the recipient |
| `read` | server → user | The other person read the conversation |
| `typing` | client → server → other user | Typing indicator for a conversation |

The socket handshake carries the JWT, and each user joins a private room, so events only reach the people in the conversation.

## 🧪 Testing

```bash
cd backend && npm test                                  # 97 API tests
cd frontend_marketplace && npm run lint && npm run build
```

The backend suite (node:test + supertest) covers auth, admin-only routes, order totals that ignore tampered prices, Razorpay signature checks, chat permissions, the smart search parser and the seed data. It mocks the database, so it runs in a few seconds with no MongoDB.

End-to-end tests in `e2e/` use Playwright against the real stack: the Express API with a MongoDB service container, seeded with the demo listings, plus the production build of the site. They cover browsing and infinite scroll on desktop and phone sizes, server-side filters and search, logging in, a cart that follows the account into a fresh browser, live chat between two browsers and the seller dashboard.

GitHub Actions runs the API tests, `npm audit`, lint, the production build and then the end-to-end tests on every push and pull request. To run the end-to-end tests locally, start the API on port 2000 and `npm run preview` on port 4173, then:

```bash
cd e2e && npm ci && npx playwright install chromium && npx playwright test
```

## 📁 Project structure

```
Marketplace_2026/
├── frontend_marketplace/        React 19 + Vite + Tailwind CSS
│   └── src/
│       ├── Pages/               one folder per route: Home, Search, ProductDetail, Checkout,
│       │                        Messages, MyAds (seller dashboard), Admin, ...
│       ├── components/          Header, ProductCard, CartModal, ReviewComponent, ...
│       ├── hooks/               useProductFeed (infinite scroll), useSmartSearch
│       ├── contexts/            AuthContext + useAuth
│       ├── services/api.js      axios client, attaches the JWT, handles 401s
│       └── utility/             cart and wishlist sync, currency, theme
├── backend/                     Node.js + Express + Mongoose
│   ├── src/
│   │   ├── app.js               CORS, rate limits, routes, error handler
│   │   ├── server.js            connects to MongoDB, starts HTTP + Socket.IO
│   │   ├── routes/ controllers/ users, products, orders, payments, chats, reviews, ai, admin
│   │   ├── services/            aiService (Claude + cache), queryParser (free smart search)
│   │   ├── realtime/            Socket.IO auth and live delivery
│   │   ├── models/              User, Product, Order, Review, Conversation, Message
│   │   ├── middleware/          auth, optional auth, admin guard
│   │   └── seed/                29 demo listings
│   ├── scripts/                 seed, make-admin
│   └── test/                    node:test + supertest
├── e2e/                         Playwright tests
├── docs/                        screenshots and demo recording
└── .github/workflows/ci.yml     tests, audit, lint, build, e2e
```

## ☁️ Deployment

The live demo runs on [Render](https://render.com).

| Part | Settings |
| --- | --- |
| Frontend (static site) | Root directory `frontend_marketplace`, build `npm ci && npm run build`, publish `dist`, rewrite `/*` to `/index.html`. Set `VITE_API_URL` to point at a different API. (`public/_redirects` does the same rewrite on Netlify.) |
| Backend (web service) | Root directory `backend`, build `npm ci`, start `npm start`, health check `/health`. Set the variables above, with `ORIGIN_1` as the frontend URL |

## 🗺️ Roadmap

**Done**
- ✅ Server-side filters, search and infinite scroll
- ✅ Cart and wishlist saved to the account
- ✅ Seller dashboard and admin panel
- ✅ Real-time chat with Socket.IO
- ✅ Razorpay test-mode payments with server-side verification
- ✅ Smart search that works free, with optional Claude
- ✅ Playwright end-to-end tests in CI

**Planned**
- 🔲 Photo listing assistant: upload a photo and get a draft title, category and price
- 🔲 Scam-message warnings in chat
- 🔲 Map view and distance filter
- 🔲 Email or push alerts for saved searches

## 👥 Team

Built as a team project at KIIT:

- [Sumistha Roy](https://github.com/Sumistha-roy04)
- [DASH-317](https://github.com/DASH-317)
- [Tanisha Ghosh](https://github.com/tanishaghosh7)
- [Kshitij Saxena](https://github.com/kssaxena)

Want to contribute? Fork the repo, create a branch, run the checks in [Testing](#-testing) and open a pull request. Found a bug? [Open an issue](https://github.com/Sumistha-roy04/Marketplace_2026/issues).

## 📄 License

[MIT](LICENSE)

---

<div align="center">

⭐ Star this repo if you found it useful!

</div>
