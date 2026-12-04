require('dotenv').config();

// Variables sin las cuales el sistema no debe arrancar.
const REQUIRED = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];

const missing = REQUIRED.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(`❌ Faltan variables de entorno: ${missing.join(', ')}`);
  console.error('   Revisa tu archivo .env (usa .env.example como guía).');
  process.exit(1);
}

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

// En producción un secreto corto es un riesgo de seguridad real.
if (isProduction && process.env.JWT_SECRET.length < 32) {
  console.error('❌ JWT_SECRET debe tener al menos 32 caracteres en producción.');
  process.exit(1);
}

const brevoApiKey = process.env.BREVO_API_KEY?.trim() || null;
const brevoSenderEmail = process.env.BREVO_SENDER_EMAIL?.trim() || null;
if (isProduction && (!brevoApiKey || !brevoSenderEmail)) {
  console.error('❌ BREVO_API_KEY y BREVO_SENDER_EMAIL son obligatorias en producción.');
  process.exit(1);
}

const cloudinary = {
  cloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim() || null,
  apiKey: process.env.CLOUDINARY_API_KEY?.trim() || null,
  apiSecret: process.env.CLOUDINARY_API_SECRET?.trim() || null,
};
if (Object.values(cloudinary).some(Boolean) && Object.values(cloudinary).some((value) => !value)) {
  console.error('❌ Configura CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET juntos.');
  process.exit(1);
}

// Zona horaria de las sesiones de MySQL: desplazamiento fijo, para no depender de las tablas de
// zonas horarias del servidor (que suelen estar vacías).
const dbTimezone = process.env.DB_TIMEZONE || '-05:00';
if (!/^[+-](0\d|1[0-4]):[0-5]\d$/.test(dbTimezone)) {
  console.error('❌ DB_TIMEZONE debe tener el formato +HH:MM o -HH:MM (ej. -05:00, +00:00).');
  process.exit(1);
}

// Entero dentro de un rango; si la variable no está, se usa el valor por defecto.
const intFromEnv = (name, fallback, min, max) => {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;

  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    console.error(`❌ ${name} debe ser un número entero entre ${min} y ${max}.`);
    process.exit(1);
  }
  return value;
};

const corsOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim());

// Dirección pública del frontend (sin "/" al final): con ella se arma el enlace de reserva.
const publicAppUrl = (process.env.PUBLIC_APP_URL || corsOrigins[0]).replace(/\/+$/, '');
try {
  // eslint-disable-next-line no-new
  new URL(publicAppUrl);
} catch {
  console.error('❌ PUBLIC_APP_URL no es una dirección válida (ej. https://tu-dominio.com).');
  process.exit(1);
}

const env = {
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT) || 4000,
  db: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    timezone: dbTimezone,
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  },
  brevo: {
    apiKey: brevoApiKey,
    senderEmail: brevoSenderEmail,
  },
  cloudinary,
  corsOrigins,
  publicAppUrl,
  trustProxy: intFromEnv('TRUST_PROXY', 0, 0, 5),
  rateLimitMax: intFromEnv('RATE_LIMIT_MAX', 2000, 10, 100000),
  publicBookingRateLimit: intFromEnv('PUBLIC_BOOKING_RATE_LIMIT', 10, 1, 1000),
  nequiPaymentPhone: process.env.NEQUI_PAYMENT_PHONE?.trim() || null,
};

module.exports = Object.freeze(env);