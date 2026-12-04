# Barber POS

Sistema de punto de venta para barberías, con frontend React/Vite y API Express/MySQL.

## Requisitos

- Node.js 18+ para el backend; Node.js 22.12+ para compilar el frontend (requisito de Vite y su plugin)
- MySQL 8.0.16+ o MariaDB 10.4+ compatible con el esquema provisionado para la instalación

## Configuración

Configura `backend/.env` a partir de `backend/.env.example`, con los datos de MySQL, `JWT_SECRET` y los orígenes permitidos en `CORS_ORIGIN`. Para recuperación de contraseña configura `BREVO_API_KEY` y `BREVO_SENDER_EMAIL` (el remitente debe estar verificado en Brevo) y `PUBLIC_APP_URL` con la URL del frontend. `NEQUI_PAYMENT_PHONE` es opcional; al configurarlo, el módulo de suscripción lo muestra a los administradores de las barberías. Para almacenar capturas de pago, configura `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` en el backend; no expongas el secreto en el frontend.

Para el frontend, copia `frontend/.env.example` a `frontend/.env` y establece `VITE_API_URL` con la URL completa de la API (por ejemplo, `https://api.tudominio.com/api/v1`). Esta variable se incorpora durante el build; no pongas secretos en variables `VITE_*`.

En producción, configura estas variables en el proveedor de despliegue, no subas ningún `.env`: `NODE_ENV=production`, un `JWT_SECRET` aleatorio de al menos 32 caracteres, credenciales MySQL, `CORS_ORIGIN` y `PUBLIC_APP_URL` con el dominio HTTPS del frontend, además de las variables de Brevo. Las credenciales de Cloudinary solo son necesarias si se habilitan capturas de pago. Rota cualquier credencial que haya sido expuesta en un archivo de ejemplo o commit.

El esquema consolidado `backend/database/schema.sql` y las migraciones incrementales se mantienen fuera del repositorio por decisión del proyecto. Para una base nueva, aprovisiónala desde la copia administrada fuera de Git y luego carga los seeds necesarios. Para bases existentes, aplica manualmente desde esa copia las migraciones pendientes en orden antes de desplegar; no ejecutes las migraciones incrementales encima del esquema consolidado. Conserva una copia segura y versionada externamente de esos SQL. La carpeta de cada barbería se crea automáticamente en Cloudinary cuando se sube su primera captura. Instala dependencias con `npm ci` e inicia backend y frontend desde sus respectivas carpetas:

El backend bloquea dominios de correo en el registro, el inicio de sesión y la creación o edición de usuarios. La lista incluida en `backend/src/data/disposable_email_blocklist.conf` proviene de [disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains), bajo licencia CC0; es una lista comunitaria amplia, no una certificación legal ni garantía de que todos los dominios sigan siendo desechables. El archivo corresponde al commit `0659917089935b00a40c88a550add7609b1ae866` (2026-12-01). También se bloquean explícitamente `guerrilla.com` y `malo.com` por solicitud.

```bash
cd backend
npm ci
npm run dev
```

```bash
cd frontend
npm ci
npm run dev
```

## Superadmin y suscripciones

Crea la primera cuenta Superadmin desde una terminal interactiva:

```bash
cd backend
npm run create:superadmin
```

El Superadmin configura planes y revisa las solicitudes de pago de las barberías. Los clientes pagan directamente por Nequi; el administrador de la barbería selecciona el plan y registra la referencia de la transferencia, sin cargar comprobantes. Tras verificar el pago directamente en Nequi, el Superadmin aprueba o rechaza la solicitud. La aprobación activa o renueva la suscripción y queda registrada junto con el pago y el evento de auditoría. La aprobación y el rechazo notifican a los administradores de la barbería dentro de la aplicación.

El Superadmin también puede gestionar solicitudes pendientes y suscripciones manualmente. El sistema envía avisos dentro de la aplicación antes del vencimiento, cuando termina el periodo de gracia y al vencerlo. Las notificaciones se deduplican aunque haya más de una instancia del backend.

La pestaña **Auditoría de ventas** del Superadmin permite consultar ventas de todas las barberías por periodo (hasta 93 días) y ver quién cobró, el estado, y quién anuló cada venta junto con su motivo y fecha. El administrador de una barbería ve esos datos solo para las ventas de su propia tienda, tanto en el listado como en el detalle. Esta auditoría utiliza los campos existentes de las ventas y no requiere una migración adicional.

Desde el listado de barberías, el Superadmin también puede abrir **Revisar** para consultar en modo de solo lectura el resumen, ventas, cajas, citas, inventario, personal y clientes de esa tienda. Esta vista no permite escribir ni editar datos y no actúa como una sesión del administrador de la barbería. Por decisión de producto, estos accesos no se guardan en una bitácora.

La opción **Usuarios conectados**, debajo de Superadmin en el menú lateral, muestra usuarios activos de todas las barberías cuya última señal llegó durante los últimos dos minutos. Cada cuenta aparece una sola vez, aunque tenga varias sesiones abiertas.

La opción **Estado del sistema** muestra disponibilidad del servidor y la base de datos, entorno, tráfico, CPU y memoria, errores HTTP 5xx recientes, alertas por correo y en el panel, y tendencias históricas de 30 días. El histórico se guarda cada minuto; el tráfico y errores recientes siguen siendo métricas en memoria específicas de la instancia.

El menú de Superadmin también incluye la auditoría de cambios administrativos (sin registrar consultas de soporte) y el resumen del consumo global de Cloudinary con capturas registradas por barbería. La API de Cloudinary informa almacenamiento compartido de la cuenta; no se atribuyen bytes por barbería.

En Railway, aplica desde tu copia externa todas las migraciones que falten en orden antes de desplegar; para estas mejoras, aplica `013_superadmin_monitoring.sql` después de la 012. Define `VITE_API_URL` en el build del frontend y `NEQUI_PAYMENT_PHONE` y las credenciales de Cloudinary como variables privadas del servicio backend. Las migraciones no se ejecutan automáticamente. Las alertas recomendadas se activan al superar 85% de CPU o memoria durante dos lecturas, o al registrar al menos 5 errores 5xx en 5 minutos; el correo se limita a uno por alerta cada hora y se envía a Superadmins activos.

Para habilitar los anuncios del Superadmin, aplica también `014_admin_announcements.sql` desde la copia externa de migraciones. Los anuncios se guardan en la campana de notificaciones de los administradores activos.

## Instalar en Chrome

El frontend incluye un manifiesto, los iconos de la barbería y un service worker para la instalación como aplicación y la carga del shell de la interfaz sin conexión. Despliega el frontend bajo HTTPS; al abrirlo en Chrome, usa **Instalar Barber POS** desde el menú del navegador o el icono de instalación de la barra de direcciones. Las consultas y operaciones requieren conexión con el backend.

## Estructura

- `backend/src/server.js`: inicia el servidor HTTP y el programador de recordatorios.
- `backend/src/routes`, `controllers`, `services`, `models`: módulos de la API.
- `backend/database/schema.sql` y `backend/database/migrations`: SQL local, excluido del repositorio; conserva copias externas para aprovisionar o actualizar bases.
- `frontend/src`: aplicación React.
