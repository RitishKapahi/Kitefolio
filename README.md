# Kitefolio

Kitefolio is an educational paper-trading workspace for exploring Indian and US equities. It supports market search, quote and history views when a provider is configured, simulated buy and sell orders, portfolio summaries, holdings, funds, activity, order filters, CSV exports, and light/dark themes. It does not connect to a broker or place real trades. Kitefolio is an independent project and is not affiliated with Zerodha.

## Inspiration

Kitefolio was inspired by the supplied references to a clean trading dashboard and the Zerodha frontend/backend learning project. The goal is to make the watchlist, funds, holdings, and order flow understandable in one place while giving people a safe way to practise with simulated money.

## Try the app

1. Open the landing page and choose **Explore the dashboard**.
2. Switch between India and US for independent INR and USD portfolios.
3. Search for an instrument or choose one from the watchlist. Review its quote source and available history.
4. Confirm a paper buy or sell, then inspect holdings, funds, positions, and order history.
5. Sign in to save paper portfolios in MongoDB. Without account configuration, the browser-only demo remains available.

## Architecture

```text
React + Vite
  ├─ Anonymous demo → browser localStorage
  ├─ Signed-in portfolio → Express → MongoDB (user + market scoped)
  ├─ /api/market/* → Express → Twelve Data (optional)
  └─ JWT session → HttpOnly cookie
```

The server verifies and executes signed-in paper orders using a freshly fetched provider quote or an explicitly labelled sample price. Portfolio writes use a version check to reject stale concurrent updates. Market search, quotes, and daily history are normalized and cached. Provider polling is periodic, not a guaranteed real-time feed; timing and exchange coverage depend on the provider subscription.

### Stack

- React 18, Vite, and Lucide icons
- Node.js, Express, and Mongoose
- MongoDB for optional accounts and signed-in paper portfolios
- Twelve Data for optional quotes, instrument search, and daily history
- Vitest, Testing Library, Node test runner, and GitHub Actions

## Local setup

Requires Node.js 22.12 or newer and npm.

```bash
npm ci
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` to the Express API on port `4000`.

Copy `.env.example` to `.env` in the project root. No values are required for the anonymous demo.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Enables accounts and signed-in portfolio persistence |
| `JWT_SECRET` | Session signing secret; at least 32 characters |
| `TWELVE_DATA_API_KEY` | Optional provider search, quote, and daily history access |
| `PORT` | API port; defaults to `4000` |
| `CLIENT_ORIGIN` | Comma-separated allowed origins for a separate frontend host |
| `TRUST_PROXY_HOPS` | Trusted reverse-proxy count; set this to the hosting provider’s documented value |
| `NODE_ENV` | Set to `production` on deployment for secure cookies |

Provider coverage, request limits, delays, and public display rights depend on the provider plan. Without a configured provider key, the app uses clearly labelled sample prices.

## Checks

```bash
npm test
npm run build
npm run smoke
```

The test suite covers paper-order calculations, workspace interactions, theme persistence, market normalization, and API behavior. The smoke script checks the production page and API after a local build. GitHub Actions runs these checks on pushes and pull requests.

## Deploy on Vercel

The repository root is the Vercel project root. `app.js` exports the Express application as one Node.js Function; the build script creates the Vite production bundle and copies it to the root `public/` directory for Vercel's static asset CDN. The same-origin app serves both the frontend and `/api/*` routes.

1. Import the GitHub repository into Vercel and keep the Root Directory at `./`.
2. Use the **Express** framework preset if detected. Set the Build Command to `npm run build`; leave the Output Directory unset. Install Command can remain `npm install` or use `npm ci`.
3. Add production environment variables before the first deployment. `MONGODB_URI` enables saved user accounts and portfolios. `JWT_SECRET` must be a cryptographically random value with at least 32 characters. `TWELVE_DATA_API_KEY` is optional and enables provider-backed search, quote and history requests.
4. Set the same required variables separately for Preview only if you want preview deployments to use accounts or provider data. Use a separate non-production MongoDB database for previews.
5. Deploy a preview, then verify `/health`, `/readyz`, registration/login, portfolio persistence, paper orders and market-data labels before promoting changes to production.

Generate a JWT secret locally with Node.js and add its output only in Vercel's environment settings:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

`NODE_ENV` is set by Vercel. `TRUST_PROXY_HOPS` defaults to `1` in production; override it only if the hosting path requires a different trusted-proxy count. Leave `CLIENT_ORIGIN` unset for the same-origin deployment. If you later split the frontend and API across domains, set it to the exact comma-separated frontend origins. Never use `VITE_` variables for database credentials, JWT secrets or market-provider keys.

For MongoDB Atlas, configure network access and database credentials for the Vercel deployment using the access method supported by your Vercel plan; do not commit connection strings or broaden database access unnecessarily. The app's `/readyz` endpoint connects to MongoDB when configured, so it reports `503` if the database cannot be reached. Anonymous browser-only mode can deploy without MongoDB or JWT configuration. The Twelve Data key is optional, and sample prices are explicitly labelled when provider access is not configured.

Vercel's Express runtime handles the API as one function and serves files from `public/` through its CDN. Vercel deployment itself, provider entitlements and production database connectivity must be verified in your own Vercel/provider accounts. See [Vercel's Express deployment guide](https://vercel.com/docs/frameworks/backend/express) and [function configuration](https://vercel.com/docs/project-configuration/vercel-json).

## Deploy on Render

The included `render.yaml` defines a Node web service. Use the project directory as the repository root.

- Build: `npm ci --include=dev && npm run build`
- Start: `npm start`
- Readiness check: `/readyz`
- Set `MONGODB_URI` and a strong `JWT_SECRET` to enable account-backed portfolios.
- Set `TWELVE_DATA_API_KEY` for provider data.
- Set `TRUST_PROXY_HOPS` to the value recommended by Render if needed for your service path.

Express serves the built frontend and API from the same origin. After deployment, verify registration/login, saved portfolio reload, order placement, funds changes, quote labels, and `/readyz`. Add the deployed URL and screenshots here after you have reviewed the live site.

Before inviting public users, confirm that your market-data agreement permits public display in India and the US. Hosting and provider usage may incur charges. See [Twelve Data coverage](https://twelvedata.com/stocks) and [usage terms](https://support.twelvedata.com/en/articles/5332349-commercial-and-personal-usage).

## Scope and limitations

Kitefolio is a learning simulator. Orders do not reach an exchange and have no exchange matching, transaction fees, slippage, or settlement. Provider quotes may be delayed and refresh about once a minute while the workspace is visible. Some instruments or history ranges may be unavailable under a provider subscription. Anonymous portfolio data is stored in the current browser; signed-in portfolios are stored in the configured MongoDB database. This app is not investment advice.

## Portfolio notes

See [docs/portfolio.md](docs/portfolio.md) for the walkthrough, design decisions, and resume descriptions. Use [docs/INTERVIEW_PREP.md](docs/INTERVIEW_PREP.md) to prepare basic, moderate, and advanced project explanations.
