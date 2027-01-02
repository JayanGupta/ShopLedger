-- Version 2. Business days use sortable YYYYMMDD. Instants are UTC ISO strings.
CREATE TABLE users (
  id INTEGER PRIMARY KEY, subject TEXT NOT NULL UNIQUE,
  role TEXT CHECK(role IN ('cashier','manager','accountant','system')),
  active INTEGER NOT NULL CHECK(active IN (0,1))
) STRICT;

CREATE TABLE counters (
  id INTEGER PRIMARY KEY CHECK(id=1),
  next_order_id INTEGER NOT NULL CHECK(next_order_id>0),
  next_settlement_id INTEGER NOT NULL CHECK(next_settlement_id>0)
) STRICT;

CREATE TABLE products (
  id INTEGER PRIMARY KEY, sku TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  category TEXT, unit TEXT, hsn TEXT, price_paise INTEGER NOT NULL CHECK(price_paise>=0),
  stock INTEGER NOT NULL, reserved INTEGER NOT NULL CHECK(reserved BETWEEN 0 AND stock),
  reorder_level INTEGER CHECK(reorder_level>=0), gst_rate REAL
) STRICT;

CREATE TABLE customers (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT, type TEXT, gstin TEXT,
  credit_limit_paise INTEGER CHECK(credit_limit_paise>=0)
) STRICT;

CREATE TABLE orders (
  id INTEGER PRIMARY KEY, customer_id INTEGER REFERENCES customers,
  customer_name TEXT NOT NULL, payment_mode TEXT NOT NULL CHECK(payment_mode IN ('cash','upi','khata')),
  status TEXT NOT NULL CHECK(status IN ('pending','completed','cancelled')),
  business_date TEXT NOT NULL CHECK(length(business_date)=8), created_at TEXT,
  subtotal_paise INTEGER NOT NULL CHECK(subtotal_paise>=0),
  discount_paise INTEGER NOT NULL CHECK(discount_paise BETWEEN 0 AND subtotal_paise),
  tax_paise INTEGER NOT NULL CHECK(tax_paise>=0),
  total_paise INTEGER NOT NULL CHECK(total_paise=subtotal_paise-discount_paise+tax_paise),
  CHECK(payment_mode!='khata' OR customer_id IS NOT NULL)
) STRICT;
CREATE INDEX ordered_sales ON orders(business_date,id);
CREATE INDEX filtered_sales ON orders(status,business_date,id);
CREATE INDEX customer_sales ON orders(customer_id,id);

CREATE TABLE order_lines (
  order_id INTEGER NOT NULL REFERENCES orders, line_no INTEGER NOT NULL CHECK(line_no>0),
  product_id INTEGER NOT NULL REFERENCES products, sku TEXT, name TEXT NOT NULL, hsn TEXT,
  qty INTEGER NOT NULL CHECK(qty>0), price_paise INTEGER NOT NULL CHECK(price_paise>=0),
  discount_paise INTEGER NOT NULL CHECK(discount_paise BETWEEN 0 AND qty*price_paise),
  rate_bps INTEGER NOT NULL CHECK(rate_bps BETWEEN 0 AND 10000),
  tax_paise INTEGER NOT NULL CHECK(tax_paise>=0), gst_override REAL,
  PRIMARY KEY(order_id,line_no)
) STRICT;

CREATE TABLE invoices (
  order_id INTEGER PRIMARY KEY REFERENCES orders, invoice_number TEXT NOT NULL UNIQUE,
  shop_name TEXT NOT NULL, address TEXT, phone TEXT, gstin TEXT, state_code TEXT, tagline TEXT,
  coupon_code TEXT NOT NULL, coupon_type TEXT, coupon_value INTEGER, coupon_cap_paise INTEGER,
  coupon_min_paise INTEGER, cgst_paise INTEGER NOT NULL, sgst_paise INTEGER NOT NULL,
  provenance TEXT NOT NULL CHECK(provenance IN ('reconstructed','imported','checkout'))
) STRICT;

