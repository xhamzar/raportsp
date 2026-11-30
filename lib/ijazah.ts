import { z } from 'zod';

// ============================================================================
// PEDOMAN PENGELOLAAN IJAZAH 2025 (PERMENDIKBUDRISTEK NO. 58 TAHUN 2024)
// ============================================================================

export type IjazahNominationStatus =
  | 'RESIDU'
  | 'DNS'
  | 'LULUS'
  | 'DNT'
  | 'TERBIT'
  | 'DISERAHKAN'
  | 'DIBATALKAN';

export type SptjmStatus =
  | 'BELUM_DIUNGGAH'
  | 'MENUNGGU_PERSETUJUAN'
  | 'DISETUJUI'
  | 'DITOLAK';

export type IjazahServiceType =
  | 'PERBAIKAN'
  | 'PENERBITAN_ULANG'
  | 'RALAT_PRA_2024'
  | 'SURAT_PENGGANTI'
  | 'LEGALISIR'
  | 'PEMUSNAHAN';

export type IjazahServiceStatus =
  | 'DIAJUKAN'
  | 'VERIFIKASI'
  | 'PROSES_DINAS'
  | 'SELESAI'
  | 'DITOLAK';

export const IJAZAH_COUNTRY_CODES = [
  { code: '1', label: 'Dalam Negeri (Indonesia)' },
  { code: '2', label: 'Luar Negeri (SILN / Sekolah Indonesia Luar Negeri)' },
] as const;

export interface SatpenCodeSpec {
  code: string;
  label: string;
  jenjangGroup: 'DASAR_SMP' | 'MENENGAH_ATAS';
}

export const IJAZAH_SATPEN_CODES: SatpenCodeSpec[] = [
  { code: '11', label: 'SD (Sekolah Dasar)', jenjangGroup: 'DASAR_SMP' },
  { code: '12', label: 'SDLB (Sekolah Dasar Luar Biasa)', jenjangGroup: 'DASAR_SMP' },
  { code: '13', label: 'SD SPK (Satuan Pendidikan Kerjasama)', jenjangGroup: 'DASAR_SMP' },
  { code: '14', label: 'Pendidikan Kesetaraan Paket A', jenjangGroup: 'DASAR_SMP' },
  { code: '21', label: 'SMP (Sekolah Menengah Pertama)', jenjangGroup: 'DASAR_SMP' },
  { code: '22', label: 'SMPLB (SMP Luar Biasa)', jenjangGroup: 'DASAR_SMP' },
  { code: '23', label: 'SMP SPK (Satuan Pendidikan Kerjasama)', jenjangGroup: 'DASAR_SMP' },
  { code: '24', label: 'Pendidikan Kesetaraan Paket B', jenjangGroup: 'DASAR_SMP' },
  { code: '31', label: 'SMA (Sekolah Menengah Atas)', jenjangGroup: 'MENENGAH_ATAS' },
  { code: '32', label: 'SMALB (SMA Luar Biasa)', jenjangGroup: 'MENENGAH_ATAS' },
  { code: '33', label: 'SMA SPK (Satuan Pendidikan Kerjasama)', jenjangGroup: 'MENENGAH_ATAS' },
  { code: '34', label: 'Pendidikan Kesetaraan Paket C', jenjangGroup: 'MENENGAH_ATAS' },
  { code: '41', label: 'SMK (Sekolah Menengah Kejuruan)', jenjangGroup: 'MENENGAH_ATAS' },
];

export const NOMINATION_STATUS_META: Record<
  IjazahNominationStatus,
  { label: string; tone: 'amber' | 'sky' | 'indigo' | 'blue' | 'emerald' | 'slate' | 'rose' }
> = {
  RESIDU: { label: 'Residu Data', tone: 'amber' },
  DNS: { label: 'Terdaftar DNS', tone: 'sky' },
  LULUS: { label: 'Ditetapkan Lulus', tone: 'indigo' },
  DNT: { label: 'Masuk DNT', tone: 'blue' },
  TERBIT: { label: 'Ijazah Terbit', tone: 'emerald' },
  DISERAHKAN: { label: 'Sudah Diserahkan', tone: 'slate' },
  DIBATALKAN: { label: 'Tidak Lulus / Batal', tone: 'rose' },
};

export const SPTJM_STATUS_META: Record<
  SptjmStatus,
  { label: string; tone: 'slate' | 'amber' | 'emerald' | 'rose' }
