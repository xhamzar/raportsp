import { APP_VERSION_INFO, type ReleaseStatus } from '@/lib/version';

export const CHANGELOG_CATEGORIES = [
  'added',
  'changed',
  'fixed',
  'removed',
  'security',
] as const;

export type ChangeCategoryKey = (typeof CHANGELOG_CATEGORIES)[number];

export interface ChangelogCategoryMeta {
  key: ChangeCategoryKey;
  label: string;
  indonesianLabel: string;
  description: string;
}

export const CHANGELOG_CATEGORY_META: Record<ChangeCategoryKey, ChangelogCategoryMeta> = {
  added: {
    key: 'added',
    label: 'Added',
    indonesianLabel: 'Fitur Baru',
    description: 'Penambahan fitur, halaman, atau kemampuan baru yang kompatibel.',
  },
  changed: {
    key: 'changed',
    label: 'Changed',
    indonesianLabel: 'Perubahan',
    description: 'Penyempurnaan perilaku, tata letak dokumen, atau optimasi alur kerja.',
  },
  fixed: {
    key: 'fixed',
    label: 'Fixed',
    indonesianLabel: 'Perbaikan Bug',
    description: 'Perbaikan kesalahan fungsionalitas, perhitungan, atau kompatibilitas.',
  },
  removed: {
    key: 'removed',
    label: 'Removed',
    indonesianLabel: 'Dihapus',
    description: 'Fitur atau komponen usang yang resmi dihentikan.',
  },
  security: {
    key: 'security',
    label: 'Security',
    indonesianLabel: 'Keamanan',
    description: 'Penguatan autentikasi, validasi masukan, sanitasi, atau perlindungan data.',
  },
};

export type ChangelogGroups = Record<ChangeCategoryKey, string[]>;

