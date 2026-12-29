# Kitefolio Interview Questions & Answers

## Kitefolio | Full-stack paper-trading workspace

This guide follows the Basic → Moderate → Advanced progression in the Airbnb project interview notes. Answers reflect the current code, including what remains a demo limitation. Use the short version first and expand when asked.

## Contents

1. Project overview and motivation
2. Architecture and frontend
3. Express and API flow
4. MongoDB and portfolio integrity
5. Authentication and security
6. Market data and integrations
7. Testing, deployment, and trade-offs
8. Bugs and improvements
9. Rapid-fire questions

## 1. Project overview and motivation

### Q1.1 — Walk me through Kitefolio in about two minutes.

Kitefolio is an educational paper-trading workspace inspired by the watchlist and portfolio workflows of Zerodha Kite. It uses React and Vite for the interface, Node and Express for the API, Mongoose and MongoDB for optional account-backed portfolios, and Twelve Data when market data is configured. Users can explore Indian and US equities, search instruments, see quote and daily history data when available, simulate orders, and inspect their funds, holdings, activity, and order history. Anonymous demo state stays in browser storage; signed-in portfolios persist per account and market. It does not connect to a broker or move money, and quotes can be delayed or sample data.

### Q1.2 — Why did you build it?

I wanted to turn a dashboard reference into a full-stack learning project with a meaningful end-to-end flow. Paper trading combines frontend state, server validation, market-data integration, authentication, persistence, and portfolio accounting. The Zerodha references inspired the workflow and visual direction; Kitefolio is independently built and is not affiliated with Zerodha.

### Q1.3 — What was the hardest engineering problem?

Keeping signed-in trade state authoritative. A browser can send a modified price or stale portfolio, so the server now resolves the quote, derives the account from the verified session, computes the trade, and performs an optimistic version check before saving. An idempotency key makes a retry of the same order safe. The anonymous demo keeps its local calculation path so it remains usable without an account.

### Q1.4 — Give me a 30-second version.

Kitefolio is a React and Express paper-trading app for Indian and US equities. It has market search, optional provider quotes, simulated orders, portfolio views, light and dark themes, and MongoDB-backed portfolios for signed-in users. It is an educational simulator only, not a brokerage.

## 2. Architecture and frontend

### Q2.1 — Explain the project structure.

- `client/src/`: React app, landing pages, workspace, theme, API helpers, and UI components.
- `server/src/`: Express app, auth and portfolio routes, configuration, Mongoose models, and market service.
- `shared/`: instrument catalog and order-accounting function shared by client and server.
- `server/test/` and `client/src/*.test.*`: Node tests and Vitest/Testing Library tests.
- `docs/`: portfolio case study and interview preparation.

The app is a React single-page frontend served by Express in production. The API and static app share an origin in the Render deployment configuration.

### Q2.2 — Why React and Vite?

The workspace has interactive market switching, watchlist search, order dialogs, theme preferences, and several related portfolio views. React keeps those UI states and components together. Vite provides the frontend dev server, API proxy, and production bundler.

### Q2.3 — Why is there a `shared` directory?

The stock catalog and paper order math are used in both anonymous browser mode and the authenticated server path. Keeping the accounting rule in one module reduces drift. It does not make the client trusted: authenticated orders are validated and repriced on the server.

### Q2.4 — How does data fetching handle races and cleanup?

Search uses a debounce and `AbortController`. Price history cancels its fetch when the instrument or range changes. The workspace guards its initial parallel load with an active flag, and periodic refresh timers are cleaned up on unmount. General dashboard/demo loading falls back to demo data, while authenticated portfolio errors are surfaced to the user.

### Q2.5 — What persists in the browser?

Anonymous paper portfolios, anonymous watchlists, and theme preference use `localStorage`. Anonymous data is device/browser-specific and can be cleared by browser settings. A signed-in portfolio is fetched from MongoDB and mutations go to the server; changing accounts loads that account’s portfolio instead of treating browser state as its source of truth.

## 3. Express and API flow

### Q3.1 — Trace the signed-in order path.

1. React posts market, symbol, exchange, side, quantity, and an idempotency key.
2. Express applies global headers, JSON-size limit, origin policy, and route rate limits.
3. `requireUser` verifies the HttpOnly JWT and loads the user ID from MongoDB.
4. The portfolio route validates the payload and loads the user/market portfolio.
5. The server fetches the quote and runs the shared accounting function.
6. A version-checked Mongo update stores cash, holdings, and the bounded order log.
7. The API returns the updated portfolio; React replaces its current state with that response.

### Q3.2 — What is middleware, and where is it used?

