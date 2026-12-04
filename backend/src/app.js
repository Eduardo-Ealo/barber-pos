require('./config/zod'); // mensajes de validación en español: antes de cargar las rutas

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const env = require('./config/env');
const routes = require('./routes');
const notFound = require('./middlewares/notFound');
const errorHandler = require('./middlewares/errorHandler');
const AppError = require('./utils/AppError');
const systemMetrics = require('./services/systemMetrics.service');

const app = express();

app.disable('x-powered-by'); // no anunciar que usamos Express (helmet también lo hace)

// Detrás de un proxy (Nginx, la plataforma de hosting) la IP real del cliente llega en
// X-Forwarded-For. Sin esto, TODOS los usuarios parecen tener la IP del proxy y comparten un
// solo límite de peticiones. Con valor 0 (desarrollo) se ignora esa cabecera, y eso evita que
// alguien la falsifique para esquivar el límite.
if (env.trustProxy > 0) app.set('trust proxy', env.trustProxy);

app.use('/api', systemMetrics.trackRequest);

// --- Seguridad ---
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      // Sin "origin" = herramientas como Postman/curl o peticiones del mismo servidor.
      if (!origin || env.corsOrigins.includes(origin)) return callback(null, true);
      return callback(AppError.forbidden('Origen no permitido por CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600, // el navegador recuerda la respuesta del "preflight" 10 minutos
    // Sin "credentials": usamos el encabezado Authorization, no cookies. Si algún día se pasa a
    // cookies httpOnly, hay que activarlo (y revisar CSRF).
  })
);

// Límite general, por IP. Debe dejar margen: una barbería entera suele compartir UNA IP, y cada
// dispositivo consulta la cola de espera cada 30 segundos. El login y el registro tienen sus
// propios límites, más estrictos, en auth.routes.js.
app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    limit: env.rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === '/v1/health', // el monitoreo no debe gastar el cupo
    message: { success: false, message: 'Demasiadas peticiones, intenta más tarde' },
  })
);

// --- Utilidades ---
app.use(morgan(env.isProduction ? 'combined' : 'dev'));
app.use(express.json({ limit: '1mb' }));

// Todo lo que devuelve la API es privado y cambia con frecuencia: que ningún navegador ni proxy
// lo guarde en caché (por ejemplo, el listado de ventas o el stock).
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// --- Rutas ---
app.use('/api/v1', routes);

// --- Errores (siempre al final) ---
app.use(notFound);
app.use(errorHandler);

module.exports = app;