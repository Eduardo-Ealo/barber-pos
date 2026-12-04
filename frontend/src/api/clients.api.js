import http from './http';

// Las respuestas llegan como { success, data, meta }.
export const clientsApi = {
  list: (params) => http.get('/clients', { params }),
  getById: (id) => http.get(`/clients/${id}`), // incluye visitsCount y lastVisitAt
  create: (payload) => http.post('/clients', payload),
  update: (id, payload) => http.patch(`/clients/${id}`, payload), // solo los campos que cambian
  setStatus: (id, isActive) => http.patch(`/clients/${id}/status`, { isActive }),

  notes: (id, params) => http.get(`/clients/${id}/notes`, { params }),
  addNote: (id, note) => http.post(`/clients/${id}/notes`, { note }),
  deleteNote: (id, noteId) => http.delete(`/clients/${id}/notes/${noteId}`),

  history: (id, params) => http.get(`/clients/${id}/history`, { params }),
};