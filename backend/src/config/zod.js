const { z } = require('zod');

// Zod 4 trae mensajes de error localizados (incluido el español) que se activan para toda la aplicación con z.config().
// Solo afecta a los mensajes por defecto de zod (tipo incorrecto, campo obligatorio, etc.): los
// mensajes propios que escribimos en cada validador ya están en español.
if (typeof z.config === 'function' && z.locales && typeof z.locales.es === 'function') {
  z.config(z.locales.es());
} else {
  console.warn('⚠️ Esta versión de zod no incluye localización: los mensajes por defecto saldrán en inglés.');
}