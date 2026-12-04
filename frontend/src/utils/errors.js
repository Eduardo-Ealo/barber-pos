/** Mensaje legible para el usuario a partir de un error de axios. */
export const getErrorMessage = (error, fallback = 'Ocurrió un error inesperado') => {
  const serverMessage = error?.response?.data?.message;
  if (serverMessage) return serverMessage;

  if (error?.code === 'ERR_NETWORK') {
    return 'No se pudo conectar con el servidor. Revisa tu conexión';
  }
  if (error?.code === 'ECONNABORTED') {
    return 'El servidor tardó demasiado en responder. Intenta de nuevo';
  }
  return fallback;
};

/**
 * El backend responde los errores de validación como:
 *   { message: 'Datos inválidos', errors: [{ field: 'email', message: '...' }] }
 * Esto los convierte al formato de form.setFields() de antd, para marcar cada campo.
 */
export const toFormFieldErrors = (error) => {
  const list = error?.response?.data?.errors;
  if (!Array.isArray(list)) return [];

  return list
    .filter((item) => item.field)
    .map((item) => ({ name: item.field.split('.'), errors: [item.message] }));
};