# Kitefolio Master Architecture Document

**Project:** Kitefolio  
**Purpose:** Educational paper trading for Indian and US equities  
**Stack:** React, Vite, Express, Node.js, MongoDB, Mongoose  
**Optional service:** Twelve Data market API  
**Deployment blueprint:** Render (`render.yaml`)

Kitefolio is inspired by the simple portfolio and watchlist workflows in Zerodha Kite references. It is an independent educational simulator, not a Zerodha product, brokerage, exchange connection, or investment service.

## Contents

1. [Architecture at a glance](#1-architecture-at-a-glance)
2. [Repository structure](#2-repository-structure)
3. [Runtime and configuration](#3-runtime-and-configuration)
4. [Frontend application](#4-frontend-application)
5. [API and request middleware](#5-api-and-request-middleware)
6. [Authentication flow](#6-authentication-flow)
7. [Portfolio data model](#7-portfolio-data-model)
8. [Paper-order lifecycle](#8-paper-order-lifecycle)
9. [Market-data lifecycle](#9-market-data-lifecycle)
10. [Route reference](#10-route-reference)
11. [Security controls](#11-security-controls)
12. [Error and readiness behavior](#12-error-and-readiness-behavior)
13. [Test and build workflow](#13-test-and-build-workflow)
14. [Deployment](#14-deployment)
15. [Known product boundaries](#15-known-product-boundaries)
16. [Next engineering steps](#16-next-engineering-steps)

## 1. Architecture at a glance

```text
Browser (React + Vite)
  ├─ Anonymous demo portfolio ── localStorage
  ├─ Signed-in portfolio ─────── HttpOnly JWT cookie ──┐
  ├─ Market search/quote/history ──────────────────────┤
  └─ Landing pages and dashboard                       │
                                                       ▼
Express API (Node.js) ── auth + validation + rate limits
  ├─ /api/auth/* ─────────────────────── MongoDB User
  ├─ /api/portfolio/:market/* ────────── MongoDB PaperPortfolio
  └─ /api/market/* ──────────────────── Twelve Data (optional)
                                         └─ labelled sample catalog fallback
```

The production service serves Vite’s built frontend and the API from one Express process/origin. Anonymous demo trades are client-side and local. Signed-in trades are server-calculated and stored per account and market.

## 2. Repository structure

```text
Kitefolio/
├── client/
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx, AppShell.jsx, main.jsx
│       ├── Workspace.jsx, workspace.css
│       ├── api.js, paper.js, activity.js, theme.jsx
│       ├── components/          # Account, search, history, order views
│       ├── dashboard/           # Sidebar, portfolio panels, money formatting
│       ├── landing_page/        # Public pages and layout
│       └── *.test.*             # Vitest and Testing Library
├── server/
│   ├── src/
│   │   ├── app.js, server.js
│   │   ├── config/              # dotenv and Mongo connection
│   │   ├── middleware/          # Verified-account guard
│   │   ├── models/              # User and paper portfolio schemas
│   │   ├── routes/              # Auth and portfolio routes
│   │   └── services/            # Market provider normalization/cache
│   └── test/                    # API, market, schema tests
├── shared/                      # Catalog and paper accounting rules
├── scripts/smoke.js
├── docs/                        # Portfolio case study and prep guide
├── .github/workflows/verify.yml
├── .env.example
├── package.json                 # npm workspaces and top-level scripts
└── render.yaml
```

### Responsibility boundaries

- React owns presentation state, anonymous demo state, and calls to the API.
- Express owns request policy, auth verification, validation, provider access, and signed-in portfolio mutations.
- Mongoose schemas constrain persisted user and portfolio records.
- `shared/paper.js` is deterministic accounting logic; it does not perform network or database operations.
- `shared/catalog.js` supplies the curated sample catalog and default quote metadata.

## 3. Runtime and configuration

`server/src/config/env.js` loads the root `.env` for local development. In deployment, environment settings come from the host. `server/src/server.js` validates the port, connects to MongoDB before listening when configured, starts Express, and handles SIGTERM/SIGINT by closing HTTP and MongoDB connections.

| Variable | Use | Required behavior |
| --- | --- | --- |
| `PORT` | Express listen port | Defaults to 4000; must be a valid TCP port |
| `NODE_ENV` | Production cookie behavior | Use `production` on the host |
| `CLIENT_ORIGIN` | Allowed cross-origin frontend origins | Comma-separated; same-origin production needs no cross-origin entry |
| `TRUST_PROXY_HOPS` | Express trusted reverse proxies | Set to the host’s documented hop count |
| `MONGODB_URI` | Account and saved portfolio persistence | Optional; without it anonymous demo mode remains available |
| `JWT_SECRET` | JWT signing and verification | At least 32 characters; account routes fail closed if not configured |
| `TWELVE_DATA_API_KEY` | Search, quotes, daily history | Optional; sample prices are shown without usable provider data |

No API key should be put in a `VITE_*` variable because Vite exposes those values to browser code. `.env` is ignored; `.env.example` contains empty placeholders.

## 4. Frontend application

### Bootstrap and route switching

`client/src/main.jsx` mounts `AppShell` under the theme provider. `AppShell` loads `/api/auth/me`, owns current account state, and displays account-service failure status. `App.jsx` uses hash navigation for the landing page, workspace, and public information pages. The workspace is lazy-loaded to keep it out of the initial landing-page chunk.

### Workspace behavior

`Workspace.jsx` owns selected market, dashboard tab, search input, order dialog, quotes, and portfolio view state. It loads the market catalog and overview, refreshes provider quotes periodically while the document is visible, and cleans intervals on unmount. For anonymous users, it reads/writes market-specific `localStorage` keys. For signed-in users, it loads the server portfolio when the account or market changes and posts order/funding mutations to the API.

### UI modules

- `StockSearch.jsx`: debounced API search with `AbortController` cleanup.
- `PriceHistory.jsx`: range selection and API-backed daily close history.
- `AccountDialog.jsx`: register/login form, focus management, loading and errors.
- `OrderHistory.jsx`: side and symbol filters plus CSV export.
- `dashboard/PortfolioPanels.jsx`: valuation, allocation, and holdings table.
- `theme.jsx`: theme selection, storage, and system preference.

## 5. API and request middleware

Middleware order in `server/src/app.js`:

1. Disable Express signature header and set `trust proxy` using `TRUST_PROXY_HOPS`.
2. Attach a UUID request ID and response header.
3. Apply Helmet security headers.
4. Apply credentialed CORS allowlist and unsafe-method origin validation.
5. Parse cookies and JSON with a 32 KB limit.
6. Handle health/readiness and API routes with rate limiters.
7. Serve static frontend assets.
8. Return JSON 404 and centralized generic error responses.

Unexpected server errors are logged as structured JSON with request ID and error name. The response does not include raw DB errors or a stack trace.

## 6. Authentication flow

### Registration

`POST /api/auth/register` validates name, email, and password bounds. The password is hashed using bcryptjs with cost 12. Email is normalized to lower case and has a unique Mongoose index. Existing and newly registered addresses receive the same 202 response to reduce account enumeration. Registration does not automatically establish a login session.

### Login

`POST /api/auth/login` validates input, retrieves the user, and uses bcrypt comparison. A dummy hash is checked for an unknown email to reduce timing differences. A successful login sets an HttpOnly JWT cookie valid for 15 minutes. The token uses HS256, issuer and audience checks, and a `sessionVersion` claim.

### Current user and logout

`GET /api/auth/me` verifies the cookie and returns a public user projection. `POST /api/auth/logout` increments the user’s stored session version and clears the cookie. `requireUser` validates token signature/algorithm/issuer/audience, reloads the user, compares session version, and places the database ID on `req.userId`.

Password reset, email verification, and refresh-token rotation are not implemented. The short-lived token and logout revocation are the current session design.

## 7. Portfolio data model

### User (`KitefolioUser`)

Fields: name, normalized unique email, hidden password hash, session version, and Mongoose timestamps.

### Paper portfolio (`KitefolioPaperPortfolio`)

One record per user and market:

- `userId`: reference to the account, required and indexed.
- `market`: `IN` or `US`.
- `cash`: numeric demo cash, non-negative.
- `holdings`: bounded to 200 records with symbol, exchange, source, quantity, average cost, and last quote.
- `orders`: most recent 500 records with order id, idempotency key, symbol, exchange, side, quantity, fill price, source, and time.
- timestamps and Mongoose `__v` version.

The compound unique index `{ userId: 1, market: 1 }` prevents duplicate account-market records. Query filters use the verified account ID plus market. The server does not use request-body objects as Mongo filters.

Anonymous mode has no Mongo document; it uses the same accounting function with browser state and market-specific storage keys.

## 8. Paper-order lifecycle

```text
Select instrument → choose side/quantity → client obtains current display quote
      ↓
POST /api/portfolio/:market/orders
      ↓
origin/rate limit → requireUser → input allowlist
      ↓
load account+market portfolio → idempotency lookup → server quote request
      ↓
executePaperOrder → compare-and-update by _id + __v → store bounded order list
      ↓
return updated cash/holdings/orders/version → React replaces local view state
```

`shared/paper.js` validates the side and quantity, computes cost to cents, rejects insufficient funds or shares, updates weighted average cost on buys, updates the latest quote on changed holdings, credits sell proceeds, and removes empty holdings. The server route supplies the server-resolved quote. `Idempotency-Key` is required for signed-in order requests. A version mismatch returns 409 so a stale request does not silently overwrite newer state.

Fund additions are fixed demo increments per market and version-checked. They do not represent deposits or real funds.

## 9. Market-data lifecycle

`server/src/services/market.js` calls Twelve Data using a server-only key. It applies ten-second request timeouts, verifies numeric quote values, normalizes source and timestamps, and caches quote lists, individual quotes, searches, and history. Search output is filtered by configured country and exchange allowlist. Daily history supports the fixed ranges in the UI.

The initial catalog is curated. Provider search may reveal more symbols based on the configured subscription. The UI refresh interval is about 60 seconds when visible. Quote status distinguishes sample, mixed, and provider results. “Provider” does not promise real-time data. Exchange entitlement, delay, rate limits, and commercial display rights must be confirmed with the provider.

## 10. Route reference

| Method and path | Auth | Purpose |
| --- | --- | --- |
| `GET /health` | Public | Process liveness |
| `GET /readyz` | Public | Ready if MongoDB is connected when configured; demo-ready otherwise |
| `GET /api/market/watchlist` | Public | Curated starter watchlist |
| `GET /api/market/quotes?market=IN\|US` | Public + rate limit | Quote list or labelled sample data |
| `GET /api/market/search?market=...&q=...` | Public + rate limit | Provider or catalog search |
| `GET /api/market/quote?...` | Public + rate limit | Quote for validated instrument |
| `GET /api/market/history?...&range=1W\|1M\|3M` | Public + rate limit | Daily close history when available |
| `POST /api/auth/register` | Public + rate limit | Validate and register account |
| `POST /api/auth/login` | Public + rate limit | Establish JWT cookie |
| `POST /api/auth/logout` | Cookie optional | Revoke session version and clear cookie |
| `GET /api/auth/me` | Cookie optional | Current user state |
| `GET /api/portfolio/:market` | Required | Read/create account-scoped portfolio |
| `POST /api/portfolio/:market/orders` | Required | Validate and execute simulated order |
| `POST /api/portfolio/:market/funds` | Required | Add fixed demo funds |

Legacy demo summary/holding/position endpoints return static sample data. Signed-in portfolio state uses the account-scoped market endpoint above.

## 11. Security controls

- Password hashes only; 72-byte bcrypt input bound.
- JWT in HttpOnly, SameSite=Lax cookie; Secure in production; 15-minute expiry.
- JWT algorithm, issuer, audience, and session version verified.
- Session version bump on logout revokes prior token.
- User identity derived from token and DB record; portfolio filter uses server ID.
- Request fields validated and allowlisted; strict Mongoose schemas.
- Unique email and user-market indexes; bounded holdings/orders.
- JSON body size limit, Helmet, CORS allowlist, origin check, per-route limits.
- No secret environment values are built into the frontend.
- Central error handler avoids revealing stack traces or database messages.

Remaining production work includes verifying login rate limits with the actual hosting proxy, using a shared store for multiple instances, completing account recovery/email verification, and testing against an isolated DB.

## 12. Error and readiness behavior

- Invalid market, symbols, quantities, ranges, and funding amounts return 400.
- Missing/invalid account cookie on saved portfolio endpoints returns 401.
- Stale portfolio version returns 409.
- Provider or DB availability errors do not expose provider credentials or raw DB error details.
- `/health` indicates the process responds.
- `/readyz` reports 503 when MongoDB is configured but disconnected. The server connects before listen when a DB URI is configured.
- The error handler emits an `x-request-id` on each request and logs that ID for failures.

## 13. Test and build workflow

```bash
npm ci
npm test
npm run build
npm run smoke
npm audit
```

Current suite coverage includes paper accounting, UI workspace interaction, theme persistence, saved-portfolio request headers, API boundaries, market normalization, and portfolio schema validation. The smoke check verifies the built app and API routes. A live DB/provider end-to-end test and a browser viewport matrix are still needed; current passing unit/API checks do not prove those external integrations.

## 14. Deployment

`render.yaml` configures a Node web service, production build, start command, Node version, and `/readyz` health check. Configure `MONGODB_URI`, generated strong `JWT_SECRET`, `TWELVE_DATA_API_KEY` if desired, and proxy hops according to Render’s current recommendation. Do not seed or migrate live databases automatically.

Production verification checklist:

1. Confirm `/health` and `/readyz` return expected status.
2. Register and log in with a test account.
3. Create an India paper order and verify balance/holding persists after refresh.
4. Switch to US and verify a separate USD portfolio.
5. Repeat the same idempotency key and confirm it does not duplicate the order.
6. Log out and confirm the old session can no longer access saved portfolios.
7. Verify sample/provider labels and exchange entitlements.
8. Check a narrow mobile viewport and keyboard use in a real browser.

## 15. Known product boundaries

- No broker integration, real trading, funds transfer, payments, or investment advice.
- Orders fill immediately at the server-resolved quote or labelled sample with no exchange matching, fee, slippage, or settlement simulation.
- REST polling is periodic and can be delayed. No tick stream or guarantee of real time.
- Default catalog is curated, not the entire Indian/US exchange universe.
- Anonymous portfolios are browser local and may be cleared or modified by the browser owner.
- Signed-in persistence requires MongoDB and is not verified by the DB-free automated suite.
- Provider public display rights depend on the provider contract and exchange rules.
- Account recovery and email verification are not implemented.

## 16. Next engineering steps

1. Add isolated Mongo integration tests for register/login, user isolation, persistence reload, stale writes, idempotency, and logout revocation.
2. Add end-to-end browser checks for anonymous and signed-in order paths, plus responsive and accessibility scans.
3. Add email verification and password reset before collecting public accounts.
4. Move order history to a separately indexed/paginated collection if history grows.
5. Add shared rate-limit storage, request metrics, and provider usage monitoring before horizontal scaling.
6. Confirm market-data plan and display rights before opening the deployed app to the public.
