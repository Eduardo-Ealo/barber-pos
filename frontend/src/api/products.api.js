import http from './http';

export const productsApi = {
  list: (params) => http.get('/products', { params }),
  getById: (id) => http.get(`/products/${id}`),
  create: (payload) => http.post('/products', payload),
  update: (id, payload) => http.patch(`/products/${id}`, payload), // el stock NO se edita por aquí
  setStatus: (id, isActive) => http.patch(`/products/${id}/status`, { isActive }),

  // Solo administrador. addMovement devuelve el producto ya con el stock actualizado.
  addMovement: (id, payload) => http.post(`/products/${id}/stock-movements`, payload),
  movements: (id, params) => http.get(`/products/${id}/stock-movements`, { params }),
};

export const productCategoriesApi = {
  list: (params) => http.get('/product-categories', { params }),
  create: (name) => http.post('/product-categories', { name }),
  rename: (id, name) => http.patch(`/product-categories/${id}`, { name }),
  setStatus: (id, isActive) => http.patch(`/product-categories/${id}/status`, { isActive }),
};