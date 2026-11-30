import packageJson from '../package.json';
import metadataJson from '../metadata.json';

export const RELEASE_STATUSES = [
  'Development',
  'Alpha',
  'Beta',
  'Release Candidate',
  'Stable',
] as const;

export type ReleaseStatus = (typeof RELEASE_STATUSES)[number];

export interface ParsedSemVer {
  major: number;
  minor: number;
  patch: number;
  raw: string;
}

export interface SemVerUpgradeRule {
  part: 'MAJOR' | 'MINOR' | 'PATCH';
  title: string;
  trigger: string;
  exampleFrom: string;
  exampleTo: string;
  notes: string;
}

export interface AppVersionInfo {
  appName: string;
  appFullName: string;
  description: string;
  version: string;
  shortLabel: string;
  major: number;
  minor: number;
  patch: number;
  buildNumber: string;
  releaseStatus: ReleaseStatus;
  releaseDate: string;
  semverSpec: string;
  autoUpdateEnabled: false;
}

const STRICT_SEMVER_REGEX = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function isValidSemVer(version: string): boolean {
  return STRICT_SEMVER_REGEX.test(version.trim());
}

export function parseSemVer(version: string): ParsedSemVer {
  const trimmed = version.trim();
  const match = STRICT_SEMVER_REGEX.exec(trimmed);
  if (!match) {
    throw new Error(
      `Format versi tidak sesuai standar SemVer 2.0.0 (MAJOR.MINOR.PATCH): "${version}"`
    );
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    raw: trimmed,
  };
}

export function compareSemVer(a: string, b: string): number {
  const pa = parseSemVer(a);
  const pb = parseSemVer(b);
  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  return pa.patch - pb.patch;
}

const pkgVersion = parseSemVer(packageJson.version);

export const APP_VERSION_INFO: AppVersionInfo = {
  appName: 'SEKOLAHKITA',
  appFullName: metadataJson.name,
  description: metadataJson.description,
  version: pkgVersion.raw,
  shortLabel: `v${pkgVersion.raw}`,
  major: pkgVersion.major,
  minor: pkgVersion.minor,
  patch: pkgVersion.patch,
  buildNumber: process.env.NEXT_PUBLIC_BUILD_NUMBER?.trim() || '20261130.110',
  releaseStatus: 'Stable',
  releaseDate: '2026-11-30',
  semverSpec: 'Semantic Versioning 2.0.0',
  autoUpdateEnabled: false,
};

export const RELEASE_STATUS_DESCRIPTIONS: Record<ReleaseStatus, string> = {
  Development: 'Tahap pengembangan aktif internal sebelum uji coba terstruktur.',
  Alpha: 'Rilis awal dengan fitur inti untuk evaluasi internal dan validasi alur dasar.',
  Beta: 'Fitur utama sudah lengkap dan diuji coba pada lingkungan sekolah terbatas.',
  'Release Candidate':
    'Kandidat rilis akhir yang stabil untuk pengujian regresi sebelum produksi penuh.',
  Stable:
    'Rilis produksi tervalidasi yang siap digunakan secara menyeluruh di satuan pendidikan.',
};

export const SEMVER_UPGRADE_RULES: SemVerUpgradeRule[] = [
  {
    part: 'MAJOR',
    title: 'Perubahan Tidak Kompatibel (Breaking Changes)',
    trigger:
      'Perubahan skema database yang tidak kompatibel mundur, perubahan kontrak API besar, atau perombakan struktur alur kerja utama.',
    exampleFrom: '1.0.0',
    exampleTo: '2.0.0',
    notes: 'Menaikkan MAJOR akan mereset angka MINOR dan PATCH kembali ke 0.',
  },
  {
    part: 'MINOR',
    title: 'Penambahan Fitur Kompatibel',
    trigger:
      'Penambahan menu, laporan cetak baru, opsi konfigurasi, atau peningkatan fungsionalitas tanpa merusak data maupun alur yang sudah ada.',
    exampleFrom: '1.0.0',
    exampleTo: '1.1.0',
    notes: 'Menaikkan MINOR akan mereset angka PATCH kembali ke 0.',
  },
  {
    part: 'PATCH',
    title: 'Perbaikan Bug & Pembaruan Keamanan Kompatibel',
    trigger:
      'Perbaikan cacat perhitungan, optimasi kinerja tanpa ubah kontrak, koreksi tata letak cetak, atau penambalan celah keamanan.',
    exampleFrom: '1.0.0',
    exampleTo: '1.0.1',
    notes: 'Perubahan PATCH tidak menambah fitur baru dan selalu aman untuk diterapkan.',
  },
];
