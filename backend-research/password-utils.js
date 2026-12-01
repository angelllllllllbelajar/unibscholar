const { randomBytes, scryptSync, timingSafeEqual } = require('node:crypto');

function isValidPasswordHash(value) {
  const [scheme, salt, hash, extra] = String(value ?? '').split('$');
  return scheme === 'scrypt' &&
    /^[0-9a-f]{32}$/i.test(salt ?? '') &&
    /^[0-9a-f]{128}$/i.test(hash ?? '') &&
    extra === undefined;
}

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || !isValidPasswordHash(storedHash)) return false;
  const [, salt, hash] = storedHash.split('$');
  const expected = Buffer.from(hash, 'hex');
  const actual = scryptSync(password, salt, expected.length);
  return timingSafeEqual(actual, expected);
}

module.exports = {
  hashPassword,
  isValidPasswordHash,
  verifyPassword,
};
