/**
 * Fuerza un DEADLOCK real entre dos transacciones y comprueba que withTransaction lo reintenta.
 * Uso:  npm run test:deadlock
 * Crea y borra una tabla de prueba (deadlock_probe). Solo para desarrollo.
 */
const env = require('../config/env');
const { pool, query, withTransaction, closePool } = require('../config/db');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const run = async () => {
  if (env.isProduction) throw new Error('Este script no puede ejecutarse en producción');

  await pool.query('DROP TABLE IF EXISTS deadlock_probe');
  await pool.query('CREATE TABLE deadlock_probe (id INT PRIMARY KEY, n INT NOT NULL DEFAULT 0) ENGINE=InnoDB');
  await pool.query('INSERT INTO deadlock_probe (id) VALUES (1), (2)');

  const attempts = { A: 0, B: 0 };

  // A bloquea la fila 1 y luego la 2; B bloquea la 2 y luego la 1. Con la pausa en medio, las
  // dos quedan esperándose: es el cruce clásico que produce un deadlock.
  const job = (name, first, second) =>
    withTransaction(async (conn) => {
      attempts[name] += 1;
      await query('SELECT id FROM deadlock_probe WHERE id = ? FOR UPDATE', [first], conn);
      await sleep(300);
      await query('SELECT id FROM deadlock_probe WHERE id = ? FOR UPDATE', [second], conn);
      await query('UPDATE deadlock_probe SET n = n + 1', [], conn);
    });

  const results = await Promise.allSettled([job('A', 1, 2), job('B', 2, 1)]);

  const [rows] = await pool.query('SELECT id, n FROM deadlock_probe ORDER BY id');
  console.log('Resultado A:', results[0].status, '| Resultado B:', results[1].status);
  console.log('Intentos: A =', attempts.A, '| B =', attempts.B, '(la suma debe ser 3: uno de los dos se reintentó)');
  console.log('Filas:', JSON.stringify(rows), '(cada fila debe valer 2: las dos transacciones se aplicaron UNA vez)');

  const ok =
    results.every((result) => result.status === 'fulfilled') &&
    attempts.A + attempts.B === 3 &&
    rows.every((row) => row.n === 2);
  console.log(ok ? '✅ Reintento ante deadlock funcionando' : '❌ Algo no salió como se esperaba');

  await pool.query('DROP TABLE deadlock_probe');
  if (!ok) process.exitCode = 1;
};

run()
  .catch((err) => {
    console.error('❌', err.message);
    process.exitCode = 1;
  })
  .finally(closePool);