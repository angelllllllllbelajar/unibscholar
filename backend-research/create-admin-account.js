const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');
const { hashPassword } = require('./password-utils');
const pool = require('./db');

const isEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

async function updateAccount(prompt) {
  const currentEmail = (await prompt.question('Existing account email: ')).trim().toLowerCase();
  const name = (await prompt.question('New name: ')).trim();
  const email = (await prompt.question('New email: ')).trim().toLowerCase();
  const role = (await prompt.question('New role (admin/operator): ')).trim().toLowerCase();
  const password = await prompt.question('New password (minimum 12 characters): ');

  if (!isEmail(currentEmail) || !name || !isEmail(email)) {
    throw new Error('Existing email, name, and new email are required and must be valid.');
  }
  if (!['admin', 'operator'].includes(role)) {
    throw new Error('Role must be admin or operator.');
  }
  if (password.length < 12) {
    throw new Error('Password must contain at least 12 characters.');
  }

  const passwordHash = hashPassword(password);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT id FROM users
       WHERE email = ? AND role IN ('admin', 'operator')
       LIMIT 1 FOR UPDATE`,
      [currentEmail]
    );
    if (!rows[0]) throw new Error('No Admin or Operator account exists with that email.');

    const userId = rows[0].id;
    const [emailOwners] = await connection.query(
      'SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1',
      [email, userId]
    );
    if (emailOwners.length > 0) throw new Error('The new email is already used by another account.');

    await connection.query(
      `UPDATE users
       SET name = ?, email = ?, password_hash = ?, role = ?, status = 'active'
       WHERE id = ?`,
      [name, email, passwordHash, role, userId]
    );
    await connection.query('DELETE FROM auth_sessions WHERE user_id = ?', [userId]);
    await connection.commit();
    console.log(`Updated account ${currentEmail} to ${email} (${role}). Existing sessions were signed out.`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function disableAccount(prompt) {
  const email = (await prompt.question('Account email to disable: ')).trim().toLowerCase();
  if (!isEmail(email)) throw new Error('A valid account email is required.');

  const confirmation = await prompt.question(
    `Type DISABLE to deactivate ${email} and revoke its sessions: `
  );
  if (confirmation !== 'DISABLE') throw new Error('Account deactivation was cancelled.');

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT id FROM users
       WHERE email = ? AND role IN ('admin', 'operator')
       LIMIT 1 FOR UPDATE`,
      [email]
    );
    if (!rows[0]) throw new Error('No Admin or Operator account exists with that email.');

    await connection.query(
      "UPDATE users SET status = 'inactive' WHERE id = ?",
      [rows[0].id]
    );
    await connection.query('DELETE FROM auth_sessions WHERE user_id = ?', [rows[0].id]);
    await connection.commit();
    console.log(`Disabled account ${email}. Its approval history has been preserved.`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function createAccount(prompt) {
  const name = (await prompt.question('Name: ')).trim();
  const email = (await prompt.question('Email: ')).trim().toLowerCase();
  const role = (await prompt.question('Role (admin/operator): ')).trim().toLowerCase();
  const password = await prompt.question('Password (minimum 12 characters): ');

  if (!name || !isEmail(email)) {
    throw new Error('Name and a valid email address are required.');
  }
  if (!['admin', 'operator'].includes(role)) {
    throw new Error('Role must be admin or operator.');
  }
  if (password.length < 12) {
    throw new Error('Password must contain at least 12 characters.');
  }

  const passwordHash = hashPassword(password);
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role, status)
     VALUES (?, ?, ?, ?, 'active')`,
    [name, email, passwordHash, role]
  );
  console.log(`Created ${role} account for ${email}.`);
  console.log(`Username: ${email.split('@')[0]} (full email can also be used)`);
}

async function main() {
  const prompt = readline.createInterface({ input: stdin, output: stdout });
  try {
    const action = (await prompt.question('Action (create/update/disable): ')).trim().toLowerCase();
    if (action === 'create') {
      await createAccount(prompt);
    } else if (action === 'update') {
      await updateAccount(prompt);
    } else if (action === 'disable') {
      await disableAccount(prompt);
    } else {
      throw new Error('Action must be create, update, or disable.');
    }
  } finally {
    prompt.close();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Account operation failed: ${error.message}`);
  process.exitCode = 1;
});
