const env = require('../config/env');
const { pool, closePool } = require('../config/db');
const { hashPassword } = require('../utils/password');
const { accountEmailField, passwordField } = require('../validators/common.validator');

const LOCK_NAME = `${env.db.database}:superadmin-bootstrap`.slice(0, 64);

const main = async () => {
  const conn = await pool.getConnection();
  let lockAcquired = false;
  try {
    const [lockRows] = await conn.query('SELECT GET_LOCK(?, 10) AS acquired', [LOCK_NAME]);
    lockAcquired = lockRows[0].acquired === 1;
    if (!lockAcquired) throw new Error('No se pudo obtener el bloqueo para inicializar Superadmin.');

    const [existingSuperadmins] = await conn.execute(
      "SELECT id FROM users WHERE role = 'superadmin' LIMIT 1"
    );
    if (existingSuperadmins.length > 0) {
      console.log('Ya existe una cuenta Superadmin; no se realizaron cambios.');
      return;
    }

    const name = process.env.SUPERADMIN_NAME?.trim();
    const email = accountEmailField.parse(process.env.SUPERADMIN_EMAIL);
    const password = passwordField.parse(process.env.SUPERADMIN_PASSWORD);
    if (!name || name.length < 2 || name.length > 120) {
      throw new Error('SUPERADMIN_NAME debe tener entre 2 y 120 caracteres.');
    }

    const [existingEmail] = await conn.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (existingEmail.length > 0) throw new Error('SUPERADMIN_EMAIL ya está asociado a otra cuenta.');

    const passwordHash = await hashPassword(password);
    await conn.execute(
      `INSERT INTO users (barbershop_id, name, email, password_hash, role)
       VALUES (NULL, ?, ?, ?, 'superadmin')`,
      [name, email, passwordHash]
    );
    console.log('Cuenta Superadmin inicial creada.');
  } finally {
    try {
      if (lockAcquired) {
        await conn.query('SELECT RELEASE_LOCK(?)', [LOCK_NAME]);
      }
    } finally {
      conn.release();
      await closePool();
    }
  }
};

main().catch((error) => {
  console.error(`No se pudo inicializar Superadmin: ${error.message}`);
  process.exitCode = 1;
});
