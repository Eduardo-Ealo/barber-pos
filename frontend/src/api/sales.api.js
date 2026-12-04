import http from './http';

export const salesApi = {
  list: (params) => http.get('/sales', { params }), // sin fechas = hoy; incluye meta.summary solo para el administrador
  getById: (id) => http.get(`/sales/${id}`),
  uploadPaymentEvidence: (file) => {
    const body = new FormData();
    body.append('image', file);
    return http.post('/sales/payment-evidence', body, {
      timeout: 60000,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  deletePaymentEvidence: (id) => http.delete(`/sales/payment-evidence/${id}`),
  voidSale: (id, reason) => http.patch(`/sales/${id}/void`, { reason }), // solo administrador
};