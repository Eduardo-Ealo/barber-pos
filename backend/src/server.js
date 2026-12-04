
/**
 * ============================================================
 * BARBER POS - SERVER
 * Archivo: src/server.js
 * Descripción: Punto de entrada del backend.
 * ============================================================
 */

// ============================================================
// 1. IMPORTACIONES
// ============================================================

// Configuración y validación de variables de entorno.
const env = require('./config/env');

// Aplicación Express.
const app = require('./app');
const { startSubscriptionReminderScheduler } = require('./services/subscriptionReminderScheduler');
const { startSystemMonitoringScheduler } = require('./services/systemMonitoringScheduler');

// Conexión y cierre de la base de datos.
const {
  testConnection,
  closePool
} = require('./config/db');

// ============================================================
// 2. FUNCIÓN PARA INICIAR EL SERVIDOR
// ============================================================

const start = async () => {
  let server;
  let reminderTimer;
  let monitoringTimer;

  try {

    // --------------------------------------------------------
    // 2.1 Verificar conexión con MySQL
    // --------------------------------------------------------

    console.log('🔄 Verificando conexión con la base de datos...');
    await testConnection();
    console.log('✅ Conexión con MySQL establecida correctamente.');
    reminderTimer = startSubscriptionReminderScheduler();
    monitoringTimer = startSystemMonitoringScheduler();


    // --------------------------------------------------------
    // 2.2 Iniciar servidor Express
    // --------------------------------------------------------

    server = app.listen(env.port, () => {

      console.log('\n==========================================');
      console.log('🚀 BARBER POS - BACKEND');
      console.log('==========================================');
      console.log(`🌐 URL: http://localhost:${env.port}/api/v1`);
      console.log(`⚙️  Entorno: ${env.nodeEnv}`);
      console.log(`📡 Puerto: ${env.port}`);
      console.log('🟢 Estado: Servidor iniciado correctamente');
      console.log('==========================================\n');

    });


    // --------------------------------------------------------
    // 2.3 Manejar errores del servidor HTTP
    // --------------------------------------------------------

    server.on('error', async (error) => {

      console.error('\n❌ Error en el servidor HTTP:');
      console.error('Mensaje:', error.message);
      console.error('Código:', error.code);
      console.error('Stack:', error.stack);
      if (reminderTimer) clearInterval(reminderTimer);
      if (monitoringTimer) clearInterval(monitoringTimer);

      try {
        await closePool();
      } catch (closeError) {
        console.error('Error cerrando MySQL:', closeError);
      }

      process.exit(1);

    });

    // ========================================================
    // 3. CIERRE ORDENADO DEL SERVIDOR
    // ========================================================

    const shutdown = (signal) => {

      console.log(`\n🛑 ${signal} recibido.`);
      console.log('Cerrando servidor...');

      // Evitar ejecutar el cierre varias veces.
      if (!server || !server.listening) {
        return;
      }

      server.close(async () => {

        try {

          if (reminderTimer) clearInterval(reminderTimer);
          if (monitoringTimer) clearInterval(monitoringTimer);
          await closePool();

          console.log('✅ Servidor HTTP cerrado.');
          console.log('✅ Conexiones MySQL liberadas.');
          console.log('👋 Barber POS finalizado correctamente.');
          process.exit(0);

        } catch (error) {

          console.error('❌ Error durante el cierre:');
          console.error(error);
          process.exit(1);

        }

      });

      // ------------------------------------------------------
      // Tiempo máximo de espera para cerrar el servidor
      // ------------------------------------------------------

      const forceExit = setTimeout(() => {

        console.error(
          '⚠️ Tiempo de espera agotado. Forzando cierre...'
        );

        process.exit(1);

      }, 10000);

      forceExit.unref();

    };

    // --------------------------------------------------------
    // 3.1 Escuchar señales del sistema operativo
    // --------------------------------------------------------

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // --------------------------------------------------------
    // 3.2 Manejar promesas rechazadas sin controlar
    // --------------------------------------------------------

    process.on('unhandledRejection', (reason) => {

      console.error('\n💥 PROMESA RECHAZADA SIN MANEJAR:');
      console.error(reason);

      shutdown('unhandledRejection');

    });

    // --------------------------------------------------------
    // 3.3 Manejar excepciones no controladas
    // --------------------------------------------------------

    process.on('uncaughtException', (error) => {
      console.error('\n💥 EXCEPCIÓN NO CONTROLADA:');
      console.error('Mensaje:', error.message);
      console.error('Stack:', error.stack);
      shutdown('uncaughtException');

    });

  } catch (error) {

    // ========================================================
    // 4. MANEJO DE ERRORES DURANTE EL ARRANQUE
    // ========================================================

    console.error('\n==========================================');
    console.error('❌ NO SE PUDO INICIAR BARBER POS');
    console.error('==========================================');
    console.error('\n📌 Mensaje:', error.message);
    console.error(
      '📌 Código:',
      error.code || 'No especificado'
    );
    console.error('\n📌 Error completo:');
    console.error(error);
    console.error('\n📌 Stack trace:');
    console.error(error.stack);
    console.error('\n==========================================\n');
    if (reminderTimer) clearInterval(reminderTimer);
    if (monitoringTimer) clearInterval(monitoringTimer);

    // Intentar liberar las conexiones de MySQL.
    try {
      await closePool();
    } catch (closeError) {
      console.error(
        '❌ Error cerrando el pool de conexiones:',
        closeError
      );
    }
    process.exit(1);
  }
};

// ============================================================
// 5. EJECUTAR APLICACIÓN
// ============================================================
start();
