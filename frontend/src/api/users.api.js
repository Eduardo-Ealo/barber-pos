import http from './http';

// Todo este módulo es solo para administradores. Las respuestas llegan como { success, data, meta }.
export const usersApi = {
  list: (params) => http.get('/users', { params }),
  create: (payload) => http.post('/users', payload),
  update: (id, payload) => http.patch(`/users/${id}`, payload), // solo los campos que cambian
  setStatus: (id, isActive) => http.patch(`/users/${id}/status`, { isActive }),
  resetPassword: (id, newPassword) => http.patch(`/users/${id}/password`, { newPassword }),
  addBarberProfile: (id, payload) => http.post(`/users/${id}/barber-profile`, payload),
};