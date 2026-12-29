# Kitefolio Interview Preparation

## Purpose

This guide helps explain Kitefolio accurately in interviews. It follows the tiered approach used in the Airbnb project notes: **Basic** for a clear overview, **Moderate** for implementation detail, and **Advanced** for design trade-offs, reliability, and limits. Answers describe the current repository; do not claim real brokerage execution, guaranteed real-time data, or MongoDB end-to-end tests.

## Table of contents

1. [Basic: project overview](#1-basic-project-overview)
2. [Moderate: architecture and flows](#2-moderate-architecture-and-flows)
3. [Moderate: data, auth, and security](#3-moderate-data-auth-and-security)
4. [Advanced: concurrency, market data, and deployment](#4-advanced-concurrency-market-data-and-deployment)
5. [Known limits and next steps](#5-known-limits-and-next-steps)
6. [Rapid-fire answers](#6-rapid-fire-answers)
7. [Two-minute demo plan](#7-two-minute-demo-plan)

## 1. Basic: project overview

### 60-second project answer

Kitefolio is an educational paper-trading workspace inspired by the clear watchlist and portfolio workflows of Zerodha Kite. It is built with React and Vite on the frontend, Express and Node.js on the backend, and MongoDB with Mongoose for optional accounts and signed-in portfolio persistence. People can explore Indian and US equities, use provider-backed quotes when configured, simulate buy and sell orders, and review holdings, funds, activity, and order history. Anonymous demo portfolios stay in browser storage. Signed-in orders are checked and recorded by the server. The app never submits trades to a broker or moves money, and market data can be delayed or sample data.

### Why build it?

The goal was to learn and demonstrate a full-stack workflow around a financial-style dashboard: stateful paper trading, market-data integration, user-scoped persistence, and a responsive interface. The supplied Zerodha-style screenshots informed the product direction; the implementation and brand are independent.

### What should I show first?

Show the India/US switch, search or select an instrument, explain the quote source, place a simulated order, and then show the changed cash and holdings. If showing an account, explain that the account database must be configured for portfolio sync.

## 2. Moderate: architecture and flows

### Q: Describe the code structure.

`client/src` contains the React app, public pages, dashboard workspace, API helpers, theme, and presentation components. `server/src` contains Express setup, configuration, authentication routes, portfolio routes, Mongoose models, and market-data services. `shared` holds the stock catalog and paper-order calculation used by both client-side demo behavior and the server. `server/test` and client Vitest files cover API, model validation, and UI behavior.

### Q: Trace a signed-in paper order end to end.

The workspace sends the market, symbol, exchange, side, quantity, and an idempotency key to `POST /api/portfolio/:market/orders`. Express applies origin checks and rate limits. `requireUser` verifies the signed HttpOnly JWT cookie, loads the user, and sets the server-derived user ID. The route validates the request, loads that user’s portfolio for that market, gets a current provider or labelled sample quote, and applies the shared order rules. A version-checked MongoDB update saves cash, holdings, and a bounded order history. The updated portfolio goes back to React.

### Q: How is the anonymous flow different?

Anonymous users do not call the authenticated portfolio endpoints. The browser runs the same order math and keeps demo state in `localStorage`. That makes the demo usable without MongoDB, but that portfolio is limited to the browser and is not an account backup.

### Q: Why keep order math in `shared/paper.js`?

It keeps core accounting rules consistent between the quick anonymous demo and signed-in server flow. The server still validates the request and obtains its own quote; the browser is not trusted to set the signed-in fill price.

### Q: Why separate India and US portfolios?

The market is part of the portfolio key and the UI uses separate INR and USD balances. This prevents an order in one market from changing the other market’s cash or holdings. It also keeps market-specific quote and currency handling explicit.

### Q: How does market data work?

The backend calls Twelve Data when `TWELVE_DATA_API_KEY` is configured, normalizes provider results, and caches responses. Without usable provider data, it returns labelled sample data for the bundled catalog. The workspace refreshes provider quotes about once per minute while visible. This is periodic REST polling, not a guaranteed real-time exchange feed. Search breadth, latency, and display rights depend on the provider plan.

## 3. Moderate: data, auth, and security

### Q: What is stored in MongoDB?

`KitefolioUser` stores a name, unique normalized email, password hash, timestamps, and a session version. `KitefolioPaperPortfolio` stores one record per user and market, including cash, holdings, and up to 500 recent orders. The compound unique index on `{ userId, market }` prevents duplicate portfolios for the same account and market. Holdings are capped at 200.

### Q: How is password and session security handled?

Passwords are hashed with bcryptjs at cost 12. Login issues a 15-minute JWT in an HttpOnly, SameSite=Lax cookie, with Secure enabled in production. JWT verification pins HS256 and checks issuer and audience. Logout increments a stored session version so the old cookie is rejected by protected routes. Login and registration have separate rate limits.

### Q: How do you enforce portfolio ownership?

The client never submits a user ID. `requireUser` reads the cookie, verifies the JWT, then loads the account ID from MongoDB. Every portfolio query includes that server-derived ID and the requested market. This is the boundary that protects against a client changing another account’s portfolio ID.

### Q: What prevents NoSQL injection or mass assignment?

The routes validate market, symbol, exchange, side, quantity, and funding amount with explicit allowlists and regular expressions. They construct database filters from those validated values and never pass the whole request body into a Mongoose query or update. The schema uses strict mode and explicit fields.

### Q: How are secrets kept out of the frontend?

The market provider key and JWT secret are read only on the server. There are no `VITE_*` secret variables. `.env` is ignored and `.env.example` documents names without values. Production secrets belong in hosting environment settings.

### Q: What does CSRF protection look like here?

Authenticated state-changing API requests are checked against the configured allowed origins or the request’s same origin. The cookie is also SameSite=Lax. CORS is configured with an allowlist and credentials; CORS alone is not the authorization mechanism.

### Q: How are errors handled?

Routes return useful 4xx responses for invalid input and conflicts. Provider outages return a service-unavailable response or clearly labelled sample data, depending on the endpoint. The final Express error middleware returns a generic 500 body and logs a request ID and error name rather than exposing raw database details or stack traces.

## 4. Advanced: concurrency, market data, and deployment

### Q: How do you avoid lost updates on simultaneous orders?

Each portfolio has a Mongoose version key. A mutation updates only when the stored version matches the version that was read, and increments it atomically. If another request won first, the second gets `409 Conflict` and the client can reload. An idempotency key stored with an order lets a retried request return the saved portfolio instead of creating a second fill.

### Q: Why does the server fetch the quote again?

The browser can be stale or manipulated. For signed-in orders the server resolves the instrument and gets a quote itself before calculating the fill. Provider price freshness is still limited by the provider and cache; the simulation is not an exchange order book.

### Q: What do readiness and shutdown do?

`/health` reports process liveness. `/readyz` reports whether configured MongoDB persistence is connected; without MongoDB, the browser demo is considered ready. When persistence is configured, the server connects before listening. `SIGTERM` and `SIGINT` close the HTTP server and Mongo connection, with a timeout as a last resort.

### Q: What does CI verify?

GitHub Actions installs the lockfile dependencies, runs server and client tests, builds the Vite client, and runs a production smoke check for the built page, asset, and API. The tests cover shared order calculations, component flows, schema validation, market normalization, and several API boundaries.

### Q: What does the smoke test not prove?

It does not prove that a live MongoDB account can register, persist, and reload orders, or that a real provider key has the expected exchange entitlement. Those require an isolated staging database and valid provider configuration. The automated responsive checks are not a substitute for visual browser testing across devices.

### Q: How do you deploy it?

The Render blueprint builds the client and starts the Express server, which serves both API and static assets from one origin. Configure `MONGODB_URI` and a strong `JWT_SECRET` to enable accounts, and `TWELVE_DATA_API_KEY` for provider data. Set proxy trust to the host’s documented hop count, then verify `/readyz`, account flows, portfolio reload, and market labels in staging.

## 5. Known limits and next steps

- Paper fills are immediate simulations. There is no broker, exchange matching, slippage, fees, settlement, or real-money handling.
- Provider data may be delayed, rate-limited, or unavailable. The default symbol list is a curated sample, not a complete instrument master.
- Mongo-backed portfolio behavior has schema and request-boundary tests, but a live MongoDB integration test needs a dedicated isolated test database.
- Rate limiting currently uses process-local memory. For multiple app instances, use a shared store.
- Account email verification and password reset are not implemented. Do not present those flows as production-complete.
- Provider terms and exchange permissions must allow the intended public display before launch.

The most valuable next engineering step is an integration suite against a disposable MongoDB instance covering registration, login, ownership isolation, concurrent orders, idempotent retry, logout revocation, and reload across sessions.

## 6. Rapid-fire answers

- **Why React/Vite?** The dashboard has interactive market switching, search, order dialogs, and persistent theme state; a client app keeps those interactions cohesive.
- **Why MongoDB?** A portfolio is naturally a bounded per-user/per-market document with embedded holdings and recent orders. The unique compound index and version check protect identity and updates.
- **Why not make all portfolio endpoints public?** Saved portfolios contain user state. Only explicitly public market/demo data is available without authentication.
- **Why use an HttpOnly cookie instead of localStorage for JWT?** Browser JavaScript cannot read an HttpOnly cookie, reducing token theft through injected scripts. SameSite and origin checks help protect state-changing requests.
- **What happens when MongoDB is missing?** Accounts and server portfolio persistence report unavailable; anonymous browser demo mode still works.
- **What happens when Twelve Data is missing?** The workspace labels its sample catalog instead of pretending the prices are live.
- **What was a useful security improvement?** The signed-in order route derives the user from the verified cookie, obtains the price server-side, validates the trade, and uses version/idempotency checks before saving.
- **What would you do differently for a real brokerage?** Use the broker’s authorized APIs and compliance requirements, market-data entitlements, audited order state transitions, transaction fees and execution reporting, operational monitoring, and independent security review. This simulator is not that system.

## 7. Two-minute demo plan

1. Start on the landing page; state that Kitefolio is independent, educational, and inspired by the workflow in Zerodha-style dashboards.
2. Open the workspace and switch between India and US. Point out that the balances are separate.
3. Show whether quotes are sample or provider-sourced and mention that provider data may be delayed.
4. Search/select a stock and place a small paper buy. Explain that the server chooses the signed-in order’s quote and writes the user’s portfolio with a version check.
5. Show the updated funds, holding, order history, and CSV export.
6. Finish with the limits: no broker execution, sample fallback, and MongoDB/provider configuration needed for account sync and market data.
