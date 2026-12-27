import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const MB = 1024 * 1024;
process.env.SESSION_SECRET = 'test-session-secret-that-is-at-least-32-chars';
process.env.APP_URL = 'https://zip2repo.test';
process.env.GITHUB_CLIENT_ID = 'test-github-client-id';
process.env.GITHUB_CLIENT_SECRET = 'test-github-client-secret';

const { seal, open, cookie } = await import('./api/_session.js');
const validSession = { t: 'github-test-token', exp: Date.now() + 60_000 };
const sealed = seal(validSession);
assert.deepEqual(open(sealed), validSession, 'AES-GCM session round-trip');
assert.equal(open(`${sealed.slice(0, -2)}xx`), null, 'tampered session must be rejected');
assert.equal(open(seal({ t: 'expired', exp: Date.now() - 1 })), null, 'expired session must be rejected');
assert.match(cookie('s', 'value', 30), /HttpOnly/);
assert.match(cookie('s', 'value', 30), /Secure/);
assert.match(cookie('s', 'value', 30), /SameSite=Lax/);
console.log('Session encryption and cookie tests: OK');

// OAuth flow: state is bound to the initiating tab and signed by the server,
// so the external GitHub redirect no longer depends on a round-trip state cookie.
const { default: auth } = await import('./api/auth.js');
function authResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
    send(value) { this.body = value; return this; },
    end() { this.ended = true; return this; }
  };
}
const loginResponse = authResponse();
await auth({ method: 'GET', query: { action: 'login' }, headers: {} }, loginResponse);
assert.equal(loginResponse.statusCode, 200, 'OAuth login endpoint should return its authorization URL');
assert.ok(loginResponse.body.authorizationUrl.startsWith('https://github.com/login/oauth/authorize?'));
const authorizationUrl = new URL(loginResponse.body.authorizationUrl);
assert.equal(authorizationUrl.searchParams.get('redirect_uri'), `${process.env.APP_URL}/api/auth`);
const oauthState = loginResponse.body.state;
assert.equal(authorizationUrl.searchParams.get('state'), oauthState);
assert.ok(!loginResponse.headers['Set-Cookie'], 'OAuth state must not rely on a cross-site cookie');

const bridgeResponse = authResponse();
await auth({ method: 'GET', query: { code: 'oauth-code', state: oauthState }, headers: {} }, bridgeResponse);
assert.equal(bridgeResponse.statusCode, 200, 'OAuth callback should serve the same-origin verification bridge');
assert.match(bridgeResponse.body, /oauth-callback\.js/);
assert.match(bridgeResponse.headers['Content-Security-Policy'], /connect-src 'self'/, 'callback bridge must allow its same-origin verification POST');

let exchangeCalls = 0;
globalThis.fetch = async (url, options = {}) => {
  assert.equal(url, 'https://github.com/login/oauth/access_token');
  assert.equal(options.method, 'POST');
  const payload = JSON.parse(options.body);
  assert.equal(payload.code, 'oauth-code');
  assert.equal(payload.redirect_uri, `${process.env.APP_URL}/api/auth`);
  exchangeCalls++;
  return { ok: true, json: async () => ({ access_token: 'oauth-test-access-token' }) };
};
const mismatchResponse = authResponse();
await auth({
  method: 'POST', query: { action: 'callback' }, headers: { origin: process.env.APP_URL },
  body: { code: 'oauth-code', state: oauthState, browserState: `${oauthState}x` }
}, mismatchResponse);
assert.equal(mismatchResponse.statusCode, 400, 'OAuth callback must reject a state not stored by the initiating tab');
assert.equal(exchangeCalls, 0, 'invalid browser state must be rejected before token exchange');

const badSignature = `${oauthState.slice(0, -1)}${oauthState.endsWith('A') ? 'B' : 'A'}`;
const tamperedResponse = authResponse();
await auth({
  method: 'POST', query: { action: 'callback' }, headers: { origin: process.env.APP_URL },
  body: { code: 'oauth-code', state: badSignature, browserState: badSignature }
}, tamperedResponse);
assert.equal(tamperedResponse.statusCode, 400, 'OAuth callback must reject a tampered signed state');
assert.equal(exchangeCalls, 0);