Middleware runs in order before or around a route. Kitefolio uses Helmet, CORS, request IDs, cookie parsing, JSON parsing, rate limiting, and the portfolio authentication guard. Each layer can reject a request, add context, or pass control onward.

### Q3.3 — How are errors returned?

Routes validate input and return 400 for malformed data, 401 for missing authentication, 409 for a concurrent portfolio conflict, and 503 for provider or persistence unavailability. A final error handler turns unexpected failures into a generic 500 response and logs a request ID and error name without sending stack traces to the browser.

### Q3.4 — Why use a same-origin API in production?

It avoids a separate browser origin for the app and API, which simplifies cookies and CORS. If a separate frontend origin is used, `CLIENT_ORIGIN` provides an allowlist. Unsafe API methods also validate the request origin.

### Q3.5 — What request limits exist?

JSON bodies are capped at 32 KB. Search input, symbols, exchanges, quantities, funding amounts, portfolio holdings, and order history are bounded. Auth and market routes have rate limits. The current limiter store is process-local, so multiple app instances need a shared rate-limit store for consistent global limits.

## 4. MongoDB and portfolio integrity

### Q4.1 — What are the main database models?

`KitefolioUser` stores a normalized unique email, display name, bcrypt password hash, timestamps, and session version. `KitefolioPaperPortfolio` stores one portfolio per user and market, with cash, holdings, and recent orders. A unique `{ userId, market }` index prevents duplicate portfolio records.

### Q4.2 — Why embed holdings and recent orders?

The workspace commonly reads one user’s full portfolio for a single market. Keeping bounded holdings and the most recent 500 orders in that portfolio document makes that read simple. Holdings are capped at 200. If order history grows beyond a small bounded window, I would move orders to their own collection and paginate them.

### Q4.3 — How do you prevent lost updates?

The route reads Mongoose’s `__v`, then updates only when the document still has that version and increments it in the same database operation. A concurrent update causes a 409 instead of silently overwriting the first request.

### Q4.4 — What is an idempotency key here?

The client sends a unique key for an order attempt. The server saves that key on the order. If the same request is retried after a network interruption, the route finds the saved key and returns the portfolio without applying the trade twice. The key is retained with the bounded order history.

### Q4.5 — How is a buy accounted for?

The server multiplies execution price by integer quantity, rounds monetary values to cents, checks available cash, subtracts cost, and updates weighted average cost. For example, buying 2 shares at 100 after holding 1 share at average 80 yields an average of 93.33 and reduces cash by 200.

### Q4.6 — How is a sell accounted for?

The order is rejected if the user does not hold enough shares. Otherwise it reduces quantity and credits the order proceeds. A zero-quantity holding is removed. This simulation does not calculate fees, taxes, slippage, or settlement.

### Q4.7 — Why not trust the price in the browser request?

Because a user can alter any client payload. The signed-in API accepts the instrument and order intent, fetches a quote server-side, and calculates the fill itself. Provider availability and freshness still limit how close that quote is to a live market price.

## 5. Authentication and security

### Q5.1 — How does account authentication work?

Registration hashes passwords with bcryptjs cost 12 and stores only the hash. Login verifies the password and issues a short-lived 15-minute JWT in an HttpOnly, SameSite=Lax cookie; production cookies are Secure. Verification pins HS256 and checks issuer and audience. There is no refresh-token flow.

### Q5.2 — How is logout handled?

Logout clears the cookie and increments the user’s `sessionVersion`. Protected requests compare the version in the verified JWT with the current database record. That rejects the old token even if someone retained a copy of the cookie.

### Q5.3 — How do you stop an IDOR/BOLA issue?

Portfolio endpoints do not accept a client-supplied user ID. The server obtains the account ID from the cookie, then queries with both that ID and the market. Changing a URL market can only select the other market for the same authenticated account, not another account’s portfolio.

### Q5.4 — How is account enumeration reduced?

Registration returns the same 202 response for a newly-created email and an existing email. Login uses the same user-facing error for unknown email and wrong password and performs a dummy bcrypt comparison when no account exists. Email verification is not currently implemented.

### Q5.5 — Is CSRF relevant when using JWT cookies?

Yes, because cookies are sent by the browser. The app uses SameSite=Lax and checks origins on unsafe API methods. CORS uses a credentialed allowlist. These controls complement the server authorization check; they do not replace it.

### Q5.6 — How are secrets handled?

JWT and market-provider keys are server-only environment variables. `.env` is ignored, `.env.example` contains empty placeholders, and the frontend has no `VITE_*` secrets. Deployment settings should supply production values.

### Q5.7 — What should be improved before a broad public launch?

Add email verification and password reset, configure a dedicated MongoDB and provider plan, use a shared rate-limit store when scaling beyond one process, and run integration tests against an isolated MongoDB instance. Market-data terms must permit public display for the chosen exchanges and audience.

