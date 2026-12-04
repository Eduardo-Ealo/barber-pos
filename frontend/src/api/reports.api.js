import http from './http';

// Todos son solo lectura. El servidor decide qué recibe cada rol (el barbero solo puede pedir `barbers`).
// Las respuestas llegan como { success, data, meta }; el resumen del periodo viene en meta.summary.
export const reportsApi = {
  salesByDay: (params) => http.get('/reports/sales-by-day', { params }),
  topServices: (params) => http.get('/reports/top-services', { params }),
  topProducts: (params) => http.get('/reports/top-products', { params }),
  barbers: (params) => http.get('/reports/barbers', { params }),
  lowStock: (params) => http.get('/reports/low-stock', { params }),
};