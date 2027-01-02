'use strict';
const { paise, rupees } = require('../lib/money');
const { toComparableDateKey } = require('../lib/dates');
const config = require('../config');

function day(date) {
  const key = toComparableDateKey(date);
  if (!key) throw Error('Invalid business date');
  return key;
}
const display = key => key.slice(6) + '/' + key.slice(4,6) + '/' + key.slice(0,4);
function user(db, subject, role = null) {
  if (!subject) return null;
  db.prepare('INSERT OR IGNORE INTO users(subject,role,active) VALUES(?,?,?)')
    .run(subject,role,1);
  if (role) db.prepare('UPDATE users SET role=? WHERE subject=? AND role IS NOT ? AND active=1').run(role,subject,role);
  const record = db.prepare('SELECT id,active FROM users WHERE subject=?').get(subject);
  if (role && !record.active) throw Error('Account disabled');
  return record.id;
}
function post(db, customer, kind, amount, order = null, payment = null, time = null) {
  db.prepare('INSERT INTO ledger_entries(customer_id,kind,signed_paise,order_id,settlement_id,created_at) VALUES(?,?,?,?,?,?)')
    .run(customer,kind,amount,order,payment,time);
}
function movement(db,id,kind,time) {
  db.prepare(`INSERT INTO stock_movements(product_id,order_id,kind,signed_qty,created_at)
    SELECT product_id, order_id, ?, sum(qty)*?, ? FROM order_lines WHERE order_id=? GROUP BY product_id`)
    .run(kind,kind === 'sale' ? -1 : 1,time,id);
}
function cancel(db,o,time,actorId) {
  if (db.prepare("UPDATE orders SET status='cancelled' WHERE id=? AND status!='cancelled'").run(o.id).changes !== 1)
    throw Error('Invalid cancellation');
  db.prepare('INSERT INTO cancellations VALUES(?,?,?,?,?)')
    .run(o.id,time ? actorId : null,o.cancelReason ?? null,o.cancelledAt ? day(o.cancelledAt) : null,time);
  if (time) movement(db,o.id,'release',time);
  if (o.paymentMode === 'khata') post(db,o.customerId,'reversal',-paise(o.total),o.id,null,time);
}
function sale(db,o,time,totals = o.invoiceTotals) {
  const provenance = time ? 'checkout' : o.invoiceTotals ? 'imported' : 'reconstructed';
  const shop = config.shop;
  const promo = config.coupons[o.coupon];
  if (!o.items.length || totals.lines.length !== o.items.length ||
      ['subtotal','discount','tax','total'].some(key => paise(o[key]) !== paise(totals[key])) ||
      paise(totals.cgst) + paise(totals.sgst) !== paise(o.tax))
    throw Error('Invoice reconciliation failed for order ' + o.id);
  db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?,?,?,?,?,?)')
    .run(o.id,o.customerId ?? null,o.customer,o.paymentMode || 'cash',o.status === 'cancelled' ? 'completed' : o.status || 'completed',
      day(o.date),time,paise(o.subtotal),paise(o.discount),paise(o.tax),paise(o.total));
  const line = db.prepare('INSERT INTO order_lines VALUES(?,?,?,?,?,?,?,?,?,?,?,?)');
  let gross = 0, discounts = 0, taxes = 0;
  o.items.forEach((item,i) => {
    const part = totals.lines[i];
    gross += paise(item.price)*item.qty;
    discounts += paise(part.discount);
    taxes += paise(part.tax);
    const name = item.name ?? db.prepare('SELECT name FROM products WHERE id=?').get(item.id)?.name;
    line.run(o.id,i+1,item.id,item.sku ?? null,name,item.hsn ?? null,item.qty,paise(item.price),
      paise(part.discount),Math.round(part.gstPercent*100),paise(part.tax),item.gstRate ?? null);
  });
  if (gross !== paise(o.subtotal) || discounts !== paise(o.discount) || taxes !== paise(o.tax))
    throw Error('Order lines do not reconcile for order ' + o.id);
  db.prepare('INSERT INTO invoices VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(o.id,'INV-'+o.id,shop.name,shop.address,shop.phone,shop.gstin,shop.stateCode,shop.tagline,
      o.coupon || '',promo?.type ?? null,promo?.value ?? null,promo ? paise(promo.maxDiscount) : null,
      promo ? paise(promo.minOrder) : null,paise(totals.cgst),paise(totals.sgst),provenance);
  if (time) movement(db,o.id,'sale',time);
  if (o.paymentMode === 'khata') post(db,o.customerId,'charge',paise(o.total),o.id,null,time);
  if (o.status === 'cancelled') cancel(db,o,time);
}
function settle(db,s,time) {
  db.prepare('INSERT INTO settlements VALUES(?,?,?,?,?,?,?,?)')
    .run(s.id,s.customerId,s.customerName,day(s.date),time,paise(s.amount),s.mode,s.note ?? null);
  post(db,s.customerId,'settlement',-paise(s.amount),null,s.id,time);
}
function audit(db,event,id=null,order=null,payment=null,request=null) {
  db.prepare('INSERT INTO audit_events VALUES(?,?,?,?,?,?,?,?)')
    .run(id,user(db,event.actor),event.action,order,payment,event.details ?? null,event.ts,request);
}
function products(db) {
  return db.prepare('SELECT * FROM products ORDER BY id').all().map(p => ({
    id:p.id,sku:p.sku,name:p.name,category:p.category,unit:p.unit,hsn:p.hsn,price:rupees(p.price_paise),
    stock:p.stock,reserved:p.reserved,reorderLevel:p.reorder_level,...(p.gst_rate == null ? {} : {gstRate:p.gst_rate})
  }));
}
function customers(db) {
  return db.prepare('SELECT * FROM account_balances ORDER BY id').all().map(c => ({
    id:c.id,name:c.name,phone:c.phone,type:c.type,gstin:c.gstin,
    creditLimit:c.credit_limit_paise == null ? null : rupees(c.credit_limit_paise),
    openingBalance:rupees(c.opening),totalBilled:rupees(c.billed),totalSettled:rupees(c.settled),balance:rupees(c.balance)
  }));
}
function settlements(db,limit=-1) {
  return db.prepare('SELECT * FROM settlements ORDER BY id DESC LIMIT ?').all(limit).map(s => ({
    id:s.id, customerId:s.customer_id,customerName:s.customer_name,date:display(s.business_date),
    amount:rupees(s.amount_paise),mode:s.mode,note:s.note
  }));
}
function events(db,limit=-1) {
  return db.prepare(`SELECT a.*, u.subject FROM audit_events a LEFT JOIN users u ON a.actor_id=u.id
    ORDER BY a.id DESC LIMIT ?`).all(limit).map(e => ({
    ts:e.created_at,action:e.action,details:e.details,...(e.subject ? {actor:e.subject} : {})
  }));
}

