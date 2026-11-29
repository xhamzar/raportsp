'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Info,
  PlusCircle,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Wrench,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button, EmptyState } from '@/components/ui/Primitives';
import {
  CHANGELOG_CATEGORIES,
  CHANGELOG_CATEGORY_META,
  CHANGELOG_ENTRIES,
  type ChangeCategoryKey,
} from '@/lib/changelog';
import { formatIndoDate } from '@/lib/utils';
import { APP_VERSION_INFO } from '@/lib/version';

const CATEGORY_ICONS: Record<
  ChangeCategoryKey,
  React.ComponentType<{ className?: string }>
> = {
  added: PlusCircle,
  changed: SlidersHorizontal,
  fixed: Wrench,
  removed: Trash2,
  security: ShieldCheck,
};

const CATEGORY_ACCENTS: Record<ChangeCategoryKey, string> = {
  added: 'text-emerald-700 dark:text-emerald-400',
  changed: 'text-blue-700 dark:text-blue-400',
  fixed: 'text-amber-700 dark:text-amber-400',
  removed: 'text-slate-600 dark:text-slate-400',
  security: 'text-red-700 dark:text-red-400',
};

export default function ChangelogPage() {
  const [selectedCategory, setSelectedCategory] = useState<'all' | ChangeCategoryKey>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredReleases = useMemo(() => {
    return CHANGELOG_ENTRIES.map((entry) => {
      const visibleCategories = CHANGELOG_CATEGORIES.filter((cat) =>
        selectedCategory === 'all' ? true : cat === selectedCategory
      )
        .map((cat) => {
          const items = entry.changes[cat].filter((item) => {
            if (!normalizedQuery) return true;
            return (
              item.toLowerCase().includes(normalizedQuery) ||
              entry.version.toLowerCase().includes(normalizedQuery) ||
              entry.releaseStatus.toLowerCase().includes(normalizedQuery) ||
              entry.summary.toLowerCase().includes(normalizedQuery)
            );
          });
          return { category: cat, items };
        })
        .filter((group) => group.items.length > 0);

      const matchesSummary =
        !normalizedQuery ||
        entry.version.toLowerCase().includes(normalizedQuery) ||
        entry.summary.toLowerCase().includes(normalizedQuery);

      return {
        entry,
        visibleCategories,
        keep: visibleCategories.length > 0 || (selectedCategory === 'all' && matchesSummary),
      };
    }).filter((row) => row.keep);
  }, [normalizedQuery, selectedCategory]);

  const totalMatchingChanges = useMemo(
    () =>
      filteredReleases.reduce(
        (sum, rel) =>
          sum + rel.visibleCategories.reduce((cSum, grp) => cSum + grp.items.length, 0),
        0
      ),
    [filteredReleases]
  );

  return (
    <AppShell title="Riwayat Pembaruan">
      <div className="space-y-6">
        {/* Header Ringkas & Tautan Informasi Aplikasi */}
        <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {APP_VERSION_INFO.appName} {APP_VERSION_INFO.shortLabel} ·{' '}
              {APP_VERSION_INFO.releaseStatus} · Build {APP_VERSION_INFO.buildNumber}
            </p>
            <h1 className="font-[family-name:var(--font-display)] text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              Riwayat Pembaruan (Changelog)
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Catatan rilis terstruktur berdasarkan standar Semantic Versioning 2.0.0 dan
              pengelompokan perubahan Added, Changed, Fixed, Removed, serta Security.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link href="/tentang">
              <Button variant="outline" size="sm">
                <Info className="w-4 h-4" />
                Informasi Aplikasi
              </Button>
            </Link>
          </div>
        </section>

        {/* Kontrol Pencarian & Filter Kategori */}
        <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-800 rounded-md">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-white dark:bg-[#111C2E] text-[#0F2942] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Semua Kategori
              </button>
              {CHANGELOG_CATEGORIES.map((cat) => {
                const meta = CHANGELOG_CATEGORY_META[cat];
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#111C2E] text-[#0F2942] dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari fitur, versi, atau perbaikan..."
                aria-label="Cari riwayat pembaruan"
                className="w-full h-9 pl-9 pr-3 text-xs bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800 tabular-nums">
            <span>
              Menampilkan {filteredReleases.length} versi rilis · {totalMatchingChanges} catatan
              perubahan
            </span>
            {(selectedCategory !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                }}
                className="text-[#1D4ED8] hover:underline font-medium cursor-pointer"
              >
                Reset filter
              </button>
            )}
          </div>
        </section>

        {/* Daftar Rilis */}
        {filteredReleases.length === 0 ? (
          <EmptyState
            title="Tidak ada riwayat pembaruan yang cocok"
            description="Coba ubah kata kunci pencarian atau pilih kategori perubahan lain untuk melihat catatan rilis aplikasi."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                }}
              >
                Reset Filter
              </Button>
            }
          />
        ) : (
          <div className="space-y-5">
            {filteredReleases.map(({ entry, visibleCategories }) => {
              const isCurrent = entry.version === APP_VERSION_INFO.version;
              return (
                <article
                  key={entry.version}
                  className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span className="font-mono font-bold text-base text-slate-900 dark:text-slate-100">
                          v{entry.version}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            entry.releaseStatus === 'Stable'
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'font-medium text-slate-700 dark:text-slate-300'
                          }
                        >
                          {entry.releaseStatus}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">Build {entry.buildNumber}</span>
                        {isCurrent && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#1D4ED8] dark:text-blue-400">
                              Versi Terpasang
                            </span>
                          </>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {entry.summary}
                      </p>
                    </div>
                    <time
                      dateTime={entry.releaseDate}
                      className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0"
                    >
                      {formatIndoDate(entry.releaseDate)}
                    </time>
                  </div>

                  {visibleCategories.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tidak ada perubahan pada kategori terpilih untuk versi ini.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {visibleCategories.map(({ category, items }) => {
                        const meta = CHANGELOG_CATEGORY_META[category];
                        const Icon = CATEGORY_ICONS[category];
                        const accentClass = CATEGORY_ACCENTS[category];
                        return (
                          <div key={category} className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <Icon className={`w-4 h-4 shrink-0 ${accentClass}`} />
                              <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                                {meta.label}
                              </h2>
                              <span className="text-xs text-slate-400 dark:text-slate-500">
                                · {meta.indonesianLabel}
                              </span>
                            </div>
                            <ul className="space-y-1.5 pl-6 list-disc text-xs text-slate-700 dark:text-slate-300">
                              {items.map((item, idx) => (
                                <li key={idx} className="leading-relaxed">
                                  {item}
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
