# Kitefolio portfolio case study

## Project summary

Kitefolio is a responsive educational paper-trading workspace for Indian and US equities. Visitors can explore a market, review available daily history, simulate orders and inspect their portfolio. Anonymous demo portfolios are kept in the browser; signed-in portfolios are stored in MongoDB. The app uses labelled sample prices when a market-data connection is unavailable. Provider data may be delayed.

## Resume description

- Built a React and Express paper-trading platform with separate INR and USD portfolios, account-scoped portfolio persistence, instrument discovery and server-validated simulated orders.
- Integrated Twelve Data quote and daily history endpoints with caching, provider error handling and labelled sample data.
- Added persistent themes, responsive layouts, CSV order exports and automated tests with a production smoke check in GitHub Actions.

## Demo walkthrough

1. Open the landing page and enter the workspace.
2. Switch to India, search for a stock and review its price source and history.
3. Place a paper buy, then inspect the updated holdings and available funds.
4. Open Orders, filter the history and export the result.
5. Switch to the US portfolio and show the independent USD balance.

## Design decisions

Anonymous browser state allows visitors to try the workspace immediately. Signed-in portfolios use user-and-market scoped MongoDB records, optimistic version checks and idempotency keys for orders. The API owns provider access and normalizes market responses. Cached quotes reduce repeated provider calls.

Paper orders fill at a provider or explicitly labelled sample price. Exchange matching, transaction costs, slippage and settlement are outside the simulation. Provider data availability and public display rights depend on the subscription. The project has no broker execution connection.

## Before presenting

Add the deployed URL and screenshots to the README after deployment. Demonstrate the sample feed if provider access is unavailable. Verify the hosted application with the steps in the README.
