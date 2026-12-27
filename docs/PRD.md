ZIP2REPO

Product Requirements Document (PRD)

Version: 4.0
Status: Final Specification
Product Type: GitHub Repository File & Folder Uploader
Platform: Responsive Web Application

---

1. PRODUCT OVERVIEW

1.1 Apa itu ZIP2REPO?

ZIP2REPO adalah website yang memudahkan pengguna mengunggah dan menambahkan file serta folder proyek ke GitHub Repository tanpa harus membuat folder dan mengunggah setiap file satu per satu secara manual.

Fungsi utama website adalah mengambil file ZIP yang berisi sebuah proyek, mengekstrak seluruh isinya, mempertahankan struktur direktori, kemudian memublikasikan seluruh file dan folder tersebut ke repository GitHub yang dipilih pengguna.

ZIP2REPO juga menyediakan fitur tambahan untuk mengunggah file dan folder secara langsung tanpa ZIP.

Masalah yang ingin diselesaikan

Ketika pengguna memiliki sebuah proyek dengan banyak file dan folder, proses menambahkannya ke GitHub melalui website GitHub dapat merepotkan.

Contohnya, pengguna memiliki proyek:

my-project.zip
├── index.html
├── style.css
├── app.js
├── assets/
│   ├── logo.png
│   └── background.jpg
├── components/
│   ├── header.js
│   └── footer.js
└── config/
    └── settings.json

Tanpa ZIP2REPO, pengguna mungkin harus membuat direktori dan mengunggah file satu per satu.

Dengan ZIP2REPO, pengguna cukup mengunggah ZIP tersebut. Website akan mengekstrak dan mempertahankan struktur aslinya.

Hasil yang diharapkan:

my-repository/
├── index.html
├── style.css
├── app.js
├── assets/
│   ├── logo.png
│   └── background.jpg
├── components/
│   ├── header.js
│   └── footer.js
└── config/
    └── settings.json

Pengguna tidak perlu membuat folder secara manual.

1.2 Product Scope

ZIP2REPO berfokus pada:

- Upload ZIP.
- Ekstraksi ZIP.
- Upload file dan folder langsung.
- Mempertahankan struktur direktori.
- Memilih repository dan branch.
- Preview isi proyek.
- Mendeteksi konflik file.
- Peringatan file sensitif.
- Publikasi ke GitHub.
- Verifikasi commit.
- Pendamping AI bernama Clawd.

ZIP2REPO bukan:

- Online IDE.
- Code editor.
- Cloud storage.
- Website generator.
- Project management dashboard.
- Pengganti GitHub.
- Platform hosting aplikasi.

Jangan memperluas produk menjadi platform yang tidak berhubungan dengan tujuan utama.

---

2. PRODUCT GOALS

Tujuan utama:

1. Mempermudah pengguna menambahkan banyak file dan folder ke repository.
2. Menghilangkan kebutuhan membuat folder dan mengunggah file satu per satu.
3. Mempertahankan struktur direktori ZIP.
4. Menyediakan pengalaman upload yang sederhana.
5. Menjamin proses publikasi aman dan dapat diverifikasi.
6. Menghasilkan UI/UX modern yang nyaman di smartphone maupun desktop.
7. Mengintegrasikan Clawd sebagai karakter pendamping interaktif.

2.1 Target pengguna

- Developer.
- Pelajar.
- Programmer pemula.
- Mobile vibe coder.
- Pengguna GitHub.
- Pengguna yang sering memindahkan proyek dari ZIP ke repository.

2.2 Prinsip pengalaman pengguna

Pengguna tidak harus memahami Git secara mendalam untuk menggunakan ZIP2REPO.

Setiap tahap harus mempunyai penjelasan yang jelas, status proses, dan feedback yang mudah dimengerti.

---

3. CORE USER FLOW

Alur utama website:

