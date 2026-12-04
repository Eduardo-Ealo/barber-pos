const TOKEN_KEY = 'barber_pos_token';

// Todo va en try/catch: en modo privado o con el almacenamiento lleno, localStorage puede lanzar error.
export const tokenStorage = {
  get() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* sin almacenamiento disponible: la sesión durará hasta recargar */
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* nada que limpiar */
    }
  },
};