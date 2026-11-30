# Changelog — SEKOLAHKITA

Seluruh perubahan penting pada proyek **SEKOLAHKITA — Sistem Manajemen Sekolah** didokumentasikan pada berkas ini.

Format penulisan mengikuti [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan standar penomoran versi mengacu pada [Semantic Versioning 2.0.0](https://semver.org/lang/id/).

## [1.1.2] — 2026-11-30 (`Stable` · Build `20261130.112`)

Pembaruan *patch* Batch 2 untuk penyempurnaan kepatuhan modul **Pengelolaan Ijazah** sesuai **Pedoman Pengelolaan Ijazah Kemendikdasmen 2025 (Permendikbudristek No. 58 Tahun 2024)**.

### Added
- Pelacakan pencetakan & pengesahan ijazah (`format_download_date`, `print_date`, `signed_date`) pada tabel `graduation_records` melalui migrasi `ensureTables()`, beserta seksi **"Pencetakan & Pengesahan Ijazah"** di modal edit nominasi dan catatan bahwa format cetak ijazah fisik bersumber dari sistem Kementerian.
- Toggle **"Cetak tanpa gambar tanda tangan/stempel"** pada tab SKL & Transkrip beserta peringatan kepatuhan pindaian vs TTE tersertifikasi di bawah area pratinjau cetak.
- Field **NIK** pemohon/saksi, sekolah & tahun lulus saksi (*teman lulus satu angkatan*), wilayah **Kabupaten/Kota, Provinsi, Negara** pada SPTJM Pemohon, serta kelengkapan **Tempat/Tanggal Lahir, Nama Orang Tua/Wali, NIS, dan Tahun Ajaran** pada **Berita Acara Pemusnahan**.
- Penampilan peringatan **pas foto 3x4 belum diunggah** dengan ikon kamera di tabel nominasi serta peringatan keras apabila status `TERBIT` ditetapkan tanpa pas foto.
- Catatan penegasan draf **SPTJM** di bawah tombol cetak dokumen legal.

### Changed
- Penetapan status `TERBIT` kini mensyaratkan **Nomor Ijazah Nasional 15 digit** sekaligus **Tanggal Cetak Ijazah (`print_date`)** terisi.
- Kalimat pembuka **SKL** untuk satuan pendidikan tidak terakreditasi yang **menginduk** kini menyebut Kepala Sekolah Induk dan menerangkan asal sekolah peserta didik beserta NPSN-nya.
- Daftar periksa syarat layanan **`SURAT_PENGGANTI`**, **`LEGALISIR`**, dan **`RALAT_PRA_2024`** dilengkapi butir Akta Kelahiran, KTP/KK pemohon, dan penetapan pengadilan (perubahan nama).

### Fixed
- Peringatan keras pada sisi server & modal edit apabila **Tanggal SKL** berbeda dari **Tanggal Kelulusan** (Pedoman Bab II.D.2.g), beserta petunjuk pengisian di bawah input Tanggal SKL.

### Removed
- Penghapusan pembuatan **foto sampel otomatis** pada seeder demo Pengelolaan Ijazah agar peringatan pas foto muncul secara alami.
- Penghapusan butir **SKCK** dari checklist persyaratan layanan **`PERBAIKAN`**.

### Security
- Penguatan jejak audit pencetakan & pengesahan dokumen ijazah serta pencegahan penggunaan gambar tanda tangan pindaian tanpa peringatan kepatuhan TTE.

---

## [1.1.1] — 2026-11-30 (`Stable` · Build `20261130.111`)

Pembaruan *patch* yang menegakkan validasi aktif **Pedoman Pengelolaan Ijazah Kemendikdasmen 2025 (Permendikbudristek No. 58 Tahun 2024)** pada transisi status, jadwal kelulusan & DNT, pelacakan SPTJM, ketelitian nilai transkrip, sekolah induk, serta checklist layanan BAB IV.

### Added
- Pelacakan status persetujuan **SPTJM Kepala Sekolah** (`sptjm_status` dan `sptjm_date`) pada tabel `graduation_records` beserta migrasi `ensureTables()`, badge di tabel nominasi, kolom di modal edit, dan tombol **"Tandai sudah diunggah & disetujui Dinas"** pada tab cetak SPTJM.
- Kartu informasi **"Unduh Format Ijazah Paling Cepat (+3 Hari)"** pada tab nominasi beserta peringatan otomatis apabila terdapat murid berstatus `TERBIT` sebelum tanggal tersebut tercapai.
- Penanda riwayat perubahan nomor Ijazah (`lama → baru`) pada tabel nominasi dan daftar layanan BAB IV setelah layanan **Perbaikan** diselesaikan.

### Changed
- Mata pelajaran tanpa nilai sumatif kini tersimpan sebagai `null` dan ditampilkan sebagai `-` pada editor nilai maupun Transkrip Nilai cetak (tidak lagi diisi `0`).
- Pada modal layanan BAB IV, opsi status **`SELESAI`** dinonaktifkan hingga seluruh syarat pada checklist berkas dicentang lengkap.

### Fixed
- Penolakan status `TERBIT` dan impor massal nomor Ijazah untuk murid yang masih **residu DNS** atau masih memiliki mata pelajaran bernilai kosong (`null`).
- Penolakan penetapan status `DNT` apabila status SPTJM Kepala Sekolah belum **`DISETUJUI`**.
- Penegakan batas maksimal **14 hari kerja** pada tanggal DNT setelah kelulusan serta peringatan keras apabila tanggal kelulusan menyimpang dari jadwal resmi jenjang.
- Sinkronisasi otomatis nomor Ijazah baru hasil layanan **Perbaikan** (`SELESAI`) ke kolom `graduation_records.ijazah_number`.
- Validasi kelengkapan data **Satuan Pendidikan Induk** (nama sekolah, NPSN, dan kepala sekolah induk) saat mode Menginduk aktif, serta tampilan **`DATA INDUK BELUM LENGKAP`** pada dokumen cetak jika belum lengkap.

### Removed
- *(Tidak ada komponen yang dihapus pada rilis ini.)*

### Security
- Penguatan validasi sisi server terhadap prasyarat residu, SPTJM, tanggal DNT, nilai transkrip, sekolah induk, dan kelengkapan checklist layanan BAB IV sebelum mutasi status final.

---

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
