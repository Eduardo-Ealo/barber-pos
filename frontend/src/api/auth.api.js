import http from './http';

// Respuestas: login/registerShop -> { data: { token, user } } ; me -> { data: { user } }
export const authApi = {
  login: (credentials) => http.post('/auth/login', credentials),
  registerShop: (payload) => http.post('/auth/register-shop', payload),
  requestPasswordReset: (payload) => http.post('/auth/forgot-password', payload),
  resetPassword: (payload) => http.post('/auth/reset-password', payload),
  me: () => http.get('/auth/me'),
  heartbeat: () => http.post('/auth/presence/heartbeat'),
  // Una contraseña actual incorrecta responde 400 (no 401): no cierra la sesión por un error de tipeo.
  changePassword: (payload) => http.post('/auth/change-password', payload),
};