> = {
  BELUM_DIUNGGAH: { label: 'Belum Diunggah', tone: 'slate' },
  MENUNGGU_PERSETUJUAN: { label: 'Menunggu Persetujuan', tone: 'amber' },
  DISETUJUI: { label: 'Disetujui Dinas', tone: 'emerald' },
  DITOLAK: { label: 'Ditolak', tone: 'rose' },
};

export const SERVICE_TYPE_META: Record<
  IjazahServiceType,
  {
    label: string;
    shortDesc: string;
    requiredChecklist: string[];
  }
> = {
  PERBAIKAN: {
    label: 'Perbaikan Kesalahan Penulisan (TA >= 2024/2025)',
    shortDesc: 'Pembetulan penulisan atau kesalahan data setelah Ijazah diterbitkan melalui sistem Ijazah elektronik.',
    requiredChecklist: [
      'Ijazah asli yang terdapat kesalahan penulisan',
      'SPTJM bermeterai Rp10.000 dari pemohon / satuan pendidikan',
      'Berita Acara Pemusnahan Ijazah sebelumnya (Lampiran BAB IV)',
      'Dokumen pendukung identitas sah (Akta Kelahiran / KK / KTP)',
    ],
  },
  PENERBITAN_ULANG: {
    label: 'Penerbitan Ulang Ijazah (Hilang/Rusak, TA >= 2024/2025)',
    shortDesc: 'Pengajuan cetak ulang Ijazah yang hilang, rusak tidak terbaca, atau musnah dengan Nomor Ijazah tercatat.',
    requiredChecklist: [
      'Surat Keterangan Kehilangan dari Kepolisian / Bukti Ijazah rusak',
      'Surat Pernyataan Tanggung Jawab Mutlak (SPTJM) pemohon bermeterai Rp10.000',
      'Surat Pernyataan 2 (dua) orang Saksi bermeterai Rp10.000',
      'Fotokopi Ijazah atau arsip Transkrip / DNT di sekolah (jika ada)',
      'Identitas diri pemohon (KTP / KK)',
    ],
  },
  RALAT_PRA_2024: {
    label: 'Surat Keterangan Kesalahan Penulisan (Pra-TA 2024/2025)',
    shortDesc: 'Penerbitan Surat Keterangan Kesalahan Penulisan Ijazah untuk lulusan sebelum sistem Ijazah elektronik.',
    requiredChecklist: [
      'Ijazah asli sebelum Tahun Ajaran 2024/2025',
      'Dokumen dasar pembuktian (Akta Kelahiran, KK, atau Buku Induk)',
      'Salinan sah penetapan pengadilan (bila ada perubahan nama di KTP/KK)',
      'SPTJM pemohon bermeterai Rp10.000',
    ],
  },
  SURAT_PENGGANTI: {
    label: 'Surat Keterangan Pengganti Ijazah (Pra-TA 2024/2025)',
    shortDesc: 'Penerbitan Surat Keterangan Pengganti Ijazah yang hilang/rusak bagi lulusan sebelum TA 2024/2025.',
    requiredChecklist: [
      'Surat Keterangan Kehilangan dari Kepolisian atau Ijazah rusak asli',
      'Akta Kelahiran pemohon',
      'KTP / Kartu Keluarga pemohon',
      'Salinan sah penetapan pengadilan (bila ada perubahan nama di KTP/KK)',
      'Surat Pernyataan Saksi (minimal 2 saksi teman seangkatan) bermeterai Rp10.000',
      'SPTJM pemohon bermeterai Rp10.000',
      'Bukti arsip nilai / Buku Induk / Daftar Kumpulan Nilai (DKN)',
    ],
  },
  LEGALISIR: {
    label: 'Pengesahan / Legalisir Fotokopi Ijazah & Transkrip',
    shortDesc: 'Pengesahan fotokopi Ijazah, Transkrip Nilai, atau Surat Keterangan Pengganti sesuai dokumen asli.',
    requiredChecklist: [
      'Ijazah dan/atau Transkrip Nilai asli ditunjukkan ke petugas verifikasi',
      'Fotokopi dokumen yang jelas dan terbaca (maksimal sesuai ketentuan sekolah)',
      'Akta Kelahiran pemohon',
      'KTP / Kartu Keluarga pemohon',
      'Salinan sah penetapan pengadilan (bila ada perubahan nama di KTP/KK)',
    ],
  },
  PEMUSNAHAN: {
    label: 'Pemusnahan Blangko / Ijazah Salah Cetak',
    shortDesc: 'Pencatatan Berita Acara Pemusnahan Ijazah atau salinan salah tulis/rusak dengan 2 saksi.',
    requiredChecklist: [
      'Fisik Ijazah yang dimusnahkan telah dicek ulang nomornya',
      'Berita Acara Pemusnahan Ijazah ditandatangani Kepala Sekolah, Pemilik (jika ada), dan 2 Saksi',
      'Dokumentasi foto/arsip pemusnahan tersimpan di tata usaha',
    ],
  },
};

