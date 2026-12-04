import axios from 'axios';
import { API_URL } from './http';

// Cliente SIN sesión para la página pública de reservas: no manda el token (aunque haya una sesión
// abierta en este navegador) y un error nunca cierra la sesión de nadie.
const publicHttp = axios.create({ baseURL: API_URL, timeout: 15000 });

publicHttp.interceptors.response.use(
  (response) => response.data, // el "sobre" completo: { success, data, meta }
  (error) => Promise.reject(error)
);

export default publicHttp;