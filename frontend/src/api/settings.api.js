import http from './http';

// Solo administrador.
export const settingsApi = {
  getBooking: () => http.get('/settings/booking'),
  updateBooking: (payload) => http.patch('/settings/booking', payload), // solo los campos que cambian
};