export const PEDOMAN_SEVEN_STAGES = [
  {
    step: 1,
    title: 'Pemutakhiran & Validasi Data Akhir (Bebas Residu)',
    actor: 'Operator Sekolah & Wali Kelas',
    summary:
      'Memastikan NIK 16 digit, NISN 10 digit, nama lengkap sesuai Akta/KK, tempat & tanggal lahir, serta nama orang tua/wali bebas residu di Dapodik/EMIS.',
  },
  {
    step: 2,
    title: 'Penetapan Daftar Nominasi Sementara (DNS)',
    actor: 'Kepala Satuan Pendidikan',
    summary:
      'Menarik daftar calon peserta didik tingkat akhir yang memenuhi syarat administratif untuk diverifikasi ulang sebelum penetapan kelulusan.',
  },
  {
    step: 3,
    title: 'Penetapan Kelulusan & Penerbitan SKL',
    actor: 'Dewan Guru & Kepala Sekolah',
    summary:
      'Penetapan kelulusan sesuai jadwal resmi (Senin pertama Mei untuk SMA/SMK/Paket C; Senin pertama Juni untuk SD/SMP/Paket A-B) disertai penerbitan SKL.',
  },
  {
    step: 4,
    title: 'Penetapan Daftar Nominasi Tetap (DNT) & SPTJM',
    actor: 'Kepala Satuan Pendidikan & Dinas',
    summary:
      'Unggah SK Kelulusan & SPTJM bermeterai Rp10.000 paling lambat 14 hari kerja setelah tanggal kelulusan untuk penerbitan DNT final.',
  },
  {
    step: 5,
    title: 'Penomoran Nasional 15 Digit & Pengunduhan Format',
    actor: 'Sistem Ijazah & Operator',
    summary:
      'Pemberian Nomor Ijazah Nasional 15 digit serta pengunduhan format Ijazah paling cepat 3 hari setelah penetapan DNT.',
  },
  {
    step: 6,
    title: 'Pencetakan Ijazah & Transkrip Nilai (2 Desimal)',
    actor: 'Tata Usaha & Kepala Sekolah',
    summary:
      'Dicetak pada kertas HVS putih >= 80 gsm (A4 untuk Ijazah; A4/F4 untuk Transkrip Nilai skala 0–100 ketelitian 2 desimal), ditandatangani Kepala Sekolah tanpa embel-embel Plt.',
  },
  {
    step: 7,
    title: 'Penyerahan, Arsip Digital & Layanan Pasca-Terbit',
    actor: 'Tata Usaha & Kepala Sekolah',
    summary:
      'Penyerahan Ijazah & Transkrip kepada lulusan/wali tanpa pungutan biaya (didanai BOSP), pengarsipan, legalisir, serta layanan ralat/penerbitan ulang.',
  },
] as const;

export const PEDOMAN_KEY_RULES = [
  {
    title: 'Status Akreditasi & Satuan Pendidikan Induk',
    description:
      'Hanya satuan pendidikan terakreditasi yang berhak menerbitkan & menandatangani Ijazah. Sekolah berstatus Tidak Terakreditasi wajib menginduk ke Satuan Pendidikan Induk yang ditunjuk Dinas Pendidikan: nama sekolah asal tetap tercantum, tetapi Ijazah ditandatangani oleh Kepala Satuan Pendidikan Induk.',
  },
  {
    title: 'Aturan Penandatanganan Kepala Sekolah',
    description:
      'Kepala Sekolah berstatus ASN mencantumkan NIP, sedangkan non-ASN mencantumkan tanda hubung (-). Apabila dijabat oleh Pelaksana Tugas (Plt.), penulisan jabatan pada Ijazah dan Transkrip Nilai TIDAK diperkenankan mencantumkan kata "Plt." atau "Pelaksana Tugas".',
  },
  {
    title: 'Spesifikasi Kertas & Ketelitian Nilai Transkrip',
    description:
      'Ijazah dicetak pada kertas putih berukuran A4 minimal 80 gsm. Transkrip Nilai dicetak pada kertas putih A4 atau F4 minimal 80 gsm menggunakan skala 0–100 dengan pembulatan tepat 2 angka di belakang koma (contoh: 72,495 menjadi 72,50; 85,754 menjadi 85,75). Rata-rata SKL wajib konsisten dengan Transkrip.',
  },
  {
    title: 'Pembiayaan & Larangan Pungutan',
    description:
      'Seluruh biaya pengelolaan, pencetakan, penatausahaan, dan penyerahan Ijazah bersumber dari dana BOSP/pemerintah. Satuan pendidikan DILARANG keras memungut biaya apa pun kepada peserta didik atau orang tua/wali.',
  },
] as const;

