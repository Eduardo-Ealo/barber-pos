import http from './http';

// Las respuestas llegan como { success, data, meta }.
export const appointmentsApi = {
  list: (params) => http.get('/appointments', { params }), // sin fecha = hoy
  availability: (params) => http.get('/appointments/availability', { params }),
  create: (payload) => http.post('/appointments', payload),
  reschedule: (id, payload) => http.patch(`/appointments/${id}/reschedule`, payload),
  setStatus: (id, payload) => http.patch(`/appointments/${id}/status`, payload),
};