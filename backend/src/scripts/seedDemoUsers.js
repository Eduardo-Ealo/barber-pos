const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { query, queryOne, closePool } = require('../config/db');

const DEMO_SHOP_ID = 1;
const DEMO_USERS = [
  { name: 'Admin Demo', email: 'admin@demo.com', role: 'admin' },
  { name: 'Cajero Demo', email: 'cajero@demo.com', role: 'cashier' },
  { name: 'Barbero Demo', email: 'barbero@demo.com', role: 'barber' },
];

const run = async () => {
  if (env.isProduction) throw new Error('Este script no puede ejecutarse en producción');

  const password = process.argv[2];
  if (!password || password.length < 8) {
    throw new Error('Uso: npm run seed:users -- <contraseña de mínimo 8 caracteres>');
  }

  const shop = await queryOne('SELECT id FROM barbershops WHERE id = ?', [DEMO_SHOP_ID]);
  if (!shop) throw new Error('No existe la barbería demo. ¿Ejecutaste seeds.sql?');

  const passwordHash = await bcrypt.hash(password, 12);

  for (const demo of DEMO_USERS) {
    const existing = await queryOne('SELECT id FROM users WHERE email = ?', [demo.email]);
    let userId;

    if (existing) {
      userId = existing.id;
      console.log(`Ya existe: ${demo.email}`);
    } else {
      const result = await query(
        `INSERT INTO users (barbershop_id, name, email, password_hash, role)
         VALUES (?, ?, ?, ?, ?)`,
        [DEMO_SHOP_ID, demo.name, demo.email, passwordHash, demo.role]
      );
      userId = result.insertId;
      console.log(`Creado: ${demo.email} (${demo.role})`);
    }

    if (demo.role === 'barber') {
      const barber = await queryOne('SELECT id FROM barbers WHERE user_id = ?', [userId]);
      if (!barber) {
        await query(
          `INSERT INTO barbers (barbershop_id, user_id, name, commission_percent)
           VALUES (?, ?, ?, ?)`,
          [DEMO_SHOP_ID, userId, demo.name, 50]
        );
        console.log('Ficha de barbero creada (50% de comisión)');
      }
    }
  }
};

run()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(closePool);