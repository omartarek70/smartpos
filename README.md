# SmartPOS

Point of sale and ERP for retail and wholesale shops (furniture, clothing, home textiles, appliances, wholesale): sales, purchases, stock per branch, customer debts and installments, profit reports.

**Live demo:** https://smartpos-web.vercel.app (API on Render free tier, first request can take 30-60 s to wake up)
**Stack:** React 18 + Vite + TypeScript, ASP.NET Core 8 Web API, EF Core, PostgreSQL (SQLite for local dev), JWT auth.

![Reports](docs/screenshots/07-reports.png)

## What it does
- **Point of sale:** product grid with live stock, cart, discount, Cash / Card / Credit / Installment. Stock is checked and deducted on the server.
- **Credit and installments:** customer balance, credit limit enforced, installment plan (2 to 24 months, optional down payment), payments applied to the oldest installment first, overdue flag.
- **Purchases and suppliers:** receiving stock raises branch stock, updates product cost as a weighted average and tracks what is owed to the supplier.
- **Branches and roles:** Owner (all branches), Manager and Cashier (own branch). Cashiers do not receive cost prices, cannot see reports or purchases, and can discount at most 10%.
- **Reports:** revenue, gross profit (using the cost at the time of sale), by day, by payment method, top products, receivables, payables, overdue installments, low stock.
- **Offline mode for sales:** if the connection drops, the POS keeps the sale on the device and syncs it later. Each sale carries a client id and the server ignores duplicates, so a retry cannot double-charge or double-deduct stock.

## Demo accounts
Password for all: `Demo@12345`
`owner@smartpos.demo`, `manager@smartpos.demo`, `cashier@smartpos.demo`

## Run locally
```bash
cd backend/SmartPos.Api
ASPNETCORE_URLS=http://127.0.0.1:5055 dotnet run     # SQLite, seeds demo data
cd ../../web && npm install && npm run dev            # http://localhost:3102
```
Hosted: set `DATABASE_URL` and `JWT_KEY` on the API, `VITE_API_URL` on the web app. Dockerfile included for the API.

## Tests
`docs/smoke.sh http://127.0.0.1:5055` runs 26 API checks on a freshly seeded API: auth, role limits, cost hiding, stock limit, discount limit, idempotent retry (stock reduced once), credit rules, installment schedule, over-payment, credit limit, purchase effects, reports. A smoke script, not a unit-test suite. The offline queue was checked in a browser by switching the network off, selling, switching it back on and syncing.

## Honest limits
- **No desktop app yet.** This is the web and cloud part. Offline covers sales only: the product list is not cached for a cold start without a connection, and there is no local database. A Windows desktop version (for example Electron or Tauri around this UI with a local SQLite) is planned work, not done.
- No owner mobile app yet (the web UI is responsive at 390 px).
- No barcode scanner, receipt printing, tax/e-invoicing, returns or stock transfers between branches. Demo data is fake.

| POS cart | Offline queued | Cashier inventory | Debts |
|---|---|---|---|
| ![](docs/screenshots/02-pos-cart.png) | ![](docs/screenshots/04-pos-offline-queued.png) | ![](docs/screenshots/06-inventory-cashier.png) | ![](docs/screenshots/08-customer-statement.png) |
