# Marketplace

A full-stack buy-and-sell marketplace, similar in spirit to OLX. People can browse listings by category, post ads with photos, review products, and check out with prices worked out on the server.

**Live demo:** [marketplace-frontend-i4em.onrender.com](https://marketplace-frontend-i4em.onrender.com)
(The API runs on Render's free plan and sleeps when idle, so the first request can take up to a minute. A banner on the site tells you while it wakes up.)

[![CI](https://github.com/Sumistha-roy04/Marketplace_2026/actions/workflows/ci.yml/badge.svg)](https://github.com/Sumistha-roy04/Marketplace_2026/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?logo=socketdotio&logoColor=white)
![Razorpay](https://img.shields.io/badge/Razorpay-0C2451?logo=razorpay&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-2EAD33?logo=playwright&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

## Features

**AI**
- Smart search: type a sentence like "cheap bike under 2 lakh in Pune" and it becomes filters (category, price range, location, condition, sort, plus keyword synonyms such as bike, bicycle and motorcycle). The filters show as chips you can remove, with a one-click fallback to an exact keyword search. It works for free out of the box with a built-in rule-based parser that understands Indian price words (k, lakh, crore) and city names. Add an `ANTHROPIC_API_KEY` and Claude takes over using structured outputs, falling back to the rules if the AI call fails. Results are cached for an hour and rate limited per IP

**Buying**
- Browse by category with server-side filters for price, condition and sort order, 12 listings per page with infinite scroll
- Server-side search across title, description, tags, location and category, plus saved searches
- Product pages with photos, specifications, ratings and reviews
- Cart and wishlist saved to your account, so they follow you across devices (merged with the browser's cart when you log in), plus recently viewed items
- Online payment with Razorpay (test mode): the server prices the cart, creates the Razorpay order and checks the payment signature before marking an order paid. Paid items come out of stock automatically. Cash on delivery is also available
- Checkout where the server recalculates prices, delivery fee, platform fee and 5% GST, so a tampered cart can't change the total
- Order history and order tracking, with a downloadable PDF invoice

**Selling**
- Post an ad with up to 10 photos, uploaded to Cloudinary (JPG, PNG or WEBP, 5 MB each)
- Seller dashboard with listing views, active and sold counts, revenue and incoming orders. Edit a listing, mark it sold, relist or delete it. The API checks that you are the seller.

**Accounts and security**
- Register and log in with JWT auth. Passwords are hashed with bcrypt.
- Saved delivery addresses with a default address
- Admin panel: overview stats, hide or archive listings, choose featured deals, suspend users, and update order status and tracking. Suspended users can't log in.
- Login and register are rate limited

**UI**
- Real-time buyer and seller chat over Socket.IO, with messages saved in MongoDB, unread badges and typing indicators
- Responsive layout, dark mode and an INR / USD / EUR currency switch

## Architecture

```mermaid
flowchart LR
    U[Browser] -->|React SPA| N[Render static site]
    U -->|REST + JWT| R[Express API on Render]
    U <-->|Socket.IO: live chat| R
    R --> M[(MongoDB Atlas)]
    R -->|photo uploads| C[Cloudinary]
```

```
Marketplace_2026/
├── frontend_marketplace/     React 19 + Vite + Tailwind CSS
│   └── src/
│       ├── Pages/            one folder per route (Home, ProductDetail, Checkout, ...)
│       ├── components/       Header, ProductCard, CartModal, ReviewComponent, ...
│       ├── contexts/         AuthContext + useAuth hook
│       ├── services/api.js   axios client, attaches the JWT, handles 401s
│       └── utility/          cart/wishlist store, currency, theme
└── backend/                  Node.js + Express + Mongoose
    ├── src/
    │   ├── app.js            Express app: CORS, rate limits, routes, error handler
    │   ├── server.js         connects to MongoDB, then starts HTTP + Socket.IO
    │   ├── realtime/         Socket.IO auth and live message delivery
    │   ├── routes/           users, products, orders, reviews, chats, admin
    │   ├── controllers/
    │   ├── models/           User, Product, Order, Review, Conversation, Message
    │   ├── middleware/       authMiddleware, optionalAuth, requireAdmin
    │   └── config/           Cloudinary upload helper
    └── test/                 API tests (node:test + supertest)
```

## API

All routes are under `/api`. 🔒 means a JWT is required, and 🛡️ means the user must be an admin.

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
| GET / POST | `/chats` 🔒 | List your conversations, or start one about a listing (`productId`) |
| GET / POST | `/chats/:id/messages` 🔒 | Read messages (30 at a time, `before` for older) or send one. New messages are pushed live over Socket.IO |
| POST | `/chats/:id/read` 🔒 | Mark a conversation as read |
| GET | `/payments/config` | Whether online payment is on, and the public Razorpay key id |
| POST | `/payments/razorpay/order` 🔒 | Price the cart on the server and create a Razorpay order |
| POST | `/payments/razorpay/verify` 🔒 | Check Razorpay's signature and mark the order paid |
| POST | `/payments/razorpay/cancel` 🔒 | Cancel an unpaid order when the buyer closes the payment window |
| POST | `/payments/razorpay/webhook` | Razorpay webhook (`payment.captured`, `payment.failed`), signature checked over the raw body |
| GET | `/ai/status` | Smart search is always on; `ai` says whether Claude is used |
| POST | `/ai/search-intent` | Turn a plain-English search into catalogue filters (`keywords`, `category`, `minPrice`, `maxPrice`, `location`, `condition`, `sort`) |
| GET | `/admin/stats` 🛡️ | Counts of users, listings and orders by status, plus revenue |
| GET / PATCH | `/admin/products`, `/admin/products/:id` 🛡️ | List any listing (`status`, `search`, `page`), change its status or feature it |
| GET / PATCH | `/admin/users`, `/admin/users/:id` 🛡️ | List users (`search`, `page`), suspend or restore an account |
| GET | `/admin/orders` 🛡️ | List orders (`status`, `page`) |
| GET | `/products` | Paginated product list. Filters: `category`, `condition`, `location`, `featured`, `search`, `minPrice`, `maxPrice`. Paging: `page`, `limit` (max 48), `sort` (`newest`, `oldest`, `price_asc`, `price_desc`). Returns `total`, `totalPages` and `hasMore`. |
| GET | `/products/dashboard` 🔒 | Seller dashboard: stats, your listings with view counts, and orders for your items |
| GET | `/products/:id` | Product details (counts a view unless you are the seller) |
| GET | `/products/seller/:sellerId` | A seller's listings |
| POST | `/products` 🔒 | Create a listing (multipart, field `photos`) |
| PUT / DELETE | `/products/:id` 🔒 | Edit or delete your own listing |
| POST | `/orders/preview` 🔒 | Get server-side totals without saving |
| POST | `/orders` 🔒 | Place an order |
| GET | `/orders` 🔒 | Your orders |
| GET | `/orders/:id` 🔒 | One of your orders |
| GET | `/orders/admin/all` 🛡️ | All orders |
| PUT | `/orders/:id` 🛡️ | Update order status and tracking number |
| GET | `/reviews/product/:productId` | A product's reviews |
| POST | `/reviews` 🔒 | Add a review |
| PUT / DELETE | `/reviews/:id` 🔒 | Edit or delete your own review |

## Running locally

You need Node.js 20+ and a MongoDB database, either local or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster.

```bash
git clone https://github.com/Sumistha-roy04/Marketplace_2026.git
cd Marketplace_2026

# Backend: runs on http://localhost:2000
cd backend
cp .env.example .env      # then fill in MONGODB_URI, JWT_SECRET and Cloudinary keys
npm install
npm run dev

# Frontend: runs on http://localhost:5173 (in a second terminal)
cd frontend_marketplace
echo "VITE_API_URL=http://localhost:2000/api" > .env.local
npm install
npm run dev
```

### Payments (optional)

Create a free Razorpay account, switch the dashboard to **Test mode**, and copy the test key id and secret into `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Checkout then shows a "Pay online" option. Test payments use Razorpay's test UPI id `success@razorpay` or a test card, and no real money moves. For webhooks, add `https://<your-api>/api/payments/razorpay/webhook` in the dashboard with the `payment.captured` and `payment.failed` events, and put its secret in `RAZORPAY_WEBHOOK_SECRET`. Without keys, checkout offers cash on delivery only.

### AI features (optional)

Smart search works without any key using the built-in rule-based parser. To use Claude instead, create an API key at console.anthropic.com and set it as `ANTHROPIC_API_KEY` in `backend/.env` (or on your host). `AI_MODEL` picks a different Claude model and `AI_SEARCH_RATE_LIMIT` sets smart searches per IP per hour (default 60). If the AI call fails, the rule-based parser answers instead.

To make your account an admin, register on the site and then run `npm run make-admin -- you@example.com` in `backend/`. On a host without a shell, set `ADMIN_EMAIL` and restart instead.

To fill the database with 29 realistic demo listings (with matching photos), run `npm run seed` in `backend/`. Add `-- --reset` to delete all products and reviews first.

To make a user an admin, set `role: "admin"` on their document in the `users` collection.

## Tests and CI

```bash
cd backend && npm test                                  # 77 tests
cd frontend_marketplace && npm run lint && npm run build
```

The backend tests cover auth, admin-only routes, order totals, input validation and the seed data. They mock the database, so they run in about a second with no MongoDB needed. GitHub Actions runs the tests, `npm audit`, lint and the production build on every push and pull request.

End-to-end tests in `e2e/` use Playwright against the real app: the Express API with a MongoDB service container, seeded with the demo listings, plus the production build of the site. They cover browsing and infinite scroll on desktop and phone sizes, server-side filters and search, logging in, a cart that follows the account into a fresh browser, live chat between two browsers, and the seller dashboard. CI runs them after the unit tests pass. To run them locally, start the API on port 2000 and `npm run preview` on port 4173, then:

```bash
cd e2e && npm ci && npx playwright install chromium && npx playwright test
```

## Deployment

| Part | Host | Settings |
| --- | --- | --- |
| Frontend | Render (static site) | Root directory `frontend_marketplace`, build `npm ci && npm run build`, publish `dist`, rewrite `/*` → `/index.html`. Set `VITE_API_URL` to point at a different API. (`public/_redirects` does the same rewrite on Netlify.) |
| Backend | Render (web service) | Root directory `backend`, build `npm ci`, start `npm start`, env vars from `.env.example` (set `ORIGIN_1` to the frontend URL), health check `/health` |

## Team

Built as a team project at KIIT. Thanks to everyone who contributed:

- [Sumistha Roy](https://github.com/Sumistha-roy04)
- [DASH-317](https://github.com/DASH-317)
- [Tanisha Ghosh](https://github.com/tanishaghosh7)
- [Kshitij Saxena](https://github.com/kssaxena)

## License

[MIT](LICENSE)
