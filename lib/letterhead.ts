import { z } from 'zod';

export type LetterheadPresetKey =
  | 'permendagri_2_logo'
  | 'dinas_1_logo_kiri'
  | 'yayasan_swasta'
  | 'kustom';

export type LetterheadBorderStyle =
  | 'permendagri_solid'
  | 'double_classic'
  | 'single_thin'
  | 'none';

export type LetterheadScale = 'sm' | 'md' | 'lg';
export type LetterheadTextAlign = 'center' | 'left';
export type LetterheadFontStyle = 'sans' | 'serif';

export interface LetterheadConfig {
  preset: LetterheadPresetKey;
  showLeftLogo: boolean;
  showRightLogo: boolean;
  logoSize: LetterheadScale;
  textAlign: LetterheadTextAlign;
  fontStyle: LetterheadFontStyle;
  schoolNameSize: LetterheadScale;
  borderStyle: LetterheadBorderStyle;
  customLine1: string;
  customSubLine: string;
  customSchoolName: string;
  customAddress: string;
  customContact: string;
  showNpsn: boolean;
  showFax: boolean;
  showWebsite: boolean;
  showEmail: boolean;
}

export const letterheadConfigSchema = z.object({
  preset: z
    .enum(['permendagri_2_logo', 'dinas_1_logo_kiri', 'yayasan_swasta', 'kustom'])
    .default('permendagri_2_logo'),
  showLeftLogo: z.boolean().default(true),
  showRightLogo: z.boolean().default(true),
  logoSize: z.enum(['sm', 'md', 'lg']).default('md'),
  textAlign: z.enum(['center', 'left']).default('center'),
  fontStyle: z.enum(['sans', 'serif']).default('sans'),
  schoolNameSize: z.enum(['sm', 'md', 'lg']).default('md'),
  borderStyle: z
    .enum(['permendagri_solid', 'double_classic', 'single_thin', 'none'])
    .default('permendagri_solid'),
  customLine1: z.string().max(180).default(''),
  customSubLine: z.string().max(180).default(''),
  customSchoolName: z.string().max(180).default(''),
  customAddress: z.string().max(280).default(''),
  customContact: z.string().max(280).default(''),
  showNpsn: z.boolean().default(false),
  showFax: z.boolean().default(true),
  showWebsite: z.boolean().default(true),
  showEmail: z.boolean().default(true),
});

export const DEFAULT_LETTERHEAD_CONFIG: LetterheadConfig = {
  preset: 'permendagri_2_logo',
  showLeftLogo: true,
  showRightLogo: true,
  logoSize: 'md',
  textAlign: 'center',
  fontStyle: 'sans',
  schoolNameSize: 'md',
  borderStyle: 'permendagri_solid',
  customLine1: '',
  customSubLine: '',
  customSchoolName: '',
  customAddress: '',
  customContact: '',
  showNpsn: false,
  showFax: true,
  showWebsite: true,
  showEmail: true,
};

export const LETTERHEAD_PRESET_OPTIONS: Array<{
  key: LetterheadPresetKey;
  label: string;
  description: string;
}> = [
  {
    key: 'permendagri_2_logo',
    label: 'Permendagri 2 Logo',
    description: 'Lambang Daerah kiri, Logo Sekolah kanan, garis tebal bawah',
  },
  {
    key: 'dinas_1_logo_kiri',
    label: 'Surat Dinas 1 Logo',
    description: 'Satu logo di kiri, judul instansi dan sekolah simetris',
  },
  {
    key: 'yayasan_swasta',
    label: 'Yayasan / Swasta',
    description: 'Header nama yayasan atau naungan, garis ganda klasik',
  },
  {
    key: 'kustom',
    label: 'Kustom Penuh',
    description: 'Atur bebas teks baris, font, perataan, logo, dan garis',
  },
];

export function parseLetterheadConfig(
  raw: string | Partial<LetterheadConfig> | null | undefined
): LetterheadConfig {
  if (!raw) return { ...DEFAULT_LETTERHEAD_CONFIG };

  let obj: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return { ...DEFAULT_LETTERHEAD_CONFIG };
    try {
      obj = JSON.parse(trimmed);
    } catch {
      return { ...DEFAULT_LETTERHEAD_CONFIG };
    }
  }

  const parsed = letterheadConfigSchema.safeParse(obj);
  if (!parsed.success) {
    return { ...DEFAULT_LETTERHEAD_CONFIG };
  }
  return parsed.data;
}

export function stringifyLetterheadConfig(config: LetterheadConfig): string {
  const validated = letterheadConfigSchema.parse(config);
  return JSON.stringify(validated);
}

export function applyLetterheadPreset(
  preset: LetterheadPresetKey,
  current: LetterheadConfig
): LetterheadConfig {
  if (preset === 'permendagri_2_logo') {
    return {
      ...current,
      preset,
      showLeftLogo: true,
      showRightLogo: true,
      textAlign: 'center',
      fontStyle: 'sans',
      borderStyle: 'permendagri_solid',
    };
  }
  if (preset === 'dinas_1_logo_kiri') {
    return {
      ...current,
      preset,
      showLeftLogo: true,
      showRightLogo: false,
      textAlign: 'center',
      fontStyle: 'sans',
      borderStyle: 'permendagri_solid',
    };
  }
  if (preset === 'yayasan_swasta') {
    return {
      ...current,
      preset,
      showLeftLogo: true,
      showRightLogo: true,
      textAlign: 'center',
      fontStyle: 'serif',
      borderStyle: 'double_classic',
    };
  }
  return {
    ...current,
    preset: 'kustom',
  };
}

