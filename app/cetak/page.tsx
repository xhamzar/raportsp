'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import {
  Award,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  SlidersHorizontal,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { useApp } from '@/components/providers/AppContext';
import {
  buildPdfFileName,
  renderPrintContainerToPdf,
  triggerPdfDownload,
  type RenderedPdfBundle,
} from '@/lib/pdf-renderer';
import { parseLetterheadConfig, type LetterheadConfig } from '@/lib/letterhead';

const GoogleDrivePdfPreviewModal = dynamic(
  () =>
    import('@/components/print/GoogleDrivePdfPreviewModal').then(
      (m) => m.GoogleDrivePdfPreviewModal
    ),
  { ssr: false }
);

const LetterheadDesigner = dynamic(
  () =>
    import('@/components/print/LetterheadDesigner').then((m) => m.LetterheadDesigner),
  { ssr: false }
);
import {
  Button,
  EmptyState,
  Input,
  Select,
  TabBar,
  TableSkeleton,
  ToggleSwitch,
} from '@/components/ui/Primitives';
import {
  BiodataMuridSheet,
  BukuTamuPrintSheet,
  CERTIFICATE_THEME_OPTIONS,
  CoverRaporSheet,
  DaftarPenerimaRaporSheet,
  JurnalMengajarPrintSheet,
  LaporanTppPrintSheet,
  PiagamPrestasiSheet,
  PresensiGuruPrintSheet,
  RaporAkademikSheet,
  RaporKeasramaanSheet,
  type CertificateThemeKey,
  type DailyCalendarDay,
  type JournalPrintRow,
  type PrintClassInfo,
  type PrintSchoolInfo,
  type PrintStudentBiodata,
  type ReportCardData,
  type TeacherDailyMatrixRow,
} from '@/components/print/RaporDocumentSheets';
import type { RankedStudentEntry, TeacherTppSummaryRow } from '@/lib/server/services/print-metrics';
import { formatIndoMonthYear, toRomanNumeral } from '@/lib/utils';

type PrintDocKey =
  | ''
  | 'cover'
  | 'biodata'
  | 'penerimaan_rapor'
  | 'rapor'
  | 'piagam'
  | 'keasramaan'
  | 'jurnal'
  | 'buku_tamu'
  | 'presensi_guru'
  | 'laporan_tpp';

const DOC_OPTIONS: Array<{ value: Exclude<PrintDocKey, ''>; label: string }> = [
  { value: 'rapor', label: 'Rapor' },
  { value: 'cover', label: 'Cover' },
  { value: 'biodata', label: 'Biodata' },
  { value: 'penerimaan_rapor', label: 'Penerima Rapor' },
  { value: 'piagam', label: 'Piagam' },
  { value: 'keasramaan', label: 'Keasramaan' },
  { value: 'jurnal', label: 'Jurnal Mengajar' },
  { value: 'buku_tamu', label: 'Buku Tamu' },
  { value: 'presensi_guru', label: 'Presensi Guru' },
  { value: 'laporan_tpp', label: 'Laporan TPP' },
];

interface PrintCenterPayload {
  doc: Exclude<PrintDocKey, ''>;
  school: PrintSchoolInfo;
  academicYear: { name: string };
  semester: { name: string; reportDate: string };
  class: PrintClassInfo | null;
  availableDocs: Array<Exclude<PrintDocKey, ''>>;
  students?: PrintStudentBiodata[];
  rankings?: RankedStudentEntry[];
  journals?: JournalPrintRow[];
  guests?: Array<{
    id: number;
    visitDate: string;
    visitorName: string;
    institution: string;
    purpose: string;
    personToMeet: string;
    phone: string | null;
  }>;
  resolvedMonth?: string;
  learningDaysCount?: number;
  dailyCalendar?: DailyCalendarDay[];
  dailyMatrixRows?: TeacherDailyMatrixRow[];
  effectiveWorkDays?: number;
  teacherSummary?: TeacherTppSummaryRow[];
}

interface ReportsPayload {
  school: PrintSchoolInfo;
  academicYear: { name: string };
  semester: { name: string; reportDate: string };
  class: PrintClassInfo;
  availableDecisions?: string[];
  keasramaanEnabled?: boolean;
  rosterStudents?: Array<{ id: number; nisn: string; nis: string; fullName: string }>;
  reports: ReportCardData[];
}

