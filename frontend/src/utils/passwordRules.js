// Mismas reglas que el backend (common.validator.js). El servidor las vuelve a validar siempre.
export const passwordRules = [
  { required: true, message: 'Ingresa la contraseña' },
  { min: 8, message: 'Mínimo 8 caracteres' },
  { max: 72, message: 'Máximo 72 caracteres' },
  { pattern: /[A-Za-z]/, message: 'Debe incluir al menos una letra' },
  { pattern: /\d/, message: 'Debe incluir al menos un número' },
];

/** Regla de "repite la contraseña" para un campo que depende de `field`. */
export const confirmPasswordRule =
  (field) =>
  ({ getFieldValue }) => ({
    validator(_, value) {
      if (!value || getFieldValue(field) === value) return Promise.resolve();
      return Promise.reject(new Error('Las contraseñas no coinciden'));
    },
  });