1. Pengguna membuka ZIP2REPO.
2. Pengguna menghubungkan akun GitHub.
3. Website mengambil daftar repository yang dapat diakses.
4. Pengguna memilih repository tujuan.
5. Pengguna memilih branch tujuan.
6. Pengguna mengunggah file ZIP.
7. Website mengekstrak ZIP.
8. Website menampilkan preview struktur file dan folder.
9. Website memeriksa konflik dan file sensitif.
10. Pengguna menentukan folder tujuan jika diperlukan.
11. Pengguna menyetujui publikasi.
12. Backend memproses perubahan ke GitHub.
13. Backend membuat commit.
14. Backend memverifikasi commit.
15. Website menampilkan hasil dan tautan commit.

Alur alternatif:

- Pengguna memilih banyak file secara langsung.
- Pengguna memilih folder melalui folder picker browser.
- Website mempertahankan struktur direktori yang tersedia.

Semua alur harus benar-benar bekerja, bukan sekadar simulasi tampilan.

---

4. FUNCTIONAL REQUIREMENTS

4.1 GitHub Authentication

Fitur:

- Connect GitHub.
- Disconnect GitHub.
- Menampilkan akun yang terhubung.
- Memuat repository yang dapat diakses.
- Mendukung repository privat apabila izin tersedia.
- Menjaga sesi pengguna secara aman.
- Menangani sesi kedaluwarsa.
- Memungkinkan pengguna menghubungkan kembali akun.

Gunakan autentikasi GitHub yang sesuai dengan arsitektur yang dipilih, seperti GitHub App atau OAuth App.

Jika menggunakan GitHub App, implementasikan proses instalasi aplikasi, pemilihan repository, dan izin akses dengan benar.

Jangan mencampur mekanisme autentikasi tanpa memahami perbedaannya.

Token tidak boleh disimpan di localStorage atau ditampilkan di frontend.

4.2 Repository Selector

Pengguna harus dapat:

- Melihat repository yang tersedia.
- Mencari repository.
- Melihat nama repository.
- Melihat status public/private.
- Melihat default branch.
- Memuat daftar repository secara bertahap.
- Memilih repository tujuan.

Tampilkan feedback jika repository tidak dapat diakses atau tidak mempunyai izin tulis.

4.3 Branch Selector

- Memuat branch dari repository terpilih.
- Memungkinkan pemilihan branch tujuan.
- Menampilkan default branch.
- Memvalidasi branch sebelum publikasi.
- Menangani branch yang dihapus atau berubah.

4.4 ZIP Uploader

Ini merupakan fitur inti ZIP2REPO.

Fitur:

- File picker.
- Drag and drop.
- Informasi nama ZIP.
- Informasi ukuran ZIP.
- Validasi format.
- Status ekstraksi.
- Progress feedback.
- Error handling.

ZIP harus diekstrak dengan mempertahankan:

- Nama file.
- Struktur direktori.
- File bertingkat.
- File teks.
- File gambar.
- File biner.
- Isi file asli.

Jangan meratakan seluruh file menjadi satu direktori.

Ekstraksi di browser lebih diutamakan apabila memungkinkan agar isi ZIP tidak perlu dikirim ke server hanya untuk diekstrak.

4.5 Direct File & Folder Upload

Selain ZIP, sediakan opsi untuk:

- Memilih beberapa file.
- Memilih folder secara langsung.
- Mempertahankan struktur direktori.
- Menggabungkan file yang dipilih dengan daftar file yang sudah dimuat.

Dukungan pemilihan folder bergantung pada browser. Jika tidak tersedia, jelaskan keterbatasannya.

4.6 File Tree Preview

Setelah proses ekstraksi, tampilkan:

- Nama proyek atau ZIP.
- Total file.
- Total folder.
- Total ukuran hasil ekstraksi.
- Struktur direktori bertingkat.
- Nama dan ukuran file.
- Status file bermasalah.

Sediakan tree view yang dapat dibuka dan ditutup.

Preview harus merepresentasikan file yang benar-benar akan dikirim.

4.7 Destination Folder

Pengguna dapat menentukan lokasi tujuan di repository.

Contoh:

/

atau:

website/

atau:

src/project/

Jika pengguna memilih "website/", seluruh isi ZIP ditempatkan di dalam direktori tersebut tanpa merusak struktur internalnya.