const originResponse = authResponse();
await auth({
  method: 'POST', query: { action: 'callback' }, headers: { origin: 'https://attacker.example' },
  body: { code: 'oauth-code', state: oauthState, browserState: oauthState }
}, originResponse);
assert.equal(originResponse.statusCode, 403, 'OAuth token exchange must be same-origin only');
assert.equal(exchangeCalls, 0);

const completedResponse = authResponse();
await auth({
  method: 'POST', query: { action: 'callback' }, headers: { origin: process.env.APP_URL },
  body: { code: 'oauth-code', state: oauthState, browserState: oauthState }
}, completedResponse);
assert.equal(completedResponse.statusCode, 200, 'valid OAuth callback should create a session');
assert.deepEqual(completedResponse.body, { ok: true });
assert.match(completedResponse.headers['Set-Cookie'], /^s=/, 'OAuth callback should set the encrypted session cookie');
assert.equal(exchangeCalls, 1);
console.log('GitHub OAuth state, callback bridge, origin and session tests: OK');

const { default: github } = await import('./api/github.js');
let githubHead = 'h1';
let blobSequence = 0;
const githubCalls = [];
const jsonResponse = (data, status = 200, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data,
  headers: { get: key => headers[key.toLowerCase()] || null }
});
globalThis.fetch = async (url, options = {}) => {
  const target = new URL(url);
  const pathname = target.pathname;
  const method = options.method || 'GET';
  githubCalls.push({ pathname, method, body: options.body ? JSON.parse(options.body) : null });

  if (pathname.endsWith('/user')) return jsonResponse({ login: 'tester' });
  if (pathname.endsWith('/git/ref/heads/main') || pathname.endsWith('/git/refs/heads/main')) {
    if (method === 'PATCH') {
      const body = JSON.parse(options.body);
      assert.equal(body.force, false, 'branch update must never force push');
      githubHead = body.sha;
      return jsonResponse({ ref: 'refs/heads/main' });
    }
    return jsonResponse({ object: { sha: githubHead } });
  }
  if (pathname.endsWith('/git/commits/h1')) return jsonResponse({ sha: 'h1', tree: { sha: 'tree-base' }, parents: [] });
  if (pathname.endsWith('/git/commits/c1')) return jsonResponse({ sha: 'c1', tree: { sha: 'tree-new' }, parents: [{ sha: 'h1' }] });
  if (pathname.endsWith('/git/trees/tree-base')) return jsonResponse({
    truncated: false,
    tree: [
      { path: 'conflict.txt', type: 'blob', mode: '100644' },
      { path: 'docs', type: 'tree', mode: '040000' },
      { path: 'docs/readme.md', type: 'blob', mode: '100644' }
    ]
  });
  if (pathname.endsWith('/git/blobs') && method === 'POST') {
    blobSequence++;
    return jsonResponse({ sha: blobSequence.toString(16).padStart(40, '0') });
  }
  if (pathname.endsWith('/git/trees') && method === 'POST') return jsonResponse({ sha: 'tree-new' });
  if (pathname.endsWith('/git/commits') && method === 'POST') return jsonResponse({ sha: 'c1', html_url: 'https://github.com/owner/repo/commit/c1' });
  return jsonResponse({ message: `Unexpected mock route ${method} ${pathname}` }, 404);
};

const sessionCookie = `s=${seal(validSession)}`;
async function callGithub({ op, method = 'POST', body = {}, query = {}, origin = process.env.APP_URL, cookieValue = sessionCookie } = {}) {
  let status = 200;
  let output;
  const headers = { origin, 'content-type': 'application/json', cookie: cookieValue };
  await github({ method, query: { op, ...query }, headers, body }, {
    status(code) { status = code; return this; },
    json(data) { output = data; return this; }
  });
  return { status, output };
}

const me = await callGithub({ op: 'me', method: 'GET' });
assert.equal(me.status, 200);
assert.deepEqual(me.output, { login: 'tester' }, 'token must not be returned to client');
assert.equal((await callGithub({ op: 'inspect', origin: 'https://evil.test' })).status, 403, 'POST origin must be checked');
assert.equal((await callGithub({ op: 'inspect', cookieValue: '' })).status, 401, 'session must be required');

