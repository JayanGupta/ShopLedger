export function createCart() {
  const quantities = new Map();
  return {
    quantity(id) { return quantities.get(id) || 0; },
    set(id, value) {
      const qty = Number(value);
      if (Number.isSafeInteger(qty) && qty > 0) quantities.set(id, qty);
      else quantities.delete(id);
      return quantities.get(id) || 0;
    },
    clear() { quantities.clear(); },
    items(products) {
      return products.filter(p => quantities.has(p.id))
        .map(({ id }) => ({ id, qty: quantities.get(id) }));
    }
  };
}

export const cart = createCart();
