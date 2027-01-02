var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('node:fs');
var vm = require('node:vm');

// Queue XHR callbacks so tests can complete them out of order.
function pos() {
  var nodes = {};
  var requests = [];
  function node(id) {
    if (!nodes[id]) nodes[id] = { value: '', style: {} };
    return nodes[id];
  }
  function Request() {
    this.open = function () {};
    this.setRequestHeader = function () {};
    this.send = function () { requests.push(this); };
    this.reply = function (data) {
      this.status = 200;
      this.responseText = JSON.stringify(data);
      this.onload();
    };
  }
  var ui = {
    document: { getElementById: node, querySelector: node, querySelectorAll: function () { return []; } },
    XMLHttpRequest: Request
  };
  ui.window = ui;
  vm.runInNewContext(fs.readFileSync(require.resolve('../public/js/app.js'), 'utf8'), ui);
  ui.allProducts = [{ id: 1, name: 'Rice', price: 10, stock: 10 }];
  return { ui: ui, node: node, requests: requests };
}

test('clearing a quantity invalidates pending preview responses', function () {
  var page = pos();
  page.ui.onQtyInput(1, '2');
  var pending = page.requests.pop();
  page.ui.onQtyInput(1, '1.5');
  pending.reply({ totals: { total: 21 } });
  assert.equal(page.node('qty-1').value, 0);
  assert.equal(page.node('preview-total').textContent, '₹0.00');
});

test('history and Khata render submitted text safely and ignore stale searches', function () {
  var page = pos();
  page.ui.loadOrders();
  var stale = page.requests.pop();
  page.ui.loadOrders();
  page.requests.pop().reply([{ id: 1, customer: '<Buyer>' }]);
  stale.reply([]);
  assert.match(page.node('#orders tbody').innerHTML, /&lt;Buyer&gt;/);
  page.ui.renderKhataTable([], [{ note: '<note>', mode: '<mode>' }]);
  assert.match(page.node('settlements-list').innerHTML, /&lt;MODE&gt; · &lt;note&gt;/);
});

test('order button recovers after network failure and cancellation leaves it available', function () {
  var page = pos();
  page.ui.onQtyInput(1, '1');
  var place = page.node('place');
  place.onclick();
  assert.equal(place.disabled, true);
  page.requests.pop().onerror();
  assert.equal(place.disabled, false);
  page.ui.cancelOrder(1);
  assert.equal(place.disabled, false);
});