export interface ChangelogEntry {
  version: string;
  buildNumber: string;
  releaseStatus: ReleaseStatus;
  releaseDate: string;
  summary: string;
  changes: ChangelogGroups;
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: APP_VERSION_INFO.version,
    buildNumber: APP_VERSION_INFO.buildNumber,
    releaseStatus: APP_VERSION_INFO.releaseStatus,
    releaseDate: APP_VERSION_INFO.releaseDate,
    summary:
      'Pembaruan minor v1.1.0 menghadirkan sistem Update Checker dengan alur update aman berbasis cadangan SQLite otomatis, serta modul khusus Pengelolaan Ijazah Pedoman Kemendikdasmen 2025 lengkap dengan data contoh kelas akhir.',
    changes: {
      added: [
        'Sistem Update Checker khusus Admin di Pengaturan, Tentang Aplikasi, serta penanda navbar untuk memeriksa pembaruan dari URL manifest JSON atau GitHub Releases dengan fallback manifest lokal.',
        'Alur update aman (Safe Update Flow) yang otomatis membuat cadangan SQLite ber-checksum SHA-256 sebelum rollout beserta riwayat pembaruan dan fitur rollback satu klik.',
        'Menu khusus Pengelolaan Ijazah (/ijazah) berbasis Pedoman 2025 mencakup alur 7 tahap, validasi residu DNS/DNT, penetapan kelulusan & batas 14 hari kerja DNT, validator & impor massal Nomor Ijazah Nasional 15 digit, dan pencetakan SKL, Transkrip Nilai 2 desimal (A4/F4), SPTJM bermeterai, Surat Saksi, serta Berita Acara Pemusnahan.',
        'Modul Layanan Pasca-Terbit & Legalisir BAB IV (Perbaikan, Penerbitan Ulang, Ralat Pra-2024, Surat Pengganti, Legalisir, Pemusnahan) lengkap dengan daftar periksa berkas.',
        'Contoh data otomatis kelas akhir (Kelas 6 A) meliputi 6 variasi status Ijazah termasuk satu siswa Residu NIK, pas foto 3×4 lokal, NIK 16 digit, skor Transkrip 2 desimal, dan contoh permohonan layanan BAB IV.',
      ],
      changed: [
        'Menu Cetak (/cetak) dan panduan tutorial interaktif kini terhubung langsung ke pusat Pengelolaan Ijazah 2025.',
        'Layanan foto murid diperluas dengan generator pas foto PNG 3×4 luring untuk kebutuhan data contoh sekolah.',
      ],
      fixed: [
        'Penghindaran drift bilangan titik-mengambang (IEEE-754) pada pembulatan 2 desimal nilai Transkrip (misalnya 72,495 menjadi 72,50 dan 85,754 menjadi 85,75).',
        'Pencegahan sinkronisasi kandidat Ijazah agar tidak menimpa data kelulusan atau nilai yang sudah diubah pengguna pada database aktif.',
      ],
      removed: [],
      security: [
        'Validasi HTTPS anti-SSRF dan pembatasan ukuran respons pada pemeriksaan manifest Update Checker serta pembatasan akses eksklusif Admin.',
        'Penegakan izin modul rapor & administrasi beserta cakupan rombel serta pencatatan log audit pada seluruh aksi Pengelolaan Ijazah dan pembaruan aplikasi.',
      ],
    },
  },
  {
    version: '1.0.0',
    buildNumber: '20261129.100',
    releaseStatus: 'Stable',
    releaseDate: '2026-11-29',
    summary:
      'Rilis stabil perdana SEKOLAHKITA dengan manajemen versi SemVer 2.0.0 terpusat, kop surat dinas Permendagri No. 1 Tahun 2023, serta pratinjau cetak rapor A4 berkinerja ringan.',
    changes: {
      added: [
        'Sistem manajemen versi terpusat berbasis Semantic Versioning (SemVer) 2.0.0 yang tersinkronisasi dengan package.json.',
        'Halaman Informasi Aplikasi (/tentang) untuk menampilkan nama aplikasi, nomor versi, build number, status rilis, tanggal rilis, dan aturan SemVer.',
        'Halaman Riwayat Pembaruan (/changelog) lengkap dengan filter kategori dan pencarian riwayat rilis.',
        'Dokumentasi CHANGELOG.md dan VERSIONING.md di akar proyek serta penampil versi konsisten di Login, Beranda, Sidebar, dan Footer.',
        'Preset kop surat resmi Permendagri No. 1 Tahun 2023 (2 Logo, 1 Logo Dinas, Yayasan/Swasta, dan Kustom) beserta unggah terpisah Logo Daerah (kiri) dan Logo Sekolah (kanan).',
      ],
      changed: [
        'Menu Cetak (/cetak) diperbarui agar memuat 1 murid aktif terlebih dahulu dengan navigasi cepat Sebelumnya/Berikutnya serta caching tab sesi untuk perpindahan dokumen tanpa jeda.',
        'Seluruh dokumen resmi ber-kop (Cover Rapor, Biodata Murid, Rapor Akademik, Rapor Keasramaan, Penerima Rapor, Piagam Peringkat, Rekap Kehadiran, dan Laporan TPP) kini memakai komponen kop surat terpadu.',
        'Ekspor PDF pada modal pratinjau diselaraskan agar mengikuti filter murid yang dipilih secara tepat.',
      ],
      fixed: [
        'Perbaikan beban rendering awal di menu Cetak yang sebelumnya merender seluruh murid kelas sekaligus sehingga terasa berat saat dibuka.',
        'Perbaikan duplikasi awalan kecamatan pada baris alamat kop surat dinas dan penyesuaian aturan memoization React.',
      ],
      removed: [
        'Pengaturan header kop surat statis satu-logo yang kaku pada masing-masing lembar cetak terpisah.',
      ],
      security: [
        'Validasi magic-bytes dan isolasi direktori penyimpanan aset lokal untuk unggahan regional_logo dan school_logo.',
      ],
    },
  },
  {
    version: '0.9.0',
    buildNumber: '20261128.090',
    releaseStatus: 'Release Candidate',
    releaseDate: '2026-11-28',
    summary:
      'Kandidat rilis akhir dengan pembaruan asesmen Kurikulum Merdeka, integrasi E-Rapor Excel & WebService Dapodik, serta penguatan tata letak cetak multi-halaman.',
    changes: {
      added: [
        'Dukungan penuh penilaian Intrakurikuler (Formatif & Sumatif), Kokurikuler (8 Dimensi Profil Lulusan), Ekstrakurikuler, dan Keasramaan beserta Catatan Wali Kelas.',
        'Pembuat & pengimpor workbook ExcelJS untuk data murid, kokurikuler, ekstrakurikuler, dan pertukaran E-Rapor.',
        'Pengaturan Dokumen & TTD termasuk unggah tanda tangan kepala sekolah, stempel transparan, dan pratinjau PDF A4 bergaya Google Drive.',
      ],
      changed: [
        'Peningkatan mesin paginasi PDF agar blok tanda tangan dan baris tabel tidak terpotong di batas halaman A4.',
        'Penyempurnaan panduan tutorial interaktif per halaman menu di bilah atas.',
      ],
      fixed: [
        'Perbaikan pengisian otomatis nama penerima rapor dari prioritas ayah, ibu, atau wali murid.',
        'Perbaikan perhitungan indeks disiplin Laporan TPP dan dense ranking pada Piagam Penghargaan.',
      ],
      removed: [],
      security: [
        'Enkripsi AES-256-GCM untuk penyimpanan kunci API asisten sekolah maupun pribadi serta validasi anti-SSRF pada URL layanan eksternal.',
      ],
    },
  },
  {
    version: '0.5.0',
    buildNumber: '20261120.050',
    releaseStatus: 'Beta',
    releaseDate: '2026-11-20',
    summary:
      'Rilis Beta dengan fitur operasional harian sekolah, manajemen rombel, jadwal & bel otomatis, jurnal mengajar, presensi, dan sinkronisasi Dapodik.',
    changes: {
      added: [
        'Modul Presensi Harian murid dan guru, Rekap & Leger Nilai, Jadwal Pelajaran & Bel Sekolah, serta Jurnal Mengajar.',
        'Modul Administrasi Buku Tamu & Pengajuan Dinas Luar dengan alur persetujuan Kepala Sekolah.',
        'Adapter WebService Dapodik Desktop dengan mode Dry-Run, Sandbox, dan deterministik UUID v5 (RFC 4122).',
      ],
      changed: [
        'Penyesuaian antarmuka responsif desktop dan bilah navigasi bawah mobile dengan dukungan mode terang dan mode gelap.',
        'Pemformatan tanggal baku bahasa Indonesia di seluruh tabel, laporan, dan dokumen cetak.',
      ],
      fixed: [
        'Perbaikan idempotensi seeding data awal SQLite saat inisialisasi ulang tanpa menimpa pengaturan aktif.',
      ],
      removed: [],
      security: [
        'Penegakan cakupan akses berbasis kelas & mata pelajaran (fail-closed scope) serta audit log aktivitas pengguna.',
      ],
    },
  },
  {
    version: '0.1.0',
    buildNumber: '20261110.010',
    releaseStatus: 'Alpha',
    releaseDate: '2026-11-10',
    summary:
      'Rilis Alpha fondasi sistem manajemen sekolah luring-utama berbasis Next.js, SQLite lokal, Drizzle ORM, dan kendali akses 9 peran resmi.',
    changes: {
      added: [
        'Arsitektur dasar Next.js App Router dengan database SQLite lokal (better-sqlite3 + Drizzle ORM) dan data demo SD Negeri Nusantara 01.',
        'Autentikasi lokal berbasis sesi cookie terenkripsi, bootstrap administrator awal, serta RBAC dinamis untuk 9 peran sekolah.',
        'Manajemen Data Pokok Sekolah, Kalender Pendidikan, Rombongan Belajar, Murid, dan Pendidik & Tendik.',
      ],
      changed: [],
      fixed: [],
      removed: [],
      security: [
        'Hashing kata sandi menggunakan scrypt dengan salt unik dan sanitasi keluaran HTML serta nama berkas unduhan.',
      ],
    },
  },
];
