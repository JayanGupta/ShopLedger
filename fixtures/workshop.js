/* Synthetic records matching the workshop prices, dates and ledger figures.
 * Keep expected amounts independent of the pricing code under test. */
module.exports = function workshop() {
  var products = [
    [1, 'Rice', '1006', 640],
    [2, 'Dal', '0713', 165],
    [11, 'Chilli powder', '0904', 220, 4, 3, 'SPC-001'],
    [4, 'Sunflower oil', '1512', 190, 22, 4, 'OIL-001'],
    [5, 'Groundnut oil', '1508', 1120],
    [6, 'Ghee', '0405', 450, 1, 0, 'DRY-001'],
    [7, 'Butter', '0405', 260],
    [8, 'Tea', '0902', 140],
    [9, 'Coffee', '0901', 310],
    [12, 'Syrup', '2106', 180]
  ].map(function ([id, name, hsn, price, stock = 20, reserved = 0, sku = 'DEMO-' + id]) {
    return { id, name, hsn, price, stock, reserved, sku, category: 'General' };
  });

  var orders = [
    [1001, '28/12/2021', [[8, 2], [2, 2]], '', 610, 0, 66.90, 676.90],
    [1002, '05/01/2022', [[1, 1], [4, 2]], 'SAVE10', 1020, 102, 45.90, 963.90],
    [1003, '14/01/2022', [[7, 1], [8, 1]], 'FLAT50', 400, 50, 49.35, 399.35],
    [1004, '30/01/2022', [[5, 2]], 'SAVE10', 2240, 150, 104.50, 2194.50],
    [1005, '02/02/2022', [[1, 1], [12, 2]], 'FLAT50', 1000, 50, 91.96, 1041.96],
    [1006, '18/02/2022', [[6, 2], [9, 1]], 'WELCOME', 1210, 60.50, 155.61, 1305.11],
    [1007, '04/03/2022', [[6, 2], [4, 2]], '', 1280, 0, 127, 1407],
    [1008, '15/03/2022', [[8, 1], [12, 2]], '', 500, 0, 90, 590]
  ].map(function ([id, date, lines, coupon, subtotal, discount, tax, total]) {
    var items = lines.map(function ([productId, qty]) {
      var product = products.find(p => p.id === productId);
      return { id: productId, sku: product.sku, name: product.name, hsn: product.hsn, price: product.price, qty };
    });
    return {
      id, date, items, coupon, subtotal, discount, tax, total,
      customer: id === 1007 ? 'Demo Wholesale' : 'Demo Buyer',
      customerId: id === 1007 ? 4 : null,
      paymentMode: id === 1007 ? 'khata' : 'cash',
      status: id === 1007 ? 'pending' : 'completed'
    };
  });

  return {
    products, orders, nextOrderId: 1009, nextSettlementId: 501, settlements: [], auditLog: [],
    customers: [{
      id: 1, name: 'Demo Buyer', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01, creditLimit: 5000
    }, {
      id: 4, name: 'Demo Wholesale', openingBalance: 1200, totalBilled: 1407,
      totalSettled: 1000, balance: 1607, creditLimit: 5000
    }]
  };
};