// ============================================================================
// SATPEN & DATE HELPERS
// ============================================================================

export function inferSatpenCodeFromJenjang(jenjang?: string | null): SatpenCodeSpec {
  const raw = (jenjang || '').toUpperCase();
  const isSpk = raw.includes('SPK');

  if (raw.includes('PAKET A')) return IJAZAH_SATPEN_CODES.find((s) => s.code === '14')!;
  if (raw.includes('PAKET B')) return IJAZAH_SATPEN_CODES.find((s) => s.code === '24')!;
  if (raw.includes('PAKET C')) return IJAZAH_SATPEN_CODES.find((s) => s.code === '34')!;
  if (raw.includes('SDLB')) return IJAZAH_SATPEN_CODES.find((s) => s.code === '12')!;
  if (raw.includes('SMPLB')) return IJAZAH_SATPEN_CODES.find((s) => s.code === '22')!;
  if (raw.includes('SMALB')) return IJAZAH_SATPEN_CODES.find((s) => s.code === '32')!;
  if (raw.includes('SMK')) return IJAZAH_SATPEN_CODES.find((s) => s.code === '41')!;
  if (raw.includes('SMA')) {
    return IJAZAH_SATPEN_CODES.find((s) => s.code === (isSpk ? '33' : '31'))!;
  }
  if (raw.includes('SMP') || raw.includes('MTS')) {
    return IJAZAH_SATPEN_CODES.find((s) => s.code === (isSpk ? '23' : '21'))!;
  }
  return IJAZAH_SATPEN_CODES.find((s) => s.code === (isSpk ? '13' : '11'))!;
}

export function getDefaultFinalGradeLevel(jenjang?: string | null): number {
  const spec = inferSatpenCodeFromJenjang(jenjang);
  if (spec.code.startsWith('2')) return 9;
  if (spec.code.startsWith('3') || spec.code.startsWith('4')) return 12;
  return 6;
}

export function parseGraduationYearFromAcademicYear(academicYearName?: string | null): number {
  const text = (academicYearName || '').trim();
  const match = /(\d{4})\s*\/\s*(\d{4})/.exec(text);
  if (match) return Number(match[2]);
  const singleYear = /(\d{4})/.exec(text);
  if (singleYear) return Number(singleYear[1]);
  return new Date().getFullYear();
}

function toIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIsoDateUtc(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const dt = new Date(Date.UTC(y, m, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m || dt.getUTCDate() !== d) {
    return null;
  }
  return dt;
}

function isWorkingDay(date: Date, holidayDates?: ReadonlySet<string>): boolean {
  const dow = date.getUTCDay();
  if (dow === 0 || dow === 6) return false;
  if (holidayDates?.has(toIsoDateUtc(date))) return false;
  return true;
}

/**
 * Menghitung tanggal penetapan kelulusan resmi sesuai Pedoman 2025:
 * - SD, SDLB, Paket A, SMP, SMPLB, Paket B: Senin pertama bulan Juni
 * - SMA, SMALB, SMK, Paket C: Senin pertama bulan Mei
 * Jika bertepatan hari libur nasional/kalender, digeser ke hari kerja berikutnya.
 */
export function calculateOfficialGraduationDate(
  jenjang: string | null | undefined,
  graduationYear: number,
  holidayDates?: ReadonlySet<string>
): { date: string; ruleLabel: string; shiftedFromHoliday: boolean } {
  const spec = inferSatpenCodeFromJenjang(jenjang);
  const isUpperSecondary = spec.jenjangGroup === 'MENENGAH_ATAS';
  const monthIndex = isUpperSecondary ? 4 : 5; // 4 = Mei, 5 = Juni
  const ruleLabel = isUpperSecondary
    ? 'Senin pertama bulan Mei (SMA/SMALB/SMK/Paket C)'
    : 'Senin pertama bulan Juni (SD/SDLB/Paket A/SMP/SMPLB/Paket B)';

  const firstOfMonth = new Date(Date.UTC(graduationYear, monthIndex, 1));
  const dow = firstOfMonth.getUTCDay(); // 0=Min, 1=Senin
  const offsetToMonday = (1 - dow + 7) % 7;
  const cursor = new Date(Date.UTC(graduationYear, monthIndex, 1 + offsetToMonday));

  let shifted = false;
  let guard = 0;
  while (!isWorkingDay(cursor, holidayDates) && guard < 31) {
    shifted = true;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard += 1;
  }

  return {
    date: toIsoDateUtc(cursor),
    ruleLabel,
    shiftedFromHoliday: shifted,
  };
}

/**
 * Menghitung batas akhir penetapan DNT: maksimal 14 hari kerja setelah tanggal kelulusan.
 */
export function calculateDntDeadline(
  graduationDateIso: string,
  holidayDates?: ReadonlySet<string>
): string {
  const start = parseIsoDateUtc(graduationDateIso);
  if (!start) return '';
  const cursor = new Date(start.getTime());
  let counted = 0;
  let guard = 0;
  while (counted < 14 && guard < 90) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard += 1;
    if (isWorkingDay(cursor, holidayDates)) {
      counted += 1;
    }
  }
  return toIsoDateUtc(cursor);
}

/**
 * Menghitung tanggal paling cepat unduh format Ijazah: 3 hari setelah tanggal DNT.
 */
export function calculateEarliestFormatDownloadDate(dntDateIso: string): string {
  const start = parseIsoDateUtc(dntDateIso);
  if (!start) return '';
  const cursor = new Date(start.getTime());
  cursor.setUTCDate(cursor.getUTCDate() + 3);
  return toIsoDateUtc(cursor);
}

// ============================================================================
// EXACT 2-DECIMAL HALF-UP SCORE ROUNDING (PEDOMAN BAB III.B.4)
// ============================================================================

/**
 * Pembulatan 2 desimal half-up akurat sesuai contoh resmi Pedoman 2025:
 * - 72.495 -> 72.5
 * - 85.754 -> 85.75
 * Menghindari drift IEEE-754 (e.g. 72.495 * 100 = 7249.499999999999).
 */
export function roundHalfUpTwoDecimals(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const fixedStr = value.toFixed(8);
  const shifted = Number(`${fixedStr}e+2`);
  const rounded = Math.round(shifted);
  return rounded / 100;
}

export function formatScoreTwoDecimals(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '-';
  const rounded = roundHalfUpTwoDecimals(value);
  return rounded.toFixed(2).replace('.', ',');
}

export function computeTranscriptAverage(
  scores: Array<{ finalScore: number | null | undefined }>
): number | null {
  const valid = scores
    .map((s) => s.finalScore)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (valid.length === 0) return null;
  const total = valid.reduce((acc, v) => acc + roundHalfUpTwoDecimals(v), 0);
  return roundHalfUpTwoDecimals(total / valid.length);
}

// ============================================================================
// 15-DIGIT NOMOR IJAZAH NASIONAL PARSER & VALIDATOR
// ============================================================================

export interface IjazahNumberValidationResult {
  valid: boolean;
  normalized: string;
  formatted: string;
  countryCode: string;
  countryLabel: string;
  satpenCode: string;
  satpenLabel: string;
  graduationYear: string;
  sequenceNumber: string;
  checkDigit: string;
  errors: string[];
  warnings: string[];
}

export function normalizeIjazahNumberInput(raw: string): string {
  return (raw || '').replace(/[\s.-]+/g, '').trim();
}

export function formatIjazahNumberGrouped(normalized15: string): string {
  const clean = normalizeIjazahNumberInput(normalized15);
  if (!/^\d{15}$/.test(clean)) return clean;
  // Grouping: 1-31-2025-0035734-9 (negara - satpen - tahun - urut - check)
  return `${clean.slice(0, 1)} ${clean.slice(1, 3)} ${clean.slice(3, 7)} ${clean.slice(7, 14)} ${clean.slice(14, 15)}`;
}

