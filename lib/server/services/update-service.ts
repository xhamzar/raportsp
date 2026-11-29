import fs from 'node:fs';
import path from 'node:path';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/lib/server/db';
import { appUpdateConfigs, appUpdateLogs, notifications } from '@/lib/server/db/schema';
import { logAudit, type AuthenticatedUser } from '@/lib/server/auth/session';
import {
  createDatabaseBackup,
  getBackupDir,
  restoreDatabaseFromBackup,
} from '@/lib/server/services/backup-service';
import { APP_VERSION_INFO, compareSemVer, isValidSemVer } from '@/lib/version';
import {
  classifySemVerBump,
  getBuiltInFallbackManifest,
  isValidGithubRepoSlug,
  normalizeGithubReleaseJson,
  normalizeRemoteManifestJson,
  sanitizeExternalLinkUrl,
  UPDATE_CHECK_INTERVALS,
  UPDATE_SOURCE_MODES,
  validateSafeExternalHttpsUrl,
  type ReleaseManifestPayload,
  type UpdateCheckInterval,
  type UpdateChangesMap,
  type UpdateCompareStatus,
  type UpdateExecutionLogItem,
  type UpdateSourceMode,
  type UpdateStatusSummary,
} from '@/lib/update-checker';

const CONFIG_KEY = 'default';
const MAX_REMOTE_JSON_BYTES = 512 * 1024; // 512 KB
const REMOTE_TIMEOUT_MS = 5000;
const DAILY_INTERVAL_MS = 24 * 60 * 60 * 1000;

export function isSystemUpdateAdmin(user: Pick<AuthenticatedUser, 'roleCode'> | null | undefined): boolean {
  if (!user) return false;
  return user.roleCode === 'SUPER_ADMIN' || user.roleCode === 'ADMIN_SEKOLAH';
}

export function readLocalFallbackManifest(): ReleaseManifestPayload {
  try {
    const publicDir = path.resolve(process.cwd(), 'public');
    const targetPath = path.resolve(publicDir, 'update-manifest.json');
    if (!targetPath.startsWith(publicDir + path.sep) || !fs.existsSync(targetPath)) {
      return getBuiltInFallbackManifest();
    }
    const rawText = fs.readFileSync(targetPath, 'utf-8');
    const parsed = JSON.parse(rawText) as unknown;
    return normalizeRemoteManifestJson(parsed) ?? getBuiltInFallbackManifest();
  } catch {
    return getBuiltInFallbackManifest();
  }
}

async function readResponseTextLimited(res: Response, maxBytes: number): Promise<string> {
  const lenHeader = res.headers.get('content-length');
  if (lenHeader && Number(lenHeader) > maxBytes) {
    throw new Error('Ukuran berkas manifest melebihi batas aman (512 KB).');
  }
  const text = await res.text();
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    throw new Error('Ukuran berkas manifest melebihi batas aman (512 KB).');
  }
  return text;
}

export async function getOrInitUpdateConfig() {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(appUpdateConfigs)
    .where(eq(appUpdateConfigs.configKey, CONFIG_KEY))
    .limit(1);
  if (existing) return existing;

  const now = new Date().toISOString();
  const [inserted] = await db
    .insert(appUpdateConfigs)
    .values({
      configKey: CONFIG_KEY,
      sourceMode: 'local',
      manifestUrl: '',
      githubRepo: '',
      checkInterval: 'daily',
      lastCheckedAt: null,
      lastStatus: 'never_checked',
      latestVersion: APP_VERSION_INFO.version,
      latestBuildNumber: APP_VERSION_INFO.buildNumber,
      latestReleaseStatus: APP_VERSION_INFO.releaseStatus,
      latestReleaseDate: APP_VERSION_INFO.releaseDate,
      latestSummary: APP_VERSION_INFO.description,
      latestDownloadUrl: '',
      latestReleaseNotesUrl: '',
      latestChangesJson: '{}',
      usedFallback: false,
      lastError: '',
      updatedAt: now,
    })
    .returning();
  return inserted;
}

function safeParseChangesJson(raw: string): UpdateChangesMap {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as UpdateChangesMap;
  } catch {
    return {};
  }
}

