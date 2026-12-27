import crypto from 'node:crypto';
import { open, cookies } from './_session.js';

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const API = 'https://api.github.com';
const MAX_FILES = 500;
const MAX_FILE_BYTES = 3 * 1024 * 1024;
const MAX_BATCH_JSON = 4.1 * 1024 * 1024;
const MAX_TOTAL_BYTES = 50 * 1024 * 1024;
const RECEIPT_TTL_MS = 30 * 60 * 1000;

function makeUploadReceipt(session, repo, path, sha, size) {
  const payload = {
    v: 1, repo, path, sha, size,
    session: crypto.createHash('sha256').update(session.t).digest('hex'),
    expires: Date.now() + RECEIPT_TTL_MS
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', process.env.SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyUploadReceipt(receipt, session, repo, file) {
  if (typeof receipt !== 'string' || receipt.length > 2048) return null;
  const separator = receipt.lastIndexOf('.');
  if (separator < 1) return null;
  const encoded = receipt.slice(0, separator);
  const supplied = Buffer.from(receipt.slice(separator + 1));
  const expected = Buffer.from(crypto.createHmac('sha256', process.env.SESSION_SECRET).update(encoded).digest('base64url'));
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    const sessionHash = crypto.createHash('sha256').update(session.t).digest('hex');
    if (payload.v !== 1 || payload.repo !== repo || payload.path !== file.path || payload.sha !== file.sha ||
        payload.session !== sessionHash || !Number.isSafeInteger(payload.size) || payload.size < 0 ||
        payload.size > MAX_FILE_BYTES || !Number.isFinite(payload.expires) || payload.expires <= Date.now() ||
        payload.expires > Date.now() + RECEIPT_TTL_MS + 5000) return null;
    return payload.size;
  } catch {
    return null;
  }
}

function validPath(value) {
  if (typeof value !== 'string' || !value || value.length > 900 || value.startsWith('/') || value.includes('\\') || /[\0-\x1f\x7f]/.test(value)) return false;
  const parts = value.split('/');
  return parts.every(part => part && part !== '.' && part !== '..' && part.toLowerCase() !== '.git' && !part.includes(':'));
}

