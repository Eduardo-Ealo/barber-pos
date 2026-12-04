import http from './http';

export const superadminApi = {
  dashboard: () => http.get('/superadmin/dashboard'),
  onlineUsers: (params) => http.get('/superadmin/online-users', { params }),
  terminateOnlineUser: (id) => http.post(`/superadmin/online-users/${id}/logout`),
  sendAnnouncement: (payload) => http.post('/superadmin/announcements', payload),
  systemHealth: () => http.get('/superadmin/system-health'),
  systemHealthHistory: (params) => http.get('/superadmin/system-health/history', { params }),
  platformAudit: (params) => http.get('/superadmin/audit-log', { params }),
  cloudinaryUsage: () => http.get('/superadmin/cloudinary-usage'),
  salesAudit: (params) => http.get('/superadmin/sales-audit', { params }),
  paymentRequests: (params) => http.get('/superadmin/payment-requests', { params }),
  approvePaymentRequest: (id) => http.post(`/superadmin/payment-requests/${id}/approve`),
  rejectPaymentRequest: (id, reason) =>
    http.post(`/superadmin/payment-requests/${id}/reject`, { reason }),
  shops: (params) => http.get('/superadmin/shops', { params }),
  supportOverview: (shopId) => http.get(`/superadmin/shops/${shopId}/support/overview`),
  supportSales: (shopId, params) => http.get(`/superadmin/shops/${shopId}/support/sales`, { params }),
  supportCashRegisters: (shopId, params) =>
    http.get(`/superadmin/shops/${shopId}/support/cash-registers`, { params }),
  supportCashMovements: (shopId, registerId, params) =>
    http.get(`/superadmin/shops/${shopId}/support/cash-registers/${registerId}/movements`, { params }),
  supportAppointments: (shopId, params) =>
    http.get(`/superadmin/shops/${shopId}/support/appointments`, { params }),
  supportInventory: (shopId, params) =>
    http.get(`/superadmin/shops/${shopId}/support/inventory`, { params }),
  supportTeam: (shopId, params) => http.get(`/superadmin/shops/${shopId}/support/team`, { params }),
  supportClients: (shopId, params) => http.get(`/superadmin/shops/${shopId}/support/clients`, { params }),
  plans: () => http.get('/superadmin/plans'),
  createPlan: (payload) => http.post('/superadmin/plans', payload),
  updatePlan: (id, payload) => http.patch(`/superadmin/plans/${id}`, payload),
  activate: (shopId, payload) => http.post(`/superadmin/shops/${shopId}/activate`, payload),
  suspend: (shopId, reason) => http.post(`/superadmin/shops/${shopId}/suspend`, { reason }),
  setPaymentEvidence: (shopId, enabled) =>
    http.patch(`/superadmin/shops/${shopId}/payment-evidence`, { enabled }),
  history: (shopId) => http.get(`/superadmin/shops/${shopId}/history`),
};
