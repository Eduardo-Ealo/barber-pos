const fs = require('fs');
const path = require('path');
const { domainToASCII } = require('url');
const AppError = require('./AppError');

const sourceBlocklist = fs.readFileSync(
  path.join(__dirname, '..', 'data', 'disposable_email_blocklist.conf'),
  'utf8'
);

const BLOCKED_EMAIL_DOMAINS = new Set(
  sourceBlocklist
    .split(/\r?\n/)
    .map((domain) => domain.trim().toLowerCase())
    .filter(Boolean)
);

BLOCKED_EMAIL_DOMAINS.add('guerrilla.com');
BLOCKED_EMAIL_DOMAINS.add('malo.com');

const BLOCKED_EMAIL_MESSAGE =
  'El dominio de este correo está bloqueado y no se permiten cuentas con él.';

const isBlockedEmailDomain = (email) => {
  const separator = String(email ?? '').lastIndexOf('@');
  if (separator < 0) return false;

  const domain = domainToASCII(String(email).slice(separator + 1).trim().toLowerCase());
  if (!domain) return false;

  let candidate = domain;
  while (candidate.includes('.')) {
    if (BLOCKED_EMAIL_DOMAINS.has(candidate)) return true;
    candidate = candidate.slice(candidate.indexOf('.') + 1);
  }
  return false;
};

const assertAllowedAccountEmail = (email) => {
  if (isBlockedEmailDomain(email)) {
    throw AppError.badRequest(BLOCKED_EMAIL_MESSAGE);
  }
};

module.exports = {
  BLOCKED_EMAIL_MESSAGE,
  isBlockedEmailDomain,
  assertAllowedAccountEmail,
};
