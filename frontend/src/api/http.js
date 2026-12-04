import axios from 'axios';
import { tokenStorage } from '../utils/storage';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';

// Evento que avisa a AuthProvider que la sesión ya no sirve. Se usa un evento (y no importar
// el contexto aquí) para no crear dependencias circulares entre el cliente HTTP y React.
export const UNAUTHORIZED_EVENT = 'auth:unauthorized';

// En estas rutas un 401 significa "credenciales incorrectas", NO "sesión vencida".
const PUBLIC_PATHS = ['/auth/login', '/auth/register-shop'];

const http = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  // Devolvemos el "sobre" del backend completo: { success, data, meta }.
  (response) => response.data,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url ?? '';

    if (status === 401 && !PUBLIC_PATHS.some((path) => url.startsWith(path))) {
      tokenStorage.clear();
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    return Promise.reject(error);
  }
);

export default http;