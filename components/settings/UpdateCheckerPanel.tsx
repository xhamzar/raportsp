'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpCircle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppContext';
import {
  AlertBox,
  Button,
  ConfirmDialog,
  Input,
  Modal,
  Select,
  TableSkeleton,
} from '@/components/ui/Primitives';
import { CHANGELOG_CATEGORY_META, type ChangeCategoryKey } from '@/lib/changelog';
import {
  UPDATE_SOURCE_LABELS,
  type UpdateCheckInterval,
  type UpdateExecutionLogItem,
  type UpdateSourceMode,
  type UpdateStatusSummary,
} from '@/lib/update-checker';
import { formatIndoDate, formatIndoDateTime } from '@/lib/utils';

interface SafeUpdateResult {
  backup: {
    id: number;
    fileName: string;
    sizeBytes: number;
    checksum: string;
  };
  log: UpdateExecutionLogItem;
  preflight: {
    sqliteBackupVerified: boolean;
    checksum: string;
    bumpType: string;
    semverCompatible: boolean;
    writableDataDir: boolean;
    needsPackageRollout: boolean;
  };
}

export function UpdateCheckerPanel({
  showConfig = false,
  showHistory = false,
  settingsHref = '/pengaturan?tab=pembaruan',
}: {
  showConfig?: boolean;
  showHistory?: boolean;
  settingsHref?: string;
}) {
  const { notify, refreshContext } = useApp();

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<UpdateStatusSummary | null>(null);
  const [logs, setLogs] = useState<UpdateExecutionLogItem[]>([]);
  const [canCreateBackup, setCanCreateBackup] = useState(false);
  const [canRollback, setCanRollback] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Config form state
  const [sourceMode, setSourceMode] = useState<UpdateSourceMode>('local');
  const [manifestUrl, setManifestUrl] = useState('');
  const [githubRepo, setGithubRepo] = useState('');
  const [checkInterval, setCheckInterval] = useState<UpdateCheckInterval>('daily');
  const [savingConfig, setSavingConfig] = useState(false);
  const [checking, setChecking] = useState(false);

  // Safe Update flow modal state
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [runningUpdate, setRunningUpdate] = useState(false);
  const [updateNotes, setUpdateNotes] = useState('');
  const [safeResult, setSafeResult] = useState<SafeUpdateResult | null>(null);

  // Rollback confirm dialog
  const [rollbackTarget, setRollbackTarget] = useState<{
    fileName: string;
    logId?: number;
  } | null>(null);
  const [rollingBack, setRollingBack] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/system/updates', { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(data.error || 'Gagal memuat status pemeriksaan versi.');
          return;
        }
        setSummary(data.summary);
        setLogs(data.logs || []);
        setCanCreateBackup(Boolean(data.canCreateBackup));
        setCanRollback(Boolean(data.canRollback));
        if (data.summary) {
          setSourceMode(data.summary.sourceMode);
          setManifestUrl(data.summary.manifestUrl || '');
          setGithubRepo(data.summary.githubRepo || '');
          setCheckInterval(data.summary.checkInterval || 'daily');
        }
      } catch {
        if (active) {
          setErrorMsg('Koneksi ke server aplikasi terganggu.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await fetch('/api/system/updates', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          sourceMode,
          manifestUrl,
          githubRepo,
          checkInterval,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify('error', data.error || 'Gagal menyimpan konfigurasi sumber pembaruan.');
        return;
      }
      setSummary(data.summary);
      notify('success', 'Konfigurasi sumber pemeriksaan pembaruan berhasil disimpan.');
      await refreshContext();
    } finally {
      setSavingConfig(false);
    }
  };

  const handleCheckNow = async () => {
    setChecking(true);
    try {
      const payload = showConfig
        ? {
            action: 'check',
            sourceMode,
            manifestUrl,
            githubRepo,
          }
        : { action: 'check' };
      const res = await fetch('/api/system/updates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify('error', data.error || 'Pemeriksaan versi terbaru gagal.');
        return;
      }
      const nextSummary = data.summary as UpdateStatusSummary;
      setSummary(nextSummary);
      await refreshContext();
      if (nextSummary.usedFallback) {
        notify('info', nextSummary.fallbackReason || 'Menggunakan fallback manifest lokal.');
      } else if (nextSummary.hasUpdate) {
        notify(
          'info',
          `Pembaruan v${nextSummary.latestVersion} (${nextSummary.bumpType}) tersedia.`
        );
      } else {
        notify(
          'success',
          `Aplikasi sudah mutakhir pada versi v${nextSummary.currentVersion}.`
        );
      }
    } finally {
      setChecking(false);
    }
  };

  const handleExecuteSafeUpdate = async () => {
    if (!summary) return;
    setRunningUpdate(true);
    try {
      const res = await fetch('/api/system/updates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          action: 'apply_safe_update',
          targetVersion: summary.latestVersion,
          notes: updateNotes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify('error', data.error || 'Gagal menjalankan alur update aman.');
        return;
      }
      setSafeResult({
        backup: data.backup,
        log: data.log,
        preflight: data.preflight,
      });
      if (data.logs) setLogs(data.logs);
      if (data.summary) setSummary(data.summary);
      setUpdateNotes('');
      await refreshContext();
      notify(
        'success',
        `Cadangan pra-update ${data.backup?.fileName || ''} berhasil dibuat dan diverifikasi.`
      );
    } finally {
      setRunningUpdate(false);
    }
  };

  const handleConfirmRollback = async () => {
    if (!rollbackTarget) return;
    setRollingBack(true);
    try {
      const res = await fetch('/api/system/updates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          action: 'rollback',
          fileName: rollbackTarget.fileName,
          logId: rollbackTarget.logId,
          confirmed: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify('error', data.error || 'Gagal memulihkan database pra-update.');
        return;
      }
      if (data.logs) setLogs(data.logs);
      setRollbackTarget(null);
      await refreshContext();
      notify('success', data.message || 'Database berhasil dipulihkan dari snapshot pra-update.');
    } finally {
      setRollingBack(false);
    }
  };

  if (loading && !summary) {
    return <TableSkeleton rows={4} />;
  }

  if (errorMsg && !summary) {
    return <AlertBox variant="error">{errorMsg}</AlertBox>;
  }

  if (!summary) return null;

  const changeCategories: ChangeCategoryKey[] = ['added', 'changed', 'fixed', 'removed', 'security'];
  const hasChangeDetails = changeCategories.some(
    (k) => Array.isArray(summary.changes[k]) && (summary.changes[k]?.length || 0) > 0
  );

  return (
    <div className="space-y-5">
      {/* Kartu Utama Update Checker */}
      <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>Pemeriksaan Versi Terbaru (Khusus Administrator)</span>
              <span aria-hidden="true">·</span>
              <span>{UPDATE_SOURCE_LABELS[summary.sourceMode].label}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {summary.lastCheckedAt
                  ? `Terakhir dicek ${formatIndoDateTime(summary.lastCheckedAt)}`
                  : 'Belum pernah diperiksa'}
              </span>
            </div>
            <h2 className="font-[family-name:var(--font-display)] text-base font-bold text-slate-900 dark:text-slate-100 mt-1 flex items-center gap-2">
              {summary.hasUpdate ? (
                <ArrowUpCircle className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              <span>
                {summary.hasUpdate
                  ? `Pembaruan v${summary.latestVersion} (${summary.bumpType}) Tersedia`
                  : `Aplikasi Mutakhir pada Versi v${summary.currentVersion}`}
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={handleCheckNow} loading={checking}>
              <RefreshCw className="w-3.5 h-3.5" />
              Periksa Pembaruan Sekarang
            </Button>
            {canCreateBackup && (
              <Button
                size="sm"
                onClick={() => {
                  setSafeResult(null);
                  setUpdateModalOpen(true);
                }}
              >
                <DatabaseBackup className="w-3.5 h-3.5" />
                {summary.hasUpdate
                  ? 'Cadangkan SQLite & Mulai Update Aman'
                  : 'Cadangkan & Verifikasi Sistem'}
              </Button>
            )}
            {!showConfig && (
              <Link href={settingsHref}>
                <Button variant="ghost" size="sm">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Atur Sumber
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Peringatan Fallback atau Status Pembaruan */}
        {summary.usedFallback && summary.fallbackReason && (
          <AlertBox variant="warning" title="Mode Fallback Lokal Aktif">
            {summary.fallbackReason}
          </AlertBox>
        )}

        {summary.hasUpdate && summary.bumpType === 'MAJOR' && (
          <AlertBox variant="warning" title="Pembaruan MAJOR (Perubahan Besar)">
            Versi v{summary.latestVersion} merupakan kenaikan MAJOR dari v{summary.currentVersion}.
            Pastikan cadangan SQLite pra-update dibuat dan diunduh sebelum menerapkan perubahan.
          </AlertBox>
        )}

        {/* Perbandingan Versi Terpasang vs Terbaru */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Versi Terpasang Saat Ini
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
              v{summary.currentVersion}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {summary.currentReleaseStatus} · Build {summary.currentBuildNumber}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Versi Rilis Terbaru Terdeteksi
            </p>
            <p
              className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                summary.hasUpdate
                  ? 'text-[#1D4ED8] dark:text-blue-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              v{summary.latestVersion}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {summary.latestReleaseStatus} · Dirilis {formatIndoDate(summary.latestReleaseDate)}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Status & Jenis Kenaikan SemVer
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {summary.hasUpdate
                ? `Pembaruan ${summary.bumpType} Tersedia`
                : 'Sudah Versi Terbaru'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Jadwal cek: {summary.checkInterval === 'daily' ? 'Harian (24 jam)' : 'Manual'}
            </p>
          </div>
        </div>

        {/* Ringkasan Rilis Terdeteksi */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Catatan Rilis v{summary.latestVersion}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {summary.summary}
          </p>

          {hasChangeDetails && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              {changeCategories.map((cat) => {
                const items = summary.changes[cat];
                if (!items || items.length === 0) return null;
                const meta = CHANGELOG_CATEGORY_META[cat];
                return (
                  <div key={cat} className="space-y-1">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {meta.label}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        · {meta.indonesianLabel}
                      </span>
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {items.slice(0, 4).map((line, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {line}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}

          {(summary.downloadUrl || summary.releaseNotesUrl) && (
            <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
              {summary.downloadUrl && (
                <a
                  href={summary.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#1D4ED8] hover:underline font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Paket Rilis Resmi
                </a>
              )}
              {summary.releaseNotesUrl && (
                <a
                  href={summary.releaseNotesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Lihat Catatan Rilis Eksternal
                </a>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Pengaturan Sumber Update Checker (di /pengaturan?tab=pembaruan) */}
      {showConfig && (
        <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Konfigurasi Sumber Pemeriksaan Versi
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pilih sumber pemeriksaan versi terbaru. Jika sumber daring tidak terjangkau, sistem
                otomatis jatuh balik ke manifest lokal.
              </p>
            </div>
            <ShieldCheck className="w-4 h-4 text-[#0F2942] dark:text-blue-400 shrink-0" />
          </div>

          <form onSubmit={handleSaveConfig} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Select
                label="Sumber Update Checker"
                value={sourceMode}
                onChange={(e) => setSourceMode(e.target.value as UpdateSourceMode)}
              >
                <option value="local">Manifest Lokal (Luring / /update-manifest.json)</option>
                <option value="manifest_url">URL Manifest JSON Eksternal (HTTPS)</option>
                <option value="github_repo">GitHub Releases API (owner/repo)</option>
              </Select>

              <Select
                label="Jadwal Pemeriksaan Otomatis Admin"
                value={checkInterval}
                onChange={(e) => setCheckInterval(e.target.value as UpdateCheckInterval)}
              >
                <option value="daily">Pemeriksaan Harian (setiap 24 jam saat Admin masuk)</option>
                <option value="manual">Manual Saja (saat tombol Periksa diklik)</option>
              </Select>
            </div>

            {sourceMode === 'manifest_url' && (
              <Input
                label="URL Manifest JSON (Wajib HTTPS Publik)"
                type="url"
                value={manifestUrl}
                onChange={(e) => setManifestUrl(e.target.value)}
                placeholder="https://rilis.sekolah.sch.id/update-manifest.json"
                hint="Alamat jaringan privat/localhost ditolak otomatis untuk menjaga keamanan server."
                required
              />
            )}

            {sourceMode === 'github_repo' && (
              <Input
                label="Repositori GitHub (format pemilik/nama-repo)"
                value={githubRepo}
                onChange={(e) => setGithubRepo(e.target.value)}
                placeholder="contoh: sekolahkita/raport-kurikulum-merdeka"
                hint="Sistem akan membaca tag rilis terbaru resmi dari GitHub Releases API."
                required
              />
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button type="button" variant="outline" onClick={handleCheckNow} loading={checking}>
                <RefreshCw className="w-4 h-4" />
                Uji & Periksa Sumber Ini
              </Button>
              <Button type="submit" loading={savingConfig}>
                Simpan Konfigurasi Sumber
              </Button>
            </div>
          </form>
        </section>
      )}

      {/* Riwayat Eksekusi Update Aman & Rollback */}
      {showHistory && (
        <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Riwayat Persiapan & Pembaruan Aman
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Setiap alur update otomatis mencadangkan database SQLite sebelum penerapan.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="data-table text-left text-xs w-full">
              <thead>
                <tr>
                  <th className="py-3 px-4 font-semibold col-id">Waktu & Pelaksana</th>
                  <th className="py-3 px-4 font-semibold col-a col-sep">Transisi Versi</th>
                  <th className="py-3 px-4 font-semibold col-b col-sep">Status</th>
                  <th className="py-3 px-4 font-semibold col-c col-sep">Snapshot Pra-Update</th>
                  <th className="py-3 px-4 font-semibold text-right col-action col-sep">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      Belum ada riwayat proses pembaruan aplikasi yang dijalankan.
                    </td>
                  </tr>
                ) : (
                  logs.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 px-4 col-id">
                        <p className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatIndoDateTime(row.createdAt)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {row.actorName} · {row.sourceMode}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums col-a col-sep">
                        v{row.fromVersion} → v{row.toVersion}
                      </td>
                      <td className="py-2.5 px-4 col-b col-sep">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          {row.status}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs truncate">
                          {row.notes}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] col-c col-sep">
                        <p className="text-slate-800 dark:text-slate-200">{row.backupFileName}</p>
                        {row.backupChecksum && row.backupChecksum !== '-' && (
                          <p className="text-slate-400">SHA256 {row.backupChecksum.slice(0, 14)}...</p>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right col-action col-sep">
                        <div className="inline-flex items-center gap-1.5">
                          <a href={`/api/backup?download=${encodeURIComponent(row.backupFileName)}`}>
                            <Button size="sm" variant="outline">
                              <Download className="w-3.5 h-3.5" />
                              Unduh DB
                            </Button>
                          </a>
                          {canRollback && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setRollbackTarget({
                                  fileName: row.backupFileName,
                                  logId: row.id,
                                })
                              }
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Pulihkan
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal Alur Update Aman (Auto-Backup SQLite + Verifikasi + Penerapan) */}
      <Modal
        open={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
        title={`Alur Pembaruan Aman — Target v${summary.latestVersion}`}
        subtitle="Sistem mencadangkan database SQLite lokal secara otomatis sebelum paket pembaruan diterapkan."
        maxWidth="max-w-2xl"
      >
        {!safeResult ? (
          <div className="space-y-4">
            <AlertBox variant="info" title="Tahapan Alur Update Aman">
              1. Membuat snapshot database SQLite lengkap beserta checksum SHA-256.
              <br />
              2. Memverifikasi hak tulis penyimpanan dan kecocokan versi SemVer (v
              {summary.currentVersion} → v{summary.latestVersion}).
              <br />
              3. Mencatat riwayat pembaruan dan menyiapkan tautan paket/panduan restart aman.
            </AlertBox>

            <Input
              label="Catatan Pembaruan (Opsional)"
              value={updateNotes}
              onChange={(e) => setUpdateNotes(e.target.value)}
              placeholder={`Mis. Pemeliharaan menuju v${summary.latestVersion}`}
            />

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setUpdateModalOpen(false)}>
                Batal
              </Button>
              <Button onClick={handleExecuteSafeUpdate} loading={runningUpdate}>
                <DatabaseBackup className="w-4 h-4" />
                Cadangkan SQLite & Jalankan Update Aman
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <AlertBox variant="success" title="Cadangan Pra-Update & Verifikasi Berhasil">
              Snapshot SQLite <strong>{safeResult.backup.fileName}</strong> (
              {Math.round(safeResult.backup.sizeBytes / 1024)} KB) tersimpan aman. Checksum
              SHA-256: <span className="font-mono">{safeResult.backup.checksum.slice(0, 24)}...</span>
            </AlertBox>

            <div className="border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              <div className="px-3.5 py-2.5 flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">
                  1. Snapshot Database SQLite Pra-Update
                </span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Terverifikasi
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">
                  2. Kesiapan Direktori Penyimpanan Lokal
                </span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Siap Tulis
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">
                  3. Status Pembaruan Aplikasi
                </span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {safeResult.log.status}
                </span>
              </div>
            </div>

            {safeResult.preflight.needsPackageRollout && (
              <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Langkah Lanjutan Penerapan Paket:
                </p>
                <p>
                  Unduh salinan cadangan `.db` di bawah untuk arsip operator, lalu pasang paket
                  rilis v{safeResult.log.toVersion} dan jalankan ulang server aplikasi agar proses
                  kompilasi baru aktif tanpa mengganggu data sekolah.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`/api/backup?download=${encodeURIComponent(safeResult.backup.fileName)}`}
                >
                  <Button variant="outline" size="sm">
                    <Download className="w-3.5 h-3.5" />
                    Unduh Cadangan Pra-Update (.db)
                  </Button>
                </a>
                {summary.downloadUrl && (
                  <a href={summary.downloadUrl} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm">
                      <ExternalLink className="w-3.5 h-3.5" />
                      Unduh Paket v{safeResult.log.toVersion}
                    </Button>
                  </a>
                )}
              </div>
              <Button size="sm" onClick={() => setUpdateModalOpen(false)}>
                Selesai
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Konfirmasi Rollback Pra-Update */}
      <ConfirmDialog
        open={Boolean(rollbackTarget)}
        onClose={() => setRollbackTarget(null)}
        onConfirm={handleConfirmRollback}
        title="Pulihkan Database dari Snapshot Pra-Update"
        message={`Database aktif akan dipulihkan ke salinan "${rollbackTarget?.fileName}". Perubahan data setelah snapshot tersebut akan digantikan oleh salinan pra-update.`}
        confirmLabel="Ya, Pulihkan Snapshot"
        danger
        loading={rollingBack}
      />
    </div>
  );
}
