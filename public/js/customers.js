import { fmtMoney } from './dom.js';

export function renderCustomers(customers) {
  const pos = document.getElementById('customer-select');
  const settle = document.getElementById('settle-customer');
  const selected = pos.value;
  pos.replaceChildren(new Option('-- Walk-in / Custom Name --', ''));
  settle.replaceChildren();
  for (const c of customers) {
    const due = 'Due: ' + fmtMoney(c.balance) + ')';
    pos.add(new Option(c.name + ' (' + c.type + ' · ' + due, c.id));
    settle.add(new Option(c.name + ' (' + due, c.id));
  }
  pos.value = selected;
  document.getElementById('walkin-name-group').style.display = pos.value ? 'none' : '';
}
