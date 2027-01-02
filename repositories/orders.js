'use strict';
const rows = require('./records');
const orderDate = 'business_date';
const orderStatus = 'status';

exports.find = (db, id) => rows.orders(db, [id])[0] || null;

exports.page = function (db, { status, search, from, to, cursor, limit }, trace) {
  const clauses = [], args = [];
  if (status && status !== 'all') {
    clauses.push(orderStatus + '=?');
    args.push(status);
  }
  if (search) {
    clauses.push("instr(lower(id||' '||customer_name||' '||coalesce(coupon_code,'')),?)>0");
    args.push(search.toLowerCase().trim());
  }
  if (from) { clauses.push(orderDate + '>=?'); args.push(from); }
  if (to) { clauses.push(orderDate + '<=?'); args.push(to); }
  if (cursor) {
    const [date, id] = cursor.split('-');
    clauses.push('(' + orderDate + ',id)<(?,?)');
    args.push(date, Number(id));
  }
  const where = clauses.length ? ' WHERE ' + clauses.join(' AND ') : '';
  const sql = 'SELECT ' + orderDate + ' AS day,id FROM orders' + (search ? ' JOIN invoices ON invoices.order_id=orders.id' : '') + where + ' ORDER BY day DESC,id DESC LIMIT ?';
  const page = db.prepare(sql).all(...args,limit+1);
  if (trace) trace(sql,args.concat(limit+1),page.length);
  const last = page[limit-1];
  return { items:rows.orders(db,page.slice(0,limit).map(r => r.id)), next:page.length > limit ? last.day + '-' + last.id : null };
};
