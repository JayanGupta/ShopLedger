import { get } from './http.js';

export let products = [];
export function loadProducts(render) {
  get('/api/products', data => {
    if (!data) return;
    products = data;
    render();
  });
}