export function parseAndValidateIjazahNumber(
  raw: string,
  options?: {
    expectedJenjang?: string | null;
    expectedYear?: number | null;
  }
): IjazahNumberValidationResult {
  const normalized = normalizeIjazahNumberInput(raw);
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      formatted: '',
      countryCode: '',
      countryLabel: '-',
      satpenCode: '',
      satpenLabel: '-',
      graduationYear: '',
      sequenceNumber: '',
      checkDigit: '',
      errors: ['Nomor Ijazah wajib diisi sebanyak tepat 15 digit angka.'],
      warnings: [],
    };
  }

  if (!/^\d+$/.test(normalized)) {
    errors.push('Nomor Ijazah hanya boleh berisi angka 0–9 tanpa huruf atau simbol.');
  }

  if (normalized.length !== 15) {
    errors.push(`Panjang Nomor Ijazah harus tepat 15 digit (saat ini ${normalized.length} digit).`);
  }

  const countryCode = normalized.slice(0, 1);
  const satpenCode = normalized.slice(1, 3);
  const graduationYear = normalized.slice(3, 7);
  const sequenceNumber = normalized.slice(7, 14);
  const checkDigit = normalized.slice(14, 15);

  const countrySpec = IJAZAH_COUNTRY_CODES.find((c) => c.code === countryCode);
  if (normalized.length >= 1 && !countrySpec) {
    errors.push('Digit ke-1 (Kode Negara) harus 1 (Dalam Negeri) atau 2 (Luar Negeri).');
  }

  const satpenSpec = IJAZAH_SATPEN_CODES.find((s) => s.code === satpenCode);
  if (normalized.length >= 3 && !satpenSpec) {
    errors.push(
      `Digit ke-2 s.d. ke-3 (${satpenCode}) bukan kode satuan pendidikan resmi (11–14, 21–24, 31–34, atau 41).`
    );
  }

  const yearNum = Number(graduationYear);
  if (normalized.length >= 7 && (!Number.isFinite(yearNum) || yearNum < 2024 || yearNum > 2099)) {
    errors.push(
      `Digit ke-4 s.d. ke-7 (${graduationYear}) harus berupa tahun lulus 4 digit sejak era Ijazah elektronik (>= 2024).`
    );
  }

  if (options?.expectedJenjang && satpenSpec) {
    const expectedSatpen = inferSatpenCodeFromJenjang(options.expectedJenjang);
    if (satpenSpec.code !== expectedSatpen.code) {
      warnings.push(
        `Kode jenjang pada nomor (${satpenCode} - ${satpenSpec.label}) berbeda dengan jenjang profil sekolah (${expectedSatpen.code} - ${expectedSatpen.label}).`
      );
    }
  }

  if (options?.expectedYear && normalized.length >= 7 && yearNum !== options.expectedYear) {
    warnings.push(
      `Tahun lulus pada nomor (${graduationYear}) berbeda dengan tahun kelulusan aktif (${options.expectedYear}).`
    );
  }

  return {
    valid: errors.length === 0 && /^\d{15}$/.test(normalized),
    normalized,
    formatted: formatIjazahNumberGrouped(normalized),
    countryCode,
    countryLabel: countrySpec?.label || 'Tidak dikenal',
    satpenCode,
    satpenLabel: satpenSpec?.label || 'Tidak dikenal',
    graduationYear,
    sequenceNumber,
    checkDigit,
    errors,
    warnings,
  };
}

// ============================================================================
// DNS STUDENT RESIDUE CHECKER
// ============================================================================

export interface DnsEligibilityResult {
  eligibleForDns: boolean;
  missingFields: string[];
  warnings: string[];
}

