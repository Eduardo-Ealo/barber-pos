const readline = require('readline');
const { closePool, query, queryOne } = require('../config/db');
const { hashPassword } = require('../utils/password');
const { accountEmailField, passwordField } = require('../validators/common.validator');

const ask = (rl, label) =>
  new Promise((resolve) => {
    rl.question(label, resolve);
  });

const askHidden = (label) =>
  new Promise((resolve, reject) => {
    if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
      reject(new Error('Ejecuta este comando desde una terminal interactiva para ocultar la contraseña.'));
      return;
    }

    process.stdout.write(label);
    process.stdin.setEncoding('utf8');
    process.stdin.setRawMode(true);
    process.stdin.resume();
    let value = '';
    const onData = (key) => {
      if (key === '\u0003') {
        process.stdin.removeListener('data', onData);
        process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdout.write('\n');
        reject(new Error('Operación cancelada.'));
        return;
      }
      if (key === '\r' || key === '\n') {
        process.stdin.removeListener('data', onData);
        process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdout.write('\n');
        resolve(value);
        return;
      }
      if (key === '\u0008' || key === '\u007f') {
        value = value.slice(0, -1);
        return;
      }
      value += key;
    };
    process.stdin.on('data', onData);
  });

const main = async () => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const name = (await ask(rl, 'Nombre del Superadmin: ')).trim();
    const email = accountEmailField.parse(await ask(rl, 'Correo: '));
    rl.close();
    const password = passwordField.parse(await askHidden('Contraseña (mínimo 8 caracteres): '));
    const confirmation = await askHidden('Confirma la contraseña: ');
    if (password !== confirmation) throw new Error('Las contraseñas no coinciden.');
    if (name.length < 2 || name.length > 120) throw new Error('El nombre debe tener entre 2 y 120 caracteres.');

    const existing = await queryOne('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (existing) throw new Error('Ese correo ya está registrado.');

    const passwordHash = await hashPassword(password);
    await query(
      `INSERT INTO users (barbershop_id, name, email, password_hash, role)
       VALUES (NULL, ?, ?, ?, 'superadmin')`,
      [name, email, passwordHash]
    );
    console.log('Cuenta Superadmin creada. Guarda las credenciales de forma segura.');
  } finally {
    rl.close();
    await closePool();
  }
};

main().catch((error) => {
  console.error(`No se pudo crear el Superadmin: ${error.message}`);
  process.exitCode = 1;
});
