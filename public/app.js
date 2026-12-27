const $ = id => document.getElementById(id);
const MB = 1024 * 1024;
const LIMITS = Object.freeze({ zip: 30 * MB, file: 3 * MB, total: 50 * MB, count: 500, batch: 4.1 * MB, batchFiles: 30 });
let files = new Map();
let inspected = null;
let user = null;
let repoPage = 1;
let repos = [];
let busy = false;

const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
const byteCount = () => [...files.values()].reduce((total, data) => total + data.byteLength, 0);

function say(message, expression) {
  $('status').textContent = message;
  if (expression && typeof clawd === 'function') clawd(expression);
}

function toast(message, bad = false) {
  const node = $('toast');
  node.textContent = message;
  node.className = bad ? 'show bad' : 'show';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { node.className = ''; }, 4200);
}

async function api(operation, body, query = '') {
  const options = body === undefined ? {} : {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  };
  let response;
  try {
    response = await fetch(`/api/github?op=${encodeURIComponent(operation)}${query}`, options);
  } catch {
    throw new Error('Koneksi terputus. Periksa jaringan, lalu coba lagi.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Permintaan gagal (${response.status})`);
  return data;
}

async function run(task) {
  if (busy) return toast('Proses sebelumnya masih berjalan.');
  busy = true;
  document.body.classList.add('busy');
  try {
    await task();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak diketahui.';
    say(message, 'sad');
    toast(message, true);
  } finally {
    busy = false;
    document.body.classList.remove('busy');
    $('bar').hidden = true;
    $('progress-label').textContent = '';
    sync();
  }
}

function resetInspection() {
  inspected = null;
  $('ow').checked = false;
  $('owl').hidden = true;
  $('result').textContent = '';
  $('conf').textContent = '';
  sync();
}

function sync() {
  const hasFiles = files.size > 0;
  $('check').hidden = !!inspected;
  $('pub').hidden = !inspected;
  $('check').disabled = !hasFiles || busy;
  $('pub').disabled = !inspected || busy;
  $('go').disabled = !inspected || (inspected?.conflicts?.length > 0 && !$('ow').checked) || busy;
}

function safeRelativePath(path) {
  if (typeof path !== 'string' || !path || path.length > 900 || path.startsWith('/') || path.includes('\\') || /[\x00-\x1f\x7f]/.test(path)) {
    throw new Error(`Path file tidak valid: ${String(path).slice(0, 100)}`);
  }
  const parts = path.split('/');
  if (parts.some(part => !part || part === '.' || part === '..' || part.toLowerCase() === '.git' || part.includes(':'))) {
    throw new Error(`Path berbahaya ditolak: ${path}`);
  }
  return path;
}

function destinationPrefix() {
  const raw = $('dest').value.trim().replace(/^\/+|\/+$/g, '');
  if (!raw) return '';
  safeRelativePath(raw);
  return `${raw}/`;
}

function fullPath(path) {
  return `${destinationPrefix()}${safeRelativePath(path)}`;
}

function addToMap(target, path, data) {
  safeRelativePath(path);
  if (!(data instanceof Uint8Array)) data = new Uint8Array(data);
  if (data.byteLength > LIMITS.file) throw new Error(`${path} melebihi 3 MB per file.`);
  if (target.has(path)) throw new Error(`Ada path duplikat: ${path}. Gabungkan file secara manual sebelum melanjutkan.`);
  for (const existingPath of target.keys()) {
    if (existingPath.startsWith(`${path}/`) || path.startsWith(`${existingPath}/`)) {
      throw new Error(`Path ${path} bertabrakan dengan file/folder ${existingPath}. Periksa struktur proyek.`);
    }
  }
  if (target.size >= LIMITS.count) throw new Error('Maksimal 500 file per proyek.');
  const total = [...target.values()].reduce((n, item) => n + item.byteLength, 0) + data.byteLength;
  if (total > LIMITS.total) throw new Error('Total hasil ekstraksi melebihi 50 MB.');
  target.set(path, data);
}

function buildTreeMarkup() {
  const root = new Map();
  const dirs = new Set();
  for (const [path, data] of files) {
    const segments = path.split('/');
    let branch = root;
    for (let index = 0; index < segments.length - 1; index++) {
      const name = segments[index];
      const full = segments.slice(0, index + 1).join('/');
      dirs.add(full);
      if (!branch.has(name)) branch.set(name, new Map());
      branch = branch.get(name);
    }
    branch.set(segments.at(-1), data.byteLength);
  }

  const render = (branch, depth = 0) => [...branch.entries()]
    .sort(([a, av], [b, bv]) => {
      const aDir = av instanceof Map;
      const bDir = bv instanceof Map;
      if (aDir !== bDir) return aDir ? -1 : 1;
      return a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' });
    })
    .map(([name, value]) => value instanceof Map
      ? `<details ${depth < 1 ? 'open' : ''}><summary>${esc(name)}/</summary>${render(value, depth + 1)}</details>`
      : `<div class="file-node"><span>${esc(name)}</span><small>${formatSize(value)}</small></div>`)
    .join('');

  $('tree').innerHTML = files.size ? render(root) : '<div class="tree-empty"><span class="empty-folder" aria-hidden="true">▱</span><strong>Belum ada proyek</strong><small>Struktur file akan tampil di sini setelah kamu memilih ZIP, file, atau folder.</small></div>';
  const total = byteCount();
  $('sum').textContent = files.size
    ? `${files.size} file · ${dirs.size} folder · ${formatSize(total)}`
    : 'Belum ada file dipilih';

  const sensitive = [...files.keys()].filter(path =>
    /(^|\/)\.env(?:\.[^/]*)?$|(^|\/)\.npmrc$|(^|\/)\.pypirc$|(^|\/)credentials?(?:\.[^/]*)?$|(^|\/)(?:id_rsa|id_ed25519)(?:\.[^/]*)?$|\.(?:pem|key|p12|pfx|keystore)$/i.test(path) ||
    /(^|\/)(?:secrets?|tokens?)(?:\/|\.|$)/i.test(path)
  );
  const sensitiveMarkup = sensitive.length
    ? `<b>Periksa file yang mungkin sensitif</b>${sensitive.map(esc).join('<br>')}<br><small>Deteksi berdasarkan nama file saja dan tidak sempurna. ZIP2REPO tidak membaca isi file untuk AI.</small>`
    : '';
  $('warn').innerHTML = sensitiveMarkup;
  $('sens').innerHTML = sensitiveMarkup;
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MB) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / MB).toFixed(2)} MB`;
}

async function loadFiles(list, isZip) {
  resetInspection();
  say(isZip ? 'Membuka dan memeriksa ZIP…' : 'Menambahkan file ke proyek…', 'working');
  const previous = files;
  const next = isZip ? new Map() : new Map(previous);
  try {
    if (isZip) {
      if (list.length !== 1) throw new Error('Pilih satu file ZIP dalam satu waktu.');
      const zipFile = list[0];
      if (zipFile.size > LIMITS.zip) throw new Error('ZIP melebihi batas 30 MB.');
      if (!window.JSZip) throw new Error('Library pembaca ZIP belum termuat. Periksa koneksi lalu muat ulang halaman.');
      let archive;
      try { archive = await JSZip.loadAsync(zipFile, { checkCRC32: true, createFolders: false }); }
      catch { throw new Error('ZIP rusak, terenkripsi, atau bukan file ZIP yang valid.'); }
      const entries = Object.values(archive.files).filter(entry => !entry.dir);
      if (!entries.length) throw new Error('ZIP ini tidak berisi file.');
      if (entries.length > LIMITS.count) throw new Error('ZIP berisi lebih dari 500 file.');
      const declaredTotal = entries.reduce((sum, entry) => sum + (entry._data?.uncompressedSize || 0), 0);
      if (declaredTotal > LIMITS.total) throw new Error('Hasil ekstraksi ZIP diperkirakan melebihi 50 MB.');
      $('bar').hidden = false;
      $('bar').value = 0;
      for (let index = 0; index < entries.length; index++) {
        const entry = entries[index];
        const path = entry.unsafeOriginalName || entry.name;
        safeRelativePath(path);
        if ((entry._data?.uncompressedSize || 0) > LIMITS.file) throw new Error(`${path} melebihi 3 MB per file.`);
        const data = await entry.async('uint8array');
        addToMap(next, path, data);
        $('progress-label').textContent = `Mengekstrak ${index + 1} dari ${entries.length} file`;
        $('bar').value = (index + 1) / entries.length;
      }
    } else {
      if (!list.length) return;
      $('bar').hidden = false;
      $('bar').value = 0;
      for (let index = 0; index < list.length; index++) {
        const file = list[index];
        const path = file.webkitRelativePath || file.name;
        if (file.size > LIMITS.file) throw new Error(`${path} melebihi 3 MB per file.`);
        addToMap(next, path, new Uint8Array(await file.arrayBuffer()));
        $('progress-label').textContent = `Menyiapkan ${index + 1} dari ${list.length} file`;
        $('bar').value = (index + 1) / list.length;
      }
      if (next.size > LIMITS.count) throw new Error('Maksimal 500 file per proyek.');
      if ([...next.values()].reduce((sum, data) => sum + data.byteLength, 0) > LIMITS.total) throw new Error('Total hasil ekstraksi melebihi 50 MB.');
    }
    files = next;
    if (!files.size) throw new Error('Tidak ada file yang bisa ditambahkan.');
    buildTreeMarkup();
    resetInspection();
    say(`${files.size} file siap. Tinjau preview, lalu periksa konflik.`, 'happy');
    toast(`${isZip ? 'ZIP berhasil diekstrak' : 'File berhasil ditambahkan'} · ${files.size} file`);
  } catch (error) {
    files = previous;
    buildTreeMarkup();
    throw error;
  }
}

function targetSelection() {
  const repo = $('repo').value;
  const branch = $('branch').value;
  const destination = destinationPrefix();
  if (!user) throw new Error('Hubungkan GitHub terlebih dahulu.');
  if (!repo || !branch) throw new Error('Pilih repository dan branch tujuan terlebih dahulu.');
  return { repo, branch, destination };
}

$('check').addEventListener('click', () => run(async () => {
  if (!files.size) throw new Error('Pilih ZIP, file, atau folder terlebih dahulu.');
  const target = targetSelection();
  const paths = [...files.keys()].map(fullPath);
  say('Memeriksa file yang sudah ada di GitHub…', 'thinking');
  const result = await api('inspect', { repo: target.repo, branch: target.branch, paths });
  if (result.fatal?.length) throw new Error(`Struktur file bentrok dengan folder atau file yang sudah ada: ${result.fatal.slice(0, 5).join(', ')}`);
  inspected = { ...target, head: result.head, conflicts: result.conflicts || [], paths };
  $('conf').innerHTML = inspected.conflicts.length
    ? `<b>${inspected.conflicts.length} file sudah ada di lokasi yang sama:</b>${inspected.conflicts.slice(0, 80).map(esc).join('<br>')}${inspected.conflicts.length > 80 ? '<br>…dan lainnya' : ''}`
    : '<b>Tidak ditemukan konflik file.</b> File baru akan ditambahkan tanpa mengubah file lain.';
  $('owl').hidden = inspected.conflicts.length === 0;
  $('ow').checked = false;
  $('info').textContent = `${files.size} file akan dikirim ke ${target.repo}, branch ${target.branch}, folder ${target.destination || 'root'}.`;
  sync();
  say(inspected.conflicts.length ? 'Ada file dengan nama dan lokasi yang sama. Tinjau sebelum lanjut.' : 'Tidak ada konflik. Perubahan siap ditinjau.', 'curious');
}));

$('pub').addEventListener('click', () => {
  if (!inspected) return;
  const current = targetSelection();
  if (current.repo !== inspected.repo || current.branch !== inspected.branch || current.destination !== inspected.destination) {
    resetInspection();
    toast('Tujuan berubah. Periksa konflik sekali lagi.', true);
    return;
  }
  $('sheet').showModal();
  sync();
});

function toBase64(bytes) {
  let binary = '';
  const stride = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += stride) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + stride, bytes.length)));
  }
  return btoa(binary);
}

function createBatches(entries) {
  const batches = [];
  let batch = [];
  let size = 0;
  for (const entry of entries) {
    // Estimate base64 and JSON size without materializing every base64 string in memory.
    const encodedLength = Math.ceil(entry.data.byteLength / 3) * 4;
    const cost = encodedLength + entry.path.length + 48;
    if (batch.length && (size + cost > LIMITS.batch || batch.length >= LIMITS.batchFiles)) {
      batches.push(batch);
      batch = [];
      size = 0;
    }
    if (cost > LIMITS.batch) throw new Error(`Ukuran ${entry.path} terlalu besar untuk dikirim dengan aman.`);
    batch.push(entry);
    size += cost;
  }
  if (batch.length) batches.push(batch);
  return batches;
}

$('go').addEventListener('click', () => {
  if (!inspected) return;
  if (inspected.conflicts.length && !$('ow').checked) return toast('Setujui penimpaan file konflik terlebih dahulu.', true);
  $('sheet').close();
  void run(async () => {
    const current = targetSelection();
    if (current.repo !== inspected.repo || current.branch !== inspected.branch || current.destination !== inspected.destination) {
      resetInspection();
      throw new Error('Tujuan berubah setelah pemeriksaan. Periksa konflik lagi.');
    }
    const commitMessage = $('msg').value.trim();
    if (!commitMessage) throw new Error('Pesan commit tidak boleh kosong.');
    const entries = [...files.entries()].map(([path, data]) => ({ path: fullPath(path), data }));
    const batches = createBatches(entries);
    const uploaded = [];
    $('bar').hidden = false;
    $('bar').value = 0;
    say('Mengirim file secara bertahap ke GitHub…', 'working');
    for (let index = 0; index < batches.length; index++) {
      const payload = batches[index].map(entry => ({ path: entry.path, content: toBase64(entry.data) }));
      const response = await api('blobs', { repo: current.repo, files: payload });
      if (!Array.isArray(response.blobs) || response.blobs.length !== batches[index].length) throw new Error('Respons upload blob tidak lengkap. Tidak ada commit yang dibuat.');
      uploaded.push(...response.blobs);
      $('bar').value = uploaded.length / entries.length;
      $('progress-label').textContent = `Mengirim ${uploaded.length} dari ${entries.length} file`;
    }
    say('Membuat commit dan memverifikasi branch…', 'thinking');
    const result = await api('publish', {
      repo: current.repo,
      branch: current.branch,
      head: inspected.head,
      files: uploaded,
      overwrite: $('ow').checked,
      message: commitMessage
    });
    inspected = null;
    $('owl').hidden = true;
    $('conf').textContent = '';
    $('result').innerHTML = `<b>Commit terverifikasi</b><br>${esc(result.count)} file dipublikasikan ke ${esc(current.repo)} (${esc(current.branch)}).<br><a href="${esc(result.url)}" target="_blank" rel="noopener">Lihat commit ${esc(result.sha.slice(0, 12))} ↗</a>`;
    say('Commit sudah dibuat dan diverifikasi di GitHub.', 'success');
    toast('Commit berhasil diverifikasi.');
    $('result').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
});

function filePicker(input, zipMode) {
  input.addEventListener('change', () => {
    const selected = [...input.files];
    input.value = '';
    if (!selected.length) return;
    void run(() => loadFiles(selected, zipMode));
  });
}
filePicker($('zip'), true);
filePicker($('files'), false);
filePicker($('dir'), false);

$('drop').addEventListener('dragover', event => { event.preventDefault(); $('drop').classList.add('drag-active'); });
$('drop').addEventListener('dragleave', event => { if (!$('drop').contains(event.relatedTarget)) $('drop').classList.remove('drag-active'); });
$('drop').addEventListener('drop', event => {
  event.preventDefault();
  $('drop').classList.remove('drag-active');
  const selected = [...(event.dataTransfer?.files || [])];
  if (!selected.length) return;
  if (selected.length !== 1 || !/\.zip$/i.test(selected[0].name)) return toast('Drop satu file .zip saja di area ini.', true);
  void run(() => loadFiles(selected, true));
});

$('dest').addEventListener('input', resetInspection);
$('repo').addEventListener('change', () => {
  resetInspection();
  void run(async () => {
    $('branch').innerHTML = '<option value="">Memuat branch…</option>';
    const selected = repos.find(item => item.name === $('repo').value);
    if (!selected) { $('branch').innerHTML = '<option value="">Pilih branch</option>'; return; }
    const result = await api('branches', undefined, `&repo=${encodeURIComponent(selected.name)}`);
    $('branch').innerHTML = '<option value="">Pilih branch</option>' + result.branches.map(branch =>
      `<option value="${esc(branch)}" ${branch === selected.branch ? 'selected' : ''}>${esc(branch)}${branch === selected.branch ? ' · default' : ''}</option>`
    ).join('');
    if (!result.branches.length) throw new Error('Repository ini belum mempunyai branch yang bisa dipilih.');
  });
});
$('branch').addEventListener('change', resetInspection);
$('ow').addEventListener('change', sync);

function renderRepositories() {
  const query = $('q').value.trim().toLocaleLowerCase();
  const selected = $('repo').value;
  const visible = repos.filter(repo => repo.name.toLocaleLowerCase().includes(query));
  const selectedRepo = repos.find(repo => repo.name === selected);
  if (selectedRepo && !visible.includes(selectedRepo)) visible.unshift(selectedRepo);
  $('repo').innerHTML = '<option value="">Pilih repository GitHub</option>' + visible.map(repo =>
    `<option value="${esc(repo.name)}" ${repo.push ? '' : 'disabled'}>${esc(repo.name)} · ${repo.private ? 'private' : 'public'}${repo.push ? '' : ' · read-only'}</option>`
  ).join('');
  if (visible.some(repo => repo.name === selected)) $('repo').value = selected;
}
$('q').addEventListener('input', renderRepositories);

async function getRepositories(append = false) {
  if (!append) { repoPage = 1; repos = []; }
  $('account-state').textContent = 'Loading…';
  const result = await api('repos', undefined, `&page=${repoPage}`);
  const names = new Set(repos.map(repo => repo.name));
  for (const repo of result.repos) if (!names.has(repo.name)) repos.push(repo);
  $('more').hidden = !result.more;
  renderRepositories();
  $('account-state').textContent = 'Connected';
}
$('more').addEventListener('click', () => run(async () => { repoPage++; await getRepositories(true); }));

$('conn').addEventListener('click', async () => {
  if (!user) {
    const button = $('conn');
    button.disabled = true;
    say('Menyiapkan koneksi GitHub…', 'curious');
    try {
      const response = await fetch('/api/auth?action=login', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store'
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.authorizationUrl || !result.state) {
        throw new Error(result.error || 'Tidak bisa memulai koneksi GitHub. Coba lagi.');
      }

      const authorizationUrl = new URL(result.authorizationUrl);
      if (authorizationUrl.origin !== 'https://github.com' || authorizationUrl.pathname !== '/login/oauth/authorize') {
        throw new Error('Alamat autentikasi GitHub tidak valid.');
      }
      sessionStorage.setItem('zip2repo.oauth.state.v1', result.state);
      say('Membuka GitHub…', 'curious');
      location.assign(authorizationUrl.href);
    } catch (error) {
      button.disabled = false;
      say(error instanceof Error ? error.message : 'Koneksi GitHub gagal.', 'sad');
      toast(error instanceof Error ? error.message : 'Koneksi GitHub gagal.', true);
    }
    return;
  }
  if (!confirm(`Putuskan akun GitHub @${user} dari ZIP2REPO?`)) return;
  try {
    const response = await fetch('/api/auth?action=logout', { method: 'POST' });
    if (!response.ok) throw new Error('Tidak bisa mengakhiri sesi. Coba lagi.');
    location.reload();
  } catch (error) { toast(error.message, true); }
});

$('ow').checked = false;
$('more').hidden = true;
sync();
(async () => {
  try {
    const result = await api('me');
    user = result.login;
    $('who').textContent = `@${user}`;
    $('conn').textContent = 'Putuskan';
    $('account-state').textContent = 'Connected';
    await getRepositories();
    say('GitHub terhubung. Sekarang pilih repository tujuan.', 'happy');
  } catch (error) {
    $('account-state').textContent = 'Disconnected';
    $('who').textContent = 'Belum terhubung';
    if (!/Sesi habis|401|Hubungkan/i.test(error.message)) toast(error.message, true);
  }
})();
