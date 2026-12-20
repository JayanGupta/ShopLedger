# ShopLedger — Ticket 1 Fix (Invoice & GST Parity)

A Node.js / Express shop-orders and invoicing application updated with the **Ticket 1 Fix** to ensure strict parity between invoice totals and GST calculations.

## What Was Fixed
- Resolved Invoice & GST calculation discrepancies in `lib/` so line-item subtotals, GST breakdowns, and final invoice totals match consistently.
- Added automated unit tests in `test/invoice.test.js` to verify invoice and GST parity.

## Prerequisites
- [Node.js](https://nodejs.org/) (v16 or higher recommended)
- npm

## Setup & Run Instructions
1. **Clone the repository:**
   ```bash
   git clone https://github.com/rajaryan2731/ShopLedger.git
   cd ShopLedger
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Run the test suite:**
   ```bash
   npm test
   ```

4. **Start the application:**
   ```bash
   npm start
   ```

## Project Structure
- `server.js` — Express server entry point
- `config.js` — App configuration
- `lib/` — Core invoice and GST calculation logic
- `routes/` — API and view route handlers
- `data/` — Product catalog and JSON order store
- `public/` — Frontend POS and order history UI
- `test/` — Automated tests (`invoice.test.js`)
