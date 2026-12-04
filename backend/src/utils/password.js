const bcrypt = require('bcryptjs');

const BCRYPT_ROUNDS = 12;
const hashPassword = (plain) => bcrypt.hash(plain, BCRYPT_ROUNDS);
const comparePassword = (plain, hash) => bcrypt.compare(plain, hash);
const FAKE_HASH = bcrypt.hashSync('contraseña-inexistente-1', BCRYPT_ROUNDS);

module.exports = { hashPassword, comparePassword, FAKE_HASH };