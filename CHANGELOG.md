# Changelog — SEKOLAHKITA

Seluruh perubahan penting pada proyek **SEKOLAHKITA — Sistem Manajemen Sekolah** didokumentasikan pada berkas ini.

Format penulisan mengikuti [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan standar penomoran versi mengacu pada [Semantic Versioning 2.0.0](https://semver.org/lang/id/).

## [1.1.0] — 2026-11-30 (`Stable` · Build `20261130.110`)

Pembaruan minor yang menghadirkan sistem **Update Checker & Alur Update Aman** serta menu khusus **Pengelolaan Ijazah Pedoman 2025** lengkap dengan contoh data siswa kelas akhir.

### Added
- Sistem **Update Checker** khusus Admin di Pengaturan, Tentang Aplikasi, serta penanda navbar untuk memeriksa pembaruan dari URL manifest JSON atau GitHub Releases dengan *fallback* manifest lokal.
- **Alur Update Aman** (*Safe Update Flow*) dengan pencadangan SQLite ber-checksum SHA-256 otomatis sebelum pembaruan, pencatatan log rilis, dan pemulihan (*rollback*) satu klik.
- Menu khusus **Pengelolaan Ijazah** (`/ijazah`) sesuai Pedoman Kemendikdasmen 2025: alur 7 tahap, verifikasi residu DNS/DNT, kalkulasi tanggal kelulusan & batas 14 hari kerja DNT, validator & impor CSV Nomor Ijazah Nasional 15 digit, serta cetak SKL, Transkrip Nilai 2 desimal (`A4`/`F4`), SPTJM bermeterai Rp10.000, Surat Saksi, dan Berita Acara Pemusnahan.
- Layanan **Pasca-Terbit & Legalisir BAB IV** (Perbaikan, Penerbitan Ulang, Ralat Pra-2024, Surat Pengganti, Legalisir, dan Pemusnahan) lengkap dengan daftar periksa berkas.
- Contoh data otomatis Kelas 6 A meliputi 6 variasi status Ijazah (termasuk 1 kasus **Residu NIK**), pas foto 3×4 luring, NIK 16 digit, nilai Transkrip 2 desimal siap cetak, dan contoh permohonan layanan BAB IV.

### Changed
- Menu Cetak (`/cetak`) dan panduan tutorial interaktif dihubungkan langsung dengan pusat Pengelolaan Ijazah 2025.
- Layanan foto murid ditambah generator pas foto PNG 3×4 luring untuk kebutuhan data contoh sekolah.

### Fixed
- Penghindaran *drift* IEEE-754 pada pembulatan 2 desimal nilai Transkrip (`72,495` → `72,50`; `85,754` → `85,75`).
- Pencegahan *seeding* dan sinkronisasi kandidat Ijazah agar tidak menimpa data yang sudah disunting pengguna pada database aktif.

### Removed
- *(Tidak ada komponen yang dihapus pada rilis ini.)*

### Security
- Validasi HTTPS anti-SSRF dan pembatasan ukuran payload pada pemeriksaan manifest jarak jauh serta pembatasan akses eksklusif Admin.
- Penegakan hak akses modul `rapor` & `administrasi`, cakupan rombel, dan pencatatan audit log pada seluruh aksi Pengelolaan Ijazah dan pembaruan aplikasi.

---

## [1.0.0] — 2026-11-29 (`Stable` · Build `20261129.100`)

Rilis stabil perdana dengan sistem manajemen versi SemVer 2.0.0 terpusat, kop surat dinas sesuai Permendagri No. 1 Tahun 2023, serta optimasi performa pratinjau cetak dokumen sekolah.

### Added
- Sistem manajemen versi terpusat berbasis Semantic Versioning (SemVer) 2.0.0 yang tersinkronisasi langsung dengan `package.json`.
- Halaman **Informasi Aplikasi** (`/tentang`) untuk menampilkan nama aplikasi, nomor versi, build number, status rilis, tanggal rilis, dan aturan kenaikan versi.
- Halaman **Riwayat Pembaruan** (`/changelog`) lengkap dengan filter kategori (`Added`, `Changed`, `Fixed`, `Removed`, `Security`) dan pencarian rilis.
- Dokumentasi `CHANGELOG.md` dan `VERSIONING.md` serta tampilan informasi versi yang konsisten pada halaman Login, Beranda (Dashboard), Sidebar, dan Footer aplikasi.
- Preset kop surat resmi Permendagri No. 1 Tahun 2023 (2 Logo, 1 Logo Dinas, Yayasan/Swasta, dan Kustom) beserta unggah terpisah Logo Daerah (kiri) dan Logo Sekolah (kanan).

### Changed
- Halaman Cetak (`/cetak`) diperbarui agar merender pratinjau 1 murid terlebih dahulu dengan navigasi cepat antar-murid dan caching tab sesi untuk perpindahan dokumen tanpa jeda.
- Seluruh dokumen ber-kop (Cover Rapor, Biodata Murid, Rapor Akademik, Rapor Keasramaan, Penerima Rapor, Piagam Peringkat, Rekap Kehadiran, dan Laporan TPP) kini memakai komponen kop surat terpadu.
- Ekspor PDF pada modal pratinjau diselaraskan agar mengikuti filter murid yang dipilih secara tepat.

### Fixed
- Perbaikan beban rendering awal di menu Cetak yang sebelumnya memuat seluruh murid kelas secara bersamaan.
- Perbaikan duplikasi awalan kecamatan pada baris alamat kop surat dinas dan penyesuaian aturan memoization React.

### Removed
- Pengaturan header kop surat statis satu-logo yang kaku pada masing-masing lembar cetak terpisah.

### Security
- Validasi *magic-bytes* dan isolasi direktori penyimpanan aset lokal untuk unggahan `regional_logo` dan `school_logo`.

---

## [0.9.0] — 2026-11-28 (`Release Candidate` · Build `20261128.090`)

### Added
- Dukungan penuh penilaian Intrakurikuler (Formatif & Sumatif), Kokurikuler (8 Dimensi Profil Lulusan), Ekstrakurikuler, dan Keasramaan beserta Catatan Wali Kelas.
- Pembuat & pengimpor workbook ExcelJS untuk data murid, kokurikuler, ekstrakurikuler, dan pertukaran E-Rapor.
- Pengaturan Dokumen & TTD termasuk unggah tanda tangan kepala sekolah, stempel transparan, dan pratinjau PDF A4.

### Changed
- Peningkatan mesin paginasi PDF agar blok tanda tangan dan baris tabel tidak terpotong di batas halaman A4.
- Penyempurnaan panduan tutorial interaktif per halaman menu di bilah atas.

### Fixed
- Perbaikan pengisian otomatis nama penerima rapor dari prioritas ayah, ibu, atau wali murid.
- Perbaikan perhitungan indeks disiplin Laporan TPP dan *dense ranking* pada Piagam Penghargaan.

### Security
- Enkripsi AES-256-GCM untuk penyimpanan kunci API asisten sekolah maupun pribadi serta validasi anti-SSRF pada URL layanan eksternal.

---

## [0.5.0] — 2026-11-20 (`Beta` · Build `20261120.050`)

### Added
- Modul Presensi Harian murid dan guru, Rekap & Leger Nilai, Jadwal Pelajaran & Bel Sekolah, serta Jurnal Mengajar.
- Modul Administrasi Buku Tamu & Pengajuan Dinas Luar dengan alur persetujuan Kepala Sekolah.
- Adapter WebService Dapodik Desktop dengan mode Dry-Run, Sandbox, dan deterministik UUID v5 (RFC 4122).

### Changed
- Penyesuaian antarmuka responsif desktop dan bilah navigasi bawah mobile dengan dukungan mode terang dan mode gelap.
- Pemformatan tanggal baku bahasa Indonesia di seluruh tabel, laporan, dan dokumen cetak.

### Fixed
- Perbaikan idempotensi *seeding* data awal SQLite saat inisialisasi ulang tanpa menimpa pengaturan aktif.

### Security
- Penegakan cakupan akses berbasis kelas & mata pelajaran (*fail-closed scope*) serta audit log aktivitas pengguna.

---

## [0.1.0] — 2026-11-10 (`Alpha` · Build `20261110.010`)

### Added
- Arsitektur dasar Next.js App Router dengan database SQLite lokal (`better-sqlite3` + Drizzle ORM) dan data demo SD Negeri Nusantara 01.
- Autentikasi lokal berbasis sesi cookie terenkripsi, bootstrap administrator awal, serta RBAC dinamis untuk 9 peran sekolah.
- Manajemen Data Pokok Sekolah, Kalender Pendidikan, Rombongan Belajar, Murid, dan Pendidik & Tendik.

### Security
- Hashing kata sandi menggunakan `scrypt` dengan salt unik serta sanitasi keluaran HTML dan nama berkas unduhan.