export function evaluateStudentDnsEligibility(student: {
  nisn?: string | null;
  nik?: string | null;
  fullName?: string | null;
  birthPlace?: string | null;
  birthDate?: string | null;
  fatherName?: string | null;
  motherName?: string | null;
  guardianName?: string | null;
  photoPath?: string | null;
}): DnsEligibilityResult {
  const missingFields: string[] = [];
  const warnings: string[] = [];

  const nisn = (student.nisn || '').trim();
  if (!/^\d{10}$/.test(nisn)) {
    missingFields.push('NISN (wajib 10 digit angka)');
  }

  const nik = (student.nik || '').trim();
  if (!/^\d{16}$/.test(nik)) {
    missingFields.push('NIK (wajib 16 digit angka)');
  }

  if (!(student.fullName || '').trim()) {
    missingFields.push('Nama Lengkap');
  }
  if (!(student.birthPlace || '').trim()) {
    missingFields.push('Tempat Lahir');
  }
  if (!(student.birthDate || '').trim()) {
    missingFields.push('Tanggal Lahir');
  }

  const hasParent =
    Boolean((student.fatherName || '').trim()) ||
    Boolean((student.motherName || '').trim()) ||
    Boolean((student.guardianName || '').trim());
  if (!hasParent) {
    missingFields.push('Nama Orang Tua / Wali');
  }

  if (!(student.photoPath || '').trim()) {
    warnings.push('Pas foto 3x4 belum diunggah (disarankan untuk SKL)');
  }

  return {
    eligibleForDns: missingFields.length === 0,
    missingFields,
    warnings,
  };
}

// ============================================================================
// BULK CSV IMPORT & TEMPLATE HELPERS (15-DIGIT NOMOR IJAZAH)
// ============================================================================

export function generateIjazahImportCsvTemplate(
  rows: Array<{
    nisn: string;
    fullName: string;
    className?: string;
    ijazahNumber?: string | null;
    sklNumber?: string | null;
  }>
): string {
  const escapeCell = (val: string) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return /[",;\n]/.test(str) ? `"${str}"` : str;
  };
  const header = 'NISN,Nama_Murid,Kelas,Nomor_Ijazah_15_Digit,Nomor_SKL';
  const lines = rows.map((r) =>
    [
      escapeCell(r.nisn),
      escapeCell(r.fullName),
      escapeCell(r.className || ''),
      escapeCell(r.ijazahNumber || ''),
      escapeCell(r.sklNumber || ''),
    ].join(',')
  );
  return [header, ...lines].join('\n');
}

export interface ParsedIjazahImportRow {
  rowNumber: number;
  nisn: string;
  ijazahNumber: string;
  sklNumber?: string;
  validation: IjazahNumberValidationResult;
}

export function parseIjazahBulkImportText(
  rawText: string,
  options?: { expectedJenjang?: string | null; expectedYear?: number | null }
): {
  rows: ParsedIjazahImportRow[];
  invalidLines: Array<{ rowNumber: number; raw: string; error: string }>;
} {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rows: ParsedIjazahImportRow[] = [];
  const invalidLines: Array<{ rowNumber: number; raw: string; error: string }> = [];

  lines.forEach((line, idx) => {
    const rowNumber = idx + 1;
    // Skip header row
    if (idx === 0 && /nisn/i.test(line)) {
      return;
    }

    const delimiter = line.includes(';') ? ';' : line.includes('\t') ? '\t' : ',';
    const cells = line
      .split(delimiter)
      .map((c) => c.trim().replace(/^"|"$/g, '').trim());

    const nisn = (cells[0] || '').replace(/\s+/g, '');
    // Support either 2-column (NISN, Nomor_Ijazah) or 5-column template (NISN, Nama, Kelas, Nomor_Ijazah, Nomor_SKL)
    const rawIjazah =
      cells.length >= 4 ? cells[3] || '' : cells[1] || '';
    const sklNumber = cells.length >= 5 ? cells[4] || '' : undefined;

    if (!/^\d{10}$/.test(nisn)) {
      invalidLines.push({
        rowNumber,
        raw: line,
        error: `NISN pada kolom pertama tidak valid (${nisn || 'kosong'}).`,
      });
      return;
    }

    const validation = parseAndValidateIjazahNumber(rawIjazah, options);
    rows.push({
      rowNumber,
      nisn,
      ijazahNumber: validation.normalized,
      sklNumber,
      validation,
    });
  });

  return { rows, invalidLines };
}

// ============================================================================
// TRANSCRIPT SUBJECT ITEM & ZOD SCHEMAS
// ============================================================================

export interface TranscriptSubjectItem {
  subjectId?: number;
  code: string;
  name: string;
  category: string;
  finalScore: number | null;
}

export const transcriptSubjectItemSchema = z.object({
  subjectId: z.number().int().positive().optional(),
  code: z.string().trim().min(1).max(30),
  name: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(60).default('Wajib'),
  finalScore: z.number().min(0, 'Nilai minimal 0').max(100, 'Nilai maksimal 100').nullable(),
});

