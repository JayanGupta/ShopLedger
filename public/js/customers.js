import { fmtMoney } from './dom.js';

export function renderCustomers(customers) {
  const pos = document.getElementById('customer-select');
  const settle = document.getElementById('settle-customer');
  const selected = pos.value;
  pos.replaceChildren(new Option('-- Walk-in / Custom Name --', ''));
  const account = settle.value;
  settle.replaceChildren(new Option('-- Select an account --', ''));
  for (const c of customers) {
    const due = 'Due: ' + fmtMoney(c.balance) + ')';
    pos.add(new Option(c.name + ' (' + c.type + ' · ' + due, c.id));
    settle.add(new Option(c.name + ' (' + due, c.id));
  }
  settle.value = account;
  if (account && !settle.value) {
    settle.value = '';
    settle.dispatchEvent(new Event('change'));
  }
  pos.value = selected;
  document.getElementById('walkin-name-group').style.display = pos.value ? 'none' : '';
}