4.8 Conflict Detection

Sebelum publish:

- Periksa path file di repository tujuan.
- Deteksi file dengan nama dan lokasi sama.
- Tampilkan daftar konflik.
- Minta persetujuan sebelum overwrite.
- Jangan menghapus file lain.
- Jangan menimpa file tanpa persetujuan.
- Validasi ulang jika branch berubah.

Jika terdapat konflik tipe file dan direktori, hentikan proses dan jelaskan penyebabnya.

4.9 Sensitive File Warning

Deteksi file yang berpotensi mengandung informasi sensitif:

- ".env".
- Private key.
- Credential.
- Token.
- Secret.
- File konfigurasi sensitif.

Tampilkan peringatan sebelum publish.

Jangan mengirimkan isi file ke AI.

Jangan mengklaim bahwa deteksi secret sempurna. Pengguna tetap bertanggung jawab memeriksa file proyek.

4.10 GitHub Publishing

Backend harus:

- Memvalidasi akses repository.
- Memvalidasi branch.
- Memvalidasi seluruh path.
- Menangani file teks dan biner.
- Membuat commit yang konsisten.
- Mempertahankan file yang tidak berubah.
- Tidak melakukan force push.
- Tidak menghapus file yang tidak diminta.
- Menangani konflik dan perubahan branch.
- Menangani rate limit dan error GitHub.

Gunakan GitHub API dengan strategi commit yang benar, misalnya Git Data API.

Semua perubahan upload harus dapat ditelusuri melalui commit.

4.11 Commit Verification

Jangan menganggap publikasi berhasil hanya karena request berhasil dikirim.

Setelah commit:

1. Ambil kembali informasi branch.
2. Periksa SHA commit.
3. Pastikan commit sesuai dengan hasil yang dibuat.
4. Verifikasi commit dapat diakses.
5. Tampilkan status berhasil hanya setelah verifikasi.

Hasil akhir menampilkan:

- Repository.
- Branch.
- Commit SHA.
- Tautan commit.
- Ringkasan jumlah file yang dipublikasikan.

---

5. USER INTERFACE & USER EXPERIENCE

5.1 Visual Direction

ZIP2REPO menggunakan desain modern dengan inspirasi iOS.

Karakteristik:

- Minimalist.
- Clean.
- Premium.
- Soft.
- Rounded.
- Smooth.
- Responsive.
- Glassmorphism.
- Modern typography.
- Subtle shadows.
- Consistent spacing.
- Topographic background motif.

Jangan membuat tampilan seperti dashboard admin generik.

Jangan membuat seluruh halaman menjadi sekumpulan card tanpa hierarki.

5.2 Color Palette

Gunakan palet warna berdasarkan referensi visual yang diberikan pengguna.

Nama| HEX| Penggunaan
Emerald| "#16D6A0"| Warna utama
Mint| "#EAFBF4"| Background dan surface
Dark Teal| "#063B36"| Teks dan kontras
Pink| "#F28FC5"| Aksen terbatas
White| "#FFFFFF"| Surface
Neutral Gray| Sesuaikan| Border dan secondary text

Aturan:

- Emerald dan mint menjadi identitas utama.
- Dark teal menjadi warna teks dan elemen kontras.
- Pink hanya sebagai aksen.
- Orange terutama untuk karakter Clawd.
- Warna harus konsisten menggunakan CSS variables.
- Jangan mengorbankan keterbacaan demi estetika.

5.3 Main Interface

Halaman utama minimal memiliki:

1. Header dan logo ZIP2REPO.
2. GitHub connection status.
3. Repository selector.
4. Branch selector.
5. Upload area.
6. Drag-and-drop interaction.
7. File tree preview.
8. Folder destination.
9. Conflict warning.
10. Sensitive file warning.
11. Progress indicator.
12. Publish action.
13. Result panel.
14. Clawd companion.

5.4 iOS-Inspired Design

Gunakan:

- Rounded corners yang konsisten.
- Subtle blur.
- Glass surfaces secara terkontrol.
- Soft shadow.
- Smooth transition.
- Modern typography.
- Jarak antarelemen yang nyaman.
- Tombol dengan state yang jelas.
- Modal yang rapi.
- Toast notification.
- Loading state yang baik.

Jangan membuat efek blur berlebihan hingga teks tidak terbaca.

5.5 Responsive Design

Mobile-first wajib.

Smartphone:

- Tidak ada horizontal overflow.
- Tombol nyaman disentuh.
- File tree dapat di-scroll.
- Modal sesuai viewport.
- Clawd tidak menutupi tombol.
- Kontrol tetap mudah dijangkau.

Desktop:

- Layout seimbang.
- Tidak terlalu kosong.
- Preview dan kontrol tertata.
- Spacing tetap konsisten.

Uji tampilan pada setidaknya satu ukuran smartphone dan satu ukuran desktop.

---

6. CLAWD MASCOT SYSTEM

6.1 Character Identity

Nama karakter: Clawd.

Clawd adalah maskot kepiting kecil orange dalam gaya 2D pixel-art.

Dua gambar referensi yang diberikan pengguna menjadi acuan utama.

Pertahankan:

- Siluet kepiting.
- Warna orange.
- Bentuk capit.
- Bentuk mata.
- Proporsi tubuh.
- Pixel-art outline.
- Shading.
- Karakter visual.

Jangan mengubah Clawd menjadi robot, kelinci, karakter 3D, atau karakter lain.

6.2 Expression Assets

Sediakan ekspresi:

1. idle
2. happy
3. curious
4. thinking
5. working
6. excited
7. confused
8. sad
9. talking
10. success
11. error
12. sleeping

Setiap ekspresi harus memiliki asset nyata.

Jangan membuat file kosong atau menggunakan nama file yang tidak tersedia.

6.3 Source Image Processing

Pengguna dapat menyediakan satu atau beberapa gambar mentah yang masing-masing berisi beberapa ekspresi Clawd.

Claude harus:

1. Memeriksa seluruh gambar sumber.
2. Mengidentifikasi setiap ekspresi.
3. Mendeteksi batas setiap karakter.
4. Memisahkan karakter satu per satu.
5. Melakukan cropping individual.
6. Mempertahankan kualitas pixel-art.
7. Menyimpan hasil crop sebagai PNG.
8. Memberi nama sesuai ekspresi.
9. Memvalidasi hasil crop.

Aturan cropping:

- Jangan memotong bagian tubuh.
- Jangan mengambil bagian karakter lain.
- Pertahankan proporsi.
- Jangan mengubah warna.
- Jangan melakukan blur.
- Jangan menghilangkan bagian putih yang merupakan bagian karakter.
- Hilangkan background hanya jika dapat dilakukan tanpa merusak karakter.
- Gunakan transparansi apabila memungkinkan.
- Jangan menebak ekspresi yang tidak jelas.

Jika satu gambar memuat banyak karakter, setiap karakter harus diproses secara individual.

6.4 Missing Expression Generation

Jika ekspresi tidak tersedia di gambar mentah:

- Catat ekspresi yang belum tersedia.
- Gunakan image-generation tool jika tersedia.
- Gunakan gambar referensi sebagai acuan.
- Pertahankan desain karakter.
- Buat ekspresi tambahan yang konsisten.
- Jangan menggandakan ekspresi lain dan menyebutnya sebagai ekspresi baru.

Jika image generation tidak tersedia, siapkan prompt dan tandai asset sebagai missing.

6.5 Asset Naming

Gunakan nama:

idle.png
happy.png
curious.png
thinking.png
working.png
excited.png
confused.png
sad.png
talking.png
success.png
error.png
sleeping.png

6.6 Animation Requirements

Animasi harus benar-benar dibuat, bukan hanya pergantian gambar statis.

Wajib tersedia:

- Idle animation.
- Talking animation.
- Thinking animation.
- Working animation.
- Walking cycle.
- Bounce animation.
- Spin animation.
- Excited animation.
- Success animation.
- Error reaction.

Minimum frame:

Animation| Minimum frames
Idle| 3
Talking| 3
Thinking| 3
Working| 3
Walking| 4
Bounce| 4
Spin| 4
Excited| 4
Success| 4
Error| 3

Gunakan sprite sheets atau frame PNG individual yang benar-benar tersedia.

CSS transform boleh digunakan untuk mendukung gerakan, bukan menggantikan frame yang diperlukan.

6.7 Animation Controller

Buat sistem animasi di "mascot.js".

Fungsi:

- Mengubah ekspresi.
- Memulai dan menghentikan animasi.
- Mengatur loop.
- Mengatur kecepatan.
- Mencegah konflik animasi.
- Mengelola state.
- Menghormati reduced-motion.
- Menjaga performa mobile.

6.8 Clawd Application Reactions

Aplikasi| Reaksi
Initial page| Idle
GitHub connecting| Curious
GitHub connected| Happy
ZIP selected| Curious
Extracting| Working
Preview ready| Happy
Checking conflicts| Thinking
Waiting confirmation| Curious
Publishing| Working
Commit verified| Excited
Invalid file| Confused
Failed process| Sad
AI response| Talking
Inactive| Sleeping

Clawd harus mengikuti status aplikasi yang sebenarnya.

Jangan menampilkan success sebelum commit diverifikasi.

6.9 Mascot Movement

Clawd boleh bergerak di area yang sudah ditentukan.

- Gerakan halus.
- Tidak menutupi kontrol penting.
- Tidak keluar dari batas area.
- Tidak mengganggu upload.
- Tidak menyebabkan layout shift.
- Dapat dikurangi atau dinonaktifkan.

---

7. AI CHAT COMPANION

Clawd dapat diklik untuk membuka panel chat.

Fitur:

- Chat input.
- Chat history selama sesi.
- Loading state.
- Error state.
- AI response.
- Close/open interaction.

Karakter AI:

- Bahasa Indonesia sebagai bahasa utama.
- Ringkas.
- Ramah.
- Natural.
- Tidak terlalu formal.
- Mudah dipahami pemula.

AI membantu:

- Menjelaskan cara menggunakan ZIP2REPO.
- Menjelaskan fitur.
- Membantu memahami error.
- Menjelaskan status aplikasi.
- Memberikan petunjuk penggunaan.

AI tidak boleh:

- Mengarang hasil GitHub.
- Mengklaim commit berhasil tanpa verifikasi.
- Mengakses token GitHub.
- Mengendalikan proses publish.
- Menerima isi ZIP.
- Mengklaim melakukan tindakan yang tidak dilakukan.

Backend adalah sumber kebenaran untuk operasi GitHub.

Gunakan provider AI melalui server-side API jika tersedia. API key hanya boleh disimpan di environment variable.

Jika provider belum dikonfigurasi, tampilkan fallback bantuan lokal dan status AI unavailable. Jangan memalsukan respons AI.

---

8. TEXT-TO-SPEECH

TTS merupakan fitur tambahan yang terintegrasi dengan Clawd.

Karakter suara:

- Ringan.
- Ceria.
- Sedikit robotic.
- Natural.
- Tidak melengking.
- Tidak terdengar seperti suara kelinci.

Fitur:

- Mute.
- Volume control.
- Optional speech.
- Browser Speech Synthesis fallback.

TTS tidak boleh menghambat fungsi uploader.

---

9. TECH STACK

9.1 Frontend

- HTML5.
- CSS3.
- Vanilla JavaScript.

Tidak menggunakan React, Next.js, Vue, atau framework frontend lain tanpa persetujuan.

9.2 Backend

- Node.js.
- Vercel Functions.
- GitHub API.

9.3 Project Structure

Gunakan struktur sederhana:

zip2repo/
├── public/
│   ├── index.html
│   ├── style.css
│   ├── responsive.css
│   ├── app.js
│   ├── upload.js
│   ├── github-ui.js
│   ├── mascot.js
│   ├── chat.js
│   ├── assets/
│   │   ├── logo.svg
│   │   ├── favicon.ico
│   │   └── topographic.svg
│   └── mascot/
│       ├── expressions/
│       └── animations/
├── api/
│   ├── auth.js
│   ├── repositories.js
│   ├── branches.js
│   ├── inspect.js
│   ├── publish.js
│   └── chat.js
├── lib/
│   ├── auth.js
│   ├── github.js
│   ├── zip.js
│   ├── publish.js
│   ├── security.js
│   └── config.js
├── package.json
├── vercel.json
├── .env.example
├── .gitignore
├── README.md
├── PRD.md
└── CLAUDE_PROMPT.md

Struktur di atas merupakan acuan. Pastikan setiap endpoint mengikuti konvensi routing Vercel yang valid.

Jangan membuat file kosong hanya demi memenuhi struktur.

---

10. SECURITY

Wajib:

- Token hanya berada di server.
- Gunakan cookie sesi HttpOnly, Secure, dan SameSite sesuai kebutuhan.
- Lindungi session dan OAuth state.
- Validasi origin.
- Validasi input di backend.
- Cegah ZIP Slip.
- Cegah path traversal.
- Tolak path absolut dan path berbahaya.
- Tangani ".git" secara aman.
- Batasi ukuran upload.
- Batasi ukuran hasil ekstraksi.
- Batasi jumlah file.
- Batasi ukuran setiap file.
- Tangani GitHub rate limits.
- Jangan log credential.
- Jangan mengirim isi ZIP ke AI.
- Jangan melakukan force push.
- Jangan menghapus file tanpa persetujuan.

Batas awal:

- ZIP maksimal 30 MB.
- Total hasil ekstraksi maksimal 50 MB.
- Maksimal 500 file.
- Maksimal 3 MB per file.

Sesuaikan dengan batas nyata browser dan Vercel. Batas harus konsisten di frontend dan backend.

---

11. ERROR HANDLING

Sediakan status:

- Disconnected.
- Connecting.
- Connected.
- Loading repositories.
- Waiting for ZIP.
- Extracting.
- Preview ready.
- Checking conflicts.
- Waiting for confirmation.
- Publishing.
- Creating commit.
- Verifying commit.
- Success.
- Failed.

Semua error harus mempunyai pesan yang mudah dipahami.

Jangan menampilkan token, stack trace, atau informasi internal sensitif.

---

12. TESTING REQUIREMENTS

Frontend

- Page load.
- Upload ZIP.
- Drag and drop.
- File tree preview.
- Direct file upload.
- Folder upload.
- Responsive layout.
- Button interactions.
- Modal.
- Toast.
- Loading states.
- Clawd expression changes.
- Clawd animation loops.
- Chat interaction.
- TTS controls.

Backend

- Authentication.
- Session.
- Repository retrieval.
- Branch retrieval.
- Conflict inspection.
- Overwrite confirmation.
- ZIP validation.
- Path validation.
- Binary handling.
- Commit creation.
- SHA verification.
- Rate limit handling.
- Failure handling.

ZIP test cases

- ZIP sederhana.
- ZIP bertingkat.
- ZIP berisi gambar.
- ZIP berisi binary.
- ZIP berisi nama file dengan spasi.
- ZIP rusak.
- ZIP kosong.
- ZIP dengan path traversal.
- ZIP dengan file sensitif.
- ZIP dengan file yang sudah ada.
- ZIP melebihi batas.

GitHub real testing

Mock tests tidak cukup.

Jika kredensial dan izin tersedia, lakukan pengujian dengan repository uji sungguhan.

Periksa:

- Authentication.
- Repository selection.
- Branch selection.
- File publication.
- Directory preservation.
- Commit.
- SHA.
- Link commit.
- Conflict behavior.

Jika akses tidak tersedia, laporkan sebagai IMPLEMENTED, NOT VERIFIED.

Visual testing

Uji:

- Mobile.
- Desktop.
- Overflow.
- Typography.
- Color contrast.
- Spacing.
- Component states.
- Clawd expressions.
- Clawd animation.
- Missing assets.
- Reduced motion.

---

13. ACCEPTANCE CRITERIA

ZIP2REPO dinyatakan selesai jika:

- [ ] UI utama lengk