const inspect = await callGithub({
  op: 'inspect',
  body: { repo: 'owner/repo', branch: 'main', paths: ['conflict.txt', 'new/nested.txt'] }
});
assert.equal(inspect.status, 200);
assert.deepEqual(inspect.output.conflicts, ['conflict.txt']);
assert.deepEqual(inspect.output.fatal, []);
assert.equal((await callGithub({ op: 'inspect', body: { repo: 'owner/repo', branch: 'main', paths: ['../escape.txt'] } })).status, 400);
assert.equal((await callGithub({ op: 'inspect', body: { repo: 'owner/repo', branch: 'main', paths: ['conflict.txt/child'] } })).output.fatal[0], 'conflict.txt/child');

const blob = await callGithub({ op: 'blobs', body: {
  repo: 'owner/repo',
  files: [
    { path: 'assets/logo.png', content: Buffer.from([0, 1, 2, 255]).toString('base64') },
    { path: 'conflict.txt', content: Buffer.from('conflict content').toString('base64') },
    { path: 'new/nested.txt', content: Buffer.from('new content').toString('base64') }
  ]
} });
assert.equal(blob.status, 200);
assert.equal(blob.output.blobs.length, 3);
assert.match(blob.output.blobs[0].sha, /^[a-f0-9]{40}$/);
assert.ok(blob.output.blobs[0].receipt, 'each uploaded blob must include a signed server receipt');
const byPath = Object.fromEntries(blob.output.blobs.map(item => [item.path, item]));
assert.equal((await callGithub({ op: 'blobs', body: { repo: 'owner/repo', files: [{ path: '../bad', content: 'YQ==' }] } })).status, 400);
assert.equal((await callGithub({ op: 'blobs', body: { repo: 'owner/repo', files: [{ path: 'too-large.bin', content: Buffer.alloc(3 * MB + 1).toString('base64') }] } })).status, 413);
assert.equal((await callGithub({ op: 'blobs', body: { repo: 'owner/repo', files: Array.from({ length: 31 }, (_, index) => ({ path: `f${index}.txt`, content: 'YQ==' })) } })).status, 400);

const conflictWithoutConsent = await callGithub({ op: 'publish', body: {
  repo: 'owner/repo', branch: 'main', head: 'h1', overwrite: false,
  message: 'test commit', files: [byPath['conflict.txt']]
} });
assert.equal(conflictWithoutConsent.status, 409, 'conflict must require overwrite consent after receipt validation');
const stale = await callGithub({ op: 'publish', body: {
  repo: 'owner/repo', branch: 'main', head: 'old-head', overwrite: true,
  message: 'test commit', files: [byPath['conflict.txt']]
} });
assert.equal(stale.status, 409, 'stale branch must require reinspection');
assert.equal((await callGithub({ op: 'publish', body: {
  repo: 'owner/other', branch: 'main', head: 'h1', overwrite: true,
  message: 'test commit', files: [byPath['new/nested.txt']]
} })).status, 403, 'upload receipt must be bound to repository');
const tampered = { ...byPath['new/nested.txt'], receipt: `${byPath['new/nested.txt'].receipt.slice(0, -1)}x` };
assert.equal((await callGithub({ op: 'publish', body: {
  repo: 'owner/repo', branch: 'main', head: 'h1', overwrite: false,
  message: 'test commit', files: [tampered]
} })).status, 403, 'tampered upload receipt must be rejected');
const missingProof = { path: 'new/nested.txt', sha: byPath['new/nested.txt'].sha };
assert.equal((await callGithub({ op: 'publish', body: {
  repo: 'owner/repo', branch: 'main', head: 'h1', overwrite: false,
  message: 'test commit', files: [missingProof]
} })).status, 403, 'client must not forge upload metadata');

// Server-side cumulative size limit: 17 valid 3 MiB uploads must not bypass the 50 MiB project cap.
const oversizedProjectReceipts = [];
for (let index = 0; index < 17; index++) {
  const content = Buffer.alloc(3 * MB, index).toString('base64');
  const upload = await callGithub({ op: 'blobs', body: {
    repo: 'owner/repo', files: [{ path: `oversized/file-${index}.bin`, content }]
  } });
  assert.equal(upload.status, 200);
  oversizedProjectReceipts.push(upload.output.blobs[0]);
}
const tooMuchTotal = await callGithub({ op: 'publish', body: {
  repo: 'owner/repo', branch: 'main', head: 'h1', overwrite: false,
  message: 'oversized project', files: oversizedProjectReceipts
} });
assert.equal(tooMuchTotal.status, 413, 'backend must enforce the aggregate 50 MiB limit across separate blob batches');

