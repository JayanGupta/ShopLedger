import { abandonRetry, get, post, recoverPayments } from './http.js';
import { element, span, strong, cell, right, row, fmtMoney, renderRows } from './dom.js';
import { renderCustomers } from './customers.js';

let latest = 0;
export function loadCustomersDropdown() {
  const version = ++latest;
  get('/api/customers', data => {
    if (version !== latest || !data?.customers) return;
    recoverPayments(data.customers);
    renderCustomers(data.customers);
    renderKhataTable(data.customers, data.settlements || []);
  });
}

export function renderKhataTable(customers, settlements) {
  const rows = customers.map(c => {
    const balance = strong(fmtMoney(c.balance));
    balance.style.color = c.balance > 0 ? '#b91c1c' : '#15803d';
    const action = element('button', 'btn btn-ghost btn-sm', 'Settle');
    action.type = 'button';
    action.dataset.actionId = c.id;
    const type = cell(span('sku-code', c.type));
    if (c.gstin) type.append(element('div', 'prod-cat', c.gstin));
    return row(cell(strong(c.name), element('div', 'prod-cat', c.phone)), type,
      right(fmtMoney(c.creditLimit)), right(fmtMoney(c.openingBalance)),
      right(fmtMoney(c.totalBilled)), right(String(c.totalSettled)), right(balance), right(action));
  });
  renderRows('#customers-table tbody', rows);
  const feed = settlements.map(s => {
    const amount = span('', '+' + fmtMoney(s.amount));
    amount.style.color = '#15803d';
    return element('div', 'settlement-card',
      element('div', 'settlement-card-top', span('', s.customerName), amount),
      element('div', 'settlement-card-sub', [s.date, String(s.mode).toUpperCase(), s.note || ''].join(' · ')));
  });
  if (!feed.length) feed.push(element('div', 'prod-cat', 'No settlements logged yet.'));
  document.getElementById('settlements-list').replaceChildren(...feed);
}

export function bindKhata(refreshLedger) {
  const account = document.getElementById('settle-customer');
  account.onchange = () => {
    document.getElementById('settle-amount').value = '';
    document.getElementById('settle-note').value = '';
    document.getElementById('khata-msg').textContent = '';
    document.getElementById('new-settlement').hidden = true;
  };
  document.getElementById('customers-table').onclick = ({ target }) => {
    if (!target.dataset.actionId) return;
    if (account.value !== target.dataset.actionId) {
      account.value = target.dataset.actionId;
      account.onchange();
    }
    document.getElementById('settle-amount').focus();
  };
  document.getElementById('btn-record-settlement').onclick = function () {
    let custId = document.getElementById('settle-customer').value;
    let amount = document.getElementById('settle-amount').value; // string from input
    let mode = document.getElementById('settle-mode').value;
    let note = document.getElementById('settle-note').value;
    let khataMsg = document.getElementById('khata-msg');

    let record = document.getElementById('btn-record-settlement');
    if (record.disabled) return;
    if (!custId) {
      khataMsg.className = 'err';
      khataMsg.textContent = 'Select a customer account before recording payment.';
      account.focus();
      return;
    }
    document.getElementById('view-khata').inert = true;
    const reset = document.getElementById('new-settlement');
    reset.hidden = true;
    record.disabled = true;
    post('/api/customers/' + custId + '/settle', {
      amount: amount,
      mode: mode,
      note: note
    }, function (status, res) {
      document.getElementById('view-khata').inert = false;
      record.disabled = false;
      if (status === 201) {
        khataMsg.className = 'ok';
        khataMsg.textContent = 'Recorded settlement for ' + res.customer.name + '. Updated balance: ' + fmtMoney(res.customer.balance);
        document.getElementById('settle-amount').value = '';
        document.getElementById('settle-note').value = '';
        refreshLedger();
      } else {
        if (status === 0) {
          reset.hidden = false;
          reset.onclick = async () => {
            if (!await abandonRetry('/api/customers/' + custId + '/settle')) return;
            reset.hidden = true;
            khataMsg.textContent = '';
            document.getElementById('settle-amount').value = '';
            document.getElementById('settle-note').value = '';
          };
        }
        khataMsg.className = 'err';
        khataMsg.textContent = (res && res.error) ? res.error : 'Failed to record settlement';
      }
    });
  };
}