## 6. Market data and integrations

### Q6.1 — Is this a real-time stock feed?

No. The app uses periodic REST calls, currently refreshing about once per minute while visible. Provider data can be delayed, unavailable, or plan-restricted. Missing provider results are labelled sample prices. It should not be presented as a guaranteed real-time feed.

### Q6.2 — Does the app contain every listed stock?

No. The bundled default catalog is curated. Provider symbol search can expand the instruments when the configured API key and plan allow it. That is not equivalent to a complete exchange instrument master or tick-by-tick feed.

### Q6.3 — How are quotes normalized?

The market service validates that the provider response has a positive numeric close, a numeric percentage change, and a matching symbol. It associates exchange and currency with the requested market, then returns a consistent quote shape with a source and timestamp.

### Q6.4 — How are provider failures handled?

Requests have a timeout. Quote lists can fall back to explicitly tagged sample values; individual search and history paths return a useful unavailable response. Cached responses reduce duplicate calls. Provider credentials remain on the server.

## 7. Testing, deployment, and trade-offs

### Q7.1 — What tests exist?

Node’s test runner covers health/readiness, API validation, authentication failure boundaries, market normalization, and Mongoose schema validation without a database connection. Vitest and Testing Library cover order calculations, workspace interactions, themes, and the authenticated request headers. GitHub Actions runs tests, a build, and a smoke check.

### Q7.2 — What have you actually verified?

The local suite passed with 19 server tests and 10 client tests. The Vite production build passed, and the smoke check verified the static page, JavaScript asset, health endpoint, and market API. `npm audit` reported zero known vulnerabilities after updating jsdom.

### Q7.3 — What is not covered by those checks?

There is no live MongoDB integration run in the test suite, no real provider subscription test, and no full browser E2E or visual device matrix. Schema tests and unauthenticated API tests don’t prove the complete authenticated persistence lifecycle. A disposable staging database is needed for that.

### Q7.4 — How does deployment work?

Render builds the Vite client and runs the Express server. Express serves the built UI and APIs from one origin. `/health` is liveness; `/readyz` reports MongoDB readiness when persistence is configured. The server opens its database connection before listening and handles SIGTERM/SIGINT shutdown.

### Q7.5 — Why use browser storage for anonymous users?

It keeps the demo accessible without account setup or a database. The trade-off is that anonymous state is not shared, backed up, or protected from browser tampering. Signed-in users use the server-backed flow.

## 8. Bugs and improvements

### Q8.1 — Tell me about a security issue you fixed.

Originally the account feature did not own a saved portfolio flow. I added per-user portfolio endpoints that derive identity from the verified session rather than a submitted user ID. The server validates trade fields and calculates against its own quote before saving.

### Q8.2 — Tell me about a reliability improvement.

I added readiness reporting and graceful shutdown. The server now connects to configured MongoDB before accepting traffic, and `/readyz` can tell the hosting platform whether persistence is ready. On termination it closes HTTP and Mongo connections cleanly.

### Q8.3 — What would you architect differently at larger scale?

Move order records into a separately paginated collection, run a shared rate-limit backend, add observability and provider request budgets, and use a proper market-data streaming product if the product requirement really needs lower latency. I’d also add a staging database integration suite before changing portfolio persistence.

### Q8.4 — What is the biggest current limitation?

It is still a simulator. It does not execute broker orders, include fees or slippage, or guarantee live data. Provider access and MongoDB setup are deployment prerequisites for the corresponding features.

## 9. Rapid-fire questions

- **What does “paper trade” mean?** A simulated buy or sell that changes demo cash and holdings only.
- **What currencies are supported?** INR for India and USD for US portfolios.
- **Are holdings shared between markets?** No, each account has a market-scoped portfolio.
- **What is stored in the browser?** Anonymous portfolio state, saved anonymous watchlist, and theme preference.
- **What does the market API key do?** Enables provider search, quotes, and daily history; it is never sent to React.
- **Why pin JWT algorithm?** It makes verification accept only the algorithm the app issues.
- **Why include a session version?** It lets logout revoke the old token before its time-based expiry.
- **What is `/readyz` for?** Hosting readiness that reflects configured database connectivity.
- **What is the next highest-value test?** Mongo-backed auth and portfolio integration tests for ownership, concurrency, idempotency, and reload.

## 10. Interview presentation advice

Start with the user workflow and the learning goal. Be direct about the project boundary. A strong answer is “I chose periodic provider quotes for this simulator; they may be delayed, and a real brokerage would need an authorized live market feed and order execution integration,” not an unsupported claim that the app is production trading infrastructure.
