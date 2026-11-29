import {
  APP_VERSION_INFO,
  compareSemVer,
  isValidSemVer,
  parseSemVer,
  RELEASE_STATUSES,
  type ReleaseStatus,
} from '@/lib/version';
import type { ChangeCategoryKey } from '@/lib/changelog';

export const UPDATE_SOURCE_MODES = ['local', 'manifest_url', 'github_repo'] as const;
export type UpdateSourceMode = (typeof UPDATE_SOURCE_MODES)[number];

export const UPDATE_CHECK_INTERVALS = ['manual', 'daily'] as const;
export type UpdateCheckInterval = (typeof UPDATE_CHECK_INTERVALS)[number];

export type UpdateCompareStatus = 'never_checked' | 'up_to_date' | 'update_available' | 'error';
export type SemVerBumpType = 'MAJOR' | 'MINOR' | 'PATCH' | 'NONE';

export type UpdateChangesMap = Partial<Record<ChangeCategoryKey, string[]>>;

export interface ReleaseManifestPayload {
  version: string;
  buildNumber: string;
  releaseStatus: ReleaseStatus | string;
  releaseDate: string;
  summary: string;
  downloadUrl: string;
  releaseNotesUrl: string;
  changes: UpdateChangesMap;
}

export interface UpdateStatusSummary {
  currentVersion: string;
  currentBuildNumber: string;
  currentReleaseStatus: ReleaseStatus;
  latestVersion: string;
  latestBuildNumber: string;
  latestReleaseStatus: string;
  latestReleaseDate: string;
  status: UpdateCompareStatus;
  bumpType: SemVerBumpType;
  hasUpdate: boolean;
  usedFallback: boolean;
  fallbackReason: string;
  sourceMode: UpdateSourceMode;
  manifestUrl: string;
  githubRepo: string;
  checkInterval: UpdateCheckInterval;
  lastCheckedAt: string | null;
  lastError: string;
  downloadUrl: string;
  releaseNotesUrl: string;
  summary: string;
  changes: UpdateChangesMap;
}

export interface UpdateExecutionLogItem {
  id: number;
  fromVersion: string;
  toVersion: string;
  sourceMode: UpdateSourceMode | string;
  backupFileName: string;
  backupChecksum: string;
  status: string;
  notes: string;
  downloadUrl: string;
  actorName: string;
  createdAt: string;
}

export const UPDATE_SOURCE_LABELS: Record<
  UpdateSourceMode,
  { label: string; description: string }
> = {
  local: {
    label: 'Manifest Lokal (Luring)',
    description: 'Membaca berkas /update-manifest.json lokal sebagai mode luring bawaan.',
  },
  manifest_url: {
    label: 'URL Manifest JSON',
    description: 'Mengambil metadata rilis dari URL HTTPS JSON eksternal dengan fallback lokal.',
  },
  github_repo: {
    label: 'GitHub Releases',
    description: 'Memeriksa rilis terbaru resmi melalui repositori GitHub (owner/repo).',
  },
};

const GITHUB_SLUG_REGEX = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export function isValidGithubRepoSlug(slug: string): boolean {
  const trimmed = slug.trim();
  if (!trimmed || trimmed.includes('..')) return false;
  return GITHUB_SLUG_REGEX.test(trimmed);
}

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0 || a >= 224) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower === 'ip6-localhost' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.localhost')
  ) {
    return true;
  }
  if (isBlockedIpv4(lower)) return true;
  if (
    lower === '::1' ||
    lower === '::' ||
    lower.startsWith('0:0:0:0:0:0:0:') ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('fe80') ||
    lower.startsWith('::ffff:')
  ) {
    return true;
  }
  return false;
}

export function validateSafeExternalHttpsUrl(
  rawUrl: string
): { valid: true; url: string } | { valid: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'URL manifest tidak boleh kosong.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Format URL manifest tidak valid.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'URL manifest eksternal wajib menggunakan protokol HTTPS.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, error: 'URL manifest tidak boleh mengandung kredensial.' };
  }
  if (isBlockedHost(parsed.hostname)) {
    return {
      valid: false,
      error: 'Host jaringan lokal, loopback, atau metadata privat tidak diizinkan.',
    };
  }
  return { valid: true, url: parsed.toString() };
}

export function sanitizeExternalLinkUrl(rawUrl?: string | null): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    if (parsed.username || parsed.password) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function parseTagVersion(rawTag: string): string | null {
  const cleaned = rawTag.trim().replace(/^v/i, '');
  if (!isValidSemVer(cleaned)) return null;
  return cleaned;
}