function CetakInner() {
  const searchParams = useSearchParams();
  const {
    selectedClassId,
    selectedClass,
    activeYear,
    activeSemester,
    school,
    user,
    can,
    canAny,
    notify,
    refreshContext,
  } = useApp();

  const initialDoc = (searchParams.get('doc') || '') as PrintDocKey;
  const [selectedDoc, setSelectedDoc] = useState<PrintDocKey>(initialDoc);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    initialDoc === 'penerimaan_rapor' ? 'all' : 'first'
  );
  const [piagamFilter, setPiagamFilter] = useState<string>('top3');
  const [monthFilter, setMonthFilter] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showSigOverride, setShowSigOverride] = useState<boolean | null>(null);
  const [showStampOverride, setShowStampOverride] = useState<boolean | null>(null);
  const [showLetterheadOverride, setShowLetterheadOverride] = useState<boolean | null>(null);
  const [letterheadPanelOpen, setLetterheadPanelOpen] = useState<boolean>(false);
  const [letterheadOverride, setLetterheadOverride] = useState<LetterheadConfig | null>(null);
  const [savingLetterhead, setSavingLetterhead] = useState<boolean>(false);
  const [autoFillRecipient, setAutoFillRecipient] = useState<boolean>(false);
  const [zigzagSignature, setZigzagSignature] = useState<boolean>(true);
  const [certificatePrintMode, setCertificatePrintMode] = useState<'single' | 'all'>('single');
  const [certificateTheme, setCertificateTheme] = useState<CertificateThemeKey>('emas_klasik');
  const [certificateTitle, setCertificateTitle] = useState<string>('PIAGAM PENGHARGAAN');
  const [certificateIntro, setCertificateIntro] = useState<string>(
    'Diberikan dengan bangga kepada:'
  );
  const [certificateEmblem, setCertificateEmblem] = useState<'trophy' | 'logo'>('trophy');
  const [showAverageScore, setShowAverageScore] = useState<boolean>(true);
  const [activeCertificateIndex, setActiveCertificateIndex] = useState<number>(0);
  const printCanvasRef = useRef<HTMLDivElement>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number } | null>(null);
  const [pdfBundle, setPdfBundle] = useState<RenderedPdfBundle | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [centerData, setCenterData] = useState<PrintCenterPayload | null>(null);
  const [reportsData, setReportsData] = useState<ReportsPayload | null>(null);

  // In-memory session caches for instant tab & student switching
  const rosterCenterCacheRef = useRef<Map<number, PrintCenterPayload>>(new Map());
  const otherCenterCacheRef = useRef<Map<string, PrintCenterPayload>>(new Map());
  const reportsMetaCacheRef = useRef<Map<number, ReportsPayload>>(new Map());
  const reportsByStudentCacheRef = useRef<Map<string, ReportCardData>>(new Map());
  const reportsAllLoadedRef = useRef<Set<number>>(new Set());
  const requestSeqRef = useRef<number>(0);

  const permittedDocs = useMemo(
    () =>
      DOC_OPTIONS.filter((opt) => {
        if (opt.value === 'keasramaan') {
          return Boolean(school?.enableKeasramaan && canAny(['keasramaan', 'rapor'], 'read'));
        }
        if (opt.value === 'jurnal') return can('kurikulum', 'read');
        if (opt.value === 'buku_tamu') return can('administrasi', 'read');
        if (opt.value === 'presensi_guru' || opt.value === 'laporan_tpp') {
          return canAny(['absensi', 'guru'], 'read');
        }
        return can('rapor', 'read');
      }),
    [school?.enableKeasramaan, can, canAny]
  );

  const defaultDoc: PrintDocKey =
    permittedDocs.find((o) => o.value === 'rapor')?.value || permittedDocs[0]?.value || '';

  useEffect(() => {
    const paramDoc = (searchParams.get('doc') || '') as PrintDocKey;
    if (paramDoc && DOC_OPTIONS.some((o) => o.value === paramDoc) && paramDoc !== selectedDoc) {
      Promise.resolve().then(() => {
        setSelectedDoc(paramDoc);
        setSelectedStudentId(paramDoc === 'penerimaan_rapor' ? 'all' : 'first');
      });
    } else if (user && !selectedDoc && defaultDoc) {
      Promise.resolve().then(() => {
        setSelectedDoc(defaultDoc);
        setSelectedStudentId(defaultDoc === 'penerimaan_rapor' ? 'all' : 'first');
      });
    }
  }, [searchParams, user, selectedDoc, defaultDoc]);

  const effectiveDoc: PrintDocKey = selectedDoc || defaultDoc;
  const classCacheKey = selectedClassId || 0;

  const prevClassIdRef = useRef<number | null>(selectedClassId);
  useEffect(() => {
    if (prevClassIdRef.current !== selectedClassId) {
      prevClassIdRef.current = selectedClassId;
      Promise.resolve().then(() => {
        setSelectedStudentId(effectiveDoc === 'penerimaan_rapor' ? 'all' : 'first');
        setActiveCertificateIndex(0);
      });
    }
  }, [selectedClassId, effectiveDoc]);

  const loadDocument = useCallback(async () => {
    if (!effectiveDoc) {
      setCenterData(null);
      setReportsData(null);
      setErrorMsg('');
      return;
    }

    const reqId = ++requestSeqRef.current;
    setErrorMsg('');

    try {
      if (effectiveDoc === 'rapor' || effectiveDoc === 'keasramaan') {
        const cachedMeta = reportsMetaCacheRef.current.get(classCacheKey);
        const wantAll = selectedStudentId === 'all';
        const resolvedSid =
          selectedStudentId === 'first'
            ? cachedMeta?.rosterStudents?.[0]?.id
              ? String(cachedMeta.rosterStudents[0].id)
              : 'first'
            : selectedStudentId;

        if (cachedMeta) {
          if (wantAll && reportsAllLoadedRef.current.has(classCacheKey)) {
            const allReports = (cachedMeta.rosterStudents || [])
              .map((s) => reportsByStudentCacheRef.current.get(`${classCacheKey}:${s.id}`))
              .filter((r): r is ReportCardData => Boolean(r));
            setReportsData({ ...cachedMeta, reports: allReports });
            setLoading(false);
            return;
          }
          if (!wantAll && resolvedSid !== 'first') {
            const cachedRep = reportsByStudentCacheRef.current.get(
              `${classCacheKey}:${resolvedSid}`
            );
            if (cachedRep) {
              setReportsData({ ...cachedMeta, reports: [cachedRep] });
              setLoading(false);
              return;
            }
          }
        }

        setLoading(true);
        const params = new URLSearchParams();
        if (selectedClassId) params.set('classId', String(selectedClassId));
        if (!wantAll) {
          params.set('studentId', resolvedSid || 'first');
        }
        const res = await fetch(`/api/reports?${params.toString()}`, { cache: 'no-store' });
        const json: ReportsPayload & { error?: string } = await res.json();
        if (requestSeqRef.current !== reqId) return;

        if (!res.ok) {
          setErrorMsg(json.error || 'Gagal memuat data rapor.');
          setReportsData(null);
        } else {
          const resolvedClassId = json.class?.id || classCacheKey;
          const basePayload: ReportsPayload = {
            ...json,
            reports: [],
          };
          reportsMetaCacheRef.current.set(classCacheKey, basePayload);
          reportsMetaCacheRef.current.set(resolvedClassId, basePayload);

          for (const rep of json.reports || []) {
            reportsByStudentCacheRef.current.set(`${classCacheKey}:${rep.student.id}`, rep);
            reportsByStudentCacheRef.current.set(`${resolvedClassId}:${rep.student.id}`, rep);
          }
          if (wantAll) {
            reportsAllLoadedRef.current.add(classCacheKey);
            reportsAllLoadedRef.current.add(resolvedClassId);
          }
          setReportsData(json);
        }
      } else if (
        effectiveDoc === 'cover' ||
        effectiveDoc === 'biodata' ||
        effectiveDoc === 'penerimaan_rapor'
      ) {
        const cachedRoster = rosterCenterCacheRef.current.get(classCacheKey);
        if (cachedRoster) {
          setCenterData(cachedRoster);
          setLoading(false);
          return;
        }

        setLoading(true);
        const params = new URLSearchParams({ doc: effectiveDoc });
        if (selectedClassId) params.set('classId', String(selectedClassId));
        const res = await fetch(`/api/print-center?${params.toString()}`, { cache: 'no-store' });
        const json: PrintCenterPayload & { error?: string } = await res.json();
        if (requestSeqRef.current !== reqId) return;

        if (!res.ok) {
          setErrorMsg(json.error || 'Gagal memuat dokumen cetak.');
          setCenterData(null);
        } else {
          const resolvedClassId = json.class?.id || classCacheKey;
          rosterCenterCacheRef.current.set(classCacheKey, json);
          rosterCenterCacheRef.current.set(resolvedClassId, json);
          setCenterData(json);
        }
      } else {
        const cacheKey = `${effectiveDoc}:${classCacheKey}:${monthFilter}`;
        const cachedOther = otherCenterCacheRef.current.get(cacheKey);
        if (cachedOther) {
          setCenterData(cachedOther);
          setLoading(false);
          return;
        }

        setLoading(true);
        const params = new URLSearchParams({ doc: effectiveDoc });
        if (selectedClassId) params.set('classId', String(selectedClassId));
        if (monthFilter) params.set('month', monthFilter);
        const res = await fetch(`/api/print-center?${params.toString()}`, { cache: 'no-store' });
        const json: PrintCenterPayload & { error?: string } = await res.json();
        if (requestSeqRef.current !== reqId) return;

        if (!res.ok) {
          setErrorMsg(json.error || 'Gagal memuat dokumen cetak.');
          setCenterData(null);
        } else {
          otherCenterCacheRef.current.set(cacheKey, json);
          setCenterData(json);
        }
      }
    } catch {
      if (requestSeqRef.current === reqId) {
        setErrorMsg('Koneksi terputus saat memuat pratinjau dokumen cetak.');
      }
    } finally {
      if (requestSeqRef.current === reqId) {
        setLoading(false);
      }
    }
  }, [effectiveDoc, selectedClassId, classCacheKey, monthFilter, selectedStudentId]);

  useEffect(() => {
    Promise.resolve().then(() => {
      void loadDocument();
    });
  }, [loadDocument]);

  const activeDocLabel = DOC_OPTIONS.find((o) => o.value === effectiveDoc)?.label || 'Cetak';
  const isSingleDefaultDoc =
    effectiveDoc === 'cover' ||
    effectiveDoc === 'biodata' ||
    effectiveDoc === 'rapor' ||
    effectiveDoc === 'keasramaan';
  const isStudentDoc = isSingleDefaultDoc || effectiveDoc === 'penerimaan_rapor';
  const isMonthFilterDoc =
    effectiveDoc === 'jurnal' ||
    effectiveDoc === 'buku_tamu' ||
    effectiveDoc === 'presensi_guru' ||
    effectiveDoc === 'laporan_tpp';

  const studentOptions = useMemo(() => {
    if (effectiveDoc === 'rapor' || effectiveDoc === 'keasramaan') {
      return reportsData?.rosterStudents || (reportsData?.reports || []).map((r) => r.student);
    }
    return centerData?.students || [];
  }, [effectiveDoc, reportsData, centerData]);

  const effectiveStudentId =
    selectedStudentId === 'first'
      ? studentOptions[0]
        ? String(studentOptions[0].id)
        : 'all'
      : selectedStudentId;

  const activeStudentIndex = useMemo(() => {
    if (effectiveStudentId === 'all' || studentOptions.length === 0) return -1;
    return studentOptions.findIndex((s) => String(s.id) === effectiveStudentId);
  }, [effectiveStudentId, studentOptions]);

  const activeStudentMeta =
    activeStudentIndex >= 0 ? studentOptions[activeStudentIndex] : null;

  const visibleStudents = useMemo(
    () =>
      (centerData?.students || []).filter(
        (s) => effectiveStudentId === 'all' || String(s.id) === effectiveStudentId
      ),
    [centerData?.students, effectiveStudentId]
  );

  const visibleReports = useMemo(
    () =>
      (reportsData?.reports || []).filter(
        (r) => effectiveStudentId === 'all' || String(r.student.id) === effectiveStudentId
      ),
    [reportsData?.reports, effectiveStudentId]
  );

  const allRankings = useMemo(() => centerData?.rankings || [], [centerData?.rankings]);
  const visibleRankings = useMemo(
    () =>
      piagamFilter === 'top3'
        ? allRankings.filter((r) => r.rank <= 3)
        : piagamFilter === 'top5'
        ? allRankings.filter((r) => r.rank <= 5)
        : piagamFilter === 'all'
        ? allRankings
        : allRankings.filter((r) => String(r.studentId) === piagamFilter),
    [allRankings, piagamFilter]
  );

  const safeCertIndex =
    visibleRankings.length > 0 ? Math.min(activeCertificateIndex, visibleRankings.length - 1) : 0;
  const activeCertEntry = visibleRankings[safeCertIndex] || null;
  const displayedRankings = useMemo(
    () =>
      certificatePrintMode === 'single' && activeCertEntry ? [activeCertEntry] : visibleRankings,
    [certificatePrintMode, activeCertEntry, visibleRankings]
  );

  const monthLabel = monthFilter ? formatIndoMonthYear(monthFilter) : 'Semester Aktif';

  const effectiveShowSig =
    showSigOverride ?? school?.showPrincipalSignature ?? centerData?.school?.showPrincipalSignature ?? reportsData?.school?.showPrincipalSignature ?? true;
  const effectiveShowStamp =
    showStampOverride ?? school?.showSchoolStamp ?? centerData?.school?.showSchoolStamp ?? reportsData?.school?.showSchoolStamp ?? true;
  const effectiveShowLetterhead =
    showLetterheadOverride ?? school?.showLetterhead ?? centerData?.school?.showLetterhead ?? reportsData?.school?.showLetterhead ?? true;
  const isLetterheadDoc =
    effectiveDoc === 'biodata' ||
    effectiveDoc === 'penerimaan_rapor' ||
    effectiveDoc === 'jurnal' ||
    effectiveDoc === 'buku_tamu' ||
    effectiveDoc === 'presensi_guru' ||
    effectiveDoc === 'laporan_tpp';
  const effectiveLetterheadConfig = useMemo(
    () =>
      letterheadOverride ??
      parseLetterheadConfig(
        school?.letterheadConfigJson ??
          centerData?.school?.letterheadConfigJson ??
          reportsData?.school?.letterheadConfigJson
      ),
    [letterheadOverride, school, centerData, reportsData]
  );
  const hasAnySignatureAsset = Boolean(
    school?.principalSignaturePath ||
      centerData?.school?.principalSignaturePath ||
      reportsData?.school?.principalSignaturePath ||
      school?.schoolStampPath ||
      centerData?.school?.schoolStampPath ||
      reportsData?.school?.schoolStampPath
  );

  const handleQuickToggle = async (
    field: 'showPrincipalSignature' | 'showSchoolStamp' | 'showLetterhead',
    next: boolean
  ) => {
    if (field === 'showPrincipalSignature') {
      setShowSigOverride(next);
    } else if (field === 'showSchoolStamp') {
      setShowStampOverride(next);
    } else {
      setShowLetterheadOverride(next);
    }
    if (can('sekolah', 'update')) {
      const res = await fetch('/api/school/assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ [field]: next }),
      });
      if (res.ok) {
        void refreshContext();
      } else {
        notify('error', 'Gagal menyimpan preferensi tampilan.');
      }
    }
  };

  const handleSaveLetterheadConfig = async (configToSave: LetterheadConfig) => {
    if (!can('sekolah', 'update')) return;
    setSavingLetterhead(true);
    try {
      const res = await fetch('/api/school/assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ letterheadConfig: configToSave }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        notify('error', j.error || 'Gagal menyimpan pengaturan kop surat.');
        return;
      }
      rosterCenterCacheRef.current.clear();
      otherCenterCacheRef.current.clear();
      reportsMetaCacheRef.current.clear();
      setLetterheadOverride(null);
      await refreshContext();
      notify('success', 'Pengaturan kop surat disimpan permanen untuk sekolah.');
    } finally {
      setSavingLetterhead(false);
    }
  };

  const effectiveCenterSchool: PrintSchoolInfo | undefined = useMemo(
    () =>
      centerData?.school
        ? {
            ...centerData.school,
            showPrincipalSignature: effectiveShowSig,
            showSchoolStamp: effectiveShowStamp,
            showLetterhead: effectiveShowLetterhead,
            letterheadConfigOverride: effectiveLetterheadConfig,
          }
        : undefined,
    [
      centerData,
      effectiveShowSig,
      effectiveShowStamp,
      effectiveShowLetterhead,
      effectiveLetterheadConfig,
    ]
  );

  const effectiveReportsSchool: PrintSchoolInfo | undefined = useMemo(
    () =>
      reportsData?.school
        ? {
            ...reportsData.school,
            showPrincipalSignature: effectiveShowSig,
            showSchoolStamp: effectiveShowStamp,
            showLetterhead: effectiveShowLetterhead,
            letterheadConfigOverride: effectiveLetterheadConfig,
          }
        : undefined,
    [
      reportsData,
      effectiveShowSig,
      effectiveShowStamp,
      effectiveShowLetterhead,
      effectiveLetterheadConfig,
    ]
  );

  useEffect(() => {
    return () => {
      if (pdfBundle?.pdfUrl) {
        URL.revokeObjectURL(pdfBundle.pdfUrl);
      }
    };
  }, [pdfBundle]);

  const invalidatePdfBundle = useCallback(() => {
    setPdfBundle((prev) => {
      if (prev?.pdfUrl) URL.revokeObjectURL(prev.pdfUrl);
      return null;
    });
  }, []);

  const handleOpenPreview = async () => {
    if (!printCanvasRef.current || generatingPdf) return;
    setGeneratingPdf(true);
    setPdfProgress(null);
    try {
      const classLabel = selectedClass ? `Kelas_${selectedClass.name}` : 'Semua_Kelas';
      const periodLabel = monthFilter || activeYear?.name || '2026-2027';
      const singleName =
        isSingleDefaultDoc && effectiveStudentId !== 'all' && activeStudentMeta
          ? activeStudentMeta.fullName
          : null;
      const fileName = buildPdfFileName([activeDocLabel, classLabel, singleName, periodLabel]);
      const bundle = await renderPrintContainerToPdf(printCanvasRef.current, {
        fileName,
        onProgress: (current, total) => setPdfProgress({ current, total }),
      });
      setPdfBundle((prev) => {
        if (prev?.pdfUrl) URL.revokeObjectURL(prev.pdfUrl);
        return bundle;
      });
      setPreviewOpen(true);
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Gagal menyiapkan pratinjau dokumen PDF.'
      );
    } finally {
      setGeneratingPdf(false);
      setPdfProgress(null);
    }
  };

  const handleDownloadPdf = () => {
    if (!pdfBundle) return;
    triggerPdfDownload(pdfBundle);
    notify('success', `Mengunduh ${pdfBundle.fileName}...`);
  };

  const handlePrintFromPreview = () => {
    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };
    window.addEventListener('beforeprint', onBeforePrint, { once: true });
    try {
      window.print();
    } catch {
      // Blocked in restricted context
    }
    setTimeout(() => {
      window.removeEventListener('beforeprint', onBeforePrint);
      if (!beforePrintFired) {
        notify(
          'info',
          'Browser atau frame pratinjau membatasi dialog cetak langsung. Silakan gunakan tombol Unduh PDF lalu cetak file PDF dari perangkat Anda.'
        );
      }
    }, 600);
  };

  return (
    <AppShell
      title="Cetak"
      requiredModule={['rapor', 'keasramaan', 'kurikulum', 'administrasi', 'absensi', 'guru']}
    >
      <div className="space-y-5">
        {/* Clean Print Toolbar */}
        <div className="no-print space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-[family-name:var(--font-display)] text-lg font-bold text-slate-900 dark:text-slate-100">
                Pusat Cetak Dokumen
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedClass ? `Kelas ${selectedClass.name}` : 'Semua Kelas'} ·{' '}
                {activeSemester?.name || 'Semester Aktif'} · TA {activeYear?.name || '2026/2027'}
                {(can('rapor', 'read') || can('administrasi', 'read')) && (
                  <>
                    {' · '}
                    <Link href="/ijazah" className="text-[#1D4ED8] dark:text-blue-400 font-medium hover:underline">
                      Kelola SKL, Transkrip &amp; Ijazah 2025
                    </Link>
                  </>
                )}
              </p>
            </div>
            {effectiveDoc && (
              <div className="flex flex-wrap items-center gap-3">
                {effectiveDoc !== 'cover' && (
                  <div className="flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E]">
                    {isLetterheadDoc && (
                      <>
                        <ToggleSwitch
                          size="sm"
                          checked={effectiveShowLetterhead}
                          onChange={(next) => {
                            invalidatePdfBundle();
                            void handleQuickToggle('showLetterhead', next);
                          }}
                          label="Kop Surat"
                        />
                        <button
                          type="button"
                          onClick={() => setLetterheadPanelOpen((prev) => !prev)}
                          className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded transition-colors cursor-pointer whitespace-nowrap ${
                            letterheadPanelOpen
                              ? 'bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/50 dark:text-blue-300'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          Atur Kop
                        </button>
                        <span className="h-4 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
                      </>
                    )}
                    <ToggleSwitch
                      size="sm"
                      checked={effectiveShowSig}
                      onChange={(next) => {
                        invalidatePdfBundle();
                        void handleQuickToggle('showPrincipalSignature', next);
                      }}
                      label="Tanda Tangan"
                    />
                    <span className="h-4 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
                    <ToggleSwitch
                      size="sm"
                      checked={effectiveShowStamp}
                      onChange={(next) => {
                        invalidatePdfBundle();
                        void handleQuickToggle('showSchoolStamp', next);
                      }}
                      label="Stempel"
                    />
                    {!hasAnySignatureAsset && can('sekolah', 'read') && (
                      <>
                        <span className="h-4 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
                        <Link
                          href="/pengaturan?tab=dokumen"
                          className="text-[11px] font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                        >
                          Unggah TTD/Stempel
                        </Link>
                      </>
                    )}
                  </div>
                )}
                <Button
                  onClick={handleOpenPreview}
                  loading={generatingPdf}
                  disabled={loading || Boolean(errorMsg) || generatingPdf}
                >
                  <Eye className="w-4 h-4" />
                  {generatingPdf && pdfProgress
                    ? `Menyiapkan ${pdfProgress.current}/${pdfProgress.total}...`
                    : 'Preview & Simpan PDF'}
                </Button>
              </div>
            )}
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <TabBar
              items={permittedDocs.map((opt) => ({ id: opt.value, label: opt.label }))}
              activeId={effectiveDoc}
              onChange={(id) => {
                const nextDoc = id as PrintDocKey;
                invalidatePdfBundle();
                setSelectedDoc(nextDoc);
                setSelectedStudentId(nextDoc === 'penerimaan_rapor' ? 'all' : 'first');
              }}
            />

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isStudentDoc && (
                <div className="w-full sm:w-72">
                  <Select
                    aria-label="Filter Peserta Didik"
                    value={effectiveStudentId}
                    onChange={(e) => {
                      invalidatePdfBundle();
                      setSelectedStudentId(e.target.value);
                    }}
                  >
                    <option value="all">
                      Semua Murid ({studentOptions.length} Murid)
                    </option>
                    {studentOptions.map((s, idx) => (
                      <option key={s.id} value={String(s.id)}>
                        {idx + 1}. {s.fullName} (NISN {s.nisn})
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              {isMonthFilterDoc && (
                <div className="flex items-center gap-2">
                  <div className="w-44">
                    <Input
                      aria-label="Filter Bulan"
                      type="month"
                      value={monthFilter}
                      onChange={(e) => {
                        invalidatePdfBundle();
                        setMonthFilter(e.target.value);
                      }}
                    />
                  </div>
                  {monthFilter && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        invalidatePdfBundle();
                        setMonthFilter('');
                      }}
                    >
                      Reset
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>

          {isLetterheadDoc && letterheadPanelOpen && (effectiveCenterSchool || school) && (
            <LetterheadDesigner
              mode="compact"
              school={(effectiveCenterSchool || school) as PrintSchoolInfo}
              config={effectiveLetterheadConfig}
              showLetterhead={effectiveShowLetterhead}
              canUpdateSchool={can('sekolah', 'update')}
              onChangeConfig={(next) => {
                invalidatePdfBundle();
                setLetterheadOverride(next);
              }}
              onToggleShowLetterhead={(next) => {
                invalidatePdfBundle();
                void handleQuickToggle('showLetterhead', next);
              }}
              onSaveConfig={handleSaveLetterheadConfig}
              savingConfig={savingLetterhead}
              onClose={() => setLetterheadPanelOpen(false)}
            />
          )}

          {isSingleDefaultDoc && studentOptions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] px-3.5 py-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {effectiveStudentId === 'all' ? (
                  <span className="font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                    Menampilkan seluruh <strong className="text-slate-900 dark:text-slate-100">{studentOptions.length}</strong> murid sekaligus
                  </span>
                ) : activeStudentMeta ? (
                  <>
                    <span className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
                      Murid {activeStudentIndex + 1} / {studentOptions.length}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {activeStudentMeta.fullName}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      NISN {activeStudentMeta.nisn}
                    </span>
                  </>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                {effectiveStudentId !== 'all' ? (
                  <>
                    <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 p-0.5">
                      <button
                        type="button"
                        aria-label="Murid sebelumnya"
                        disabled={activeStudentIndex <= 0}
                        onClick={() => {
                          if (activeStudentIndex > 0) {
                            invalidatePdfBundle();
                            setSelectedStudentId(String(studentOptions[activeStudentIndex - 1].id));
                          }
                        }}
                        className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Murid berikutnya"
                        disabled={activeStudentIndex < 0 || activeStudentIndex >= studentOptions.length - 1}
                        onClick={() => {
                          if (activeStudentIndex >= 0 && activeStudentIndex < studentOptions.length - 1) {
                            invalidatePdfBundle();
                            setSelectedStudentId(String(studentOptions[activeStudentIndex + 1].id));
                          }
                        }}
                        className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        invalidatePdfBundle();
                        setSelectedStudentId('all');
                      }}
                    >
                      Semua ({studentOptions.length})
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      invalidatePdfBundle();
                      setSelectedStudentId(String(studentOptions[0].id));
                    }}
                  >
                    Mode 1 Murid
                  </Button>
                )}
              </div>
            </div>
          )}

          {effectiveDoc === 'piagam' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Pilih contoh desain sertifikat penghargaan untuk siswa berperingkat, cetak lanskap A4, atau ekspor ke berkas PDF.
              </p>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Mode Cetak
                    </span>
                    <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          invalidatePdfBundle();
                          setCertificatePrintMode('single');
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                          certificatePrintMode === 'single'
                            ? 'bg-[#1D4ED8] text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                        }`}
                      >
                        <User className="w-3.5 h-3.5" />
                        <span>1 Sertifikat</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          invalidatePdfBundle();
                          setCertificatePrintMode('all');
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                          certificatePrintMode === 'all'
                            ? 'bg-[#1D4ED8] text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span className="tabular-nums">Semua ({visibleRankings.length})</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        Peringkat:
                      </span>
                      <div className="w-56">
                        <Select
                          aria-label="Penerima Piagam Peringkat"
                          value={piagamFilter}
                          onChange={(e) => {
                            invalidatePdfBundle();
                            setPiagamFilter(e.target.value);
                            setActiveCertificateIndex(0);
                          }}
                        >
                          <option value="top3">3 Besar (Juara I–III)</option>
                          <option value="top5">5 Besar (Juara I–V)</option>
                          <option value="all">Semua Murid ({allRankings.length})</option>
                          {allRankings.map((r) => (
                            <option key={r.studentId} value={String(r.studentId)}>
                              #{r.rank} · {r.fullName} ({r.averageScore.toFixed(1)})
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Ikon Puncak:
                    </span>
                    <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          invalidatePdfBundle();
                          setCertificateEmblem('trophy');
                        }}
                        className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                          certificateEmblem === 'trophy'
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                        }`}
                      >
                        Ikon Piala
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          invalidatePdfBundle();
                          setCertificateEmblem('logo');
                        }}
                        className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                          certificateEmblem === 'logo'
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                        }`}
                      >
                        Logo Sekolah
                      </button>
                    </div>
                  </div>
                </div>

                {/* 4 Theme Templates */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>Pilih Contoh Desain Sertifikat</span>
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Format A4 Lanskap
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {CERTIFICATE_THEME_OPTIONS.map((opt) => {
                      const active = certificateTheme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            invalidatePdfBundle();
                            setCertificateTheme(opt.id);
                            setCertificateTitle(opt.defaultTitle);
                          }}
                          className={`flex items-center gap-3 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#1D4ED8] bg-blue-50/40 dark:bg-blue-950/25 ring-1 ring-[#1D4ED8]/30'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div
                            className={`w-10 h-10 rounded-md border flex items-center justify-center shrink-0 ${opt.swatchBg} ${opt.swatchText}`}
                          >
                            <Award className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {opt.label}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {opt.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Text + Average Toggle */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end pt-1">
                  <div className="md:col-span-5">
                    <Input
                      label="Judul Sertifikat"
                      value={certificateTitle}
                      onChange={(e) => {
                        invalidatePdfBundle();
                        setCertificateTitle(e.target.value);
                      }}
                      placeholder="PIAGAM PENGHARGAAN"
                    />
                  </div>
                  <div className="md:col-span-5">
                    <Input
                      label="Kalimat Pengantar"
                      value={certificateIntro}
                      onChange={(e) => {
                        invalidatePdfBundle();
                        setCertificateIntro(e.target.value);
                      }}
                      placeholder="Diberikan dengan bangga kepada:"
                    />
                  </div>
                  <div className="md:col-span-2 pb-2">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={showAverageScore}
                        onChange={(e) => {
                          invalidatePdfBundle();
                          setShowAverageScore(e.target.checked);
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                      />
                      <span>Tampilkan nilai rata-rata</span>
                    </label>
                  </div>
                </div>

                {/* Single mode recipient navigator */}
                {certificatePrintMode === 'single' && activeCertEntry && (
                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-amber-700 dark:text-amber-400">
                        Juara {toRomanNumeral(activeCertEntry.rank)}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">|</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {activeCertEntry.fullName}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        Rata-rata {activeCertEntry.averageScore.toFixed(2)} ({safeCertIndex + 1} /{' '}
                        {visibleRankings.length})
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 p-0.5">
                      <button
                        type="button"
                        aria-label="Juara sebelumnya"
                        disabled={safeCertIndex <= 0}
                        onClick={() => {
                          invalidatePdfBundle();
                          setActiveCertificateIndex((prev) => Math.max(0, prev - 1));
                        }}
                        className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Juara berikutnya"
                        disabled={safeCertIndex >= visibleRankings.length - 1}
                        onClick={() => {
                          invalidatePdfBundle();
                          setActiveCertificateIndex((prev) =>
                            Math.min(visibleRankings.length - 1, prev + 1)
                          );
                        }}
                        className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {effectiveDoc === 'penerimaan_rapor' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Daftar hadir dan tanda terima pengambilan rapor dalam bentuk tabel 4 kolom yang terintegrasi dengan Data Murid.
              </p>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    Pengaturan Daftar Penerima Rapor ({visibleStudents.length} Murid)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoFillRecipient}
                      onChange={(e) => {
                        invalidatePdfBundle();
                        setAutoFillRecipient(e.target.checked);
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                    />
                    <span>Isi otomatis kolom Penerima Rapor dari Nama Orang Tua (Data Murid)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={zigzagSignature}
                      onChange={(e) => {
                        invalidatePdfBundle();
                        setZigzagSignature(e.target.checked);
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                    />
                    <span>Nomor tanda tangan zig-zag (1. kiri, 2. kanan)</span>
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Document Preview Canvas */}
        <div ref={printCanvasRef}>
        {!effectiveDoc ? (
          <EmptyState
            title="Tidak Ada Dokumen Tersedia"
            description="Peran akun Anda belum memiliki izin untuk mencetak dokumen pada modul ini."
          />
        ) : loading ? (
          <TableSkeleton rows={8} />
        ) : errorMsg ? (
          <div className="bg-red-50 border border-red-200 rounded-lg p-5 text-sm text-red-800">
            {errorMsg}
          </div>
        ) : effectiveDoc === 'cover' && effectiveCenterSchool && centerData && centerData.class ? (
          <div className="space-y-8">
            {visibleStudents.map((stu, idx) => (
              <CoverRaporSheet
                key={stu.id}
                school={effectiveCenterSchool}
                academicYear={centerData.academicYear.name}
                student={stu}
                pageBreak={idx < visibleStudents.length - 1}
              />
            ))}
          </div>
        ) : effectiveDoc === 'biodata' && effectiveCenterSchool && centerData && centerData.class ? (
          <div className="space-y-8">
            {visibleStudents.map((stu, idx) => (
              <BiodataMuridSheet
                key={stu.id}
                school={effectiveCenterSchool}
                semester={centerData.semester}
                cls={centerData.class!}
                student={stu}
                pageBreak={idx < visibleStudents.length - 1}
              />
            ))}
          </div>
        ) : effectiveDoc === 'penerimaan_rapor' &&
          effectiveCenterSchool &&
          centerData &&
          centerData.class ? (
          <DaftarPenerimaRaporSheet
            school={effectiveCenterSchool}
            academicYear={centerData.academicYear.name}
            semester={centerData.semester}
            cls={centerData.class}
            students={visibleStudents}
            autoFillRecipient={autoFillRecipient}
            zigzagSignature={zigzagSignature}
          />
        ) : effectiveDoc === 'piagam' && effectiveCenterSchool && centerData && centerData.class ? (
          <div className="space-y-8">
            {displayedRankings.length === 0 ? (
              <EmptyState
                title="Belum Ada Data Peringkat"
                description={`Belum ada nilai sumatif tercatat pada ${activeDocLabel} kelas ${centerData.class.name}.`}
              />
            ) : (
              displayedRankings.map((entry, idx) => (
                <PiagamPrestasiSheet
                  key={entry.studentId}
                  school={effectiveCenterSchool}
                  academicYear={centerData.academicYear.name}
                  semester={centerData.semester}
                  cls={centerData.class!}
                  entry={entry}
                  totalStudents={allRankings.length}
                  theme={certificateTheme}
                  certificateTitle={certificateTitle}
                  certificateIntro={certificateIntro}
                  emblemType={certificateEmblem}
                  showAverageScore={showAverageScore}
                  pageBreak={idx < displayedRankings.length - 1}
                />
              ))
            )}
          </div>
        ) : effectiveDoc === 'rapor' && effectiveReportsSchool && reportsData ? (
          <div className="space-y-8">
            {visibleReports.map((rep, idx) => (
              <RaporAkademikSheet
                key={rep.student.id}
                school={effectiveReportsSchool}
                academicYear={reportsData.academicYear.name}
                semester={reportsData.semester}
                cls={reportsData.class}
                rep={rep}
                availableDecisions={reportsData.availableDecisions}
                pageBreak={idx < visibleReports.length - 1}
              />
            ))}
          </div>
        ) : effectiveDoc === 'keasramaan' && effectiveReportsSchool && reportsData ? (
          <div className="space-y-8">
            {visibleReports.map((rep, idx) => (
              <RaporKeasramaanSheet
                key={rep.student.id}
                school={effectiveReportsSchool}
                academicYear={reportsData.academicYear.name}
                semester={reportsData.semester}
                cls={reportsData.class}
                rep={rep}
                pageBreak={idx < visibleReports.length - 1}
              />
            ))}
          </div>
        ) : effectiveDoc === 'jurnal' && effectiveCenterSchool && centerData ? (
          <JurnalMengajarPrintSheet
            school={effectiveCenterSchool}
            academicYear={centerData.academicYear.name}
            semester={centerData.semester}
            cls={centerData.class}
            monthLabel={monthLabel}
            journals={centerData.journals || []}
          />
        ) : effectiveDoc === 'buku_tamu' && effectiveCenterSchool && centerData ? (
          <BukuTamuPrintSheet
            school={effectiveCenterSchool}
            semester={centerData.semester}
            monthLabel={monthLabel}
            guests={centerData.guests || []}
          />
        ) : effectiveDoc === 'presensi_guru' && effectiveCenterSchool && centerData ? (
          <PresensiGuruPrintSheet
            school={effectiveCenterSchool}
            academicYear={centerData.academicYear.name}
            semester={centerData.semester}
            resolvedMonth={centerData.resolvedMonth || monthFilter || new Date().toISOString().slice(0, 7)}
            learningDaysCount={centerData.learningDaysCount || centerData.effectiveWorkDays || 22}
            dailyCalendar={centerData.dailyCalendar || []}
            dailyMatrixRows={centerData.dailyMatrixRows || []}
          />
        ) : effectiveDoc === 'laporan_tpp' && effectiveCenterSchool && centerData ? (
          <LaporanTppPrintSheet
            school={effectiveCenterSchool}
            academicYear={centerData.academicYear.name}
            semester={centerData.semester}
            monthLabel={monthLabel}
            effectiveWorkDays={centerData.effectiveWorkDays || 22}
            rows={centerData.teacherSummary || []}
          />
        ) : null}
        </div>
      </div>

      {previewOpen && (
        <GoogleDrivePdfPreviewModal
          open={previewOpen}
          bundle={pdfBundle}
          onClose={() => setPreviewOpen(false)}
          onDownload={handleDownloadPdf}
          onPrint={handlePrintFromPreview}
        />
      )}
    </AppShell>
  );
}

export default function CetakPage() {
  return (
    <Suspense
      fallback={
        <AppShell
          title="Cetak"
          requiredModule={['rapor', 'keasramaan', 'kurikulum', 'administrasi', 'absensi', 'guru']}
        >
          <TableSkeleton rows={8} />
        </AppShell>
      }
    >
      <CetakInner />
    </Suspense>
  );
}
