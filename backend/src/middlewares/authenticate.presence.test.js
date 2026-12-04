const test = require('node:test');
const assert = require('node:assert/strict');

let authRow;
let operationalAccess = false;

const setStub = (relativePath, exports) => {
  const resolvedPath = require.resolve(relativePath);
  require.cache[resolvedPath] = {
    id: resolvedPath,
    filename: resolvedPath,
    loaded: true,
    exports,
  };
};

class TestAppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }

  static unauthorized(message) {
    return new TestAppError(message, 401);
  }

  static forbidden() {
    return new TestAppError('Forbidden', 403);
  }
}

setStub('../utils/AppError', TestAppError);
setStub('../utils/token', { verifyToken: () => ({ sub: '17', tv: 0 }) });
setStub('../models/user.model', {
  findAuthContextById: async () => authRow,
  toAuthUser: (row) => ({
    id: row.id,
    role: row.role,
    barbershopId: row.barbershop_id,
  }),
});
setStub('../models/subscription.model', {
  hasOperationalAccess: async () => operationalAccess,
});

const authenticate = require('./authenticate');

const invoke = async ({ role, path, method = 'POST' }) => {
  authRow = {
    id: 17,
    role,
    barbershop_id: role === 'superadmin' ? null : 8,
    is_active: 1,
    shop_active: 1,
    token_version: 0,
  };
  let nextError;
  await authenticate(
    {
      headers: { authorization: 'Bearer test-token' },
      originalUrl: path,
      method,
    },
    {},
    (error) => {
      nextError = error;
    }
  );
  return nextError;
};

test('superadmin is allowed to send its authenticated presence heartbeat', async () => {
  assert.equal(
    await invoke({ role: 'superadmin', path: '/api/v1/auth/presence/heartbeat' }),
    undefined
  );
});

test('regular users can heartbeat while their shop subscription is not operational', async () => {
  operationalAccess = false;
  assert.equal(
    await invoke({ role: 'admin', path: '/api/v1/auth/presence/heartbeat' }),
    undefined
  );

  const error = await invoke({ role: 'admin', path: '/api/v1/sales' });
  assert.equal(error.statusCode, 402);
});

test('superadmin cannot use the heartbeat exception for other API routes', async () => {
  const error = await invoke({ role: 'superadmin', path: '/api/v1/users' });
  assert.equal(error.statusCode, 403);
});
