import http from './http';

// Las respuestas llegan como { success, data, meta }. "current" devuelve data: null si no hay caja abierta.
export const cashApi = {
  current: () => http.get('/cash-registers/current'),
  open: (payload) => http.post('/cash-registers/open', payload),
  close: (payload) => http.post('/cash-registers/current/close', payload),
  addMovement: (payload) => http.post('/cash-registers/current/movements', payload),
  movements: (params) => http.get('/cash-registers/current/movements', { params }),

  // Solo administrador (historial de cajas).
  list: (params) => http.get('/cash-registers', { params }),
  getById: (id) => http.get(`/cash-registers/${id}`),
  registerMovements: (id, params) => http.get(`/cash-registers/${id}/movements`, { params }),
};