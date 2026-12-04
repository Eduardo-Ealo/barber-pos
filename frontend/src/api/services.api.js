import http from './http';

export const servicesApi = {
  list: (params) => http.get('/services', { params }),
  create: (payload) => http.post('/services', payload),
  update: (id, payload) => http.patch(`/services/${id}`, payload), // solo los campos que cambian
  setStatus: (id, isActive) => http.patch(`/services/${id}/status`, { isActive }),
};

export const serviceCategoriesApi = {
  list: (params) => http.get('/service-categories', { params }),
  create: (name) => http.post('/service-categories', { name }),
  rename: (id, name) => http.patch(`/service-categories/${id}`, { name }),
  setStatus: (id, isActive) => http.patch(`/service-categories/${id}/status`, { isActive }),
};