export function buildSummaryFromConfig(
  cfg: Awaited<ReturnType<typeof getOrInitUpdateConfig>>
): UpdateStatusSummary {
  const currentVersion = APP_VERSION_INFO.version;
  const candidate = isValidSemVer(cfg.latestVersion) ? cfg.latestVersion : currentVersion;
  const cmp = compareSemVer(candidate, currentVersion);
  const bumpType = classifySemVerBump(currentVersion, candidate);
  const hasUpdate = cmp > 0;

  let status: UpdateCompareStatus = 'never_checked';
  if (cfg.lastStatus === 'error') status = 'error';
  else if (hasUpdate) status = 'update_available';
  else if (cfg.lastCheckedAt) status = 'up_to_date';

  const sourceMode = (UPDATE_SOURCE_MODES as readonly string[]).includes(cfg.sourceMode)
    ? (cfg.sourceMode as UpdateSourceMode)
    : 'local';
  const checkInterval = (UPDATE_CHECK_INTERVALS as readonly string[]).includes(cfg.checkInterval)
    ? (cfg.checkInterval as UpdateCheckInterval)
    : 'daily';

  return {
    currentVersion,
    currentBuildNumber: APP_VERSION_INFO.buildNumber,
    currentReleaseStatus: APP_VERSION_INFO.releaseStatus,
    latestVersion: candidate,
    latestBuildNumber: cfg.latestBuildNumber || APP_VERSION_INFO.buildNumber,
    latestReleaseStatus: cfg.latestReleaseStatus || APP_VERSION_INFO.releaseStatus,
    latestReleaseDate: cfg.latestReleaseDate || APP_VERSION_INFO.releaseDate,
    status,
    bumpType,
    hasUpdate,
    usedFallback: Boolean(cfg.usedFallback),
    fallbackReason: cfg.usedFallback ? cfg.lastError : '',
    sourceMode,
    manifestUrl: cfg.manifestUrl || '',
    githubRepo: cfg.githubRepo || '',
    checkInterval,
    lastCheckedAt: cfg.lastCheckedAt || null,
    lastError: cfg.lastError || '',
    downloadUrl: sanitizeExternalLinkUrl(cfg.latestDownloadUrl),
    releaseNotesUrl: sanitizeExternalLinkUrl(cfg.latestReleaseNotesUrl),
    summary: cfg.latestSummary || APP_VERSION_INFO.description,
    changes: safeParseChangesJson(cfg.latestChangesJson),
  };
}

export async function getUpdateSummary(): Promise<UpdateStatusSummary> {
  const cfg = await getOrInitUpdateConfig();
  return buildSummaryFromConfig(cfg);
}

export async function saveUpdateConfig(input: {
  sourceMode: UpdateSourceMode;
  manifestUrl?: string;
  githubRepo?: string;
  checkInterval: UpdateCheckInterval;
}): Promise<{ ok: true; summary: UpdateStatusSummary } | { ok: false; error: string }> {
  const cleanUrl = (input.manifestUrl || '').trim();
  const cleanRepo = (input.githubRepo || '').trim();

  if (input.sourceMode === 'manifest_url') {
    const check = validateSafeExternalHttpsUrl(cleanUrl);
    if (!check.valid) {
      return { ok: false, error: check.error };
    }
  }

  if (input.sourceMode === 'github_repo') {
    if (!isValidGithubRepoSlug(cleanRepo)) {
      return {
        ok: false,
        error: 'Format repositori GitHub tidak valid. Gunakan format pemilik/repositori.',
      };
    }
  }

  const cfg = await getOrInitUpdateConfig();
  const db = getDb();
  const now = new Date().toISOString();

  const [updated] = await db
    .update(appUpdateConfigs)
    .set({
      sourceMode: input.sourceMode,
      manifestUrl: cleanUrl,
      githubRepo: cleanRepo,
      checkInterval: input.checkInterval,
      updatedAt: now,
    })
    .where(eq(appUpdateConfigs.id, cfg.id))
    .returning();

  return { ok: true, summary: buildSummaryFromConfig(updated) };
}

export interface CheckUpdatesOptions {
  sourceMode?: UpdateSourceMode;
  manifestUrl?: string;
  githubRepo?: string;
  fetchImpl?: typeof fetch;
}

