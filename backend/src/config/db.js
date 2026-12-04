const mysql = require('mysql2/promise');
const env = require('./env');

const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  charset: 'utf8mb4',
  timezone: env.db.timezone, // cómo mysql2 convierte las fechas JS: igual que la sesión de MySQL
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true, // fechas como texto 'YYYY-MM-DD HH:mm:ss': evita desfases de zona horaria
  decimalNumbers: true, // DECIMAL llega como número JS (en COP no hay centavos, es seguro)
});

// Cada conexión NUEVA del pool fija su zona horaria antes de usarse. Así NOW() y todos los
// DEFAULT CURRENT_TIMESTAMP de la base (notas de clientes, movimientos de stock, último acceso)
// quedan en la hora de la barbería y no en la del servidor de MySQL. Los comandos de una conexión
// se ejecutan en orden, de modo que este SET corre antes que cualquier consulta de la aplicación.
pool.pool.on('connection', (connection) => {
  connection.query('SET time_zone = ?', [env.db.timezone], (err) => {
    if (err) {
      // Mejor descartar la conexión que trabajar con una zona horaria equivocada sin avisar.
      console.error('❌ No se pudo fijar la zona horaria de la sesión MySQL:', err.message);
      connection.destroy();
    }
  });
});

/**
 * Ejecuta una consulta PREPARADA (los valores van en `params`, nunca
 * concatenados en el SQL: así se previene la inyección SQL).
 * `conn` es opcional: pásalo cuando estés dentro de una transacción.
 */
const query = async (sql, params = [], conn = pool) => {
  const [result] = await conn.execute(sql, params);
  return result;
};

/** Devuelve la primera fila o null. */
const queryOne = async (sql, params = [], conn = pool) => {
  const rows = await query(sql, params, conn);
  return rows[0] || null;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Un intento: abre la transacción, ejecuta, confirma o revierte, y siempre libera la conexión. */
const runTransaction = async (callback) => {
  const conn = await pool.getConnection();
  let broken = false;

  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch (rollbackError) {
      // Si ni siquiera se puede revertir, la conexión quedó en mal estado: se descarta.
      broken = true;
      console.error('💥 Falló el rollback de la transacción:', rollbackError.message);
    }
    throw err;
  } finally {
    if (broken) conn.destroy();
    else conn.release();
  }
};

const MAX_ATTEMPTS = 3;

/**
 * Ejecuta varias operaciones de forma atómica: o todas se guardan, o ninguna.
 * Uso:
 *   await withTransaction(async (conn) => {
 *     await query('INSERT ...', [...], conn);
 *     await query('UPDATE ...', [...], conn);
 *   });
 *
 * Si MySQL cancela la transacción por un deadlock (dos transacciones esperándose mutuamente),
 * se REPITE desde cero, hasta 3 intentos en total. Por eso el callback debe poder ejecutarse más
 * de una vez: solo operaciones de base de datos dentro de `conn`, sin efectos externos (correos,
 * llamadas a otros servicios...). Todos los callbacks del proyecto cumplen esto.
 */
const withTransaction = async (callback) => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await runTransaction(callback);
    } catch (err) {
      if (err.code !== 'ER_LOCK_DEADLOCK' || attempt >= MAX_ATTEMPTS) throw err;

      console.warn(`⚠️  Deadlock detectado: se reintenta la transacción (intento ${attempt + 1} de ${MAX_ATTEMPTS})`);
      // Pausa corta y distinta en cada intento, para que las dos transacciones no choquen otra vez en el mismo instante.
      await sleep(25 * attempt + Math.floor(Math.random() * 50));
    }
  }
};

const testConnection = async () => {
  const [rows] = await pool.query('SELECT @@session.time_zone AS tz, NOW() AS now_local');
  console.log(
    `🗄️  MySQL conectado (${env.db.host}:${env.db.port}/${env.db.database}) · zona horaria de sesión ${rows[0].tz} · ahora ${rows[0].now_local}`
  );
};

const closePool = () => pool.end();

module.exports = { pool, query, queryOne, withTransaction, testConnection, closePool };