CREATE TABLE cancellations (
  order_id INTEGER PRIMARY KEY REFERENCES orders, actor_id INTEGER REFERENCES users,
  reason TEXT, business_date TEXT, cancelled_at TEXT
) STRICT;

CREATE TABLE stock_movements (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products,
  order_id INTEGER REFERENCES orders, kind TEXT NOT NULL, signed_qty INTEGER NOT NULL,
  created_at TEXT, UNIQUE(product_id,order_id,kind),
  CHECK((kind='cutover' AND order_id IS NULL AND signed_qty>=0) OR
        (kind='sale' AND order_id IS NOT NULL AND signed_qty<0) OR
        (kind='release' AND order_id IS NOT NULL AND signed_qty>0))
) STRICT;
CREATE UNIQUE INDEX initial_stock ON stock_movements(product_id) WHERE kind='cutover';
CREATE INDEX stock_history ON stock_movements(product_id,id);
CREATE TRIGGER apply_movement AFTER INSERT ON stock_movements WHEN NEW.kind!='cutover'
BEGIN
  UPDATE products SET stock=stock+NEW.signed_qty WHERE id=NEW.product_id;
END;

CREATE TABLE settlements (
  id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers,
  customer_name TEXT NOT NULL, business_date TEXT NOT NULL, created_at TEXT,
  amount_paise INTEGER NOT NULL CHECK(amount_paise>0), mode TEXT NOT NULL, note TEXT
) STRICT;

CREATE TABLE ledger_entries (
  id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers,
  kind TEXT NOT NULL, order_id INTEGER REFERENCES orders, settlement_id INTEGER REFERENCES settlements,
  signed_paise INTEGER NOT NULL, created_at TEXT,
  UNIQUE(order_id,kind), UNIQUE(settlement_id),
  CHECK((kind IN ('opening','legacy_credit') AND order_id IS NULL AND settlement_id IS NULL) OR
        (kind='settlement' AND settlement_id IS NOT NULL AND order_id IS NULL AND signed_paise<0) OR
        (kind IN ('charge','reversal') AND order_id IS NOT NULL AND settlement_id IS NULL
         AND ((kind='charge' AND signed_paise>=0) OR (kind='reversal' AND signed_paise<=0))))
) STRICT;
CREATE UNIQUE INDEX carry_forward ON ledger_entries(customer_id,kind) WHERE kind IN ('opening','legacy_credit');
CREATE INDEX account_history ON ledger_entries(customer_id,id);
CREATE VIEW account_balances AS
SELECT c.*, sum(CASE WHEN kind='opening' THEN signed_paise ELSE 0 END) AS opening,
  sum(CASE WHEN kind IN ('charge','reversal') THEN signed_paise ELSE 0 END) AS billed,
  -sum(CASE WHEN kind IN ('settlement','legacy_credit') THEN signed_paise ELSE 0 END) AS settled,
  coalesce(sum(signed_paise),0) AS balance
FROM customers c LEFT JOIN ledger_entries l ON c.id=l.customer_id GROUP BY c.id;

-- The serialized HTTP response is opaque replay data, never used for business reads.
CREATE TABLE operations (
  actor_id INTEGER NOT NULL REFERENCES users, operation_id TEXT NOT NULL,
  request_digest TEXT NOT NULL, order_id INTEGER REFERENCES orders,
  settlement_id INTEGER REFERENCES settlements, response_status INTEGER NOT NULL,
  response TEXT NOT NULL CHECK(json_valid(response)), PRIMARY KEY(actor_id,operation_id),
  CHECK(order_id IS NULL OR settlement_id IS NULL)
) STRICT;
CREATE TABLE audit_events (
  id INTEGER PRIMARY KEY, actor_id INTEGER REFERENCES users, action TEXT NOT NULL,
  order_id INTEGER REFERENCES orders, settlement_id INTEGER REFERENCES settlements,
  details TEXT, created_at TEXT NOT NULL, request_id TEXT,
  CHECK(order_id IS NULL OR settlement_id IS NULL)
) STRICT;
