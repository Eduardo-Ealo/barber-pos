import http from './http';

// Las respuestas llegan como { success, data, meta }.
export const barbersApi = {
  list: (params) => http.get('/barbers', { params }),
  getById: (id) => http.get(`/barbers/${id}`), // incluye services y schedule
  create: (payload) => http.post('/barbers', payload), // crea un barbero SIN usuario de acceso
  update: (id, payload) => http.patch(`/barbers/${id}`, payload), // solo los campos que cambian
  setStatus: (id, isActive) => http.patch(`/barbers/${id}/status`, { isActive }),

  // PUT = "reemplaza el conjunto COMPLETO por esta lista". Ambos devuelven la ficha ya actualizada.
  setServices: (id, serviceIds) => http.put(`/barbers/${id}/services`, { serviceIds }),
  setSchedule: (id, schedule) => http.put(`/barbers/${id}/schedule`, { schedule }),
};