export const graduationSyncSchema = z.object({
  action: z.literal('sync_candidates'),
  classId: z.number().int().positive().optional(),
  gradeLevel: z.number().int().min(1).max(12).optional(),
  graduationDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal kelulusan harus YYYY-MM-DD')
    .optional(),
});

export const graduationRecordUpdateSchema = z.object({
  id: z.number().int().positive(),
  nominationStatus: z
    .enum(['RESIDU', 'DNS', 'LULUS', 'DNT', 'TERBIT', 'DISERAHKAN', 'DIBATALKAN'])
    .optional(),
  sptjmStatus: z
    .enum(['BELUM_DIUNGGAH', 'MENUNGGU_PERSETUJUAN', 'DISETUJUI', 'DITOLAK'])
    .optional(),
  sptjmDate: z.string().trim().max(20).optional(),
  formatDownloadDate: z.string().trim().max(20).optional(),
  printDate: z.string().trim().max(20).optional(),
  signedDate: z.string().trim().max(20).optional(),
  ijazahNumber: z.string().trim().max(32).optional(),
  skKelulusanNumber: z.string().trim().max(100).optional(),
  graduationDate: z.string().trim().max(20).optional(),
  dntDate: z.string().trim().max(20).optional(),
  sklNumber: z.string().trim().max(100).optional(),
  sklDate: z.string().trim().max(20).optional(),
  transkripNumber: z.string().trim().max(100).optional(),
  transkripDate: z.string().trim().max(20).optional(),
  isNonAccreditedInduk: z.boolean().optional(),
  indukSchoolName: z.string().trim().max(180).optional(),
  indukSchoolNpsn: z.string().trim().max(16).optional(),
  indukPrincipalName: z.string().trim().max(160).optional(),
  indukPrincipalNip: z.string().trim().max(40).optional(),
  transkripScores: z.array(transcriptSubjectItemSchema).optional(),
  handoverDate: z.string().trim().max(20).optional(),
  handoverRecipient: z.string().trim().max(140).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const ijazahBulkImportSchema = z.object({
  action: z.literal('import_numbers'),
  entries: z
    .array(
      z.object({
        nisn: z.string().trim().regex(/^\d{10}$/, 'NISN harus 10 digit angka'),
        ijazahNumber: z.string().trim().min(1, 'Nomor Ijazah wajib diisi'),
        sklNumber: z.string().trim().max(100).optional(),
      })
    )
    .min(1, 'Minimal 1 baris data nomor ijazah diperlukan')
    .max(500, 'Maksimal 500 baris per sekali impor'),
});

export const ijazahServiceCreateSchema = z.object({
  action: z.literal('create_service'),
  graduationRecordId: z.number().int().positive().nullable().optional(),
  studentId: z.number().int().positive().nullable().optional(),
  applicantName: z.string().trim().min(2, 'Nama pemohon wajib diisi').max(140),
  applicantNisn: z.string().trim().max(20).optional().default(''),
  serviceType: z.enum([
    'PERBAIKAN',
    'PENERBITAN_ULANG',
    'RALAT_PRA_2024',
    'SURAT_PENGGANTI',
    'LEGALISIR',
    'PEMUSNAHAN',
  ]),
  oldIjazahNumber: z.string().trim().max(32).optional().default(''),
  newIjazahNumber: z.string().trim().max(32).optional().default(''),
  reason: z.string().trim().min(5, 'Alasan pengajuan minimal 5 karakter').max(1000),
  witness1Name: z.string().trim().max(140).optional().default(''),
  witness2Name: z.string().trim().max(140).optional().default(''),
  policeReportNumber: z.string().trim().max(120).optional().default(''),
  checklist: z.record(z.string(), z.boolean()).optional(),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const ijazahServiceUpdateSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(['DIAJUKAN', 'VERIFIKASI', 'PROSES_DINAS', 'SELESAI', 'DITOLAK']).optional(),
  newIjazahNumber: z.string().trim().max(32).optional(),
  oldIjazahNumber: z.string().trim().max(32).optional(),
  policeReportNumber: z.string().trim().max(120).optional(),
  witness1Name: z.string().trim().max(140).optional(),
  witness2Name: z.string().trim().max(140).optional(),
  destructionRecordNumber: z.string().trim().max(120).optional(),
  destructionDate: z.string().trim().max(20).optional(),
  checklist: z.record(z.string(), z.boolean()).optional(),
  notes: z.string().trim().max(1000).optional(),
});