export async function checkForUpdates(
  options?: CheckUpdatesOptions
): Promise<UpdateStatusSummary> {
  const cfg = await getOrInitUpdateConfig();
  const effectiveMode: UpdateSourceMode =
    options?.sourceMode ||
    ((UPDATE_SOURCE_MODES as readonly string[]).includes(cfg.sourceMode)
      ? (cfg.sourceMode as UpdateSourceMode)
      : 'local');
  const effectiveManifestUrl = (options?.manifestUrl ?? cfg.manifestUrl ?? '').trim();
  const effectiveGithubRepo = (options?.githubRepo ?? cfg.githubRepo ?? '').trim();
  const doFetch = options?.fetchImpl ?? fetch;

  let resolvedManifest: ReleaseManifestPayload | null = null;
  let usedFallback = false;
  let lastError = '';

  if (effectiveMode === 'local') {
    resolvedManifest = readLocalFallbackManifest();
  } else if (effectiveMode === 'manifest_url') {
    const urlCheck = validateSafeExternalHttpsUrl(effectiveManifestUrl);
    if (!urlCheck.valid) {
      lastError = urlCheck.error;
      usedFallback = true;
      resolvedManifest = readLocalFallbackManifest();
    } else {
      try {
        const res = await doFetch(urlCheck.url, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'User-Agent': `SEKOLAHKITA-UpdateChecker/${APP_VERSION_INFO.version}`,
          },
          redirect: 'error',
          signal: AbortSignal.timeout(REMOTE_TIMEOUT_MS),
          cache: 'no-store',
        });
        if (!res.ok) {
          throw new Error(`Server manifest mengembalikan HTTP ${res.status}.`);
        }
        const rawText = await readResponseTextLimited(res, MAX_REMOTE_JSON_BYTES);
        const parsedJson = JSON.parse(rawText) as unknown;
        const normalized = normalizeRemoteManifestJson(parsedJson);
        if (!normalized) {
          throw new Error('Struktur JSON manifest rilis tidak valid atau versi bukan SemVer.');
        }
        resolvedManifest = normalized;
      } catch (err) {
        lastError =
          err instanceof Error
            ? `Sumber manifest jarak jauh gagal diakses (${err.message}); memakai fallback manifest lokal.`
            : 'Sumber manifest jarak jauh gagal diakses; memakai fallback manifest lokal.';
        usedFallback = true;
        resolvedManifest = readLocalFallbackManifest();
      }
    }
  } else if (effectiveMode === 'github_repo') {
    if (!isValidGithubRepoSlug(effectiveGithubRepo)) {
      lastError = 'Format repositori GitHub tidak valid; memakai fallback manifest lokal.';
      usedFallback = true;
      resolvedManifest = readLocalFallbackManifest();
    } else {
      const ghUrl = `https://api.github.com/repos/${effectiveGithubRepo}/releases/latest`;
      try {
        const res = await doFetch(ghUrl, {
          method: 'GET',
          headers: {
            Accept: 'application/vnd.github+json',
            'User-Agent': `SEKOLAHKITA-UpdateChecker/${APP_VERSION_INFO.version}`,
          },
          redirect: 'error',
          signal: AbortSignal.timeout(REMOTE_TIMEOUT_MS),
          cache: 'no-store',
        });
        if (!res.ok) {
          throw new Error(`GitHub Releases API mengembalikan HTTP ${res.status}.`);
        }
        const rawText = await readResponseTextLimited(res, MAX_REMOTE_JSON_BYTES);
        const parsedJson = JSON.parse(rawText) as unknown;
        const normalized = normalizeGithubReleaseJson(parsedJson);
        if (!normalized) {
          throw new Error('Tag rilis GitHub tidak sesuai standar SemVer 2.0.0.');
        }
        resolvedManifest = normalized;
      } catch (err) {
        lastError =
          err instanceof Error
            ? `GitHub Releases gagal diakses (${err.message}); memakai fallback manifest lokal.`
            : 'GitHub Releases gagal diakses; memakai fallback manifest lokal.';
        usedFallback = true;
        resolvedManifest = readLocalFallbackManifest();
      }
    }
  }

  const finalManifest = resolvedManifest ?? getBuiltInFallbackManifest();
  const cmp = compareSemVer(finalManifest.version, APP_VERSION_INFO.version);
  const nextStatus: UpdateCompareStatus =
    cmp > 0 ? 'update_available' : 'up_to_date';

  const now = new Date().toISOString();
  const db = getDb();
  const [updated] = await db
    .update(appUpdateConfigs)
    .set({
      lastCheckedAt: now,
      lastStatus: nextStatus,
      latestVersion: finalManifest.version,
      latestBuildNumber: finalManifest.buildNumber,
      latestReleaseStatus: String(finalManifest.releaseStatus),
      latestReleaseDate: finalManifest.releaseDate,
      latestSummary: finalManifest.summary,
      latestDownloadUrl: sanitizeExternalLinkUrl(finalManifest.downloadUrl),
      latestReleaseNotesUrl: sanitizeExternalLinkUrl(finalManifest.releaseNotesUrl),
      latestChangesJson: JSON.stringify(finalManifest.changes || {}),
      usedFallback,
      lastError,
      updatedAt: now,
    })
    .where(eq(appUpdateConfigs.id, cfg.id))
    .returning();

  return buildSummaryFromConfig(updated);
}

export async function maybeAutoCheckIfDailyStale(): Promise<UpdateStatusSummary> {
  const cfg = await getOrInitUpdateConfig();
  if (cfg.checkInterval !== 'daily') {
    return buildSummaryFromConfig(cfg);
  }
  const lastMs = cfg.lastCheckedAt ? Date.parse(cfg.lastCheckedAt) : 0;
  const isStale = !lastMs || Number.isNaN(lastMs) || Date.now() - lastMs > DAILY_INTERVAL_MS;
  if (!isStale) {
    return buildSummaryFromConfig(cfg);
  }
  try {
    return await checkForUpdates();
  } catch {
    return buildSummaryFromConfig(cfg);
  }
}

