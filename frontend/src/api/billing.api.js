import http from './http';

export const billingApi = {
  current: () => http.get('/billing'),
  submitPaymentRequest: (payload) => http.post('/billing/payment-requests', payload),
};
