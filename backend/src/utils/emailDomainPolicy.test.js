const test = require('node:test');
const assert = require('node:assert/strict');
const {
  BLOCKED_EMAIL_MESSAGE,
  assertAllowedAccountEmail,
  isBlockedEmailDomain,
} = require('./emailDomainPolicy');
const { accountEmailField } = require('../validators/common.validator');
const { loginSchema } = require('../validators/auth.validator');

test('blocks explicit, listed, and nested disposable email domains', () => {
  assert.equal(isBlockedEmailDomain('person@guerrilla.com'), true);
  assert.equal(isBlockedEmailDomain('person@guerrillamail.com'), true);
  assert.equal(isBlockedEmailDomain('person@sub.guerrillamail.com'), true);
  assert.equal(isBlockedEmailDomain('person@notguerrillamail.com'), false);
});

test('blocks explicitly named domains and allows a regular provider', () => {
  assert.equal(isBlockedEmailDomain('person@malo.com'), true);
  assert.equal(isBlockedEmailDomain('person@gmail.com'), false);
});

test('returns the explicit block message for account email validation', () => {
  const parsed = accountEmailField.safeParse('person@guerrillamail.com');
  assert.equal(parsed.success, false);
  assert.equal(parsed.error.issues[0].message, BLOCKED_EMAIL_MESSAGE);
  assert.throws(
    () => assertAllowedAccountEmail('person@guerrillamail.com'),
    (error) => error.statusCode === 400 && error.message === BLOCKED_EMAIL_MESSAGE
  );
});

test('allows blocked domains through login syntax validation so the service returns the block message', () => {
  const parsed = loginSchema.safeParse({
    email: 'person@guerrillamail.com',
    password: 'valid-password',
  });
  assert.equal(parsed.success, true);
  assert.throws(
    () => assertAllowedAccountEmail(parsed.data.email),
    (error) => error.statusCode === 400 && error.message === BLOCKED_EMAIL_MESSAGE
  );
});
