import http from './http';

export const walkinsApi = {
  list: (params) => http.get('/walkins', { params }), // sin status = cola activa
  create: (payload) => http.post('/walkins', payload),
  update: (id, payload) => http.patch(`/walkins/${id}`, payload),
  start: (id, payload) => http.patch(`/walkins/${id}/start`, payload),
  finish: (id) => http.patch(`/walkins/${id}/finish`),
  cancel: (id) => http.patch(`/walkins/${id}/cancel`),
};