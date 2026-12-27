import crypto from 'node:crypto';
import { seal, cookies, cookie } from './_session.js';

const STATE_TTL_MS = 10 * 60 * 1000;
const STATE_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/;

function stateKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET harus berisi minimal 32 karakter.');
  }
  return secret;
}

function createState() {
  const payload = {
    v: 1,
    nonce: crypto.randomBytes(32).toString('base64url'),
    issuedAt: Date.now()
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', stateKey()).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyState(value) {
  if (typeof value !== 'string' || value.length > 512 || !STATE_PATTERN.test(value)) return false;
  const separator = value.lastIndexOf('.');
  const encoded = value.slice(0, separator);
  const supplied = Buffer.from(value.slice(separator + 1));
  const expected = Buffer.from(crypto.createHmac('sha256', stateKey()).update(encoded).digest('base64url'));
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) return false;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    const age = Date.now() - payload.issuedAt;
    return payload.v === 1 &&
      typeof payload.nonce === 'string' && /^[A-Za-z0-9_-]{43}$/.test(payload.nonce) &&
      Number.isFinite(payload.issuedAt) && age >= -30_000 && age <= STATE_TTL_MS;
  } catch {
    return false;
  }
}

const CALLBACK_HTML = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta name="robots" content="noindex,nofollow">
  <title>Menghubungkan GitHub — ZIP2REPO</title>
  <style>
    :root{color-scheme:light dark;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#101814;color:#eafbf4}
    main{width:min(100%,420px);padding:28px;border:1px solid #294138;border-radius:20px;background:#17251e;text-align:center}
    h1{margin:0 0 12px;font-size:22px}p{margin:0;color:#b9cec3;line-height:1.6}a{display:inline-block;margin-top:20px;color:#9de6bf}
    .loader{width:28px;height:28px;margin:0 auto 18px;border:3px solid #385447;border-top-color:#83d9a8;border-radius:50%;animation:spin .8s linear infinite}
    @keyframes spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.loader{animation:none}}
  </style>
  <script src="/oauth-callback.js" defer></script>
</head>
<body>
  <main>
    <div class="loader" aria-hidden="true"></div>
    <h1>ZIP2REPO</h1>
    <p id="oauth-message" role="status" aria-live="polite">Memverifikasi koneksi GitHub…</p>
    <a id="oauth-home" href="/" hidden>Kembali ke ZIP2REPO</a>
  </main>
</body>
</html>`;

function callbackPage(res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'");
  return res.status(200).send(CALLBACK_HTML);
}

async function exchangeCode({ code, appUrl, clientId, clientSecret }) {
  const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'ZIP2REPO'
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: `${appUrl}/api/auth`
    })
  });
  const tokenData = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !tokenData.access_token) {
    const error = tokenData.error_description || tokenData.error || 'Login GitHub gagal. Silakan coba lagi.';
    const failure = new Error(error);
    failure.status = 401;
    throw failure;
  }

  const allowlist = process.env.ALLOWED_LOGIN?.trim();
  if (allowlist) {
    const profileResponse = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'ZIP2REPO'
      }
    });
    const profile = await profileResponse.json().catch(() => ({}));
    if (!profileResponse.ok || profile.login?.toLowerCase() !== allowlist.toLowerCase()) {
      const failure = new Error('Akun GitHub ini tidak diizinkan menggunakan ZIP2REPO.');
      failure.status = 403;
      throw failure;
    }
  }

  return tokenData.access_token;
}

export default async function handler(req, res) {
  const { action, code, state, error: oauthError } = req.query || {};
  const { GITHUB_CLIENT_ID: clientId, GITHUB_CLIENT_SECRET: clientSecret, APP_URL: appUrl } = process.env;
  const fail = (status, message) => res.status(status).json({ error: message });

  try {
    if (action === 'logout') {
      if (req.method !== 'POST' || !appUrl || req.headers.origin !== appUrl) {
        return res.status(403).json({ error: 'Origin ditolak.' });
      }
      res.setHeader('Set-Cookie', cookie('s', '', 0));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ ok: true });
    }

    if (!clientId || !clientSecret || !appUrl) {
      return fail(500, 'GitHub OAuth belum dikonfigurasi. Periksa environment variables Vercel.');
    }

    if (action === 'login') {
      if (req.method !== 'GET') return res.status(405).end();
      const stateToken = createState();
      const params = new URLSearchParams({
        client_id: clientId,
        state: stateToken,
        scope: 'repo',
        redirect_uri: `${appUrl}/api/auth`
      });
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      return res.status(200).json({
        authorizationUrl: `https://github.com/login/oauth/authorize?${params}`,
        state: stateToken
      });
    }

    if (action === 'callback') {
      if (req.method !== 'POST') return res.status(405).json({ error: 'Metode callback tidak didukung.' });
      if (req.headers.origin !== appUrl) return fail(403, 'Origin callback ditolak. Mulai ulang koneksi GitHub.');

      const body = req.body || {};
      const callbackCode = body.code;
      const callbackState = body.state;
      const browserState = body.browserState;
      if (typeof callbackCode !== 'string' || !callbackCode || callbackCode.length > 2048 ||
          !sameState(callbackState, browserState) || !verifyState(callbackState)) {
        return fail(400, 'Verifikasi OAuth gagal atau kedaluwarsa. Kembali ke ZIP2REPO dan hubungkan lagi.');
      }

      const accessToken = await exchangeCode({ code: callbackCode, appUrl, clientId, clientSecret });
      const session = seal({ t: accessToken, exp: Date.now() + 8 * 60 * 60 * 1000 });
      res.setHeader('Set-Cookie', cookie('s', session, 8 * 60 * 60));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ ok: true });
    }

    if (req.method !== 'GET') return res.status(405).end();
    if (oauthError) return callbackPage(res);
    if (!code || !state) return res.status(400).send('Callback GitHub tidak lengkap. Kembali ke ZIP2REPO dan hubungkan lagi.');
    return callbackPage(res);
  } catch (error) {
    if (error?.status) return fail(error.status, error.message);
    console.error('[ZIP2REPO OAuth]', error?.message || error);
    return fail(500, error?.message || 'Autentikasi GitHub gagal. Periksa konfigurasi OAuth dan coba lagi.');
  }
}

function sameState(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
