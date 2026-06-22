import crypto from 'node:crypto';

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const defaultTokenSecret = 'lowerflow-local-secret';

function getTokenSecret() {
  return process.env.TOKEN_SECRET || defaultTokenSecret;
}

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decode(value) {
  return JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
}

function sign(payload) {
  return crypto
    .createHmac('sha256', getTokenSecret())
    .update(payload)
    .digest('base64url');
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.pbkdf2Sync(password, salt, 120000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, savedHash) {
  const [salt, originalHash] = savedHash.split(':');

  if (!salt || !originalHash) {
    return false;
  }

  const hash = hashPassword(password, salt).split(':')[1];
  const hashBuffer = Buffer.from(hash);
  const originalHashBuffer = Buffer.from(originalHash);

  if (hashBuffer.length !== originalHashBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(hashBuffer, originalHashBuffer);
}

export function createToken(user) {
  const payload = encode({
    userId: user.id,
    email: user.email,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  });

  return `${payload}.${sign(payload)}`;
}

export function verifyToken(token) {
  if (!token || !token.includes('.')) {
    return null;
  }

  const [payload, signature] = token.split('.');
  const expectedSignature = sign(payload);

  if (Buffer.byteLength(signature) !== Buffer.byteLength(expectedSignature)) {
    return null;
  }

  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
    return null;
  }

  try {
    const data = decode(payload);
    return data.expiresAt > Date.now() ? data : null;
  } catch {
    return null;
  }
}