function validBranch(value) {
  if (typeof value !== 'string' || !value || value.length > 255 || value.startsWith('/') || value.endsWith('/') || value.startsWith('.') || value.endsWith('.') || value.endsWith('.lock')) return false;
  if (/[\s~^:?*\[\\\x00-\x1f\x7f]/.test(value) || value.includes('..') || value.includes('@{') || value.includes('//')) return false;
  return value.split('/').every(part => part && !part.startsWith('.') && !part.endsWith('.'));
}

function validRepo(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(value) && !value.split('/').some(part => part === '.' || part === '..');
}

const encodePath = value => value.split('/').map(encodeURIComponent).join('/');

async function mapLimit(items, limit, task) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      results[index] = await task(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

export default async function handler(req, res) {
  try {
    const session = open(cookies(req).s);
    if (!session?.t) throw new HttpError(401, 'Sesi habis. Hubungkan GitHub lagi.');

    const isPost = req.method === 'POST';
    if (isPost && (req.headers.origin !== process.env.APP_URL || !req.headers['content-type']?.startsWith('application/json'))) {
      throw new HttpError(403, 'Origin ditolak. Muat ulang halaman dan coba lagi.');
    }
    if (!['GET', 'POST'].includes(req.method)) throw new HttpError(405, 'Metode tidak didukung.');

    const operation = req.query?.op;
    const body = isPost ? (req.body || {}) : req.query;

    const github = async (path, method = 'GET', payload) => {
      const response = await fetch(`${API}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${session.t}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'ZIP2REPO'
        },
        body: payload === undefined ? undefined : JSON.stringify(payload)
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) return data;
      if (response.status === 429 || (response.status === 403 && (response.headers.get('x-ratelimit-remaining') === '0' || response.headers.get('retry-after')))) {
        throw new HttpError(429, 'Batas permintaan GitHub tercapai. Coba lagi setelah beberapa saat.');
      }
      const errors = {
        401: 'Sesi GitHub tidak berlaku. Hubungkan ulang akunmu.',
        403: 'Akun GitHub tidak memiliki izin untuk tindakan ini.',
        404: 'Repository atau branch tidak ditemukan. Repository kosong perlu memiliki commit awal.',
        409: 'Repository berubah saat proses berlangsung. Periksa konflik kembali.',
        422: 'GitHub menolak perubahan. Branch mungkin dilindungi atau sudah berubah.'
      };
      throw new HttpError(response.status, errors[response.status] || 'GitHub sedang bermasalah. Coba lagi.');
    };

    if (operation === 'me' && !isPost) {
      const user = await github('/user');
      return res.status(200).json({ login: user.login });
    }

    if (operation === 'repos' && !isPost) {
      const page = Math.max(1, Math.min(100, Number(body.page) || 1));
      const list = await github(`/user/repos?per_page=100&sort=updated&page=${page}`);
      return res.status(200).json({
        more: list.length === 100,
        repos: list.map(repo => ({
          name: repo.full_name,
          private: !!repo.private,
          branch: repo.default_branch,
          push: !!repo.permissions?.push
        }))
      });
    }

    if (!validRepo(body.repo)) throw new HttpError(400, 'Nama repository tidak valid.');
    const repository = `/repos/${body.repo}`;

    if (operation === 'branches' && !isPost) {
      const branches = [];
      for (let page = 1; page <= 10; page++) {
        const list = await github(`${repository}/branches?per_page=100&page=${page}`);
        branches.push(...list.map(branch => branch.name));
        if (list.length < 100) break;
      }
      return res.status(200).json({ branches });
    }

    if (!isPost) throw new HttpError(405, 'Operasi ini membutuhkan POST.');

    if (operation === 'blobs') {
      if (!Array.isArray(body.files) || !body.files.length || body.files.length > 30) throw new HttpError(400, 'Batch file tidak valid.');
      if (Buffer.byteLength(JSON.stringify(body), 'utf8') > MAX_BATCH_JSON) throw new HttpError(413, 'Batch terlalu besar. Kurangi jumlah file dalam satu pengiriman.');
      const names = new Set();
      const decoded = body.files.map(file => {
        if (!validPath(file?.path) || names.has(file.path)) throw new HttpError(400, 'Path file tidak valid atau duplikat.');
        names.add(file.path);
        if (typeof file.content !== 'string' || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(file.content)) throw new HttpError(400, 'Konten file bukan base64 yang valid.');
        const bytes = Buffer.from(file.content, 'base64');
        if (bytes.byteLength > MAX_FILE_BYTES || bytes.toString('base64') !== file.content) throw new HttpError(413, 'File melebihi 3 MB atau encoding tidak valid.');
        return { path: file.path, content: file.content };
      });
      const blobs = await mapLimit(decoded, 4, async file => {
        const result = await github(`${repository}/git/blobs`, 'POST', { content: file.content, encoding: 'base64' });
        if (!/^[0-9a-f]{40}$/.test(result.sha || '')) throw new HttpError(502, 'GitHub tidak mengembalikan SHA blob yang valid.');
        const size = Buffer.from(file.content, 'base64').byteLength;
        return { path: file.path, sha: result.sha, size, receipt: makeUploadReceipt(session, body.repo, file.path, result.sha, size) };
      });
      return res.status(200).json({ blobs });
    }

    if (!['inspect', 'publish'].includes(operation)) throw new HttpError(404, 'Operasi tidak dikenal.');
    if (!validBranch(body.branch)) throw new HttpError(400, 'Nama branch tidak valid.');

    if (operation === 'publish') {
      if (!Array.isArray(body.files) || !body.files.length || body.files.length > MAX_FILES) {
        throw new HttpError(400, 'Daftar blob tidak valid. Maksimal 500 file.');
      }
      let totalBytes = 0;
      for (const file of body.files) {
        if (!validPath(file?.path) || !/^[0-9a-f]{40}$/.test(file?.sha || '')) throw new HttpError(400, 'Path atau SHA blob tidak valid.');
        const size = verifyUploadReceipt(file.receipt, session, body.repo, file);
        if (size === null) throw new HttpError(403, 'Bukti upload tidak valid atau kedaluwarsa. Unggah ulang file sebelum publish.');
        totalBytes += size;
        if (totalBytes > MAX_TOTAL_BYTES) throw new HttpError(413, 'Total upload melebihi batas 50 MB.');
      }
    }

    const paths = operation === 'inspect' ? body.paths : body.files?.map(file => file?.path);
    if (!Array.isArray(paths) || !paths.length || paths.length > MAX_FILES || !paths.every(validPath) || new Set(paths).size !== paths.length) {
      throw new HttpError(400, 'Daftar path tidak valid. Maksimal 500 file.');
    }

    const referencePath = `/git/ref/heads/${encodePath(body.branch)}`;
    const currentHead = (await github(referencePath)).object?.sha;
    if (!currentHead) throw new HttpError(404, 'Branch tujuan tidak ditemukan atau repository belum memiliki commit awal.');
    const baseTree = (await github(`/git/commits/${currentHead}`)).tree?.sha;
    if (!baseTree) throw new HttpError(502, 'GitHub tidak mengembalikan tree branch yang valid.');
    const tree = await github(`/git/trees/${baseTree}?recursive=1`);
    if (tree.truncated) throw new HttpError(413, 'Repository terlalu besar untuk diperiksa dengan aman.');
    const existing = new Map((tree.tree || []).map(entry => [entry.path, entry]));

    const fatal = paths.filter(path => {
      const segments = path.split('/');
      const exact = existing.get(path);
      if (exact && exact.type !== 'blob') return true;
      for (let index = 1; index < segments.length; index++) {
        const parent = segments.slice(0, index).join('/');
        if (paths.includes(parent)) return true;
        const existingParent = existing.get(parent);
        if (existingParent && existingParent.type !== 'tree') return true;
      }
      return false;
    });
    const conflicts = paths.filter(path => existing.get(path)?.type === 'blob');

    if (operation === 'inspect') return res.status(200).json({ head: currentHead, conflicts, fatal });
    if (currentHead !== body.head) throw new HttpError(409, 'Branch berubah sejak pemeriksaan konflik. Periksa konflik lagi sebelum publish.');
    if (fatal.length) throw new HttpError(409, 'Path file bentrok dengan struktur folder di repository.');
    if (conflicts.length && body.overwrite !== true) throw new HttpError(409, 'Penimpaan file belum disetujui.');
    if (!Array.isArray(body.files) || body.files.length !== paths.length) {
      throw new HttpError(400, 'Daftar blob GitHub tidak valid.');
    }
    if (typeof body.message !== 'string' || !body.message.trim() || body.message.length > 500) throw new HttpError(400, 'Pesan commit tidak valid.');

    const newTree = await github(`${repository}/git/trees`, 'POST', {
      base_tree: baseTree,
      tree: body.files.map(file => ({
        path: file.path,
        sha: file.sha,
        type: 'blob',
        mode: existing.get(file.path)?.mode === '100755' ? '100755' : '100644'
      }))
    });
    if (!newTree.sha) throw new HttpError(502, 'GitHub gagal membuat tree baru.');

    const commit = await github(`${repository}/git/commits`, 'POST', {
      message: body.message.trim(),
      tree: newTree.sha,
      parents: [currentHead]
    });
    if (!commit.sha) throw new HttpError(502, 'GitHub gagal membuat commit.');

    await github(`/git/refs/heads/${encodePath(body.branch)}`, 'PATCH', { sha: commit.sha, force: false });
    const latestHead = (await github(referencePath)).object?.sha;
    const verifiedCommit = await github(`/git/commits/${commit.sha}`);
    if (latestHead !== commit.sha || verifiedCommit.tree?.sha !== newTree.sha || verifiedCommit.parents?.[0]?.sha !== currentHead) {
      throw new HttpError(502, `Commit ${commit.sha} dibuat, tetapi verifikasi branch tidak lengkap. Periksa GitHub sebelum mencoba ulang.`);
    }

    return res.status(200).json({ sha: commit.sha, url: commit.html_url, count: body.files.length });
  } catch (error) {
    const status = error.status || 500;
    const message = error.status ? error.message : 'Terjadi kesalahan server. Coba lagi.';
    return res.status(status).json({ error: message });
  }
}
