# AGENTS.md — ShopLedger

## Project Overview
ShopLedger is a Node.js web application for managing shop invoices, ledger entries, and GST calculations. This repository includes the Ticket 1 Fix ensuring Invoice & GST parity across calculations and routes.

## Repository Structure
- `server.js` — Main application entry point
- `config.js` — Application configuration
- `routes/` — API and page route handlers
- `lib/` — Core business logic (invoice and GST calculation utilities)
- `data/` — Data storage / seed files
- `public/` — Static frontend assets
- `test/` — Automated test suite (including `invoice.test.js`)

## Setup & Commands
- **Install dependencies:** `npm install`
- **Run tests:** `npm test`
- **Start server:** `npm start`

## Coding & Contribution Guidelines
- Keep invoice totals, tax breakdowns, and GST calculations strictly consistent across backend logic and API responses.
- Add or update unit tests in `test/` for any bug fix or feature change.
- Run `npm test` before committing and ensure all tests pass.
- Do not commit secrets, credentials, or sensitive customer data.