export function classifySemVerBump(
  currentVersion: string,
  candidateVersion: string
): SemVerBumpType {
  if (!isValidSemVer(currentVersion) || !isValidSemVer(candidateVersion)) {
    return 'NONE';
  }
  if (compareSemVer(candidateVersion, currentVersion) <= 0) {
    return 'NONE';
  }
  const cur = parseSemVer(currentVersion);
  const cand = parseSemVer(candidateVersion);
  if (cand.major > cur.major) return 'MAJOR';
  if (cand.minor > cur.minor) return 'MINOR';
  if (cand.patch > cur.patch) return 'PATCH';
  return 'NONE';
}

function normalizeChangesMap(raw: unknown): UpdateChangesMap {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Record<string, unknown>;
  const out: UpdateChangesMap = {};
  const keys: ChangeCategoryKey[] = ['added', 'changed', 'fixed', 'removed', 'security'];
  for (const key of keys) {
    const val = src[key];
    if (Array.isArray(val)) {
      const cleaned = val
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim())
        .slice(0, 25);
      if (cleaned.length > 0) out[key] = cleaned;
    }
  }
  return out;
}

export function normalizeRemoteManifestJson(raw: unknown): ReleaseManifestPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawVer = typeof obj.version === 'string' ? parseTagVersion(obj.version) : null;
  if (!rawVer) return null;

  const rawStatus =
    typeof obj.releaseStatus === 'string' &&
    (RELEASE_STATUSES as readonly string[]).includes(obj.releaseStatus)
      ? obj.releaseStatus
      : 'Stable';

  const rawDate =
    typeof obj.releaseDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(obj.releaseDate.trim())
      ? obj.releaseDate.trim().slice(0, 10)
      : APP_VERSION_INFO.releaseDate;

  return {
    version: rawVer,
    buildNumber:
      typeof obj.buildNumber === 'string' && obj.buildNumber.trim()
        ? obj.buildNumber.trim().slice(0, 64)
        : '-',
    releaseStatus: rawStatus,
    releaseDate: rawDate,
    summary:
      typeof obj.summary === 'string' && obj.summary.trim()
        ? obj.summary.trim().slice(0, 800)
        : `Pembaruan rilis v${rawVer}.`,
    downloadUrl: sanitizeExternalLinkUrl(
      typeof obj.downloadUrl === 'string' ? obj.downloadUrl : ''
    ),
    releaseNotesUrl: sanitizeExternalLinkUrl(
      typeof obj.releaseNotesUrl === 'string' ? obj.releaseNotesUrl : ''
    ),
    changes: normalizeChangesMap(obj.changes),
  };
}

export function normalizeGithubReleaseJson(raw: unknown): ReleaseManifestPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const tagName = typeof obj.tag_name === 'string' ? obj.tag_name : '';
  const parsedVer = parseTagVersion(tagName);
  if (!parsedVer) return null;

  const publishedAt =
    typeof obj.published_at === 'string' && /^\d{4}-\d{2}-\d{2}/.test(obj.published_at)
      ? obj.published_at.slice(0, 10)
      : APP_VERSION_INFO.releaseDate;

  let downloadUrl = '';
  if (Array.isArray(obj.assets)) {
    const firstAsset = obj.assets.find(
      (a): a is Record<string, unknown> =>
        Boolean(a && typeof a === 'object' && typeof (a as Record<string, unknown>).browser_download_url === 'string')
    );
    if (firstAsset) {
      downloadUrl = sanitizeExternalLinkUrl(String(firstAsset.browser_download_url));
    }
  }
  const htmlUrl = sanitizeExternalLinkUrl(typeof obj.html_url === 'string' ? obj.html_url : '');
  if (!downloadUrl) downloadUrl = htmlUrl;

  const bodyText = typeof obj.body === 'string' ? obj.body.trim() : '';
  const bodyLines = bodyText
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*]\s+/, '').trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .slice(0, 10);

  return {
    version: parsedVer,
    buildNumber: `gh-${publishedAt.replace(/-/g, '')}`,
    releaseStatus: obj.prerelease === true ? 'Release Candidate' : 'Stable',
    releaseDate: publishedAt,
    summary:
      typeof obj.name === 'string' && obj.name.trim()
        ? obj.name.trim().slice(0, 300)
        : `Rilis GitHub v${parsedVer}`,
    downloadUrl,
    releaseNotesUrl: htmlUrl,
    changes: bodyLines.length > 0 ? { changed: bodyLines } : {},
  };
}

export function getBuiltInFallbackManifest(): ReleaseManifestPayload {
  return {
    version: APP_VERSION_INFO.version,
    buildNumber: APP_VERSION_INFO.buildNumber,
    releaseStatus: APP_VERSION_INFO.releaseStatus,
    releaseDate: APP_VERSION_INFO.releaseDate,
    summary: APP_VERSION_INFO.description,
    downloadUrl: '',
    releaseNotesUrl: '',
    changes: {},
  };
}
