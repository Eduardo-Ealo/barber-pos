import http from './http';

// Todo lo que necesita la pantalla de cobro. Las respuestas llegan como { success, data, meta }.
export const posApi = {
  services: () => http.get('/services', { params: { isActive: true, limit: 100 } }),
  products: () => http.get('/products', { params: { isActive: true, limit: 100 } }),
  barbers: () => http.get('/barbers', { params: { isActive: true, limit: 100 } }),
  barber: (id) => http.get(`/barbers/${id}`), // el detalle trae los servicios que realiza
  clients: (search) => http.get('/clients', { params: { search, isActive: true, limit: 10 } }),
  appointmentsToday: () => http.get('/appointments', { params: { limit: 100 } }), // sin fecha = hoy
  servingWalkins: () => http.get('/walkins', { params: { status: 'in_service', limit: 100 } }),
  paymentEvidenceConfig: () => http.get('/sales/payment-evidence'),
  createSale: (payload) => http.post('/sales', payload),
};