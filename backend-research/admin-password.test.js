const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { test } = require('node:test');
const express = require('express');
const { registerAdminWorkflow } = require('./admin-workflow');
const { hashPassword, verifyPassword } = require('./password-utils');

const CURRENT_PASSWORD = 'CurrentPass1!';
const NEW_PASSWORD = 'NewSecurePass2!';
const TOKEN = 'test-password-change-session';
const TOKEN_HASH = createHash('sha256').update(TOKEN).digest('hex');

async function createHarness(role) {
  let storedHash = hashPassword(CURRENT_PASSWORD);
  let committed = false;
  let rolledBack = false;
  let sessionRevocation = null;
  let connectionCount = 0;
  const connection = {
    async beginTransaction() {},
    async query(sql, values) {
      if (sql.includes('SELECT password_hash FROM users')) {
        return [[{ password_hash: storedHash }]];
      }
      if (sql.startsWith('UPDATE users SET password_hash')) {
        storedHash = values[0];
        return [{ affectedRows: 1 }];
      }
      if (sql.startsWith('DELETE FROM auth_sessions')) {
        sessionRevocation = values;
        return [{ affectedRows: 2 }];
      }
      throw new Error(`Unexpected SQL in password change test: ${sql}`);
    },
    async commit() {
      committed = true;
    },
    async rollback() {
      rolledBack = true;
    },
    release() {},
  };
  const pool = {
    async query(sql) {
      assert.match(sql, /FROM auth_sessions s/);
      return [[{
        id: 41,
        name: 'Test User',
        email: 'test@example.com',
        role,
      }]];
    },
    async getConnection() {
      connectionCount += 1;
      return connection;
    },
  };
  const app = express();
  app.use(express.json());
  registerAdminWorkflow(app, pool);
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();

  return {
    request: (body) => fetch(`http://127.0.0.1:${port}/auth/change-password`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }),
    close: () => new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    }),
    get storedHash() { return storedHash; },
    get committed() { return committed; },
    get rolledBack() { return rolledBack; },
    get sessionRevocation() { return sessionRevocation; },
    get connectionCount() { return connectionCount; },
  };
}

test('Admin and Operator can change their password and retain only the current session', async (t) => {
  for (const role of ['admin', 'operator']) {
    await t.test(role, async (subtest) => {
      const harness = await createHarness(role);
      subtest.after(harness.close);
      const response = await harness.request({
        currentPassword: CURRENT_PASSWORD,
        newPassword: NEW_PASSWORD,
      });

      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { ok: true });
      assert.equal(verifyPassword(NEW_PASSWORD, harness.storedHash), true);
      assert.equal(verifyPassword(CURRENT_PASSWORD, harness.storedHash), false);
      assert.equal(harness.committed, true);
      assert.deepEqual(harness.sessionRevocation, [41, TOKEN_HASH]);
    });
  }
});

test('rejects an incorrect current password without updating the account', async (t) => {
  const harness = await createHarness('admin');
  t.after(harness.close);
  const originalHash = harness.storedHash;
  const response = await harness.request({
    currentPassword: 'WrongCurrent1!',
    newPassword: NEW_PASSWORD,
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'Current password is incorrect.' });
  assert.equal(harness.storedHash, originalHash);
  assert.equal(harness.rolledBack, true);
  assert.equal(harness.sessionRevocation, null);
});

test('rejects a weak new password before opening a database transaction', async (t) => {
  const harness = await createHarness('operator');
  t.after(harness.close);
  const response = await harness.request({
    currentPassword: CURRENT_PASSWORD,
    newPassword: 'weakpass',
  });

  assert.equal(response.status, 400);
  assert.equal(harness.connectionCount, 0);
});
