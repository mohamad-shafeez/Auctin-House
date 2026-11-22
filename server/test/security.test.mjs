import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret-with-at-least-32-characters';
process.env.CORS_ORIGINS = 'https://app.example.test,http://localhost:5173';

const {
  signAccessToken,
  verifyAccessToken,
  requireRole,
  getAllowedOrigins,
  corsOrigin,
} = await import('../utils/auth.js');

const user = {
  _id: '507f1f77bcf86cd799439011',
  uid: 'firebase-uid-1',
  role: 'admin',
};

test('backend access tokens round-trip and carry the server-side role', () => {
  const token = signAccessToken(user);
  const payload = verifyAccessToken(token);
  assert.equal(payload.sub, user._id);
  assert.equal(payload.uid, user.uid);
  assert.equal(payload.role, 'admin');
  assert.equal(payload.iss, 'auction-house');
});

test('tampered access tokens are rejected', () => {
  const token = signAccessToken(user);
  assert.throws(() => verifyAccessToken(`${token}x`));
});

test('requireRole accepts an allowed role and rejects a normal user', () => {
  const allowedReq = { user: { role: 'admin' } };
  let nextCalled = false;
  requireRole('admin')(allowedReq, {}, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);

  const deniedReq = { user: { role: 'user' } };
  let statusCode;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  };
  requireRole('admin')(deniedReq, res, () => {
    throw new Error('next should not be called for a denied role');
  });
  assert.equal(statusCode, 403);
});

test('CORS allowlist does not reflect arbitrary origins', () => {
  assert.deepEqual(getAllowedOrigins(), [
    'https://app.example.test',
    'http://localhost:5173',
  ]);

  let allowed;
  corsOrigin('https://evil.example', (error, result) => {
    assert.equal(error, null);
    allowed = result;
  });
  assert.equal(allowed, false);

  corsOrigin('https://app.example.test', (error, result) => {
    assert.equal(error, null);
    allowed = result;
  });
  assert.equal(allowed, true);
});