export interface LetterheadSchoolSource {
  name: string;
  npsn?: string | null;
  jenjang?: string | null;
  naungan?: string | null;
  status?: string | null;
  address: string;
  village?: string | null;
  district: string;
  regency: string;
  province: string;
  postalCode?: string | null;
  phone?: string | null;
  fax?: string | null;
  website?: string | null;
  email?: string | null;
}

function formatRegionalAuthorityLine(school: LetterheadSchoolSource): string {
  const jenjangUpper = (school.jenjang || '').toUpperCase();
  const isProvincialLevel =
    jenjangUpper.includes('SMA') ||
    jenjangUpper.includes('SMK') ||
    jenjangUpper.includes('SLB') ||
    jenjangUpper.includes('MENENGAH ATAS') ||
    jenjangUpper.includes('KEJURUAN');

  if (isProvincialLevel && school.province?.trim()) {
    const prov = school.province.trim().toUpperCase();
    if (prov.startsWith('PEMERINTAH')) return prov;
    const normalizedProv = prov === 'DKI JAKARTA' ? 'D.K.I. JAKARTA' : prov;
    return `PEMERINTAH PROVINSI ${normalizedProv}`;
  }

  const rawRegency = (school.regency || '').trim();
  if (rawRegency) {
    const upper = rawRegency.toUpperCase();
    if (upper.startsWith('PEMERINTAH')) return upper;
    if (upper.startsWith('KAB. ')) {
      return `PEMERINTAH KABUPATEN ${upper.slice(5).trim()}`;
    }
    if (upper.startsWith('KABUPATEN ') || upper.startsWith('KOTA ')) {
      return `PEMERINTAH ${upper}`;
    }
    return `PEMERINTAH KABUPATEN/KOTA ${upper}`;
  }

  if (school.province?.trim()) {
    return `PEMERINTAH PROVINSI ${school.province.trim().toUpperCase()}`;
  }
  return 'PEMERINTAH DAERAH';
}

function cleanDistrictLabel(district: string | null | undefined): string {
  const trimmed = (district || '').trim();
  if (!trimmed) return '';
  return trimmed.replace(/^(kecamatan|kec\.?)\s+/i, '').trim();
}

function cleanWebsiteDisplay(website: string | null | undefined): string {
  const trimmed = (website || '').trim();
  if (!trimmed) return '';
  return trimmed.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

export interface ResolvedLetterheadLines {
  line1: string;
  subLine: string;
  schoolName: string;
  addressLine: string;
  contactLine: string;
}

export function resolveLetterheadLines(
  school: LetterheadSchoolSource,
  config: LetterheadConfig
): ResolvedLetterheadLines {
  const defaultLine1 =
    config.preset === 'yayasan_swasta'
      ? (school.naungan || 'YAYASAN PENDIDIKAN').trim().toUpperCase()
      : formatRegionalAuthorityLine(school);

  const line1 = config.customLine1.trim() || defaultLine1;
  const subLine = config.customSubLine.trim();
  const schoolName = (config.customSchoolName.trim() || school.name || '').toUpperCase();

  let addressLine = config.customAddress.trim();
  if (!addressLine) {
    const districtName = cleanDistrictLabel(school.district);
    const addrLower = (school.address || '').toLowerCase();
    const parts: string[] = [];
    if (school.address?.trim()) parts.push(school.address.trim());
    if (districtName && !addrLower.includes(districtName.toLowerCase())) {
      parts.push(`Kecamatan ${districtName}`);
    }
    if (school.regency?.trim()) {
      parts.push(school.regency.trim());
    }
    const provPostal = [school.province?.trim(), school.postalCode?.trim()]
      .filter(Boolean)
      .join(' ');
    if (provPostal) {
      parts.push(provPostal);
    }
    addressLine = parts.join(', ');
  }

  let contactLine = config.customContact.trim();
  if (!contactLine) {
    const contactParts: string[] = [];
    if (school.phone?.trim()) {
      contactParts.push(`Telepon ${school.phone.trim()}`);
    }
    if (config.showFax && school.fax?.trim()) {
      contactParts.push(`Faksimile ${school.fax.trim()}`);
    }
    if (config.showWebsite && school.website?.trim()) {
      contactParts.push(`Laman ${cleanWebsiteDisplay(school.website)}`);
    }
    if (config.showEmail && school.email?.trim()) {
      contactParts.push(`Pos-el ${school.email.trim()}`);
    }
    if (config.showNpsn && school.npsn?.trim()) {
      contactParts.push(`NPSN ${school.npsn.trim()}`);
    }
    contactLine = contactParts.join(', ');
  }

  return {
    line1,
    subLine,
    schoolName,
    addressLine,
    contactLine,
  };
}