export async function listUpdateLogs(): Promise<UpdateExecutionLogItem[]> {
  const db = getDb();
  return db.select().from(appUpdateLogs).orderBy(desc(appUpdateLogs.createdAt)).limit(30);
}

export async function executeSafeUpdateFlow(params: {
  user: AuthenticatedUser;
  targetVersion?: string;
  notes?: string;
}) {
  const summary = await getUpdateSummary();
  const resolvedTarget =
    params.targetVersion && isValidSemVer(params.targetVersion)
      ? params.targetVersion
      : summary.latestVersion || APP_VERSION_INFO.version;

  // 1. Wajib buat snapshot cadangan database SQLite terlebih dahulu
  const backup = await createDatabaseBackup({
    userId: params.user.id,
    notes: `Pra-update otomatis menuju v${resolvedTarget}`,
  });

  // 2. Verifikasi kesiapan direktori tulis dan kompatibilitas SemVer
  const backupDir = getBackupDir();
  fs.accessSync(backupDir, fs.constants.W_OK);

  const cmp = compareSemVer(resolvedTarget, APP_VERSION_INFO.version);
  const bumpType = classifySemVerBump(APP_VERSION_INFO.version, resolvedTarget);
  const statusLabel = cmp > 0 ? 'Siap Diterapkan' : 'Selesai';
  const noteText =
    params.notes?.trim() ||
    (cmp > 0
      ? `Cadangan pra-update SHA-256 dibuat. Pembaruan ${bumpType} menuju v${resolvedTarget} siap diterapkan.`
      : `Verifikasi sistem dan cadangan pengaman v${APP_VERSION_INFO.version} selesai.`);

  const now = new Date().toISOString();
  const db = getDb();
  const [logRow] = await db
    .insert(appUpdateLogs)
    .values({
      fromVersion: APP_VERSION_INFO.version,
      toVersion: resolvedTarget,
      sourceMode: summary.sourceMode,
      backupFileName: backup.fileName,
      backupChecksum: backup.checksum,
      status: statusLabel,
      notes: noteText,
      downloadUrl: summary.downloadUrl,
      executedByUserId: params.user.id,
      actorName: params.user.fullName,
      createdAt: now,
    })
    .returning();

  await logAudit({
    userId: params.user.id,
    actorName: params.user.fullName,
    action: 'SAFE_UPDATE_PREPARE',
    entityType: 'system_update',
    entityId: logRow.id,
    details: `Menjalankan alur update aman v${APP_VERSION_INFO.version} -> v${resolvedTarget} dengan cadangan ${backup.fileName}.`,
  });

  if (cmp > 0) {
    await db.insert(notifications).values({
      userId: params.user.id,
      title: `Pembaruan v${resolvedTarget} Disiapkan`,
      message: `Cadangan database pra-update (${backup.fileName}) berhasil dibuat sebelum pemasangan paket v${resolvedTarget}.`,
      category: 'Sistem',
      isRead: false,
      linkHref: '/pengaturan?tab=pembaruan',
      createdAt: now,
    });
  }

  return {
    ok: true as const,
    backup,
    log: logRow,
    preflight: {
      sqliteBackupVerified: true,
      checksum: backup.checksum,
      bumpType,
      semverCompatible: bumpType !== 'MAJOR',
      writableDataDir: true,
      needsPackageRollout: cmp > 0,
    },
  };
}

export async function rollbackUpdateBackup(params: {
  user: AuthenticatedUser;
  fileName: string;
  logId?: number;
}): Promise<{ ok: boolean; message: string }> {
  const result = await restoreDatabaseFromBackup(params.fileName);
  if (!result.ok) {
    return result;
  }

  const db = getDb();
  const now = new Date().toISOString();
  if (params.logId) {
    await db
      .update(appUpdateLogs)
      .set({ status: 'Dipulihkan' })
      .where(eq(appUpdateLogs.id, params.logId));
  }

  await db.insert(appUpdateLogs).values({
    fromVersion: APP_VERSION_INFO.version,
    toVersion: APP_VERSION_INFO.version,
    sourceMode: 'local',
    backupFileName: path.basename(params.fileName),
    backupChecksum: '-',
    status: 'Dipulihkan',
    notes: `Database dipulihkan dari snapshot pra-update ${path.basename(params.fileName)}.`,
    downloadUrl: '',
    executedByUserId: params.user.id,
    actorName: params.user.fullName,
    createdAt: now,
  });

  await logAudit({
    userId: params.user.id,
    actorName: params.user.fullName,
    action: 'ROLLBACK_UPDATE_BACKUP',
    entityType: 'system_update',
    details: result.message,
  });

  return result;
}