const published = await callGithub({ op: 'publish', body: {
  repo: 'owner/repo', branch: 'main', head: 'h1', overwrite: false,
  message: 'test commit', files: [byPath['new/nested.txt']]
} });
assert.equal(published.status, 200);
assert.deepEqual(published.output, { sha: 'c1', url: 'https://github.com/owner/repo/commit/c1', count: 1 });
assert.equal(githubHead, 'c1', 'mock HEAD must advance after publish');
assert.ok(githubCalls.some(call => call.method === 'PATCH' && call.body.force === false));
console.log('GitHub API validation, signed uploads, cumulative limits, conflict, commit and verification tests: OK');

const { default: chat } = await import('./api/chat.js');
const ask = async ({ method = 'POST', origin = process.env.APP_URL, cookieValue = sessionCookie, body = { messages: [{ role: 'user', content: 'hai' }] } } = {}) => {
  let status = 200;
  let output;
  await chat({ method, headers: { origin, cookie: cookieValue }, body }, {
    status(code) { status = code; return this; },
    json(data) { output = data; return this; }
  });
  return { status, output };
};
process.env.GEMINI_API_KEY = '';
assert.equal((await ask({ cookieValue: '' })).status, 401);
assert.equal((await ask()).status, 503);
assert.equal((await ask({ origin: 'https://evil.test' })).status, 403);
assert.equal((await ask({ method: 'GET' })).status, 405);
process.env.GEMINI_API_KEY = 'mock-gemini-key';
assert.equal((await ask({ body: { messages: [{ role: 'system', content: 'inject' }] } })).status, 400);
assert.equal((await ask({ body: { messages: [{ role: 'assistant', content: 'not user' }] } })).status, 400);

process.env.GEMINI_MODEL = 'gemini-test-model';
let geminiRequest;
globalThis.fetch = async (url, options) => {
  geminiRequest = { url: String(url), options };
  return jsonResponse({ candidates: [{ content: { parts: [{ text: 'Halo! Aku Clawd.' }] } }] });
};
const response = await ask({ body: {
  messages: [
    { role: 'user', content: 'hai' },
    { role: 'assistant', content: 'Halo!' },
    { role: 'user', content: 'bantu upload' }
  ]
} });
assert.equal(response.status, 200);
assert.deepEqual(response.output, { text: 'Halo! Aku Clawd.', model: 'gemini-test-model' });
assert.match(geminiRequest.url, /models\/gemini-test-model:generateContent/);
assert.equal(geminiRequest.options.headers['x-goog-api-key'], 'mock-gemini-key');
const geminiPayload = JSON.parse(geminiRequest.options.body);
assert.equal(geminiPayload.contents[1].role, 'model');
assert.equal(geminiPayload.contents[2].role, 'user');
assert.ok(!JSON.stringify(geminiPayload).includes('github-test-token'));
assert.ok(!JSON.stringify(geminiPayload).includes('GEMINI_API_KEY'));
console.log('Gemini endpoint validation and mock request tests: OK');

