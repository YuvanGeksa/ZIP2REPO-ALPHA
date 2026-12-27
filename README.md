# ZIP2REPO

ZIP2REPO membantu mengirim isi ZIP, beberapa file, atau sebuah folder ke GitHub Repository sambil mempertahankan path direktori. Frontend memakai HTML5, CSS3, dan Vanilla JavaScript; backend memakai Node.js Vercel Functions dan GitHub REST/Git Data API.

## Fitur

- Login GitHub OAuth dan session cookie terenkripsi.
- Daftar repository yang dapat diakses, pencarian lokal, pemuatan halaman berikutnya, serta pemilihan branch.
- Upload ZIP melalui file picker atau drag-and-drop, upload banyak file, dan folder picker berbasis `webkitdirectory`.
- Ekstraksi ZIP di browser, preview tree, ringkasan jumlah file/folder/ukuran, dan peringatan file sensitif berdasarkan nama.
- Folder tujuan di repository, inspeksi konflik, persetujuan overwrite yang eksplisit, serta deteksi perubahan branch sebelum commit.
- Pengiriman Git blobs per batch; Git tree dan commit dibuat tanpa force push atau penghapusan file yang tidak dipilih.
- Verifikasi ulang branch, tree SHA, dan parent commit sebelum UI menampilkan sukses.
- Clawd dengan 12 ekspresi statis, 9 rangkaian animasi, roaming opsional, reduced-motion, bantuan lokal, Gemini API server-side, dan browser Speech Synthesis.

## Jalankan lokal

1. Gunakan Node.js 20 atau lebih baru.
2. Salin `.env.example` ke `.env`, kemudian isi variabel yang dibutuhkan.
3. Ubah `APP_URL` di `.env` menjadi `http://localhost:3000`, lalu daftarkan GitHub OAuth App dengan callback `http://localhost:3000/api/auth` untuk pengembangan lokal.
4. Isi `SESSION_SECRET` dengan nilai acak minimal 32 karakter (misalnya `openssl rand -base64 32`).
5. Jalankan dengan Vercel CLI (`vercel dev`) agar routing `/api/*` dan static files sama seperti deployment.
6. Buka `http://localhost:3000`.

Aplikasi dapat menampilkan halaman tanpa kredensial, tetapi GitHub upload memerlukan OAuth yang valid. Clawd memakai bantuan lokal bila Gemini tidak dikonfigurasi.

## Deploy ke Vercel

