'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Cpu,
  History,
  Info,
  Layers,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { useApp } from '@/components/providers/AppContext';
import { UpdateCheckerPanel } from '@/components/settings/UpdateCheckerPanel';
import { Button } from '@/components/ui/Primitives';
import { CHANGELOG_CATEGORY_META, CHANGELOG_ENTRIES } from '@/lib/changelog';
import { formatIndoDate } from '@/lib/utils';
import {
  APP_VERSION_INFO,
  RELEASE_STATUSES,
  RELEASE_STATUS_DESCRIPTIONS,
  SEMVER_UPGRADE_RULES,
} from '@/lib/version';

export default function TentangAplikasiPage() {
  const { user, school } = useApp();
  const isUpdateAdmin =
    user?.roleCode === 'SUPER_ADMIN' || user?.roleCode === 'ADMIN_SEKOLAH';
  const latestRelease = CHANGELOG_ENTRIES[0];

  return (
    <AppShell title="Informasi Aplikasi">
      <div className="space-y-6">
        {/* Identitas Aplikasi & Ringkasan Versi Aktif */}
        <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start gap-4 min-w-0">
              <img
                src={school?.logoUrl || '/images/school-crest.jpg'}
                alt={APP_VERSION_INFO.appName}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-md object-cover border border-slate-200 dark:border-slate-700 bg-white shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Informasi Aplikasi · {APP_VERSION_INFO.semverSpec}
                </p>
                <h1 className="font-[family-name:var(--font-display)] text-xl font-bold text-slate-900 dark:text-slate-100 text-balance mt-0.5">
                  {APP_VERSION_INFO.appFullName}
                </h1>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                  {APP_VERSION_INFO.description}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    Versi {APP_VERSION_INFO.version}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Build {APP_VERSION_INFO.buildNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    Status: {APP_VERSION_INFO.releaseStatus}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Dirilis {formatIndoDate(APP_VERSION_INFO.releaseDate)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link href="/changelog">
                <Button size="sm">
                  <History className="w-4 h-4" />
                  Riwayat Pembaruan
                </Button>
              </Link>
              <Link href="/dashboard">
                <Button variant="outline" size="sm">
                  Kembali ke Beranda
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Grid Informasi Versi SemVer 2.0.0 */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Nama Aplikasi</span>
              <Info className="w-4 h-4 text-[#0F2942] dark:text-blue-400" />
            </div>
            <p className="mt-2 font-[family-name:var(--font-display)] text-base font-bold text-slate-900 dark:text-slate-100">
              {APP_VERSION_INFO.appName}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
              Sistem Manajemen Sekolah
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Nomor Versi (SemVer)</span>
              <Tag className="w-4 h-4 text-[#0F2942] dark:text-blue-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {APP_VERSION_INFO.version}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              MAJOR {APP_VERSION_INFO.major} · MINOR {APP_VERSION_INFO.minor} · PATCH{' '}
              {APP_VERSION_INFO.patch}
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Build Number</span>
              <Cpu className="w-4 h-4 text-[#0F2942] dark:text-blue-400" />
            </div>
            <p className="mt-2 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {APP_VERSION_INFO.buildNumber}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Terintegrasi package.json
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Status Rilis</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 font-[family-name:var(--font-display)] text-lg font-bold text-emerald-700 dark:text-emerald-400">
              {APP_VERSION_INFO.releaseStatus}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
              {RELEASE_STATUS_DESCRIPTIONS[APP_VERSION_INFO.releaseStatus]}
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Tanggal Rilis</span>
              <Calendar className="w-4 h-4 text-[#0F2942] dark:text-blue-400" />
            </div>
            <p className="mt-2 font-[family-name:var(--font-display)] text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {formatIndoDate(APP_VERSION_INFO.releaseDate)}
            </p>
            <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              ISO {APP_VERSION_INFO.releaseDate}
            </p>
          </div>
        </section>

        {/* Pemeriksaan Versi & Update Aman (Khusus Administrator) */}
        {isUpdateAdmin && <UpdateCheckerPanel showConfig={false} showHistory={false} />}

        {/* Siklus Status Rilis & Aturan Kenaikan Versi */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Siklus Status Rilis */}
          <div className="lg:col-span-5 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Siklus Status Rilis
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tahapan kematangan perangkat lunak dari pengembangan hingga produksi
                </p>
              </div>
              <Layers className="w-4 h-4 text-[#0F2942] dark:text-blue-400 shrink-0" />
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {RELEASE_STATUSES.map((status, idx) => {
                const isActive = status === APP_VERSION_INFO.releaseStatus;
                return (
                  <div key={status} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-semibold ${
                          isActive
                            ? 'text-[#0F2942] dark:text-blue-300'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span className="font-mono tabular-nums text-slate-400 mr-1.5">
                          0{idx + 1}.
                        </span>
                        {status}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        {RELEASE_STATUS_DESCRIPTIONS[status]}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-medium shrink-0 whitespace-nowrap ${
                        isActive
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {isActive ? 'Aktif Saat Ini' : 'Tahap'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Aturan Kenaikan Versi SemVer 2.0.0 */}
          <div className="lg:col-span-7 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Aturan Kenaikan Versi Semantic Versioning 2.0.0
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Standar penomoran MAJOR.MINOR.PATCH dan kebijakan rilis luring-utama
                </p>
              </div>
              <ShieldCheck className="w-4 h-4 text-[#0F2942] dark:text-blue-400 shrink-0" />
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {SEMVER_UPGRADE_RULES.map((rule) => (
                <div key={rule.part} className="py-3.5 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      <span className="font-mono text-[#1D4ED8] dark:text-blue-400 mr-2">
                        {rule.part}
                      </span>
                      {rule.title}
                    </p>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {rule.exampleFrom} → {rule.exampleTo}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {rule.trigger}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{rule.notes}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong className="text-slate-900 dark:text-slate-100">
                Kebijakan Pembaruan Manual:
              </strong>{' '}
              Aplikasi ini tidak menjalankan pembaruan otomatis di latar belakang demi menjaga
              keamanan data SQLite lokal satuan pendidikan. Seluruh informasi versi bersumber
              tunggal dari konfigurasi paket aplikasi.
            </div>
          </div>
        </section>

        {/* Ringkasan Pembaruan Rilis Terbaru */}
        {latestRelease && (
          <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Sorotan Rilis Terbaru · v{latestRelease.version} ({latestRelease.releaseStatus})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {latestRelease.summary}
                </p>
              </div>
              <Link
                href="/changelog"
                className="text-xs font-medium text-[#1D4ED8] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                Buka Riwayat Lengkap <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              {(['added', 'changed', 'fixed', 'security'] as const).map((catKey) => {
                const items = latestRelease.changes[catKey];
                if (!items || items.length === 0) return null;
                const meta = CHANGELOG_CATEGORY_META[catKey];
                return (
                  <div key={catKey} className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {meta.label}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        · {meta.indonesianLabel} ({items.length})
                      </span>
                    </p>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                      {items.slice(0, 3).map((item, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