// Real source assets: PNG structure, contiguous frame numbering and unique frame bytes.
const mascotRoot = path.join(root, 'public', 'mascot');
const expressionNames = 'idle happy curious thinking working excited confused sad talking success error sleeping'.split(' ');
for (const name of expressionNames) {
  const file = path.join(mascotRoot, 'expressions', `${name}.png`);
  assert.ok(fs.existsSync(file), `Missing static expression: ${name}`);
  const bytes = fs.readFileSync(file);
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${name} is not a PNG`);
  assert.equal(bytes.readUInt32BE(16), 242, `${name} has unexpected width`);
  assert.equal(bytes.readUInt32BE(20), 185, `${name} has unexpected height`);
}
const sourceAnimations = { idle: 4, talking: 3, thinking: 4, walking: 3, bounce: 4, spin: 4 };
const generatedAnimations = { working: 4, excited: 4, success: 4, error: 4 };
for (const [animation, count] of Object.entries({ ...sourceAnimations, ...generatedAnimations })) {
  const directory = path.join(mascotRoot, 'animations', animation);
  const files = fs.readdirSync(directory).filter(file => /^\d+\.png$/.test(file)).sort((a, b) => Number(a.slice(0, -4)) - Number(b.slice(0, -4)));
  assert.deepEqual(files, Array.from({ length: count }, (_, index) => `${index}.png`), `${animation} should have contiguous frames`);
  const hashes = files.map(file => crypto.createHash('sha256').update(fs.readFileSync(path.join(directory, file))).digest('hex'));
  assert.equal(new Set(hashes).size, count, `${animation} has duplicate frames`);
  for (const file of files) {
    const bytes = fs.readFileSync(path.join(directory, file));
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${animation}/${file} is not a PNG`);
    if (generatedAnimations[animation]) {
      assert.equal(bytes.readUInt32BE(16), 280, `${animation}/${file} width must stay aligned`);
      assert.equal(bytes.readUInt32BE(20), 226, `${animation}/${file} height must stay aligned`);
    }
  }
}
const manifest = JSON.parse(fs.readFileSync(path.join(mascotRoot, 'manifest.json'), 'utf8'));
assert.equal(manifest.animations.walking.available_frames, 3);
assert.equal(manifest.missing_animations.walking.required_frames, 4);
assert.equal(manifest.animations.working.available_frames, 4);
assert.equal(manifest.animations.excited.available_frames, 4);
assert.equal(manifest.animations.success.available_frames, 4);
assert.equal(manifest.animations.error.available_frames, 4);
assert.deepEqual(Object.keys(manifest.missing_animations), ['walking']);
const expectedAnimationDirs = Object.keys({ ...sourceAnimations, ...generatedAnimations }).sort();
const actualAnimationDirs = fs.readdirSync(path.join(mascotRoot, 'animations')).filter(name => fs.statSync(path.join(mascotRoot, 'animations', name)).isDirectory()).sort();
assert.deepEqual(actualAnimationDirs, expectedAnimationDirs, 'animation folders must match the asset manifest');
const mascotController = fs.readFileSync(path.join(root, 'public', 'mascot.js'), 'utf8');
for (const name of expectedAnimationDirs) assert.match(mascotController, new RegExp(`${name}:`));
assert.match(mascotController, /config\.fallback/);
console.log('Clawd PNG, manifest and animation frame tests: OK');

// UI wiring: every ID referenced by the application scripts must exist in the HTML.
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
const scripts = ['app.js', 'mascot.js', 'chat.js', 'oauth-callback.js'].map(file => fs.readFileSync(path.join(root, 'public', file), 'utf8')).join('\n');
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
const referencedIds = new Set([...scripts.matchAll(/\$\('([^']+)'\)/g)].map(match => match[1]));
for (const id of referencedIds) assert.ok(ids.has(id), `Script references missing HTML id: ${id}`);
assert.match(html, /class="panel upload-panel src"/, 'source tabs require the .src CSS wrapper');
assert.match(fs.readFileSync(path.join(root, 'public', 'style.css'), 'utf8'), /\.src:has\(#t1:checked\) #drop/);
assert.ok(fs.existsSync(path.join(root, 'public', 'responsive.css')));
assert.match(fs.readFileSync(path.join(root, 'public', 'responsive.css'), 'utf8'), /max-width: 719px/);
assert.match(fs.readFileSync(path.join(root, 'public', 'responsive.css'), 'utf8'), /min-width: 1100px/);
assert.ok(!fs.existsSync(path.join(root, 'public', 'config.js')), 'server secrets must not be placed under public');
assert.ok(!fs.readdirSync(path.join(root, 'public')).some(file => file === '.env'));
assert.ok(!scripts.includes('GEMINI_API_KEY'));
const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
assert.ok(vercel.functions['api/github.js']);
assert.ok(vercel.functions['api/chat.js']);
assert.ok(vercel.functions['api/auth.js']);
assert.match(fs.readFileSync(path.join(root, 'public', 'app.js'), 'utf8'), /zip2repo\.oauth\.state\.v1/);
assert.match(fs.readFileSync(path.join(root, 'public', 'oauth-callback.js'), 'utf8'), /browserState/);
assert.ok(!fs.readFileSync(path.join(root, 'lib', 'config.js'), 'utf8').match(/AQ\.[A-Za-z0-9_-]{20,}/), 'Gemini API keys must not be hardcoded in source');
console.log('UI wiring, responsive stylesheet and deployment configuration tests: OK');

console.log('\nAll automated tests passed. External GitHub/Gemini/Vercel integration is not covered by mocks.');