// Fetch all lines in one query, restricted to the register page when supplied.
function orders(db,ids, includeMissing = false) {
  if (ids && !ids.length) return [];
  const filter = ids ? ' WHERE o.id IN (' + ids.map(() => '?').join(',') + ')' : '';
  const rows = db.prepare(`SELECT o.*,i.*,c.reason,c.business_date AS cancelled_day
    FROM orders o ${includeMissing ? "LEFT JOIN" : "JOIN"} invoices i ON i.order_id=o.id LEFT JOIN cancellations c ON c.order_id=o.id`
    + filter + ' ORDER BY o.id').all(...(ids || []));
  const grouped = new Map();
  for (const r of rows) {
    const taxable = r.subtotal_paise-r.discount_paise;
    const totals = {
      subtotal:rupees(r.subtotal_paise),discount:rupees(r.discount_paise),taxable:rupees(taxable),
      tax:rupees(r.tax_paise),cgst:r.order_id == null ? null : rupees(r.cgst_paise),sgst:r.order_id == null ? null : rupees(r.sgst_paise),total:rupees(r.total_paise),lines:[]
    };
    const order = {
      id:r.id,date:display(r.business_date),customer:r.customer_name,customerId:r.customer_id,
      paymentMode:r.payment_mode,status:r.status,coupon:r.coupon_code,items:[],invoiceTotals:totals,
      subtotal:totals.subtotal,discount:totals.discount,tax:totals.tax,total:totals.total
    };
    Object.defineProperty(order,'shopSnapshot',{value:{name:r.shop_name,address:r.address,
      phone:r.phone,gstin:r.gstin,stateCode:r.state_code,tagline:r.tagline}});
    if (r.cancelled_day) order.cancelledAt = display(r.cancelled_day);
    if (r.reason != null) order.cancelReason = r.reason;
    if (r.order_id == null) order.missingInvoice = true;
    grouped.set(r.id,order);
  }
  const lines = db.prepare('SELECT * FROM order_lines o' + filter.replace('o.id','o.order_id')
    + ' ORDER BY order_id,line_no').all(...(ids || []));
  for (const r of lines) {
    const order = grouped.get(r.order_id);
    const item = {id:r.product_id,sku:r.sku,name:r.name,hsn:r.hsn,price:rupees(r.price_paise),qty:r.qty};
    if (r.gst_override != null) item.gstRate = r.gst_override;
    order.items.push(item);
    const gross = r.price_paise*r.qty;
    const taxable = gross-r.discount_paise;
    order.invoiceTotals.lines.push({id:item.id,name:item.name,hsn:item.hsn || '',gstPercent:r.rate_bps/100,
      gross:rupees(gross),discount:rupees(r.discount_paise),taxable:rupees(taxable),
      tax:rupees(r.tax_paise),net:rupees(taxable+r.tax_paise)});
  }
  return ids ? ids.map(id => grouped.get(Number(id))).filter(Boolean) : [...grouped.values()];
}
module.exports = { user, post, sale, cancel, settle, audit, products, customers, orders, settlements, events };
