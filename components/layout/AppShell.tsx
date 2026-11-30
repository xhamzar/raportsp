'use client';

import React, { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowUpCircle,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCheck,
  ChevronDown,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  HelpCircle,
  History,
  Home,
  Info,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  RefreshCw,
  School,
  ScrollText,
  Settings,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppContext';
import { TutorialGuideModal } from '@/components/layout/TutorialGuideModal';
import { AccessDeniedCard, TableSkeleton } from '@/components/ui/Primitives';
import type { ModuleName } from '@/lib/auth/rbac-constants';
import { cn } from '@/lib/utils';
import { APP_VERSION_INFO } from '@/lib/version';

interface NavChildItem {
  href: string;
  label: string;
  requiredModules?: ModuleName[];
  alsoMatchPaths?: string[];
  exactMatchPaths?: string[];
  requiresKeasramaan?: boolean;
  children?: NavChildItem[];
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredModules?: ModuleName[];
  alsoMatchPaths?: string[];
  exactMatchPaths?: string[];
  children?: NavChildItem[];
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Utama',
    items: [
      { href: '/dashboard', label: 'Beranda', icon: Home, requiredModules: ['dashboard'] },
    ],
  },
  {
    label: 'Data Sekolah',
    items: [
      { href: '/sekolah', label: 'Sekolah & Kalender', icon: School, requiredModules: ['sekolah'] },
      { href: '/kelas', label: 'Kelas', icon: Building2, requiredModules: ['kelas'] },
      { href: '/siswa', label: 'Murid', icon: Users, requiredModules: ['siswa', 'kesiswaan'] },
      { href: '/guru', label: 'Guru & Tendik', icon: GraduationCap, requiredModules: ['guru'] },
    ],
  },
  {
    label: 'Akademik',
    items: [
      {
        href: '/intrakurikuler',
        label: 'Mata Pelajaran',
        icon: BookOpen,
        requiredModules: ['kurikulum', 'penilaian', 'keasramaan'],
        alsoMatchPaths: ['/kurikulum', '/kokurikuler', '/ekstrakurikuler', '/keasramaan'],
        children: [
          {
            href: '/intrakurikuler',
            label: 'Intrakurikuler',
            requiredModules: ['kurikulum'],
            alsoMatchPaths: ['/kurikulum'],
          },
          {
            href: '/kokurikuler',
            label: 'Kokurikuler',
            requiredModules: ['kurikulum', 'penilaian'],
          },
          {
            href: '/ekstrakurikuler',
            label: 'Ekstrakurikuler',
            requiredModules: ['kurikulum', 'penilaian'],
          },
          {
            href: '/keasramaan',
            label: 'Keasramaan',
            requiredModules: ['keasramaan'],
            requiresKeasramaan: true,
          },
        ],
      },
      { href: '/jadwal', label: 'Jadwal & Bel', icon: CalendarClock, requiredModules: ['jadwal'] },
      { href: '/jurnal', label: 'Jurnal Mengajar', icon: NotebookPen, requiredModules: ['kurikulum'] },
      {
        href: '/penilaian',
        label: 'Input Nilai',
        icon: ClipboardCheck,
        requiredModules: ['penilaian', 'keasramaan', 'rapor'],
        alsoMatchPaths: ['/penilaian'],
        children: [
          {
            href: '/penilaian/sumatif',
            label: 'Intrakurikuler',
            requiredModules: ['penilaian'],
            alsoMatchPaths: ['/penilaian/formatif', '/penilaian/sumatif'],
            exactMatchPaths: ['/penilaian'],
            children: [
              {
                href: '/penilaian/formatif',
                label: 'Formatif',
                requiredModules: ['penilaian'],
              },
              {
                href: '/penilaian/sumatif',
                label: 'Sumatif',
                requiredModules: ['penilaian'],
                exactMatchPaths: ['/penilaian'],
              },
            ],
          },
          {
            href: '/penilaian/kokurikuler',
            label: 'Kokurikuler',
            requiredModules: ['penilaian'],
          },
          {
            href: '/penilaian/ekstrakurikuler',
            label: 'Ekstrakurikuler',
            requiredModules: ['penilaian'],
          },
          {
            href: '/penilaian/keasramaan',
            label: 'Keasramaan',
            requiredModules: ['keasramaan'],
            requiresKeasramaan: true,
          },
          {
            href: '/penilaian/catatan',
            label: 'Catatan Wali Kelas',
            requiredModules: ['penilaian', 'rapor'],
          },
        ],
      },
    ],
  },
  {
    label: 'Presensi & Cetak',
    items: [
      { href: '/absensi', label: 'Presensi', icon: UserCheck, requiredModules: ['absensi'] },
      {
        href: '/laporan',
        label: 'Rekap & Leger',
        icon: FileSpreadsheet,
        requiredModules: ['penilaian', 'rapor', 'keasramaan'],
      },
      {
        href: '/cetak',
        label: 'Cetak',
        icon: Printer,
        requiredModules: ['rapor', 'keasramaan', 'kurikulum', 'administrasi', 'absensi', 'guru'],
        alsoMatchPaths: ['/rapor'],
      },
      {
        href: '/ijazah',
        label: 'Pengelolaan Ijazah',
        icon: ScrollText,
        requiredModules: ['rapor', 'administrasi'],
      },
    ],
  },
  {
    label: 'Administrasi & Sistem',
    items: [
      {
        href: '/administrasi',
        label: 'Buku Tamu & Dinas',
        icon: Briefcase,
        requiredModules: ['administrasi'],
      },
      {
        href: '/integrasi',
        label: 'Dapodik & E-Rapor',
        icon: RefreshCw,
        requiredModules: ['dapodik', 'erapor'],
      },
      { href: '/pengaturan', label: 'Pengaturan', icon: Settings },
    ],
  },
];

