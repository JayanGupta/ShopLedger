-- Installed inside the existing upgrade transaction, including on v2 databases.
DROP TRIGGER IF EXISTS frozen_sale;
CREATE TRIGGER frozen_sale BEFORE UPDATE ON orders
WHEN OLD.status='cancelled' OR (NEW.status!='cancelled' AND NOT
 (OLD.status='pending' AND NEW.status='completed')) OR NEW.id!=OLD.id
 OR NEW.customer_id IS NOT OLD.customer_id OR NEW.customer_name!=OLD.customer_name
 OR NEW.payment_mode!=OLD.payment_mode OR NEW.business_date!=OLD.business_date
 OR NEW.created_at IS NOT OLD.created_at OR NEW.subtotal_paise!=OLD.subtotal_paise
 OR NEW.discount_paise!=OLD.discount_paise OR NEW.tax_paise!=OLD.tax_paise
 OR NEW.total_paise!=OLD.total_paise
BEGIN SELECT RAISE(ABORT,'Invalid sale transition'); END;

CREATE TRIGGER IF NOT EXISTS freeze_invoiced_lines BEFORE INSERT ON order_lines
WHEN EXISTS(SELECT 1 FROM invoices WHERE order_id=NEW.order_id)
BEGIN SELECT RAISE(ABORT,'Invoice already issued'); END;

CREATE TRIGGER IF NOT EXISTS check_ledger_source BEFORE INSERT ON ledger_entries
WHEN (NEW.order_id IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM orders WHERE id=NEW.order_id AND payment_mode='khata'
  AND customer_id=NEW.customer_id AND total_paise=abs(NEW.signed_paise)
  AND (NEW.kind!='reversal' OR status='cancelled')))
 OR (NEW.settlement_id IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM settlements WHERE id=NEW.settlement_id AND customer_id=NEW.customer_id
  AND amount_paise=-NEW.signed_paise))
BEGIN SELECT RAISE(ABORT,'Ledger source mismatch'); END;

CREATE TRIGGER IF NOT EXISTS check_movement_source BEFORE INSERT ON stock_movements
WHEN NEW.kind!='cutover' AND (
  abs(NEW.signed_qty) IS NOT (SELECT sum(qty) FROM order_lines
    WHERE order_id=NEW.order_id AND product_id=NEW.product_id)
  OR (NEW.kind='release') != EXISTS(SELECT 1 FROM cancellations WHERE order_id=NEW.order_id))
BEGIN SELECT RAISE(ABORT,'Stock source mismatch'); END;