1. Buat repository Git dan import ke Vercel. Framework preset: **Other**; tidak diperlukan build step.
2. Buat GitHub OAuth App di [GitHub Developer Settings](https://github.com/settings/developers). Set **Authorization callback URL** ke `https://DOMAIN-ANDA/api/auth`.
3. Tambahkan environment variables berikut ke Vercel Project Settings → Environment Variables. Jangan menambahkan secret ke file `public/`.

| Variabel | Wajib | Keterangan |
|---|---|---|
| `APP_URL` | Ya | Origin penuh tanpa slash akhir, misalnya `https://zip2repo.example.com`. Harus sama persis dengan origin browser. |
| `GITHUB_CLIENT_ID` | Ya | Client ID GitHub OAuth App. |
| `GITHUB_CLIENT_SECRET` | Ya | Client secret GitHub OAuth App. Server-only. |
| `SESSION_SECRET` | Ya | Nilai acak minimal 32 karakter, unik per environment. |
| `ALLOWED_LOGIN` | Disarankan | Username GitHub yang diizinkan; berguna untuk instalasi personal/private. Kosong berarti tidak ada allowlist aplikasi. |
| `GEMINI_API_KEY` | Opsional | Kunci Gemini API. Tanpa ini, Clawd memakai bantuan lokal. Server-only. |
| `GEMINI_MODEL` | Opsional | Default `gemini-4-hydrogen`. Ganti sesuai model yang diaktifkan untuk project Google AI kamu. |

4. Deploy ulang setelah menyimpan env vars. Uji terlebih dahulu dengan repository uji, bukan repository produksi.
5. Atur proteksi akses deployment di Vercel bila website hanya untuk penggunaan pribadi. `ALLOWED_LOGIN` membatasi akun GitHub yang boleh masuk, tetapi bukan pengganti proteksi deployment.

Konfigurasi runtime terpusat di `lib/config.js`. Modul itu hanya boleh dipakai dari backend dan membaca `GEMINI_API_KEY`/`GEMINI_MODEL` dari environment Vercel. Jangan hardcode API key ke file config yang masuk Git; domain yang sulit ditebak bukan kontrol keamanan.

## Gemini AI

1. Buat API key dari [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Simpan sebagai `GEMINI_API_KEY` pada environment server Vercel atau `.env` lokal yang tidak di-commit.
3. `GEMINI_MODEL` default ke `gemini-4-hydrogen`; model dapat diganti melalui env var tanpa mengubah kode.
4. Endpoint `/api/chat` mensyaratkan session GitHub dan origin yang cocok. Hanya teks percakapan yang dikirim. Tidak ada token GitHub, isi ZIP, atau isi file yang diteruskan ke Gemini.
5. Jika API key tidak tersedia, aplikasi menandai bantuan lokal sebagai fallback. Respons lokal bukan respons AI dan tidak dipresentasikan sebagai Gemini.

Referensi resmi: [Gemini API](https://ai.google.dev/gemini-api/docs) dan [Vercel Functions limits](https://vercel.com/docs/functions/limitations). Browser mengirim batch kecil (maksimal sekitar 4.1 MiB JSON) alih-alih satu payload besar. Batas dan konfigurasi akun/deployment tetap perlu diuji kembali saat deploy.

## Batas & keamanan

- ZIP maksimal 30 MiB.
- Maksimal 500 file per proyek.
- Maksimal 3 MiB per file.
- Maksimal 50 MiB data hasil ekstraksi.
- Batch blob dibatasi maksimal 30 file dan sekitar 4.1 MiB JSON per request agar tetap di bawah batas request body default Vercel Functions.
- Path absolut, path traversal, `.git`, separator backslash, path kosong, dan path berbahaya ditolak.
- API backend memvalidasi session, origin, repository, branch, path, base64, ukuran file, bukti upload HMAC, maksimal 500 file, dan total maksimal 50 MiB lintas batch. Bukti upload terikat ke sesi, repository, path, dan SHA blob serta kedaluwarsa setelah 30 menit.
- Session disimpan dalam cookie `HttpOnly`, `SameSite=Lax`, dan `Secure` pada origin HTTPS; payload session dienkripsi AES-256-GCM.
- Tidak ada force push. Git branch diperbarui dengan `force:false`.
- File konflik tidak ditimpa kecuali pengguna menyetujui checkbox overwrite setelah inspeksi.
- Sebelum publish backend membaca ulang HEAD. Bila branch berubah sejak inspeksi, publish ditolak dan pengguna diminta memeriksa lagi.
- Deteksi file sensitif berdasarkan nama saja; ini bukan secret scanner dan tidak memeriksa isi file.
- GitHub OAuth/GitHub API/Gemini memerlukan kredensial pengguna/deployment. Tidak ada credential live yang disertakan.

### Catatan browser dan platform

- Folder picker memakai `webkitdirectory`; dukungannya tergantung browser. Pada browser tanpa folder picker, gunakan ZIP atau multiple file.
- JSZip 3.10.1 dimuat dari CDN cdnjs. Koneksi internet diperlukan untuk ekstraksi ZIP; kegagalan memuat library menghasilkan pesan error, bukan keberhasilan palsu.
- Empty directory tidak dikirim karena Git tidak menyimpan direktori kosong.
- Branch dengan tree GitHub yang terpotong (`truncated`) tidak diproses karena pemeriksaan konflik tidak dapat dijamin lengkap.
- Batas Vercel dan GitHub rate limit berbeda antar plan/akun; deployment harus diuji dengan repository representatif.

## Clawd: status aset yang jujur

Ada 12 ekspresi PNG statis. Rangkaian animasi yang sudah tersedia dan dipakai controller:

| Animasi | Frame tersedia | PRD minimum | Status |
|---|---:|---:|---|
| Idle | 4 | 3 | Memenuhi |
| Talking | 3 | 3 | Memenuhi |
| Thinking | 4 | 3 | Memenuhi |
| Walking | 3 | 4 | Belum memenuhi |
| Bounce | 4 | 4 | Memenuhi |
| Spin | 4 | 4 | Memenuhi |
| Working | 4 | 3 | Memenuhi; frame tambahan digambar sebagai satu rangkaian pose |
| Excited | 4 | 4 | Memenuhi; frame tambahan digambar sebagai satu rangkaian pose |
| Success | 4 | 4 | Memenuhi; frame tambahan digambar sebagai satu rangkaian pose |
| Error | 4 | 3 | Memenuhi; frame tambahan digambar sebagai satu rangkaian pose |

Empat sequence tambahan disimpan sebagai frame PNG individual, memakai canvas yang konsisten, dan alpha glow dibersihkan setelah pemeriksaan visual. Sequence tambahan bukan hasil duplikasi atau pergeseran gambar statis. `public/mascot/manifest.json` menjadi daftar aset aktual. Controller menghubungkan sequence ke status aplikasi, fallback ke ekspresi statis saat reduced-motion aktif, dan menghormati pengaturan gerakan. Walking cycle masih belum mencapai jumlah frame minimum PRD.

## Pengujian

```bash
npm run check
npm test
```

Test otomatis menggunakan mock untuk menguji aturan sesi, origin, konflik, path validation, blob batching, commit, verifikasi branch, Gemini request, manifest PNG, dan wiring UI. Mock tidak menguji layanan eksternal secara nyata.

**Belum dapat diverifikasi dari lingkungan pengembangan ini:** OAuth GitHub live, upload/commit ke repository sungguhan, kuota/model Gemini dari API key akun pengguna, render lintas browser secara visual, dan deployment Vercel. Uji integrasi akhir harus dilakukan setelah environment variables dimasukkan di project Vercel.

## Dokumen spesifikasi dan referensi Clawd

- `docs/PRD.md` — Product Requirements Document v4 yang menjadi acuan implementasi.
- `docs/CLAUDE_PROMPT.md` — master implementation prompt.
- `docs/clawd-contact.png` — contact sheet aset Clawd dari pengguna untuk referensi identitas karakter.
- `docs/clawd-animation-spritesheet-source.png` — sumber sprite sheet bagi empat rangkaian animasi tambahan; frame PNG hasil pemisahan berada di `public/mascot/animations/`.
