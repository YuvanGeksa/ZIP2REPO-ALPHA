import crypto from 'node:crypto';

const key = () => {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET harus berisi minimal 32 karakter.');
  return crypto.createHash('sha256').update(secret).digest();
};

export function seal(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
}

export function open(value) {
  try {
    if (typeof value !== 'string' || value.length > 8192) return null;
    const buffer = Buffer.from(value, 'base64url');
    if (buffer.length < 29) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), buffer.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(buffer.subarray(12, 28));
    const session = JSON.parse(Buffer.concat([decipher.update(buffer.subarray(28)), decipher.final()]));
    return Number.isFinite(session.exp) && session.exp > Date.now() ? session : null;
  } catch {
    return null;
  }
}

export function cookies(request) {
  const result = {};
  for (const item of String(request.headers.cookie || '').split(';')) {
    const separator = item.indexOf('=');
    if (separator < 1) continue;
    const name = item.slice(0, separator).trim();
    const value = item.slice(separator + 1).trim();
    result[name] = value;
  }
  return result;
}

export function cookie(name, value, age) {
  const secure = String(process.env.APP_URL || '').startsWith('https://') ? '; Secure' : '';
  return `${name}=${value}; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=${age}`;
}