const MOBILE_BOTTOM_TABS: NavItem[] = [
  { href: '/dashboard', label: 'Beranda', icon: Home, requiredModules: ['dashboard'] },
  { href: '/siswa', label: 'Murid', icon: Users, requiredModules: ['siswa', 'kesiswaan'] },
  {
    href: '/penilaian',
    label: 'Penilaian',
    icon: ClipboardCheck,
    requiredModules: ['penilaian', 'keasramaan'],
  },
  {
    href: '/cetak',
    label: 'Cetak',
    icon: Printer,
    requiredModules: ['rapor', 'keasramaan', 'kurikulum', 'administrasi', 'absensi', 'guru'],
    alsoMatchPaths: ['/rapor'],
  },
];

export function AppShell({
  title,
  requiredModule,
  children,
}: {
  title: string;
  requiredModule?: ModuleName | ModuleName[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const {
    user,
    school,
    activeYear,
    activeSemester,
    classes,
    selectedClassId,
    setSelectedClassId,
    unreadCount,
    updateIndicator,
    loadingContext,
    refreshContext,
    logout,
    toasts,
    dismissToast,
    isDark,
    toggleTheme,
    canAny,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>(() => ({
    '/intrakurikuler': ['/intrakurikuler', '/kurikulum', '/kokurikuler', '/ekstrakurikuler', '/keasramaan'].some(
      (p) => pathname === p || pathname.startsWith(`${p}/`)
    ),
    '/penilaian': pathname === '/penilaian' || pathname.startsWith('/penilaian/'),
    '/penilaian/sumatif':
      pathname === '/penilaian' ||
      pathname.startsWith('/penilaian/sumatif') ||
      pathname.startsWith('/penilaian/formatif'),
  }));
  const [notifOpen, setNotifOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [notifItems, setNotifItems] = useState<
    Array<{
      id: number;
      title: string;
      message: string;
      category: string;
      isRead: boolean;
      linkHref: string;
      createdAt: string;
    }>
  >([]);

  const toggleMenuExpanded = useCallback((key: string) => {
    setExpandedMenus((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const canViewChild = useCallback(
    (child: NavChildItem): boolean => {
      const checkChild = (node: NavChildItem): boolean => {
        if (node.requiresKeasramaan && !school?.enableKeasramaan) return false;
        if (node.children && node.children.length > 0) {
          return node.children.some(checkChild);
        }
        if (!node.requiredModules || node.requiredModules.length === 0) return true;
        if (!user) return false;
        return canAny(node.requiredModules, 'read');
      };
      return checkChild(child);
    },
    [school?.enableKeasramaan, user, canAny]
  );

  const canViewItem = useCallback(
    (item: NavItem) => {
      if (item.children && item.children.length > 0) {
        return item.children.some(canViewChild);
      }
      if (!item.requiredModules || item.requiredModules.length === 0) return true;
      if (!user) return false;
      if (item.href === '/penilaian' && !canAny(['penilaian'], 'read')) {
        return Boolean(school?.enableKeasramaan && canAny(['keasramaan'], 'read'));
      }
      if (item.href === '/laporan' && !canAny(['penilaian', 'rapor'], 'read')) {
        return Boolean(school?.enableKeasramaan && canAny(['keasramaan'], 'read'));
      }
      return canAny(item.requiredModules, 'read');
    },
    [school?.enableKeasramaan, user, canAny, canViewChild]
  );

  const isPathMatch = useCallback(
    (href: string, alsoMatchPaths?: string[], exactMatchPaths?: string[]) => {
      if (pathname === href || pathname.startsWith(`${href}/`)) return true;
      if (exactMatchPaths?.some((p) => pathname === p)) return true;
      if (alsoMatchPaths?.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
        return true;
      }
      return false;
    },
    [pathname]
  );

  const isNavItemActive = useCallback(
    (item: NavItem) => isPathMatch(item.href, item.alsoMatchPaths, item.exactMatchPaths),
    [isPathMatch]
  );

  const filterNavChildren = useCallback(
    (children: NavChildItem[]): NavChildItem[] => {
      const filterList = (list: NavChildItem[]): NavChildItem[] =>
        list
          .filter(canViewChild)
          .map((c) => (c.children ? { ...c, children: filterList(c.children) } : c));
      return filterList(children);
    },
    [canViewChild]
  );

  const visibleGroups = useMemo(() => {
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items
        .filter(canViewItem)
        .map((item) =>
          item.children
            ? { ...item, children: filterNavChildren(item.children) }
            : item
        ),
    })).filter((group) => group.items.length > 0);
  }, [canViewItem, filterNavChildren]);

  const visibleFlatItems = visibleGroups.flatMap((g) => g.items);
  const visibleBottomTabs = MOBILE_BOTTOM_TABS.filter(canViewItem);

  const requiredModulesArr = requiredModule
    ? Array.isArray(requiredModule)
      ? requiredModule
      : [requiredModule]
    : null;
  const hasRouteAccess =
    !requiredModulesArr || !user || canAny(requiredModulesArr, 'read');

  const loadNotifications = async () => {
    const res = await fetch('/api/notifications');
    if (res.ok) {
      const data = await res.json();
      setNotifItems(data.notifications || []);
    }
  };

  const handleToggleNotif = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) loadNotifications();
  };

  const markAllRead = async () => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ markAll: true }),
    });
    await loadNotifications();
    await refreshContext();
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B1320] text-slate-900 dark:text-slate-100">
      {/* Desktop Fixed Minimalist Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 bg-[#0F2942] text-slate-100 border-r border-[#1E3A5F] transition-all duration-150 no-print sticky top-0 h-screen',
          collapsed ? 'w-[68px]' : 'w-60'
        )}
      >
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-white/10">
          <Link
            href={visibleFlatItems[0]?.href || '/pengaturan'}
            className="flex items-center gap-2.5 min-w-0"
          >
            <img
              src={school?.logoUrl || '/images/school-crest.jpg'}
              alt="Logo Sekolah"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded object-cover bg-white shrink-0"
            />
            {!collapsed && (
              <span className="font-[family-name:var(--font-display)] font-bold tracking-tight text-sm text-white whitespace-nowrap truncate">
                SEKOLAHKITA
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Perluas navigasi' : 'Ciutkan navigasi'}
            className="p-1.5 rounded hover:bg-white/10 text-slate-300 cursor-pointer shrink-0"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
          {visibleGroups.map((group) => (
            <div key={group.label}>
              {!collapsed && (
                <p className="px-2.5 mb-1 text-[11px] font-medium text-slate-400 whitespace-nowrap truncate">
                  {group.label}
                </p>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isNavItemActive(item);
                  const Icon = item.icon;
                  if (item.children && item.children.length > 0) {
                    const isExpanded = Boolean(expandedMenus[item.href]);
                    if (collapsed) {
                      const firstHref =
                        item.children[0]?.children?.[0]?.href ||
                        item.children[0]?.href ||
                        item.href;
                      return (
                        <li key={item.href}>
                          <Link
                            href={firstHref}
                            title={item.label}
                            className={cn(
                              'flex items-center justify-center px-0 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0',
                              active
                                ? 'bg-white text-[#0F2942] font-semibold'
                                : 'text-slate-200 hover:bg-white/10 hover:text-white'
                            )}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                          </Link>
                        </li>
                      );
                    }
                    return (
                      <li key={item.href} className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => toggleMenuExpanded(item.href)}
                          className={cn(
                            'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
                            active && !isExpanded
                              ? 'bg-white/15 text-white font-semibold'
                              : 'text-slate-200 hover:bg-white/10 hover:text-white'
                          )}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          <ChevronDown
                            className={cn(
                              'w-3.5 h-3.5 shrink-0 transition-transform duration-150',
                              isExpanded ? 'rotate-180' : ''
                            )}
                          />
                        </button>
                        {isExpanded && (
                          <ul className="ml-4 pl-2.5 border-l border-white/15 space-y-0.5">
                            {item.children.map((child) => {
                              const childActive = isPathMatch(
                                child.href,
                                child.alsoMatchPaths,
                                child.exactMatchPaths
                              );
                              if (child.children && child.children.length > 0) {
                                const nestedExpanded = Boolean(expandedMenus[child.href]);
                                return (
                                  <li key={child.href} className="space-y-0.5">
                                    <button
                                      type="button"
                                      onClick={() => toggleMenuExpanded(child.href)}
                                      className={cn(
                                        'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap cursor-pointer',
                                        childActive && !nestedExpanded
                                          ? 'bg-white/15 text-white font-semibold'
                                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                                      )}
                                    >
                                      <span className="truncate">{child.label}</span>
                                      <ChevronDown
                                        className={cn(
                                          'w-3 h-3 shrink-0 transition-transform duration-150',
                                          nestedExpanded ? 'rotate-180' : ''
                                        )}
                                      />
                                    </button>
                                    {nestedExpanded && (
                                      <ul className="ml-3 pl-2.5 border-l border-white/15 space-y-0.5">
                                        {child.children.map((grand) => {
                                          const grandActive = isPathMatch(
                                            grand.href,
                                            grand.alsoMatchPaths,
                                            grand.exactMatchPaths
                                          );
                                          return (
                                            <li key={grand.href}>
                                              <Link
                                                href={grand.href}
                                                className={cn(
                                                  'flex items-center px-2.5 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap',
                                                  grandActive
                                                    ? 'bg-white text-[#0F2942] font-semibold'
                                                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                                                )}
                                              >
                                                <span className="truncate">{grand.label}</span>
                                              </Link>
                                            </li>
                                          );
                                        })}
                                      </ul>
                                    )}
                                  </li>
                                );
                              }
                              return (
                                <li key={child.href}>
                                  <Link
                                    href={child.href}
                                    className={cn(
                                      'flex items-center px-2.5 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap',
                                      childActive
                                        ? 'bg-white text-[#0F2942] font-semibold'
                                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                                    )}
                                  >
                                    <span className="truncate">{child.label}</span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  }
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={collapsed ? item.label : undefined}
                        className={cn(
                          'flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0',
                          collapsed && 'justify-center px-0',
                          active
                            ? 'bg-white text-[#0F2942] font-semibold'
                            : 'text-slate-200 hover:bg-white/10 hover:text-white'
                        )}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-white/10 text-xs text-slate-300">
          {!collapsed ? (
            <div className="space-y-2.5">
              <div className="min-w-0">
                <p className="truncate font-medium text-white">{user?.fullName || 'Memuat...'}</p>
                <p className="text-[11px] text-slate-400 truncate">
                  {user?.roleName || 'Pengguna'}
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center justify-center gap-2 py-1.5 px-2.5 rounded bg-white/10 hover:bg-white/15 text-xs text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Keluar</span>
              </button>
              <div className="pt-2 border-t border-white/10 space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2 text-slate-400 font-mono tabular-nums">
                  <span>{APP_VERSION_INFO.shortLabel}</span>
                  <span>
                    {updateIndicator?.hasUpdate
                      ? `Tersedia v${updateIndicator.latestVersion}`
                      : APP_VERSION_INFO.releaseStatus}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <Link
                    href="/tentang"
                    className={cn(
                      'inline-flex items-center gap-1 hover:text-white transition-colors whitespace-nowrap',
                      pathname === '/tentang' && 'text-white font-semibold underline underline-offset-4'
                    )}
                  >
                    <Info className="w-3 h-3 shrink-0" />
                    <span>Tentang</span>
                  </Link>
                  <Link
                    href="/changelog"
                    className={cn(
                      'inline-flex items-center gap-1 hover:text-white transition-colors whitespace-nowrap',
                      pathname === '/changelog' && 'text-white font-semibold underline underline-offset-4'
                    )}
                  >
                    <History className="w-3 h-3 shrink-0" />
                    <span>Changelog</span>
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <Link
                href="/tentang"
                title={`Informasi Aplikasi (${APP_VERSION_INFO.shortLabel})`}
                aria-label="Informasi Aplikasi"
                className={cn(
                  'w-full flex items-center justify-center p-2 rounded hover:bg-white/10 transition-colors',
                  pathname === '/tentang' ? 'bg-white text-[#0F2942]' : 'text-slate-300 hover:text-white'
                )}
              >
                <Info className="w-4 h-4" />
              </Link>
              <Link
                href="/changelog"
                title="Riwayat Pembaruan"
                aria-label="Riwayat Pembaruan"
                className={cn(
                  'w-full flex items-center justify-center p-2 rounded hover:bg-white/10 transition-colors',
                  pathname === '/changelog' ? 'bg-white text-[#0F2942]' : 'text-slate-300 hover:text-white'
                )}
              >
                <History className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={logout}
                title="Keluar"
                aria-label="Keluar"
                className="w-full flex items-center justify-center p-2 rounded hover:bg-white/10 text-white cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white dark:bg-[#111C2E] border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={school?.logoUrl || '/images/school-crest.jpg'}
              alt="Logo"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded object-cover lg:hidden shrink-0"
            />
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 min-w-0">
              <span className="hidden sm:inline truncate max-w-[200px]">
                {school?.name || 'SEKOLAHKITA'}
              </span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm whitespace-nowrap truncate">
                {title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {updateIndicator?.hasUpdate && (
              <Link
                href="/pengaturan?tab=pembaruan"
                title={`Pembaruan aplikasi v${updateIndicator.latestVersion} (${updateIndicator.bumpType}) tersedia`}
                className="hidden md:inline-flex items-center gap-1.5 h-9 px-2.5 text-xs font-medium text-[#1D4ED8] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                <ArrowUpCircle className="w-4 h-4 shrink-0" />
                <span className="font-mono tabular-nums">
                  Update v{updateIndicator.latestVersion}
                </span>
              </Link>
            )}

            {activeYear && activeSemester && (
              <span className="hidden xl:inline text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                TA {activeYear.name} · {activeSemester.name}
              </span>
            )}

            {classes.length > 0 && (
              <select
                aria-label="Pilih Rombel Aktif"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(Number(e.target.value))}
                className="h-9 px-2.5 text-xs font-medium bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 cursor-pointer whitespace-nowrap"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    Kelas {c.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Ganti tema tampilan"
              title="Ganti tema tampilan"
              className="h-9 w-9 flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setTutorialOpen(true)}
              aria-label="Petunjuk penggunaan menu ini"
              title="Petunjuk menu"
              className="h-9 w-9 flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <div className="relative shrink-0">
              <button
                type="button"
                onClick={handleToggleNotif}
                aria-label="Pusat Notifikasi"
                className="h-9 w-9 flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 relative cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#1D4ED8] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg z-50">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Notifikasi
                    </span>
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Tandai dibaca
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifItems.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500 text-center">Belum ada notifikasi.</p>
                    ) : (
                      notifItems.map((n) => (
                        <Link
                          key={n.id}
                          href={n.linkHref || '/dashboard'}
                          onClick={() => setNotifOpen(false)}
                          className={cn(
                            'block px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors',
                            !n.isRead && 'bg-blue-50/40 dark:bg-blue-950/20'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {n.title}
                            </span>
                            <span className="text-[11px] text-slate-400">{n.category}</span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                            {n.message}
                          </p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {loadingContext && !user ? (
            <TableSkeleton rows={6} />
          ) : !hasRouteAccess ? (
            <AccessDeniedCard moduleLabel={title} roleName={user?.roleName} />
          ) : (
            children
          )}
        </main>

        {/* Quiet Application Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800 px-4 lg:px-6 py-3 text-xs text-slate-500 dark:text-slate-400 no-print">
          <div className="max-w-[1440px] w-full mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {APP_VERSION_INFO.appName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{APP_VERSION_INFO.shortLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{APP_VERSION_INFO.releaseStatus}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">Build {APP_VERSION_INFO.buildNumber}</span>
            </div>
            <div className="flex items-center gap-4">
              <Link
                href="/tentang"
                className="hover:text-slate-900 dark:hover:text-slate-100 hover:underline whitespace-nowrap"
              >
                Informasi Aplikasi
              </Link>
              <Link
                href="/changelog"
                className="hover:text-slate-900 dark:hover:text-slate-100 hover:underline whitespace-nowrap"
              >
                Riwayat Pembaruan
              </Link>
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Navigasi Utama Mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white dark:bg-[#111C2E] border-t border-slate-200 dark:border-slate-800 flex items-center justify-around no-print"
      >
        {visibleBottomTabs.map((tab) => {
          const active = isNavItemActive(tab);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                'flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap',
                active
                  ? 'text-[#0F2942] dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              )}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap cursor-pointer"
        >
          <Menu className="w-5 h-5" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Mobile Clean Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 flex flex-col justify-end no-print">
          <div className="bg-[#0F2942] text-slate-100 rounded-t-2xl max-h-[85vh] flex flex-col border-t border-[#1E3A5F]">
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">Menu Navigasi</p>
                <p className="text-xs text-slate-300 truncate">
                  {user?.fullName} · {user?.roleName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md text-slate-300 hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 flex-1">
              {visibleGroups.map((group) => (
                <div key={group.label}>
                  <p className="px-2 mb-1.5 text-[11px] font-medium text-slate-400">
                    {group.label}
                  </p>
                  <ul className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isNavItemActive(item);
                      if (item.children && item.children.length > 0) {
                        const isExpanded = Boolean(expandedMenus[item.href]);
                        return (
                          <li key={`mobile-${item.href}`} className="space-y-1">
                            <button
                              type="button"
                              onClick={() => toggleMenuExpanded(item.href)}
                              className="w-full min-h-[40px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <Icon className="w-4 h-4 shrink-0" />
                                <span className="truncate">{item.label}</span>
                              </span>
                              <ChevronDown
                                className={cn(
                                  'w-4 h-4 shrink-0 transition-transform duration-150',
                                  isExpanded ? 'rotate-180' : ''
                                )}
                              />
                            </button>
                            {isExpanded && (
                              <ul className="ml-4 pl-3 border-l border-white/15 space-y-1">
                                {item.children.map((child) => {
                                  const childActive = isPathMatch(
                                    child.href,
                                    child.alsoMatchPaths,
                                    child.exactMatchPaths
                                  );
                                  if (child.children && child.children.length > 0) {
                                    const nestedExpanded = Boolean(expandedMenus[child.href]);
                                    return (
                                      <li key={`mobile-${child.href}`} className="space-y-1">
                                        <button
                                          type="button"
                                          onClick={() => toggleMenuExpanded(child.href)}
                                          className={cn(
                                            'w-full min-h-[38px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap cursor-pointer',
                                            childActive && !nestedExpanded
                                              ? 'bg-white/15 text-white font-semibold'
                                              : 'text-slate-300 hover:bg-white/10 hover:text-white'
                                          )}
                                        >
                                          <span className="truncate">{child.label}</span>
                                          <ChevronDown
                                            className={cn(
                                              'w-3.5 h-3.5 shrink-0 transition-transform duration-150',
                                              nestedExpanded ? 'rotate-180' : ''
                                            )}
                                          />
                                        </button>
                                        {nestedExpanded && (
                                          <ul className="ml-3 pl-3 border-l border-white/15 space-y-1">
                                            {child.children.map((grand) => {
                                              const grandActive = isPathMatch(
                                                grand.href,
                                                grand.alsoMatchPaths,
                                                grand.exactMatchPaths
                                              );
                                              return (
                                                <li key={`mobile-${grand.href}`}>
                                                  <Link
                                                    href={grand.href}
                                                    onClick={() => setMobileMenuOpen(false)}
                                                    className={cn(
                                                      'min-h-[36px] flex items-center px-3 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap',
                                                      grandActive
                                                        ? 'bg-white text-[#0F2942] font-semibold'
                                                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                                                    )}
                                                  >
                                                    <span className="truncate">{grand.label}</span>
                                                  </Link>
                                                </li>
                                              );
                                            })}
                                          </ul>
                                        )}
                                      </li>
                                    );
                                  }
                                  return (
                                    <li key={`mobile-${child.href}`}>
                                      <Link
                                        href={child.href}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className={cn(
                                          'min-h-[38px] flex items-center px-3 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap',
                                          childActive
                                            ? 'bg-white text-[#0F2942] font-semibold'
                                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                                        )}
                                      >
                                        <span className="truncate">{child.label}</span>
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </li>
                        );
                      }
                      return (
                        <li key={`mobile-${item.href}`}>
                          <Link
                            href={item.href}
                            onClick={() => setMobileMenuOpen(false)}
                            className={cn(
                              'min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                              active
                                ? 'bg-white text-[#0F2942] font-semibold'
                                : 'text-slate-200 hover:bg-white/10'
                            )}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>

            <div className="p-3 border-t border-white/10 bg-[#0B1F33] space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300 px-1">
                <span className="font-mono tabular-nums text-slate-400">
                  {APP_VERSION_INFO.shortLabel} · {APP_VERSION_INFO.releaseStatus}
                </span>
                <div className="flex items-center gap-3">
                  <Link
                    href="/tentang"
                    onClick={() => setMobileMenuOpen(false)}
                    className="hover:text-white underline underline-offset-4"
                  >
                    Tentang
                  </Link>
                  <Link
                    href="/changelog"
                    onClick={() => setMobileMenuOpen(false)}
                    className="hover:text-white underline underline-offset-4"
                  >
                    Changelog
                  </Link>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="w-full h-10 flex items-center justify-center gap-2 rounded-md bg-red-500/20 text-red-200 border border-red-400/30 text-xs font-semibold cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Keluar dari Akun
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notifications */}
      <div className="fixed bottom-20 lg:bottom-5 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-md border shadow-md text-xs font-medium',
              t.type === 'success' && 'bg-emerald-50 border-emerald-200 text-emerald-900',
              t.type === 'error' && 'bg-red-50 border-red-200 text-red-900',
              t.type === 'info' && 'bg-white border-slate-200 text-slate-800'
            )}
          >
            <span>{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
      <TutorialGuideModal
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        pathname={pathname}
      />
    </div>
  );
}
