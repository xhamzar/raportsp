'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  Info,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { useApp } from '@/components/providers/AppContext';
import {
  AlertBox,
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  Select,
  TabBar,
  TableSkeleton,
  ToggleSwitch,
} from '@/components/ui/Primitives';
import {
  BeritaAcaraPemusnahanSheet,
  SklPrintSheet,
  SptjmIjazahPrintSheet,
  SuratPernyataanPedomanSheet,
  TranskripNilaiPrintSheet,
  type IjazahPrintRecord,
} from '@/components/print/IjazahDocumentSheets';
import type { PrintSchoolInfo } from '@/components/print/RaporDocumentSheets';
import {
  buildPdfFileName,
  renderPrintContainerToPdf,
  triggerPdfDownload,
  type RenderedPdfBundle,
} from '@/lib/pdf-renderer';
import {
  calculateDntDeadline,
  calculateEarliestFormatDownloadDate,
  calculateOfficialGraduationDate,
  computeTranscriptAverage,
  formatIjazahNumberGrouped,
  formatScoreTwoDecimals,
  generateIjazahImportCsvTemplate,
  IJAZAH_SATPEN_CODES,
  NOMINATION_STATUS_META,
  parseAndValidateIjazahNumber,
  parseIjazahBulkImportText,
  PEDOMAN_KEY_RULES,
  PEDOMAN_SEVEN_STAGES,
  roundHalfUpTwoDecimals,
  SERVICE_TYPE_META,
  SPTJM_STATUS_META,
  type DnsEligibilityResult,
  type IjazahNominationStatus,
  type IjazahNumberValidationResult,
  type IjazahServiceStatus,
  type IjazahServiceType,
  type SptjmStatus,
  type TranscriptSubjectItem,
} from '@/lib/ijazah';
import { formatIndoDate } from '@/lib/utils';

const GoogleDrivePdfPreviewModal = dynamic(
  () =>
    import('@/components/print/GoogleDrivePdfPreviewModal').then(
      (m) => m.GoogleDrivePdfPreviewModal
    ),
  { ssr: false }
);

const PEDOMAN_PDF_URL = '/assets/aistudio/pedoman-pengelolaan-ijazah_1765874243__1__58d07468.pdf';

interface WorkspaceRecord extends IjazahPrintRecord {
  studentId: number;
  academicYearId: number;
  classId: number | null;
  gradeLevel: number;
  sptjmStatus: SptjmStatus;
  sptjmDate?: string | null;
  formatDownloadDate?: string | null;
  printDate?: string | null;
  signedDate?: string | null;
  handoverDate?: string | null;
  handoverRecipient?: string | null;
  notes?: string | null;
  dnsDiagnostics: DnsEligibilityResult;
  ijazahValidation: IjazahNumberValidationResult | null;
}

interface WorkspaceServiceRequest {
  id: number;
  graduationRecordId: number | null;
  studentId: number | null;
  applicantName: string;
  applicantNisn: string;
  serviceType: IjazahServiceType;
  status: IjazahServiceStatus;
  oldIjazahNumber: string;
  newIjazahNumber: string;
  reason: string;
  witness1Name: string;
  witness2Name: string;
  policeReportNumber: string;
  destructionRecordNumber: string;
  destructionDate: string;
  checklist: Record<string, boolean>;
  notes: string;
  actorName: string;
  createdAt: string;
  updatedAt: string;
}

interface WorkspaceClassItem {
  id: number;
  name: string;
  gradeLevel: number;
  fase: string;
  homeroomTeacherName: string | null;
}

interface IjazahWorkspacePayload {
  school: PrintSchoolInfo & { accreditation?: string; status?: string };
  activeYear: { id: number; name: string };
  activeSemester: { id: number; name: string };
  defaultFinalGradeLevel: number;
  expectedSatpen: { code: string; label: string };
  graduationYear: number;
  officialTimeline: {
    graduationDate: string;
    ruleLabel: string;
    shiftedFromHoliday: boolean;
    dntDeadline: string;
    earliestDownloadDate: string;
  };
  classes: WorkspaceClassItem[];
  graduatingClasses: WorkspaceClassItem[];
  records: WorkspaceRecord[];
  serviceRequests: WorkspaceServiceRequest[];
  permissions: {
    canEdit: boolean;
    canApprove: boolean;
    canDelete: boolean;
  };
}

const SERVICE_STATUS_LABELS: Record<IjazahServiceStatus, string> = {
  DIAJUKAN: 'Diajukan',
  VERIFIKASI: 'Verifikasi Berkas',
  PROSES_DINAS: 'Proses Dinas',
  SELESAI: 'Selesai',
  DITOLAK: 'Ditolak',
};

const NOMINATION_TONE_CLASSES: Record<string, string> = {
  amber: 'text-amber-700 dark:text-amber-300',
  sky: 'text-sky-700 dark:text-sky-300',
  indigo: 'text-indigo-700 dark:text-indigo-300',
  blue: 'text-blue-700 dark:text-blue-300',
  emerald: 'text-emerald-700 dark:text-emerald-300',
  slate: 'text-slate-600 dark:text-slate-300',
  rose: 'text-rose-700 dark:text-rose-300',
};

export default function PengelolaanIjazahPage() {
  const { notify } = useApp();
  const [activeTab, setActiveTab] = useState<string>('nominasi');
  const [loading, setLoading] = useState<boolean>(true);
  const [workspace, setWorkspace] = useState<IjazahWorkspacePayload | null>(null);
  const [syncing, setSyncing] = useState<boolean>(false);

  // Filters for Tab Nominasi
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Simulator & Validator in Tab Pedoman
  const [simJenjang, setSimJenjang] = useState<string>('Sekolah Dasar (SD)');
  const [simYear, setSimYear] = useState<number>(2026);
  const [validatorInput, setValidatorInput] = useState<string>('111202600001234');

  // Edit record modal
  const [editingRecord, setEditingRecord] = useState<WorkspaceRecord | null>(null);
  const [editForm, setEditForm] = useState({
    nominationStatus: 'DNS' as IjazahNominationStatus,
    sptjmStatus: 'BELUM_DIUNGGAH' as SptjmStatus,
    sptjmDate: '',
    formatDownloadDate: '',
    printDate: '',
    signedDate: '',
    photoAffixed: false,
    ijazahNumber: '',
    skKelulusanNumber: '',
    graduationDate: '',
    dntDate: '',
    sklNumber: '',
    sklDate: '',
    transkripNumber: '',
    transkripDate: '',
    isNonAccreditedInduk: false,
    indukSchoolName: '',
    indukSchoolNpsn: '',
    indukPrincipalName: '',
    indukPrincipalNip: '',
    handoverDate: '',
    handoverRecipient: '',
    notes: '',
  });
  const [savingRecord, setSavingRecord] = useState<boolean>(false);
  const [markingSptjmApproved, setMarkingSptjmApproved] = useState<boolean>(false);

  // Bulk import modal
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [importText, setImportText] = useState<string>('');
  const [importing, setImporting] = useState<boolean>(false);

  // Tab 3: SKL & Transkrip
  const [printStudentId, setPrintStudentId] = useState<string>('');
  const [sklOrTranskrip, setSklOrTranskrip] = useState<'skl' | 'transkrip'>('skl');
  const [paperSize, setPaperSize] = useState<'A4' | 'F4'>('A4');
  const [hideSignatureAssets, setHideSignatureAssets] = useState<boolean>(false);
  const [editingScoresOpen, setEditingScoresOpen] = useState<boolean>(false);
  const [scoreDrafts, setScoreDrafts] = useState<TranscriptSubjectItem[]>([]);
  const [savingScores, setSavingScores] = useState<boolean>(false);

  // Tab 4: SPTJM, Saksi & Berita Acara
  const [legalDocType, setLegalDocType] = useState<
    'sptjm_sekolah' | 'sptjm_pemohon' | 'saksi' | 'berita_acara'
  >('sptjm_sekolah');
  const [legalForm, setLegalForm] = useState({
    selectedRecordId: '',
    skKelulusanNumber: '421.2/088/SK-LULUS/2026',
    graduationDate: '',
    dntDate: '',
    applicantName: '',
    applicantNik: '',
    applicantBirth: '',
    applicantAddress: '',
    applicantPhone: '',
    applicantNisn: '',
    applicantRegency: '',
    applicantProvince: '',
    applicantCountry: 'Indonesia',
    ownerBirth: '',
    ownerParentName: '',
    ownerNis: '',
    academicYearName: '',
    graduationYear: '2026',
    ijazahNumber: '',
    serviceType: 'PERBAIKAN' as IjazahServiceType,
    reason: 'Kesalahan penulisan identitas / penerbitan ulang sesuai Pedoman 2025',
    witnessName: '',
    witnessNik: '',
    witnessBirth: '',
    witnessAddress: '',
    witnessPhone: '',
    witnessSchoolAndYear: '',
    witness2Name: '',
    recordNumber: '421.2/091/BA-IJAZAH/2026',
    issueDate: new Date().toISOString().slice(0, 10),
  });

  // Tab 5: Service Requests
  const [serviceModalOpen, setServiceModalOpen] = useState<boolean>(false);
  const [editingService, setEditingService] = useState<WorkspaceServiceRequest | null>(null);
  const [serviceForm, setServiceForm] = useState({
    graduationRecordId: '' as string,
    applicantName: '',
    applicantNisn: '',
    serviceType: 'PERBAIKAN' as IjazahServiceType,
    status: 'DIAJUKAN' as IjazahServiceStatus,
    oldIjazahNumber: '',
    newIjazahNumber: '',
    reason: '',
    witness1Name: '',
    witness2Name: '',
    policeReportNumber: '',
    destructionRecordNumber: '',
    destructionDate: '',
    checklist: {} as Record<string, boolean>,
    notes: '',
  });
  const [savingService, setSavingService] = useState<boolean>(false);

  // Delete confirm
  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: 'record' | 'service';
    id: number;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  // PDF Preview state
  const printAreaRef = useRef<HTMLDivElement>(null);
  const legalPrintAreaRef = useRef<HTMLDivElement>(null);
  const [generatingPdf, setGeneratingPdf] = useState<boolean>(false);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number } | null>(null);
  const [pdfBundle, setPdfBundle] = useState<RenderedPdfBundle | null>(null);
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState<boolean>(false);

  const applyWorkspacePayload = useCallback(
    (data: IjazahWorkspacePayload) => {
      setWorkspace(data);
      if (data.school?.jenjang) {
        setSimJenjang(data.school.jenjang);
      }
      if (data.graduationYear) {
        setSimYear(data.graduationYear);
      }
      setLegalForm((prev) => ({
        ...prev,
        graduationDate: prev.graduationDate || data.officialTimeline?.graduationDate || '',
        dntDate: prev.dntDate || data.officialTimeline?.dntDeadline || '',
        graduationYear: String(data.graduationYear || prev.graduationYear),
        academicYearName: prev.academicYearName || data.activeYear?.name || '',
        applicantRegency: prev.applicantRegency || data.school?.regency || '',
        applicantProvince: prev.applicantProvince || data.school?.province || '',
      }));
      if (data.records?.length > 0) {
        setPrintStudentId((prev) => prev || String(data.records[0].id));
      }
    },
    []
  );

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/ijazah', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        notify('error', data.error || 'Gagal memuat data Pengelolaan Ijazah.');
        return;
      }
      applyWorkspacePayload(data);
    } catch {
      notify('error', 'Gagal terhubung ke server Pengelolaan Ijazah.');
    } finally {
      setLoading(false);
    }
  }, [applyWorkspacePayload, notify]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/ijazah', { cache: 'no-store' });
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          notify('error', data.error || 'Gagal memuat data Pengelolaan Ijazah.');
          return;
        }
        applyWorkspacePayload(data);
      } catch {
        if (active) {
          notify('error', 'Gagal terhubung ke server Pengelolaan Ijazah.');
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
  }, [applyWorkspacePayload, notify]);

  useEffect(() => {
    return () => {
      if (pdfBundle?.pdfUrl) {
        URL.revokeObjectURL(pdfBundle.pdfUrl);
      }
    };
  }, [pdfBundle]);

  const handleSyncCandidates = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/ijazah', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({
          action: 'sync_candidates',
          classId: classFilter !== 'all' ? Number(classFilter) : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify('error', json.error || 'Gagal menyinkronkan calon lulusan.');
        return;
      }
      notify(
        'success',
        `Sinkronisasi selesai: ${json.totalCandidates} calon diperiksa (${json.createdCount} baru, ${json.updatedCount} diperbarui).`
      );
      await loadWorkspace();
    } catch {
      notify('error', 'Terjadi kesalahan saat menarik calon lulusan.');
    } finally {
      setSyncing(false);
    }
  };

  const openEditRecordModal = (rec: WorkspaceRecord) => {
    setEditingRecord(rec);
    setEditForm({
      nominationStatus: rec.nominationStatus as IjazahNominationStatus,
      sptjmStatus: (rec.sptjmStatus || 'BELUM_DIUNGGAH') as SptjmStatus,
      sptjmDate: rec.sptjmDate || '',
      formatDownloadDate: rec.formatDownloadDate || '',
      printDate: rec.printDate || '',
      signedDate: rec.signedDate || '',
      photoAffixed: Boolean((rec.printDate || rec.signedDate) && rec.student.photoUrl),
      ijazahNumber: rec.ijazahNumber || '',
      skKelulusanNumber: rec.skKelulusanNumber || '',
      graduationDate: rec.graduationDate || workspace?.officialTimeline.graduationDate || '',
      dntDate: rec.dntDate || workspace?.officialTimeline.dntDeadline || '',
      sklNumber: rec.sklNumber || '',
      sklDate: rec.sklDate || rec.graduationDate || '',
      transkripNumber: rec.transkripNumber || '',
      transkripDate: rec.transkripDate || rec.graduationDate || '',
      isNonAccreditedInduk: Boolean(rec.isNonAccreditedInduk),
      indukSchoolName: rec.indukSchoolName || '',
      indukSchoolNpsn: rec.indukSchoolNpsn || '',
      indukPrincipalName: rec.indukPrincipalName || '',
      indukPrincipalNip: rec.indukPrincipalNip || '',
      handoverDate: rec.handoverDate || '',
      handoverRecipient: rec.handoverRecipient || '',
      notes: rec.notes || '',
    });
  };

  const handleSaveEditRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    setSavingRecord(true);
    try {
      const { photoAffixed: _photoAffixed, ...payloadFields } = editForm;
      void _photoAffixed;
      const res = await fetch('/api/ijazah', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({
          id: editingRecord.id,
          ...payloadFields,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify('error', json.error || 'Gagal menyimpan pembaruan nominasi.');
        return;
      }
      notify('success', `Data ijazah ${editingRecord.student.fullName} berhasil disimpan.`);
      if (Array.isArray(json.record?.validationWarnings)) {
        for (const warn of json.record.validationWarnings) {
          notify('info', warn);
        }
      }
      setEditingRecord(null);
      await loadWorkspace();
    } catch {
      notify('error', 'Gagal menghubungi server.');
    } finally {
      setSavingRecord(false);
    }
  };

  const handleMarkSptjmApproved = async () => {
    if (!workspace) return;
    const targets = workspace.records.filter(
      (r) => r.nominationStatus !== 'DIBATALKAN' && r.sptjmStatus !== 'DISETUJUI'
    );
    if (targets.length === 0) {
      notify('info', 'Seluruh kandidat aktif sudah berstatus SPTJM Disetujui Dinas.');
      return;
    }
    setMarkingSptjmApproved(true);
    const approvalDate = legalForm.dntDate || new Date().toISOString().slice(0, 10);
    try {
      let updatedCount = 0;
      for (const rec of targets) {
        const res = await fetch('/api/ijazah', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
          body: JSON.stringify({
            id: rec.id,
            sptjmStatus: 'DISETUJUI',
            sptjmDate: approvalDate,
          }),
        });
        if (!res.ok) {
          const json = await res.json();
          notify('error', json.error || `Gagal memperbarui SPTJM ${rec.student.fullName}.`);
          return;
        }
        updatedCount += 1;
      }
      notify(
        'success',
        `SPTJM Kepala Sekolah untuk ${updatedCount} kandidat berhasil ditandai sudah diunggah & disetujui Dinas (${formatIndoDate(approvalDate)}).`
      );
      await loadWorkspace();
    } catch {
      notify('error', 'Gagal menghubungi server saat menandai persetujuan SPTJM.');
    } finally {
      setMarkingSptjmApproved(false);
    }
  };

  const editIjazahValidation = useMemo(() => {
    if (!editForm.ijazahNumber.trim()) return null;
    return parseAndValidateIjazahNumber(editForm.ijazahNumber, {
      expectedJenjang: workspace?.school.jenjang,
      expectedYear: workspace?.graduationYear,
    });
  }, [editForm.ijazahNumber, workspace?.school.jenjang, workspace?.graduationYear]);

  const editDntDeadline = useMemo(() => {
    if (editForm.graduationDate) {
      const calc = calculateDntDeadline(editForm.graduationDate);
      if (calc) return calc;
    }
    return workspace?.officialTimeline.dntDeadline || '';
  }, [editForm.graduationDate, workspace?.officialTimeline.dntDeadline]);

  const isServiceChecklistComplete = useMemo(() => {
    const required = SERVICE_TYPE_META[serviceForm.serviceType]?.requiredChecklist || [];
    return required.every((item) => Boolean(serviceForm.checklist[item]));
  }, [serviceForm.serviceType, serviceForm.checklist]);

  const perbaikanHistoryByRecordId = useMemo(() => {
    const map = new Map<number, WorkspaceServiceRequest[]>();
    for (const srv of workspace?.serviceRequests || []) {
      if (
        srv.graduationRecordId &&
        srv.serviceType === 'PERBAIKAN' &&
        srv.oldIjazahNumber &&
        srv.newIjazahNumber
      ) {
        const list = map.get(srv.graduationRecordId) || [];
        list.push(srv);
        map.set(srv.graduationRecordId, list);
      }
    }
    return map;
  }, [workspace?.serviceRequests]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const earliestDownloadDate = workspace?.officialTimeline.earliestDownloadDate;
  const hasEarlyTerbitWarning = Boolean(
    earliestDownloadDate &&
      todayIso < earliestDownloadDate &&
      workspace?.records.some((r) => r.nominationStatus === 'TERBIT')
  );

  const liveValidatorResult = useMemo(
    () =>
      parseAndValidateIjazahNumber(validatorInput, {
        expectedJenjang: workspace?.school.jenjang,
        expectedYear: workspace?.graduationYear,
      }),
    [validatorInput, workspace?.school.jenjang, workspace?.graduationYear]
  );

  const simulatedTimeline = useMemo(() => {
    const grad = calculateOfficialGraduationDate(simJenjang, simYear);
    const dnt = calculateDntDeadline(grad.date);
    const dl = calculateEarliestFormatDownloadDate(dnt);
    return { ...grad, dnt, earliestDownload: dl };
  }, [simJenjang, simYear]);

  const filteredRecords = useMemo(() => {
    const list = workspace?.records || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((rec) => {
      if (classFilter !== 'all' && String(rec.classId) !== classFilter) return false;
      if (statusFilter !== 'all' && rec.nominationStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        rec.student.fullName.toLowerCase().includes(q) ||
        rec.student.nisn.toLowerCase().includes(q) ||
        (rec.ijazahNumber || '').toLowerCase().includes(q) ||
        rec.className.toLowerCase().includes(q)
      );
    });
  }, [workspace?.records, searchQuery, classFilter, statusFilter]);

  const summaryStats = useMemo(() => {
    const list = workspace?.records || [];
    const residu = list.filter((r) => r.nominationStatus === 'RESIDU').length;
    const dnsSiap = list.filter((r) => r.dnsDiagnostics.eligibleForDns).length;
    const terbit = list.filter((r) =>
      ['DNT', 'TERBIT', 'DISERAHKAN'].includes(r.nominationStatus)
    ).length;
    const servicesCount = workspace?.serviceRequests.length || 0;
    return { total: list.length, residu, dnsSiap, terbit, servicesCount };
  }, [workspace?.records, workspace?.serviceRequests]);

  const activePrintRecord = useMemo(() => {
    const list = workspace?.records || [];
    return list.find((r) => String(r.id) === printStudentId) || list[0] || null;
  }, [workspace?.records, printStudentId]);

  const openTranscriptScoreEditor = (rec: WorkspaceRecord) => {
    setScoreDrafts(rec.transkripScores.map((s) => ({ ...s })));
    setEditingScoresOpen(true);
  };

  const handleSaveTranscriptScores = async () => {
    if (!activePrintRecord) return;
    setSavingScores(true);
    try {
      const cleaned = scoreDrafts.map((item) => ({
        ...item,
        finalScore:
          typeof item.finalScore === 'number' && Number.isFinite(item.finalScore)
            ? roundHalfUpTwoDecimals(item.finalScore)
            : null,
      }));
      const res = await fetch('/api/ijazah', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({
          id: activePrintRecord.id,
          transkripScores: cleaned,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify('error', json.error || 'Gagal menyimpan nilai transkrip.');
        return;
      }
      notify('success', 'Nilai transkrip (ketelitian 2 desimal) berhasil disimpan.');
      setEditingScoresOpen(false);
      await loadWorkspace();
    } catch {
      notify('error', 'Terjadi kesalahan saat menyimpan nilai.');
    } finally {
      setSavingScores(false);
    }
  };

  // Bulk import preview
  const parsedBulkPreview = useMemo(
    () =>
      parseIjazahBulkImportText(importText, {
        expectedJenjang: workspace?.school.jenjang,
        expectedYear: workspace?.graduationYear,
      }),
    [importText, workspace?.school.jenjang, workspace?.graduationYear]
  );

  const handleDownloadCsvTemplate = () => {
    const csv = generateIjazahImportCsvTemplate(
      (workspace?.records || []).map((r) => ({
        nisn: r.student.nisn,
        fullName: r.student.fullName,
        className: r.className,
        ijazahNumber: r.ijazahNumber,
        sklNumber: r.sklNumber,
      }))
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Template_Nomor_Ijazah_${workspace?.graduationYear || 2026}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 250);
  };

  const handleUploadCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportText(text);
    e.target.value = '';
  };

  const handleSubmitBulkImport = async () => {
    const validEntries = parsedBulkPreview.rows
      .filter((r) => r.validation.valid)
      .map((r) => ({
        nisn: r.nisn,
        ijazahNumber: r.ijazahNumber,
        ...(r.sklNumber ? { sklNumber: r.sklNumber } : {}),
      }));

    if (validEntries.length === 0) {
      notify('error', 'Tidak ada baris dengan Nomor Ijazah 15 digit valid untuk diimpor.');
      return;
    }

    setImporting(true);
    try {
      const res = await fetch('/api/ijazah', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({
          action: 'import_numbers',
          entries: validEntries,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify('error', json.error || 'Gagal mengimpor nomor Ijazah.');
        return;
      }
      notify(
        'success',
        `Impor selesai: ${json.updatedCount} berhasil diperbarui, ${json.skippedCount} dilewati.`
      );
      if (Array.isArray(json.errors) && json.errors.length > 0) {
        notify('info', json.errors[0]);
      }
      setImportOpen(false);
      setImportText('');
      await loadWorkspace();
    } catch {
      notify('error', 'Gagal mengimpor data ke server.');
    } finally {
      setImporting(false);
    }
  };

  // Service Request modal helpers
  const openCreateServiceModal = () => {
    const defaultType: IjazahServiceType = 'PERBAIKAN';
    const checklist: Record<string, boolean> = {};
    for (const item of SERVICE_TYPE_META[defaultType].requiredChecklist) {
      checklist[item] = false;
    }
    setEditingService(null);
    setServiceForm({
      graduationRecordId: '',
      applicantName: '',
      applicantNisn: '',
      serviceType: defaultType,
      status: 'DIAJUKAN',
      oldIjazahNumber: '',
      newIjazahNumber: '',
      reason: '',
      witness1Name: '',
      witness2Name: '',
      policeReportNumber: '',
      destructionRecordNumber: '',
      destructionDate: '',
      checklist,
      notes: '',
    });
    setServiceModalOpen(true);
  };

  const openEditServiceModal = (srv: WorkspaceServiceRequest) => {
    const checklist: Record<string, boolean> = {};
    for (const item of SERVICE_TYPE_META[srv.serviceType].requiredChecklist) {
      checklist[item] = Boolean(srv.checklist?.[item]);
    }
    setEditingService(srv);
    setServiceForm({
      graduationRecordId: srv.graduationRecordId ? String(srv.graduationRecordId) : '',
      applicantName: srv.applicantName,
      applicantNisn: srv.applicantNisn,
      serviceType: srv.serviceType,
      status: srv.status,
      oldIjazahNumber: srv.oldIjazahNumber,
      newIjazahNumber: srv.newIjazahNumber,
      reason: srv.reason,
      witness1Name: srv.witness1Name,
      witness2Name: srv.witness2Name,
      policeReportNumber: srv.policeReportNumber,
      destructionRecordNumber: srv.destructionRecordNumber,
      destructionDate: srv.destructionDate,
      checklist,
      notes: srv.notes,
    });
    setServiceModalOpen(true);
  };

  const handleSaveServiceRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingService(true);
    try {
      const selectedRec = workspace?.records.find(
        (r) => String(r.id) === serviceForm.graduationRecordId
      );
      if (editingService) {
        const res = await fetch('/api/ijazah', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
          body: JSON.stringify({
            id: editingService.id,
            status: serviceForm.status,
            oldIjazahNumber: serviceForm.oldIjazahNumber,
            newIjazahNumber: serviceForm.newIjazahNumber,
            policeReportNumber: serviceForm.policeReportNumber,
            witness1Name: serviceForm.witness1Name,
            witness2Name: serviceForm.witness2Name,
            destructionRecordNumber: serviceForm.destructionRecordNumber,
            destructionDate: serviceForm.destructionDate,
            checklist: serviceForm.checklist,
            notes: serviceForm.notes,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          notify('error', json.error || 'Gagal memperbarui layanan.');
          return;
        }
        notify('success', 'Permohonan layanan ijazah diperbarui.');
      } else {
        const res = await fetch('/api/ijazah', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
          body: JSON.stringify({
            action: 'create_service',
            graduationRecordId: selectedRec ? selectedRec.id : null,
            studentId: selectedRec ? selectedRec.studentId : null,
            applicantName: serviceForm.applicantName,
            applicantNisn: serviceForm.applicantNisn,
            serviceType: serviceForm.serviceType,
            oldIjazahNumber: serviceForm.oldIjazahNumber,
            newIjazahNumber: serviceForm.newIjazahNumber,
            reason: serviceForm.reason,
            witness1Name: serviceForm.witness1Name,
            witness2Name: serviceForm.witness2Name,
            policeReportNumber: serviceForm.policeReportNumber,
            checklist: serviceForm.checklist,
            notes: serviceForm.notes,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          notify('error', json.error || 'Gagal menyimpan permohonan layanan.');
          return;
        }
        notify('success', 'Permohonan layanan ijazah berhasil dicatat.');
      }
      setServiceModalOpen(false);
      await loadWorkspace();
    } catch {
      notify('error', 'Terjadi kesalahan koneksi server.');
    } finally {
      setSavingService(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/ijazah?type=${encodeURIComponent(deleteConfirm.type)}&id=${deleteConfirm.id}`,
        {
          method: 'DELETE',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        }
      );
      const json = await res.json();
      if (!res.ok) {
        notify('error', json.error || 'Gagal menghapus data.');
        return;
      }
      notify('success', `${deleteConfirm.label} berhasil dihapus.`);
      setDeleteConfirm(null);
      await loadWorkspace();
    } catch {
      notify('error', 'Gagal menghapus data.');
    } finally {
      setDeleting(false);
    }
  };

  const handleGeneratePdfPreview = async (
    container: HTMLElement | null,
    docLabel: string
  ) => {
    if (!container || generatingPdf) return;
    setGeneratingPdf(true);
    setPdfProgress(null);
    try {
      const fileName = buildPdfFileName([
        docLabel,
        workspace?.school.name,
        workspace?.activeYear.name,
      ]);
      const bundle = await renderPrintContainerToPdf(container, {
        fileName,
        onProgress: (current, total) => setPdfProgress({ current, total }),
      });
      setPdfBundle((prev) => {
        if (prev?.pdfUrl) URL.revokeObjectURL(prev.pdfUrl);
        return bundle;
      });
      setPdfPreviewOpen(true);
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Gagal membuat pratinjau dokumen PDF.'
      );
    } finally {
      setGeneratingPdf(false);
      setPdfProgress(null);
    }
  };

  const populateLegalFormFromService = (srv: WorkspaceServiceRequest) => {
    const rec = workspace?.records.find((r) => r.id === srv.graduationRecordId);
    const parentDisplay =
      rec?.student.fatherName?.trim() ||
      rec?.student.motherName?.trim() ||
      rec?.student.guardianName?.trim() ||
      '';
    const birthDisplay = rec
      ? `${rec.student.birthPlace}, ${formatIndoDate(rec.student.birthDate)}`
      : '';
    setLegalForm((prev) => ({
      ...prev,
      selectedRecordId: rec ? String(rec.id) : '',
      applicantName: srv.applicantName,
      applicantNik: rec?.student.nik || prev.applicantNik,
      applicantNisn: srv.applicantNisn || rec?.student.nisn || '',
      applicantBirth: birthDisplay || prev.applicantBirth,
      applicantAddress: rec?.student.address || prev.applicantAddress,
      ownerBirth: birthDisplay || prev.ownerBirth,
      ownerParentName: parentDisplay || prev.ownerParentName,
      ownerNis: rec?.student.nis || prev.ownerNis,
      academicYearName: workspace?.activeYear.name || prev.academicYearName,
      ijazahNumber: srv.oldIjazahNumber || srv.newIjazahNumber || rec?.ijazahNumber || '',
      serviceType: srv.serviceType,
      reason: srv.reason,
      witnessName: srv.witness1Name || prev.witnessName,
      witness2Name: srv.witness2Name || prev.witness2Name,
      recordNumber: srv.destructionRecordNumber || prev.recordNumber,
      issueDate: srv.destructionDate || new Date().toISOString().slice(0, 10),
    }));
    setLegalDocType(srv.serviceType === 'PEMUSNAHAN' ? 'berita_acara' : 'sptjm_pemohon');
    setActiveTab('dokumen_legal');
  };

  return (
    <AppShell title="Pengelolaan Ijazah" requiredModule={['rapor', 'administrasi']}>
      <div className="space-y-5">
        {/* Header Workspace */}
        <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-[#0F2942] dark:text-blue-400">
                Pedoman Pengelolaan Ijazah 2025
              </span>
              <span>·</span>
              <span>Permendikbudristek No. 58 Tahun 2024</span>
              {workspace && (
                <>
                  <span>·</span>
                  <span>
                    TA {workspace.activeYear.name} (Lulus {workspace.graduationYear})
                  </span>
                </>
              )}
            </div>
            <h1 className="font-[family-name:var(--font-display)] text-xl font-bold text-slate-900 dark:text-white mt-1">
              Pengelolaan Ijazah, DNS, DNT, SKL &amp; Transkrip Nilai
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Validasi data residu calon lulusan, penomoran nasional 15 digit, cetak SKL &amp;
              Transkrip 2 desimal, SPTJM, Berita Acara, hingga layanan pasca-terbit.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={PEDOMAN_PDF_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 h-9 px-3 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FileText className="w-3.5 h-3.5" />
              PDF Pedoman 2025
              <ExternalLink className="w-3 h-3 opacity-70" />
            </a>
            {workspace?.permissions.canEdit && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setImportOpen(true)}
                  disabled={loading}
                >
                  <Upload className="w-3.5 h-3.5" />
                  Impor 15 Digit
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleSyncCandidates}
                  loading={syncing}
                  disabled={loading}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Tarik Calon Lulusan
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Summary Strip */}
        <div className="no-print grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Calon Lulusan Tercatat</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
              {summaryStats.total}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Tingkat akhir default: Kelas {workspace?.defaultFinalGradeLevel ?? 6}
            </p>
          </div>
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Siap DNS (Bebas Residu)</p>
            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
              {summaryStats.dnsSiap}
            </p>
            <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">
              {summaryStats.residu} murid berstatus Residu Data
            </p>
          </div>
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Masuk DNT / Terbit</p>
            <p className="text-2xl font-bold text-[#0F2942] dark:text-blue-400 tabular-nums mt-1">
              {summaryStats.terbit}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Kode Satpen: <span className="font-mono">{workspace?.expectedSatpen.code ?? '11'}</span>
            </p>
          </div>
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Layanan Pasca-Terbit</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
              {summaryStats.servicesCount}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Perbaikan, Pengganti &amp; Legalisir
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <TabBar
            activeId={activeTab}
            onChange={setActiveTab}
            items={[
              { id: 'nominasi', label: 'DNS, DNT & Nomor Ijazah' },
              { id: 'skl_transkrip', label: 'SKL & Transkrip Nilai' },
              { id: 'dokumen_legal', label: 'SPTJM, Saksi & Berita Acara' },
              { id: 'layanan', label: 'Layanan Pasca-Terbit & Legalisir' },
              { id: 'pedoman', label: 'Alur & Pedoman 2025' },
            ]}
          />
          <Link
            href="/cetak"
            className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
          >
            <Printer className="w-3.5 h-3.5" />
            Ke Pusat Cetak Rapor &amp; Dokumen Sekolah
          </Link>
        </div>

        {loading && !workspace ? (
          <TableSkeleton rows={6} />
        ) : !workspace ? (
          <AlertBox variant="error" title="Gagal memuat data">
            Tidak dapat memuat ruang kerja Pengelolaan Ijazah. Muat ulang halaman untuk mencoba
            kembali.
          </AlertBox>
        ) : (
          <>
            {/* ============================================================== */}
            {/* TAB 2: DNS, DNT & NOMOR IJAZAH 15 DIGIT */}
            {/* ============================================================== */}
            {activeTab === 'nominasi' && (
              <div className="space-y-4">
                {/* F4: Ringkasan Linimasa Resmi & Aturan Unduh Format +3 Hari */}
                <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="border border-slate-200 dark:border-slate-800 rounded-md p-3 bg-slate-50/70 dark:bg-slate-900/30">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Tanggal Kelulusan Resmi
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                      {formatIndoDate(workspace.officialTimeline.graduationDate)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {workspace.officialTimeline.ruleLabel}
                    </p>
                  </div>
                  <div className="border border-slate-200 dark:border-slate-800 rounded-md p-3 bg-slate-50/70 dark:bg-slate-900/30">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Batas Penetapan DNT (+14 Hari Kerja)
                    </p>
                    <p className="font-semibold text-[#0F2942] dark:text-blue-400 mt-0.5">
                      {formatIndoDate(workspace.officialTimeline.dntDeadline)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Wajib disertai SPTJM Kepala Sekolah Disetujui Dinas
                    </p>
                  </div>
                  <div className="border border-emerald-200 dark:border-emerald-900/60 rounded-md p-3 bg-emerald-50/50 dark:bg-emerald-950/20">
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      Unduh Format Ijazah Paling Cepat (+3 Hari)
                    </p>
                    <p className="font-semibold text-emerald-800 dark:text-emerald-300 mt-0.5">
                      {formatIndoDate(workspace.officialTimeline.earliestDownloadDate)}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      Terhitung 3 hari setelah batas penetapan DNT
                    </p>
                  </div>
                </div>

                {hasEarlyTerbitWarning && (
                  <AlertBox variant="warning" title="Peringatan Linimasa Unduh Format Ijazah (+3 Hari)">
                    Format ijazah seharusnya baru bisa diunduh mulai{' '}
                    <strong>{formatIndoDate(workspace.officialTimeline.earliestDownloadDate)}</strong>.
                    Saat ini sudah ada murid berstatus Ijazah Terbit sebelum tanggal tersebut.
                  </AlertBox>
                )}

                <AlertBox variant="info" title="Ketentuan Format Pencetakan Ijazah">
                  Dokumen fisik Ijazah dicetak menggunakan format resmi yang diunduh dari sistem
                  Kementerian, bukan dicetak dari aplikasi ini. Gunakan menu Edit Nominasi untuk
                  mencatat tanggal unduh format, tanggal cetak, dan pengesahan Ijazah.
                </AlertBox>

                <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5 flex-1">
                    <div className="relative flex-1 min-w-[210px] max-w-xs">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari nama, NISN, atau nomor ijazah..."
                        className="w-full h-9 pl-9 pr-3 text-xs bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
                      />
                    </div>
                    <div className="w-40">
                      <Select
                        aria-label="Filter kelas"
                        value={classFilter}
                        onChange={(e) => setClassFilter(e.target.value)}
                        className="h-9 text-xs"
                      >
                        <option value="all">Semua Kelas</option>
                        {workspace.classes.map((c) => (
                          <option key={c.id} value={String(c.id)}>
                            Kelas {c.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="w-44">
                      <Select
                        aria-label="Filter status nominasi"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="h-9 text-xs"
                      >
                        <option value="all">Semua Status</option>
                        {(Object.keys(NOMINATION_STATUS_META) as IjazahNominationStatus[]).map(
                          (st) => (
                            <option key={st} value={st}>
                              {NOMINATION_STATUS_META[st].label}
                            </option>
                          )
                        )}
                      </Select>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={handleDownloadCsvTemplate}>
                      <Download className="w-3.5 h-3.5" />
                      Template CSV
                    </Button>
                  </div>
                </div>

                {filteredRecords.length === 0 ? (
                  <EmptyState
                    title="Belum ada daftar nominasi calon lulusan"
                    description={`Klik tombol "Tarik Calon Lulusan" untuk menyinkronkan murid kelas tingkat akhir (Kelas ${workspace.defaultFinalGradeLevel}) dan memeriksa residu NIK/NISN secara otomatis.`}
                    action={
                      workspace.permissions.canEdit ? (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={handleSyncCandidates}
                          loading={syncing}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Tarik Calon Lulusan Sekarang
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="data-table text-xs">
                        <thead>
                          <tr>
                            <th className="px-3 py-2.5 text-left w-10">No</th>
                            <th className="px-3 py-2.5 text-left">Murid &amp; Identitas</th>
                            <th className="px-3 py-2.5 text-left">Kelas</th>
                            <th className="px-3 py-2.5 text-left">Kelengkapan DNS &amp; Nilai</th>
                            <th className="px-3 py-2.5 text-left">Status &amp; SPTJM</th>
                            <th className="px-3 py-2.5 text-left">Nomor Ijazah (15 Digit)</th>
                            <th className="px-3 py-2.5 text-right">Rata-Rata</th>
                            <th className="px-3 py-2.5 text-right col-action">Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredRecords.map((rec, idx) => {
                            const meta =
                              NOMINATION_STATUS_META[rec.nominationStatus as IjazahNominationStatus] ||
                              NOMINATION_STATUS_META.RESIDU;
                            const sptjmMeta =
                              SPTJM_STATUS_META[rec.sptjmStatus || 'BELUM_DIUNGGAH'] ||
                              SPTJM_STATUS_META.BELUM_DIUNGGAH;
                            const sptjmToneClass =
                              sptjmMeta.tone === 'emerald'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
                                : sptjmMeta.tone === 'amber'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900'
                                  : sptjmMeta.tone === 'rose'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900'
                                    : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
                            const emptySubjects = rec.transkripScores
                              .filter(
                                (s) => typeof s.finalScore !== 'number' || !Number.isFinite(s.finalScore)
                              )
                              .map((s) => s.name);
                            const perbaikanList = perbaikanHistoryByRecordId.get(rec.id) || [];

                            return (
                              <tr key={rec.id}>
                                <td className="px-3 py-2.5 tabular-nums text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="px-3 py-2.5">
                                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                                    {rec.student.fullName}
                                  </p>
                                  <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                    NISN: {rec.student.nisn} · NIK: {rec.student.nik || 'Kosong'}
                                  </p>
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap">
                                  Kelas {rec.className}
                                </td>
                                <td className="px-3 py-2.5 max-w-[250px] space-y-1">
                                  {rec.dnsDiagnostics.eligibleForDns ? (
                                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                      Bebas Residu
                                    </span>
                                  ) : (
                                    <div className="space-y-0.5 text-amber-700 dark:text-amber-300">
                                      <span className="inline-flex items-center gap-1 font-medium">
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                        Residu ({rec.dnsDiagnostics.missingFields.length})
                                      </span>
                                      <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                                        {rec.dnsDiagnostics.missingFields.join(', ')}
                                      </p>
                                    </div>
                                  )}
                                  {emptySubjects.length > 0 && (
                                    <p className="text-[11px] leading-snug text-rose-700 dark:text-rose-300 font-medium">
                                      Nilai {emptySubjects.join(', ')} belum ada — lengkapi di modul asesmen atau editor nilai
                                    </p>
                                  )}
                                  {rec.dnsDiagnostics.warnings.length > 0 && (
                                    <p className="inline-flex items-start gap-1 text-[11px] leading-snug text-amber-700 dark:text-amber-300">
                                      <Camera className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                      <span>{rec.dnsDiagnostics.warnings.join(' ')}</span>
                                    </p>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap space-y-1">
                                  <span
                                    className={`block font-semibold ${
                                      NOMINATION_TONE_CLASSES[meta.tone] || ''
                                    }`}
                                  >
                                    {meta.label}
                                  </span>
                                  <span
                                    className={`inline-block px-1.5 py-0.5 text-[10px] font-medium rounded border ${sptjmToneClass}`}
                                  >
                                    SPTJM: {sptjmMeta.label}
                                  </span>
                                  {rec.sptjmDate && (
                                    <span className="block text-[10px] text-slate-500">
                                      Tgl SPTJM: {formatIndoDate(rec.sptjmDate)}
                                    </span>
                                  )}
                                  {rec.handoverDate && (
                                    <span className="block text-[11px] text-slate-500">
                                      Diserahkan {formatIndoDate(rec.handoverDate)}
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap">
                                  {rec.ijazahNumber ? (
                                    <div>
                                      <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                                        {formatIjazahNumberGrouped(rec.ijazahNumber)}
                                      </p>
                                      {rec.ijazahValidation?.warnings.length ? (
                                        <p className="text-[10px] text-amber-600 dark:text-amber-400">
                                          {rec.ijazahValidation.warnings[0]}
                                        </p>
                                      ) : (
                                        <p className="text-[10px] text-slate-500">
                                          {rec.ijazahValidation?.satpenLabel}
                                        </p>
                                      )}
                                      {perbaikanList.map((srv) => (
                                        <p
                                          key={srv.id}
                                          className="text-[10px] font-mono text-indigo-700 dark:text-indigo-300 mt-0.5"
                                        >
                                          Riwayat: {formatIjazahNumberGrouped(srv.oldIjazahNumber) || srv.oldIjazahNumber} →{' '}
                                          {formatIjazahNumberGrouped(srv.newIjazahNumber)}
                                        </p>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-slate-400">Belum ditetapkan</span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">
                                  {formatScoreTwoDecimals(rec.finalAverage)}
                                </td>
                                <td className="px-3 py-2.5 text-right col-action">
                                  <div className="inline-flex items-center gap-1">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        setPrintStudentId(String(rec.id));
                                        setActiveTab('skl_transkrip');
                                      }}
                                      title="Cetak SKL & Transkrip"
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                    </Button>
                                    {workspace.permissions.canEdit && (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => openEditRecordModal(rec)}
                                        title="Edit Nominasi & Nomor Ijazah"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </Button>
                                    )}
                                    {workspace.permissions.canDelete && (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() =>
                                          setDeleteConfirm({
                                            type: 'record',
                                            id: rec.id,
                                            label: `Data nominasi ${rec.student.fullName}`,
                                          })
                                        }
                                        title="Hapus"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                      </Button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 3: SKL & TRANSKRIP NILAI (2 DESIMAL, A4/F4) */}
            {/* ============================================================== */}
            {activeTab === 'skl_transkrip' && (
              <div className="space-y-4">
                <div className="no-print bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-wrap items-end justify-between gap-3">
                  <div className="flex flex-wrap items-end gap-3 flex-1">
                    <div className="w-64">
                      <Select
                        label="Peserta Didik"
                        value={printStudentId}
                        onChange={(e) => setPrintStudentId(e.target.value)}
                      >
                        {workspace.records.length === 0 ? (
                          <option value="">Belum ada calon lulusan</option>
                        ) : (
                          workspace.records.map((r) => (
                            <option key={r.id} value={String(r.id)}>
                              {r.student.fullName} ({r.className})
                            </option>
                          ))
                        )}
                      </Select>
                    </div>
                    <div className="w-56">
                      <Select
                        label="Jenis Dokumen"
                        value={sklOrTranskrip}
                        onChange={(e) =>
                          setSklOrTranskrip(e.target.value as 'skl' | 'transkrip')
                        }
                      >
                        <option value="skl">Surat Keterangan Lulus (SKL)</option>
                        <option value="transkrip">Transkrip Nilai (2 Desimal)</option>
                      </Select>
                    </div>
                    {sklOrTranskrip === 'transkrip' && (
                      <div className="w-36">
                        <Select
                          label="Ukuran Kertas"
                          value={paperSize}
                          onChange={(e) => setPaperSize(e.target.value as 'A4' | 'F4')}
                        >
                          <option value="A4">A4 (80 gsm)</option>
                          <option value="F4">F4 (80 gsm)</option>
                        </Select>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-2 px-2.5 h-8 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={hideSignatureAssets}
                        onChange={(e) => setHideSignatureAssets(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      <span>Cetak tanpa gambar tanda tangan/stempel</span>
                    </label>
                    {activePrintRecord && workspace.permissions.canEdit && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openTranscriptScoreEditor(activePrintRecord)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Sesuaikan Nilai Transkrip
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.print()}
                      disabled={!activePrintRecord}
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Cetak
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      loading={generatingPdf}
                      disabled={!activePrintRecord}
                      onClick={() =>
                        handleGeneratePdfPreview(
                          printAreaRef.current,
                          sklOrTranskrip === 'skl'
                            ? `SKL_${activePrintRecord?.student.fullName}`
                            : `Transkrip_Nilai_${activePrintRecord?.student.fullName}`
                        )
                      }
                    >
                      <Download className="w-3.5 h-3.5" />
                      {pdfProgress
                        ? `Merender (${pdfProgress.current}/${pdfProgress.total})...`
                        : 'Pratinjau & Unduh PDF'}
                    </Button>
                  </div>
                </div>

                {!activePrintRecord ? (
                  <EmptyState
                    title="Belum ada peserta didik untuk dicetak"
                    description='Silakan tarik calon lulusan terlebih dahulu pada tab "DNS, DNT & Nomor Ijazah".'
                  />
                ) : (
                  <>
                    <div
                      ref={printAreaRef}
                      className="bg-slate-100/80 dark:bg-slate-900/60 p-4 sm:p-6 rounded-lg border border-slate-200 dark:border-slate-800 print:bg-white print:p-0 print:border-0"
                    >
                      {sklOrTranskrip === 'skl' ? (
                        <SklPrintSheet
                          school={workspace.school}
                          academicYearName={workspace.activeYear.name}
                          record={activePrintRecord}
                          showImageAssets={!hideSignatureAssets}
                        />
                      ) : (
                        <TranskripNilaiPrintSheet
                          school={workspace.school}
                          academicYearName={workspace.activeYear.name}
                          record={activePrintRecord}
                          paperSize={paperSize}
                          showImageAssets={!hideSignatureAssets}
                        />
                      )}
                    </div>
                    {!hideSignatureAssets &&
                      !activePrintRecord.isNonAccreditedInduk &&
                      (((workspace.school.showPrincipalSignature ?? true) &&
                        Boolean(workspace.school.principalSignaturePath)) ||
                        ((workspace.school.showSchoolStamp ?? true) &&
                          Boolean(workspace.school.schoolStampPath))) && (
                        <div className="no-print">
                          <AlertBox variant="warning" title="Catatan Keabsahan Tanda Tangan Pindaian">
                            Gambar tanda tangan ini adalah pindaian, bukan tanda tangan elektronik
                            tersertifikasi. Untuk dokumen resmi, cetak tanpa gambar tanda tangan lalu
                            tandatangani basah dan bubuhkan stempel, atau gunakan TTE tersertifikasi.
                          </AlertBox>
                        </div>
                      )}
                  </>
                )}
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 4: SPTJM, SAKSI & BERITA ACARA PEMUSNAHAN */}
            {/* ============================================================== */}
            {activeTab === 'dokumen_legal' && (
              <div className="space-y-4">
                <div className="no-print bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="w-full sm:w-80">
                      <Select
                        label="Pilih Template Resmi Pedoman 2025 (BAB IV)"
                        value={legalDocType}
                        onChange={(e) =>
                          setLegalDocType(
                            e.target.value as
                              | 'sptjm_sekolah'
                              | 'sptjm_pemohon'
                              | 'saksi'
                              | 'berita_acara'
                          )
                        }
                      >
                        <option value="sptjm_sekolah">
                          SPTJM Kepala Sekolah (Penetapan DNT)
                        </option>
                        <option value="sptjm_pemohon">
                          SPTJM Pemohon (Lampiran BAB IV.D.1)
                        </option>
                        <option value="saksi">
                          Surat Pernyataan Saksi (Lampiran BAB IV.D.2)
                        </option>
                        <option value="berita_acara">
                          Berita Acara Pemusnahan Ijazah (BAB IV.D.3)
                        </option>
                      </Select>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {legalDocType === 'sptjm_sekolah' && workspace.permissions.canEdit && (
                        <Button
                          variant="outline"
                          size="sm"
                          loading={markingSptjmApproved}
                          onClick={handleMarkSptjmApproved}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Tandai sudah diunggah &amp; disetujui Dinas
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => window.print()}>
                        <Printer className="w-3.5 h-3.5" />
                        Cetak
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        loading={generatingPdf}
                        onClick={() =>
                          handleGeneratePdfPreview(
                            legalPrintAreaRef.current,
                            `Dokumen_Ijazah_${legalDocType}`
                          )
                        }
                      >
                        <Download className="w-3.5 h-3.5" />
                        Pratinjau &amp; Unduh PDF
                      </Button>
                    </div>
                  </div>

                  {(legalDocType === 'sptjm_sekolah' || legalDocType === 'sptjm_pemohon') && (
                    <AlertBox variant="info" title="Catatan Kesesuaian Format SPTJM">
                      Format ini dibuat aplikasi sebagai draf; pastikan isinya sama dengan format
                      SPTJM resmi yang diunduh dari sistem Kementerian sebelum diunggah.
                    </AlertBox>
                  )}

                  {legalDocType === 'sptjm_sekolah' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Input
                        label="Nomor SK Kelulusan"
                        value={legalForm.skKelulusanNumber}
                        onChange={(e) =>
                          setLegalForm((p) => ({ ...p, skKelulusanNumber: e.target.value }))
                        }
                      />
                      <Input
                        label="Tanggal Kelulusan"
                        type="date"
                        value={legalForm.graduationDate}
                        onChange={(e) =>
                          setLegalForm((p) => ({ ...p, graduationDate: e.target.value }))
                        }
                      />
                      <Input
                        label="Tanggal DNT / Penandatanganan"
                        type="date"
                        value={legalForm.dntDate}
                        onChange={(e) =>
                          setLegalForm((p) => ({ ...p, dntDate: e.target.value }))
                        }
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <Select
                        label="Ambil Data Pemilik / Pemohon dari Daftar Nominasi (Opsional)"
                        value={legalForm.selectedRecordId}
                        onChange={(e) => {
                          const val = e.target.value;
                          const rec = workspace.records.find((r) => String(r.id) === val);
                          if (!rec) {
                            setLegalForm((p) => ({ ...p, selectedRecordId: '' }));
                            return;
                          }
                          const parentDisplay =
                            rec.student.fatherName?.trim() ||
                            rec.student.motherName?.trim() ||
                            rec.student.guardianName?.trim() ||
                            '';
                          const birthDisplay = `${rec.student.birthPlace}, ${formatIndoDate(
                            rec.student.birthDate
                          )}`;
                          setLegalForm((p) => ({
                            ...p,
                            selectedRecordId: val,
                            applicantName: rec.student.fullName,
                            applicantNik: rec.student.nik || p.applicantNik,
                            applicantNisn: rec.student.nisn,
                            applicantBirth: birthDisplay,
                            applicantAddress: rec.student.address || p.applicantAddress,
                            ownerBirth: birthDisplay,
                            ownerParentName: parentDisplay,
                            ownerNis: rec.student.nis,
                            academicYearName: workspace.activeYear.name,
                            ijazahNumber: rec.ijazahNumber || p.ijazahNumber,
                          }));
                        }}
                      >
                        <option value="">-- Input Manual --</option>
                        {workspace.records.map((r) => (
                          <option key={r.id} value={String(r.id)}>
                            {r.student.fullName} (NISN {r.student.nisn} · Kelas {r.className})
                          </option>
                        ))}
                      </Select>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <Input
                          label="Nama Pemohon / Pemilik Ijazah"
                          value={legalForm.applicantName}
                          onChange={(e) =>
                            setLegalForm((p) => ({ ...p, applicantName: e.target.value }))
                          }
                          placeholder="Contoh: Bintang Pratama"
                        />
                        <Input
                          label="Nomor Ijazah"
                          value={legalForm.ijazahNumber}
                          onChange={(e) =>
                            setLegalForm((p) => ({ ...p, ijazahNumber: e.target.value }))
                          }
                          placeholder="15 digit atau nomor seri lama"
                        />
                        <Input
                          label="Tahun Lulus"
                          value={legalForm.graduationYear}
                          onChange={(e) =>
                            setLegalForm((p) => ({ ...p, graduationYear: e.target.value }))
                          }
                        />
                        {legalDocType === 'berita_acara' ? (
                          <>
                            <Input
                              label="Nomor Berita Acara"
                              value={legalForm.recordNumber}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, recordNumber: e.target.value }))
                              }
                            />
                            <Input
                              label="Tempat, Tanggal Lahir"
                              value={legalForm.ownerBirth}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, ownerBirth: e.target.value }))
                              }
                              placeholder="Contoh: Jakarta, 10 Mei 2014"
                            />
                            <Input
                              label="Nama Orang Tua/Wali"
                              value={legalForm.ownerParentName}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, ownerParentName: e.target.value }))
                              }
                            />
                            <Input
                              label="Nomor Induk Siswa (NIS)"
                              value={legalForm.ownerNis}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, ownerNis: e.target.value }))
                              }
                            />
                            <Input
                              label="NISN Pemilik"
                              value={legalForm.applicantNisn}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, applicantNisn: e.target.value }))
                              }
                            />
                            <Input
                              label="Tahun Ajaran"
                              value={legalForm.academicYearName}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, academicYearName: e.target.value }))
                              }
                              placeholder="Contoh: 2025/2026"
                            />
                            <Input
                              label="Tanggal Pemusnahan"
                              type="date"
                              value={legalForm.issueDate}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, issueDate: e.target.value }))
                              }
                            />
                            <Input
                              label="Nama Saksi I"
                              value={legalForm.witnessName}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, witnessName: e.target.value }))
                              }
                            />
                            <Input
                              label="Nama Saksi II"
                              value={legalForm.witness2Name}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, witness2Name: e.target.value }))
                              }
                            />
                            <Input
                              label="Alasan Pemusnahan"
                              value={legalForm.reason}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, reason: e.target.value }))
                              }
                            />
                          </>
                        ) : (
                          <>
                            <Input
                              label="NIK Pemohon (16 Digit)"
                              value={legalForm.applicantNik}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, applicantNik: e.target.value }))
                              }
                              placeholder="16 digit angka sesuai KTP/KK"
                              className="font-mono tabular-nums"
                            />
                            <Input
                              label="Tempat, Tanggal Lahir Pemohon"
                              value={legalForm.applicantBirth}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, applicantBirth: e.target.value }))
                              }
                            />
                            <Input
                              label="Alamat Pemohon"
                              value={legalForm.applicantAddress}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, applicantAddress: e.target.value }))
                              }
                            />
                            <Input
                              label="No. HP Pemohon"
                              value={legalForm.applicantPhone}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, applicantPhone: e.target.value }))
                              }
                            />
                            {legalDocType === 'sptjm_pemohon' && (
                              <>
                                <Input
                                  label="Kabupaten/Kota (isi - jika SILN)"
                                  value={legalForm.applicantRegency}
                                  onChange={(e) =>
                                    setLegalForm((p) => ({
                                      ...p,
                                      applicantRegency: e.target.value,
                                    }))
                                  }
                                />
                                <Input
                                  label="Provinsi (isi - jika SILN)"
                                  value={legalForm.applicantProvince}
                                  onChange={(e) =>
                                    setLegalForm((p) => ({
                                      ...p,
                                      applicantProvince: e.target.value,
                                    }))
                                  }
                                />
                                <Input
                                  label="Negara"
                                  value={legalForm.applicantCountry}
                                  onChange={(e) =>
                                    setLegalForm((p) => ({
                                      ...p,
                                      applicantCountry: e.target.value,
                                    }))
                                  }
                                />
                              </>
                            )}
                            {legalDocType === 'saksi' && (
                              <>
                                <Input
                                  label="Nama Saksi (Teman Seangkatan)"
                                  value={legalForm.witnessName}
                                  onChange={(e) =>
                                    setLegalForm((p) => ({ ...p, witnessName: e.target.value }))
                                  }
                                />
                                <Input
                                  label="NIK Saksi (16 Digit)"
                                  value={legalForm.witnessNik}
                                  onChange={(e) =>
                                    setLegalForm((p) => ({ ...p, witnessNik: e.target.value }))
                                  }
                                  placeholder="16 digit angka sesuai KTP"
                                  className="font-mono tabular-nums"
                                />
                                <Input
                                  label="TTL Saksi"
                                  value={legalForm.witnessBirth}
                                  onChange={(e) =>
                                    setLegalForm((p) => ({ ...p, witnessBirth: e.target.value }))
                                  }
                                />
                                <Input
                                  label="Alamat Saksi"
                                  value={legalForm.witnessAddress}
                                  onChange={(e) =>
                                    setLegalForm((p) => ({
                                      ...p,
                                      witnessAddress: e.target.value,
                                    }))
                                  }
                                />
                                <Input
                                  label="No. HP Saksi"
                                  value={legalForm.witnessPhone}
                                  onChange={(e) =>
                                    setLegalForm((p) => ({ ...p, witnessPhone: e.target.value }))
                                  }
                                />
                                <Input
                                  label="Lulus dari (Satpen & Tahun Lulus Saksi)"
                                  value={legalForm.witnessSchoolAndYear}
                                  onChange={(e) =>
                                    setLegalForm((p) => ({
                                      ...p,
                                      witnessSchoolAndYear: e.target.value,
                                    }))
                                  }
                                  placeholder={`${workspace.school.name} (${legalForm.graduationYear})`}
                                />
                              </>
                            )}
                            <Input
                              label="Tanggal Surat"
                              type="date"
                              value={legalForm.issueDate}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, issueDate: e.target.value }))
                              }
                            />
                            <Input
                              label="Keterangan / Alasan"
                              value={legalForm.reason}
                              onChange={(e) =>
                                setLegalForm((p) => ({ ...p, reason: e.target.value }))
                              }
                            />
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div
                  ref={legalPrintAreaRef}
                  className="bg-slate-100/80 dark:bg-slate-900/60 p-4 sm:p-6 rounded-lg border border-slate-200 dark:border-slate-800 print:bg-white print:p-0 print:border-0"
                >
                  {legalDocType === 'sptjm_sekolah' && (
                    <SptjmIjazahPrintSheet
                      school={workspace.school}
                      academicYearName={workspace.activeYear.name}
                      skKelulusanNumber={legalForm.skKelulusanNumber}
                      graduationDate={
                        legalForm.graduationDate || workspace.officialTimeline.graduationDate
                      }
                      dntDate={legalForm.dntDate || workspace.officialTimeline.dntDeadline}
                      candidateCount={
                        workspace.records.filter((r) => r.nominationStatus !== 'DIBATALKAN').length
                      }
                    />
                  )}
                  {(legalDocType === 'sptjm_pemohon' || legalDocType === 'saksi') && (
                    <SuratPernyataanPedomanSheet
                      mode={legalDocType}
                      school={workspace.school}
                      applicantName={legalForm.applicantName}
                      applicantNik={legalForm.applicantNik}
                      applicantBirth={legalForm.applicantBirth}
                      applicantAddress={legalForm.applicantAddress}
                      applicantPhone={legalForm.applicantPhone}
                      applicantRegency={legalForm.applicantRegency}
                      applicantProvince={legalForm.applicantProvince}
                      applicantCountry={legalForm.applicantCountry}
                      graduationYear={legalForm.graduationYear}
                      ijazahNumber={legalForm.ijazahNumber}
                      serviceType={legalForm.serviceType}
                      reason={legalForm.reason}
                      witnessName={legalForm.witnessName}
                      witnessNik={legalForm.witnessNik}
                      witnessBirth={legalForm.witnessBirth}
                      witnessAddress={legalForm.witnessAddress}
                      witnessPhone={legalForm.witnessPhone}
                      witnessSchoolAndYear={legalForm.witnessSchoolAndYear}
                      issueDate={legalForm.issueDate}
                    />
                  )}
                  {legalDocType === 'berita_acara' && (
                    <BeritaAcaraPemusnahanSheet
                      school={workspace.school}
                      recordNumber={legalForm.recordNumber}
                      destructionDate={legalForm.issueDate}
                      ownerName={legalForm.applicantName}
                      ownerBirth={legalForm.ownerBirth}
                      ownerParentName={legalForm.ownerParentName}
                      ownerNis={legalForm.ownerNis}
                      ownerNisn={legalForm.applicantNisn}
                      ijazahNumber={legalForm.ijazahNumber}
                      graduationYear={legalForm.graduationYear}
                      academicYearName={legalForm.academicYearName || workspace.activeYear.name}
                      reason={legalForm.reason}
                      witness1Name={legalForm.witnessName}
                      witness2Name={legalForm.witness2Name}
                    />
                  )}
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 5: LAYANAN PASCA-TERBIT & LEGALISIR */}
            {/* ============================================================== */}
            {activeTab === 'layanan' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Register Layanan Pasca-Terbit &amp; Legalisir (BAB IV)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Pencatatan Perbaikan, Penerbitan Ulang, Kesalahan Penulisan Pra-2024, Surat
                      Pengganti, Pemusnahan, dan Legalisir bebas pungutan biaya.
                    </p>
                  </div>
                  {workspace.permissions.canEdit && (
                    <Button variant="primary" size="sm" onClick={openCreateServiceModal}>
                      <Plus className="w-3.5 h-3.5" />
                      Pengajuan Layanan Baru
                    </Button>
                  )}
                </div>

                {workspace.serviceRequests.length === 0 ? (
                  <EmptyState
                    title="Belum ada pengajuan layanan pasca-terbit"
                    description="Catat permohonan perbaikan kesalahan penulisan, penerbitan ulang ijazah hilang/rusak, surat keterangan pengganti pra-2024, atau pengesahan/legalisir di sini."
                    action={
                      workspace.permissions.canEdit ? (
                        <Button variant="primary" size="sm" onClick={openCreateServiceModal}>
                          <Plus className="w-3.5 h-3.5" />
                          Buat Pengajuan Layanan
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="data-table text-xs">
                        <thead>
                          <tr>
                            <th className="px-3 py-2.5 text-left">Pemohon</th>
                            <th className="px-3 py-2.5 text-left">Jenis Layanan</th>
                            <th className="px-3 py-2.5 text-left">Nomor Ijazah</th>
                            <th className="px-3 py-2.5 text-left">Checklist Berkas</th>
                            <th className="px-3 py-2.5 text-left">Status</th>
                            <th className="px-3 py-2.5 text-right col-action">Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {workspace.serviceRequests.map((srv) => {
                            const meta = SERVICE_TYPE_META[srv.serviceType];
                            const reqCount = meta.requiredChecklist.length;
                            const doneCount = meta.requiredChecklist.filter(
                              (item) => srv.checklist?.[item]
                            ).length;

                            return (
                              <tr key={srv.id}>
                                <td className="px-3 py-2.5">
                                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                                    {srv.applicantName}
                                  </p>
                                  <p className="text-[11px] font-mono tabular-nums text-slate-500">
                                    {srv.applicantNisn
                                      ? `NISN: ${srv.applicantNisn}`
                                      : formatIndoDate(srv.createdAt)}
                                  </p>
                                </td>
                                <td className="px-3 py-2.5 max-w-[240px]">
                                  <p className="font-medium text-slate-800 dark:text-slate-200">
                                    {meta.label}
                                  </p>
                                  <p className="text-[11px] text-slate-500 line-clamp-2">
                                    {srv.reason}
                                  </p>
                                </td>
                                <td className="px-3 py-2.5 font-mono tabular-nums">
                                  {srv.oldIjazahNumber && srv.newIjazahNumber ? (
                                    <div className="space-y-0.5">
                                      <p className="text-slate-600 dark:text-slate-400">
                                        Lama: {formatIjazahNumberGrouped(srv.oldIjazahNumber) || srv.oldIjazahNumber}
                                      </p>
                                      <p className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                        Baru: {formatIjazahNumberGrouped(srv.newIjazahNumber)}
                                      </p>
                                      <p className="text-[10px] text-indigo-700 dark:text-indigo-300">
                                        Riwayat: {srv.oldIjazahNumber} → {srv.newIjazahNumber}
                                      </p>
                                    </div>
                                  ) : (
                                    <>
                                      {srv.oldIjazahNumber && (
                                        <p className="text-slate-600 dark:text-slate-400">
                                          Lama: {srv.oldIjazahNumber}
                                        </p>
                                      )}
                                      {srv.newIjazahNumber && (
                                        <p className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                          Baru: {formatIjazahNumberGrouped(srv.newIjazahNumber)}
                                        </p>
                                      )}
                                      {!srv.oldIjazahNumber && !srv.newIjazahNumber && (
                                        <span className="text-slate-400">-</span>
                                      )}
                                    </>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap">
                                  <span className="tabular-nums font-medium">
                                    {doneCount}/{reqCount} syarat terpenuhi
                                  </span>
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap font-semibold">
                                  {SERVICE_STATUS_LABELS[srv.status] || srv.status}
                                </td>
                                <td className="px-3 py-2.5 text-right col-action">
                                  <div className="inline-flex items-center gap-1">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => populateLegalFormFromService(srv)}
                                      title="Cetak SPTJM / Saksi / Berita Acara"
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                    </Button>
                                    {workspace.permissions.canEdit && (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => openEditServiceModal(srv)}
                                        title="Kelola Status & Checklist"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </Button>
                                    )}
                                    {workspace.permissions.canDelete && (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() =>
                                          setDeleteConfirm({
                                            type: 'service',
                                            id: srv.id,
                                            label: `Permohonan layanan ${srv.applicantName}`,
                                          })
                                        }
                                        title="Hapus"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                      </Button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 1 (NAVIGATED): ALUR & PEDOMAN 2025 */}
            {/* ============================================================== */}
            {activeTab === 'pedoman' && (
              <div className="space-y-5">
                {/* Timeline & Date Calculator + 15-Digit Interactive Validator */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 flex items-center justify-center text-[#0F2942] dark:text-blue-400 shrink-0">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                          Kalkulator Jadwal Kelulusan, DNT &amp; Unduh Format
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Sesuai Pedoman 2025 Bab III.B: DNT maksimal 14 hari kerja setelah lulus;
                          unduh format paling cepat 3 hari setelah tanggal DNT.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Select
                        label="Jenjang Satuan Pendidikan"
                        value={simJenjang}
                        onChange={(e) => setSimJenjang(e.target.value)}
                      >
                        <option value="Sekolah Dasar (SD)">SD / SDLB / Paket A</option>
                        <option value="SMP">SMP / SMPLB / Paket B</option>
                        <option value="SMA">SMA / SMALB / Paket C</option>
                        <option value="SMK">SMK</option>
                      </Select>
                      <Input
                        label="Tahun Kelulusan"
                        type="number"
                        min={2024}
                        max={2040}
                        value={simYear}
                        onChange={(e) => setSimYear(Number(e.target.value) || 2026)}
                      />
                    </div>

                    <div className="border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                      <div className="p-3 flex items-center justify-between gap-2">
                        <span className="text-slate-600 dark:text-slate-400">
                          Penetapan Kelulusan
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {formatIndoDate(simulatedTimeline.date)}
                        </span>
                      </div>
                      <div className="p-3 flex items-center justify-between gap-2">
                        <span className="text-slate-600 dark:text-slate-400">
                          Batas Penetapan DNT (+14 Hari Kerja)
                        </span>
                        <span className="font-semibold text-[#0F2942] dark:text-blue-400">
                          {formatIndoDate(simulatedTimeline.dnt)}
                        </span>
                      </div>
                      <div className="p-3 flex items-center justify-between gap-2">
                        <span className="text-slate-600 dark:text-slate-400">
                          Unduh Format Paling Cepat (+3 Hari)
                        </span>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {formatIndoDate(simulatedTimeline.earliestDownload)}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Aturan aktif: {simulatedTimeline.ruleLabel}. Pada tanggal sekolah aktif, hari
                      libur kalender pendidikan dihitung otomatis pada jadwal resmi sekolah (
                      {formatIndoDate(workspace.officialTimeline.graduationDate)}).
                    </p>
                  </div>

                  {/* Interactive 15-Digit Structure Validator */}
                  <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                          Validator &amp; Dekoder Nomor Ijazah Nasional (15 Digit)
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Menguji struktur resmi: Negara (1) + Satpen (2) + Tahun Lulus (4) +
                          Nomor Urut Nasional (7) + Check Digit (1).
                        </p>
                      </div>
                    </div>

                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <Input
                          label="Masukkan Nomor Ijazah 15 Digit"
                          value={validatorInput}
                          onChange={(e) => setValidatorInput(e.target.value)}
                          placeholder="Contoh: 131202500357349"
                          className="font-mono tabular-nums"
                        />
                      </div>
                      <Button
                        variant="outline"
                        size="md"
                        onClick={() => setValidatorInput('131202500357349')}
                      >
                        Contoh PDF
                      </Button>
                    </div>

                    {liveValidatorResult.valid ? (
                      <AlertBox variant="success" title="Format 15 Digit Valid">
                        <span className="font-mono font-semibold">
                          {liveValidatorResult.formatted}
                        </span>{' '}
                        {liveValidatorResult.warnings.length > 0 && (
                          <span className="block mt-1 text-amber-800 dark:text-amber-300">
                            Catatan: {liveValidatorResult.warnings.join(' ')}
                          </span>
                        )}
                      </AlertBox>
                    ) : (
                      <AlertBox variant="error" title="Format Nomor Belum Valid">
                        {liveValidatorResult.errors.join(' ')}
                      </AlertBox>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                      {[
                        ['Negara (1)', liveValidatorResult.countryCode || '-', liveValidatorResult.countryLabel],
                        ['Satpen (2–3)', liveValidatorResult.satpenCode || '-', liveValidatorResult.satpenLabel],
                        ['Tahun (4–7)', liveValidatorResult.graduationYear || '-', 'Tahun Lulus'],
                        ['Urut (8–14)', liveValidatorResult.sequenceNumber || '-', 'Urut Nasional'],
                        ['Check (15)', liveValidatorResult.checkDigit || '-', 'Digit Uji'],
                      ].map(([head, code, sub]) => (
                        <div
                          key={head}
                          className="border border-slate-200 dark:border-slate-800 rounded p-2 bg-slate-50/70 dark:bg-slate-900/40"
                        >
                          <p className="text-[10px] text-slate-500">{head}</p>
                          <p className="font-mono font-bold text-sm text-slate-900 dark:text-white tabular-nums">
                            {code}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate" title={sub}>
                            {sub}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 7 Stages */}
                <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                        7 Tahapan Pengelolaan Ijazah (Pedoman Kemendikdasmen 2025)
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Alur end-to-end dari validasi residu Dapodik hingga penyerahan &amp;
                        arsip.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                    {PEDOMAN_SEVEN_STAGES.map((st) => (
                      <div
                        key={st.step}
                        className="border border-slate-200 dark:border-slate-800 rounded-md p-3.5 bg-slate-50/50 dark:bg-slate-900/30 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono font-bold text-[#0F2942] dark:text-blue-400">
                            TAHAP {st.step}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">{st.actor}</span>
                        </div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {st.title}
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                          {st.summary}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Key Rules + Satpen Codes */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <Info className="w-4 h-4 text-[#0F2942] dark:text-blue-400" />
                      Ketentuan Kunci Akreditasi, Tanda Tangan &amp; Pembiayaan
                    </h2>
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      {PEDOMAN_KEY_RULES.map((rule) => (
                        <div key={rule.title} className="py-2.5 first:pt-0 last:pb-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {rule.title}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                            {rule.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <ScrollText className="w-4 h-4 text-[#0F2942] dark:text-blue-400" />
                      Referensi Kode Satuan Pendidikan (Digit ke-2 &amp; ke-3)
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                      {IJAZAH_SATPEN_CODES.map((sp) => (
                        <div
                          key={sp.code}
                          className="flex items-center gap-2.5 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/30"
                        >
                          <span className="font-mono font-bold text-[#0F2942] dark:text-blue-400">
                            {sp.code}
                          </span>
                          <span className="text-slate-700 dark:text-slate-300 truncate">
                            {sp.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ================================================================== */}
      {/* MODAL: EDIT NOMINASI & NOMOR IJAZAH 15 DIGIT */}
      {/* ================================================================== */}
      <Modal
        open={Boolean(editingRecord)}
        onClose={() => setEditingRecord(null)}
        title={
          editingRecord
            ? `Kelola Ijazah · ${editingRecord.student.fullName}`
            : 'Kelola Data Ijazah'
        }
        subtitle={
          editingRecord
            ? `NISN ${editingRecord.student.nisn} · Kelas ${editingRecord.className}`
            : undefined
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveEditRecord} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Status Nominasi"
              value={editForm.nominationStatus}
              onChange={(e) =>
                setEditForm((p) => ({
                  ...p,
                  nominationStatus: e.target.value as IjazahNominationStatus,
                }))
              }
            >
              {(Object.keys(NOMINATION_STATUS_META) as IjazahNominationStatus[]).map((st) => (
                <option key={st} value={st}>
                  {NOMINATION_STATUS_META[st].label}
                </option>
              ))}
            </Select>
            <Input
              label="Nomor Ijazah Nasional (15 Digit)"
              value={editForm.ijazahNumber}
              onChange={(e) => setEditForm((p) => ({ ...p, ijazahNumber: e.target.value }))}
              placeholder="Contoh: 111202600001234"
              className="font-mono tabular-nums"
              error={
                editIjazahValidation && !editIjazahValidation.valid
                  ? editIjazahValidation.errors[0]
                  : undefined
              }
              hint={
                editIjazahValidation?.valid
                  ? `${editIjazahValidation.formatted} (${editIjazahValidation.satpenLabel})`
                  : 'Kosongkan jika nomor nasional belum ditetapkan.'
              }
            />
          </div>

          {editIjazahValidation?.warnings.length ? (
            <AlertBox variant="warning">{editIjazahValidation.warnings.join(' ')}</AlertBox>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Status SPTJM Kepala Sekolah"
              value={editForm.sptjmStatus}
              onChange={(e) =>
                setEditForm((p) => ({
                  ...p,
                  sptjmStatus: e.target.value as SptjmStatus,
                }))
              }
            >
              {(Object.keys(SPTJM_STATUS_META) as SptjmStatus[]).map((st) => (
                <option key={st} value={st}>
                  {SPTJM_STATUS_META[st].label}
                </option>
              ))}
            </Select>
            <Input
              label="Tanggal Persetujuan SPTJM"
              type="date"
              value={editForm.sptjmDate}
              onChange={(e) => setEditForm((p) => ({ ...p, sptjmDate: e.target.value }))}
              hint="Diisi saat SPTJM diunggah dan disetujui Dinas."
            />
          </div>

          {editForm.nominationStatus === 'DNT' && editForm.sptjmStatus !== 'DISETUJUI' && (
            <AlertBox variant="error" title="SPTJM Belum Disetujui Dinas">
              Status DNT hanya dapat disimpan apabila Status SPTJM Kepala Sekolah sudah berstatus{' '}
              <strong>Disetujui Dinas</strong>.
            </AlertBox>
          )}

          {editForm.nominationStatus === 'TERBIT' &&
            (!editForm.ijazahNumber.trim() || !editForm.printDate) && (
              <AlertBox variant="error" title="Syarat Status Ijazah Terbit Belum Terpenuhi">
                Status Ijazah Terbit hanya dapat disimpan apabila{' '}
                <strong>Nomor Ijazah Nasional (15 digit)</strong> dan{' '}
                <strong>Tanggal Cetak Ijazah</strong> sudah terisi.
              </AlertBox>
            )}

          {editForm.nominationStatus === 'TERBIT' && !editingRecord?.student.photoUrl && (
            <AlertBox variant="warning" title="Peringatan Wajib Bubuhkan Pas Foto">
              Murid belum memiliki pas foto 3x4. Sesuai Pedoman Bab II.F.2.c, pas foto wajib
              dibubuhkan pada blanko Ijazah sebelum ditandatangani Kepala Sekolah.
            </AlertBox>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Nomor SK Kelulusan"
              value={editForm.skKelulusanNumber}
              onChange={(e) => setEditForm((p) => ({ ...p, skKelulusanNumber: e.target.value }))}
            />
            <Input
              label="Tanggal Kelulusan"
              type="date"
              value={editForm.graduationDate}
              onChange={(e) => setEditForm((p) => ({ ...p, graduationDate: e.target.value }))}
              hint={
                workspace?.officialTimeline.graduationDate
                  ? `Resmi: ${formatIndoDate(workspace.officialTimeline.graduationDate)}`
                  : undefined
              }
            />
            <Input
              label="Tanggal DNT"
              type="date"
              value={editForm.dntDate}
              onChange={(e) => setEditForm((p) => ({ ...p, dntDate: e.target.value }))}
              hint={
                editDntDeadline
                  ? `Maks. 14 hari kerja: ${formatIndoDate(editDntDeadline)}`
                  : undefined
              }
              error={
                editForm.dntDate && editDntDeadline && editForm.dntDate > editDntDeadline
                  ? `Melewati batas 14 hari kerja (${formatIndoDate(editDntDeadline)}).`
                  : undefined
              }
            />
          </div>

          {workspace?.officialTimeline.graduationDate &&
            editForm.graduationDate &&
            editForm.graduationDate !== workspace.officialTimeline.graduationDate && (
              <AlertBox variant="warning" title="Peringatan Penyimpangan Tanggal Kelulusan">
                Tanggal ini menyimpang dari tanggal resmi{' '}
                <strong>{formatIndoDate(workspace.officialTimeline.graduationDate)}</strong> (
                {workspace.officialTimeline.ruleLabel}); pastikan ada dasar perubahan.
              </AlertBox>
            )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Nomor SKL"
              value={editForm.sklNumber}
              onChange={(e) => setEditForm((p) => ({ ...p, sklNumber: e.target.value }))}
            />
            <Input
              label="Tanggal SKL"
              type="date"
              value={editForm.sklDate}
              onChange={(e) => setEditForm((p) => ({ ...p, sklDate: e.target.value }))}
              hint="Umumnya sama dengan Tanggal Kelulusan"
            />
            <Input
              label="Nomor Transkrip Nilai"
              value={editForm.transkripNumber}
              onChange={(e) => setEditForm((p) => ({ ...p, transkripNumber: e.target.value }))}
            />
            <Input
              label="Tanggal Transkrip"
              type="date"
              value={editForm.transkripDate}
              onChange={(e) => setEditForm((p) => ({ ...p, transkripDate: e.target.value }))}
            />
          </div>

          {editForm.sklDate &&
            editForm.graduationDate &&
            editForm.sklDate !== editForm.graduationDate && (
              <AlertBox variant="warning" title="Peringatan Kesesuaian Tanggal SKL">
                Tanggal SKL harus sama dengan tanggal penetapan kelulusan sesuai Pedoman Bab
                II.D.2.g.
              </AlertBox>
            )}

          <div className="border border-slate-200 dark:border-slate-800 rounded-md p-3.5 space-y-3">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Pencetakan &amp; Pengesahan Ijazah
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Catat tanggal pengunduhan format dari sistem Kementerian, pencetakan fisik, serta
                pembubuhan foto dan tanda tangan + stempel.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label="Tanggal Unduh Format"
                type="date"
                value={editForm.formatDownloadDate}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, formatDownloadDate: e.target.value }))
                }
              />
              <Input
                label="Tanggal Cetak Ijazah"
                type="date"
                value={editForm.printDate}
                onChange={(e) => setEditForm((p) => ({ ...p, printDate: e.target.value }))}
                hint="Wajib diisi sebelum status Terbit."
              />
              <Input
                label="Tanggal TTD &amp; Stempel"
                type="date"
                value={editForm.signedDate}
                onChange={(e) => setEditForm((p) => ({ ...p, signedDate: e.target.value }))}
              />
            </div>
            <div className="flex flex-wrap gap-5 pt-1 text-xs">
              <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.photoAffixed}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, photoAffixed: e.target.checked }))
                  }
                  className="rounded border-slate-300"
                />
                <span>Foto sudah dibubuhkan</span>
              </label>
              <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editForm.signedDate)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setEditForm((p) => ({
                      ...p,
                      signedDate: checked ? p.signedDate || todayIso : '',
                    }));
                  }}
                  className="rounded border-slate-300"
                />
                <span>Sudah ditandatangani + stempel</span>
              </label>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-md p-3.5 space-y-3">
            <ToggleSwitch
              checked={editForm.isNonAccreditedInduk}
              onChange={(next) => setEditForm((p) => ({ ...p, isNonAccreditedInduk: next }))}
              label="Satuan Pendidikan Tidak Terakreditasi (Menginduk)"
              description="Jika aktif, penandatangan SKL & Transkrip memakai Kepala Satuan Pendidikan Induk."
            />
            {editForm.isNonAccreditedInduk && (
              <>
                {(!editForm.indukSchoolName.trim() ||
                  !editForm.indukSchoolNpsn.trim() ||
                  !editForm.indukPrincipalName.trim()) && (
                  <AlertBox variant="error" title="Data Satuan Pendidikan Induk Belum Lengkap">
                    Nama Satuan Pendidikan Induk, NPSN Sekolah Induk, dan Nama Kepala Sekolah Induk
                    wajib diisi lengkap sebelum menyimpan atau mencetak dokumen.
                  </AlertBox>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <Input
                    label="Nama Satuan Pendidikan Induk"
                    value={editForm.indukSchoolName}
                    onChange={(e) => setEditForm((p) => ({ ...p, indukSchoolName: e.target.value }))}
                  />
                  <Input
                    label="NPSN Sekolah Induk"
                    value={editForm.indukSchoolNpsn}
                    onChange={(e) => setEditForm((p) => ({ ...p, indukSchoolNpsn: e.target.value }))}
                  />
                  <Input
                    label="Nama Kepala Sekolah Induk"
                    value={editForm.indukPrincipalName}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, indukPrincipalName: e.target.value }))
                    }
                  />
                  <Input
                    label="NIP Kepala Sekolah Induk (isi - jika non-ASN)"
                    value={editForm.indukPrincipalNip}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, indukPrincipalNip: e.target.value }))
                    }
                  />
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Tanggal Penyerahan Ijazah"
              type="date"
              value={editForm.handoverDate}
              onChange={(e) => setEditForm((p) => ({ ...p, handoverDate: e.target.value }))}
            />
            <Input
              label="Nama Penerima (Lulusan / Orang Tua)"
              value={editForm.handoverRecipient}
              onChange={(e) => setEditForm((p) => ({ ...p, handoverRecipient: e.target.value }))}
            />
          </div>

          <Input
            label="Catatan Administrasi"
            value={editForm.notes}
            onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))}
          />

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditingRecord(null)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={savingRecord}>
              Simpan Perubahan
            </Button>
          </div>
        </form>
      </Modal>

      {/* ================================================================== */}
      {/* MODAL: IMPOR MASSAL NOMOR IJAZAH 15 DIGIT */}
      {/* ================================================================== */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Impor Massal Nomor Ijazah Nasional (15 Digit)"
        subtitle="Unggah berkas CSV atau tempel baris data NISN dan Nomor Ijazah 15 digit untuk validasi otomatis."
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button variant="outline" size="sm" onClick={handleDownloadCsvTemplate}>
              <Download className="w-3.5 h-3.5" />
              Unduh Template CSV Calon Lulusan
            </Button>
            <label className="inline-flex items-center gap-2 h-9 px-3 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Pilih File CSV / TXT
              <input
                type="file"
                accept=".csv,.txt"
                className="hidden"
                onChange={handleUploadCsvFile}
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Tempel Data CSV (format: NISN,Nomor_Ijazah_15_Digit atau template 5 kolom)
            </label>
            <textarea
              rows={5}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={'NISN,Nomor_Ijazah_15_Digit\n0145001001,111202600001234\n0145001002,111202600001235'}
              className="w-full p-3 text-xs font-mono bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
            />
          </div>

          {(parsedBulkPreview.rows.length > 0 || parsedBulkPreview.invalidLines.length > 0) && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Pratinjau Validasi ({parsedBulkPreview.rows.filter((r) => r.validation.valid).length}{' '}
                valid ·{' '}
                {parsedBulkPreview.rows.filter((r) => !r.validation.valid).length +
                  parsedBulkPreview.invalidLines.length}{' '}
                ditolak)
              </p>
              <div className="max-h-52 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-md">
                <table className="data-table text-xs">
                  <thead>
                    <tr>
                      <th className="px-2.5 py-1.5 text-left">Baris</th>
                      <th className="px-2.5 py-1.5 text-left">NISN</th>
                      <th className="px-2.5 py-1.5 text-left">Nomor Ijazah</th>
                      <th className="px-2.5 py-1.5 text-left">Hasil Validator</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedBulkPreview.invalidLines.map((inv) => (
                      <tr key={`inv-${inv.rowNumber}`}>
                        <td className="px-2.5 py-1.5 tabular-nums">{inv.rowNumber}</td>
                        <td colSpan={2} className="px-2.5 py-1.5 font-mono text-slate-500">
                          {inv.raw}
                        </td>
                        <td className="px-2.5 py-1.5 text-red-600 dark:text-red-400">
                          {inv.error}
                        </td>
                      </tr>
                    ))}
                    {parsedBulkPreview.rows.map((r) => (
                      <tr key={`row-${r.rowNumber}`}>
                        <td className="px-2.5 py-1.5 tabular-nums">{r.rowNumber}</td>
                        <td className="px-2.5 py-1.5 font-mono tabular-nums">{r.nisn}</td>
                        <td className="px-2.5 py-1.5 font-mono tabular-nums">
                          {r.validation.formatted || r.ijazahNumber || '-'}
                        </td>
                        <td className="px-2.5 py-1.5">
                          {r.validation.valid ? (
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                              Valid ({r.validation.satpenLabel})
                            </span>
                          ) : (
                            <span className="text-red-600 dark:text-red-400">
                              {r.validation.errors.join(' ')}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setImportOpen(false)}>
              Tutup
            </Button>
            <Button
              variant="primary"
              loading={importing}
              disabled={parsedBulkPreview.rows.filter((r) => r.validation.valid).length === 0}
              onClick={handleSubmitBulkImport}
            >
              Terapkan Nomor Ijazah Valid
            </Button>
          </div>
        </div>
      </Modal>

      {/* ================================================================== */}
      {/* MODAL: SESUAIKAN NILAI TRANSKRIP (2 DESIMAL) */}
      {/* ================================================================== */}
      <Modal
        open={editingScoresOpen}
        onClose={() => setEditingScoresOpen(false)}
        title={`Nilai Transkrip · ${activePrintRecord?.student.fullName || ''}`}
        subtitle="Skala 0–100 dengan pembulatan otomatis tepat 2 angka di belakang koma."
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
            <table className="data-table text-xs">
              <thead>
                <tr>
                  <th className="px-3 py-2 text-left">Mata Pelajaran</th>
                  <th className="px-3 py-2 text-left w-28">Kelompok</th>
                  <th className="px-3 py-2 text-right w-32">Nilai (0–100)</th>
                  <th className="px-3 py-2 text-right w-28">Format Cetak</th>
                </tr>
              </thead>
              <tbody>
                {scoreDrafts.map((item, idx) => (
                  <tr key={`${item.code}-${idx}`}>
                    <td className="px-3 py-2 font-medium">{item.name}</td>
                    <td className="px-3 py-2 text-slate-500">{item.category}</td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        step="0.001"
                        min={0}
                        max={100}
                        placeholder="-"
                        value={item.finalScore ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw.trim() === '') {
                            setScoreDrafts((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, finalScore: null } : row))
                            );
                            return;
                          }
                          const val = Number(raw);
                          setScoreDrafts((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, finalScore: Number.isFinite(val) ? val : null } : row
                            )
                          );
                        }}
                        className="w-full h-8 px-2 text-right font-mono tabular-nums bg-white dark:bg-[#0F172A] border border-slate-300 dark:border-slate-700 rounded"
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                      {formatScoreTwoDecimals(item.finalScore)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between text-xs font-semibold px-1">
            <span>Rata-Rata Akhir (SKL &amp; Transkrip)</span>
            <span className="font-mono tabular-nums text-sm text-[#0F2942] dark:text-blue-400">
              {formatScoreTwoDecimals(computeTranscriptAverage(scoreDrafts))}
            </span>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => setEditingScoresOpen(false)}>
              Batal
            </Button>
            <Button variant="primary" loading={savingScores} onClick={handleSaveTranscriptScores}>
              Simpan Nilai Transkrip
            </Button>
          </div>
        </div>
      </Modal>

      {/* ================================================================== */}
      {/* MODAL: BUAT / KELOLA LAYANAN PASCA-TERBIT */}
      {/* ================================================================== */}
      <Modal
        open={serviceModalOpen}
        onClose={() => setServiceModalOpen(false)}
        title={
          editingService
            ? `Kelola Layanan · ${editingService.applicantName}`
            : 'Pengajuan Layanan Pasca-Terbit & Legalisir'
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveServiceRequest} className="space-y-4">
          {!editingService && (
            <Select
              label="Tautkan ke Data Nominasi / Lulusan (Opsional)"
              value={serviceForm.graduationRecordId}
              onChange={(e) => {
                const val = e.target.value;
                const rec = workspace?.records.find((r) => String(r.id) === val);
                setServiceForm((p) => ({
                  ...p,
                  graduationRecordId: val,
                  applicantName: rec ? rec.student.fullName : p.applicantName,
                  applicantNisn: rec ? rec.student.nisn : p.applicantNisn,
                  oldIjazahNumber: rec?.ijazahNumber || p.oldIjazahNumber,
                }));
              }}
            >
              <option value="">-- Input Manual / Lulusan Tahun Sebelumnya --</option>
              {(workspace?.records || []).map((r) => (
                <option key={r.id} value={String(r.id)}>
                  {r.student.fullName} ({r.student.nisn})
                </option>
              ))}
            </Select>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Nama Pemohon / Pemilik Ijazah"
              required
              disabled={Boolean(editingService)}
              value={serviceForm.applicantName}
              onChange={(e) => setServiceForm((p) => ({ ...p, applicantName: e.target.value }))}
            />
            <Input
              label="NISN (Opsional untuk lulusan lama)"
              disabled={Boolean(editingService)}
              value={serviceForm.applicantNisn}
              onChange={(e) => setServiceForm((p) => ({ ...p, applicantNisn: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Jenis Layanan (BAB IV)"
              disabled={Boolean(editingService)}
              value={serviceForm.serviceType}
              onChange={(e) => {
                const nextType = e.target.value as IjazahServiceType;
                const checklist: Record<string, boolean> = {};
                for (const item of SERVICE_TYPE_META[nextType].requiredChecklist) {
                  checklist[item] = false;
                }
                setServiceForm((p) => ({ ...p, serviceType: nextType, checklist }));
              }}
            >
              {(Object.keys(SERVICE_TYPE_META) as IjazahServiceType[]).map((t) => (
                <option key={t} value={t}>
                  {SERVICE_TYPE_META[t].label}
                </option>
              ))}
            </Select>

            {editingService && (
              <div>
                <Select
                  label="Status Proses"
                  value={serviceForm.status}
                  onChange={(e) =>
                    setServiceForm((p) => ({ ...p, status: e.target.value as IjazahServiceStatus }))
                  }
                >
                  {(Object.keys(SERVICE_STATUS_LABELS) as IjazahServiceStatus[]).map((st) => (
                    <option
                      key={st}
                      value={st}
                      disabled={st === 'SELESAI' && !isServiceChecklistComplete}
                    >
                      {SERVICE_STATUS_LABELS[st]}
                    </option>
                  ))}
                </Select>
                {!isServiceChecklistComplete && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">
                    Opsi Selesai dinonaktifkan hingga seluruh syarat checklist BAB IV dicentang.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Nomor Ijazah Lama / Tercatat"
              value={serviceForm.oldIjazahNumber}
              onChange={(e) => setServiceForm((p) => ({ ...p, oldIjazahNumber: e.target.value }))}
              className="font-mono tabular-nums"
            />
            <Input
              label="Nomor Ijazah Baru (15 Digit, jika terbit)"
              value={serviceForm.newIjazahNumber}
              onChange={(e) => setServiceForm((p) => ({ ...p, newIjazahNumber: e.target.value }))}
              className="font-mono tabular-nums"
            />
          </div>

          <Input
            label="Uraian Alasan / Perbaikan Data"
            required
            disabled={Boolean(editingService)}
            value={serviceForm.reason}
            onChange={(e) => setServiceForm((p) => ({ ...p, reason: e.target.value }))}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="No. Surat Kehilangan Polisi"
              value={serviceForm.policeReportNumber}
              onChange={(e) =>
                setServiceForm((p) => ({ ...p, policeReportNumber: e.target.value }))
              }
            />
            <Input
              label="Nama Saksi I"
              value={serviceForm.witness1Name}
              onChange={(e) => setServiceForm((p) => ({ ...p, witness1Name: e.target.value }))}
            />
            <Input
              label="Nama Saksi II"
              value={serviceForm.witness2Name}
              onChange={(e) => setServiceForm((p) => ({ ...p, witness2Name: e.target.value }))}
            />
          </div>

          {editingService && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Nomor Berita Acara Pemusnahan"
                value={serviceForm.destructionRecordNumber}
                onChange={(e) =>
                  setServiceForm((p) => ({ ...p, destructionRecordNumber: e.target.value }))
                }
              />
              <Input
                label="Tanggal Pemusnahan"
                type="date"
                value={serviceForm.destructionDate}
                onChange={(e) =>
                  setServiceForm((p) => ({ ...p, destructionDate: e.target.value }))
                }
              />
            </div>
          )}

          <div className="border border-slate-200 dark:border-slate-800 rounded-md p-3.5 space-y-2">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <ClipboardList className="w-3.5 h-3.5" />
              Checklist Kelengkapan Persyaratan (BAB IV)
            </p>
            <div className="space-y-1.5">
              {SERVICE_TYPE_META[serviceForm.serviceType].requiredChecklist.map((item) => (
                <label
                  key={item}
                  className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(serviceForm.checklist[item])}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setServiceForm((p) => {
                        const nextChecklist = { ...p.checklist, [item]: checked };
                        const nextComplete = SERVICE_TYPE_META[p.serviceType].requiredChecklist.every(
                          (reqItem) => Boolean(nextChecklist[reqItem])
                        );
                        return {
                          ...p,
                          checklist: nextChecklist,
                          status: !nextComplete && p.status === 'SELESAI' ? 'PROSES_DINAS' : p.status,
                        };
                      });
                    }}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>

          <Input
            label="Catatan Petugas"
            value={serviceForm.notes}
            onChange={(e) => setServiceForm((p) => ({ ...p, notes: e.target.value }))}
          />

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setServiceModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={savingService}>
              {editingService ? 'Simpan Pembaruan' : 'Ajukan Layanan'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleConfirmDelete}
        title="Konfirmasi Penghapusan"
        message={`Apakah Anda yakin ingin menghapus ${deleteConfirm?.label || 'data ini'}? Tindakan ini tercatat pada log audit.`}
        confirmLabel="Ya, Hapus"
        danger
        loading={deleting}
      />

      {pdfPreviewOpen && pdfBundle && (
        <GoogleDrivePdfPreviewModal
          open={pdfPreviewOpen}
          bundle={pdfBundle}
          onClose={() => setPdfPreviewOpen(false)}
          onDownload={() => triggerPdfDownload(pdfBundle)}
          onPrint={() => {
            let beforePrintFired = false;
            const onBeforePrint = () => {
              beforePrintFired = true;
            };
            window.addEventListener('beforeprint', onBeforePrint, { once: true });
            try {
              window.print();
            } catch {
              // Blocked in restricted iframe
            }
            setTimeout(() => {
              window.removeEventListener('beforeprint', onBeforePrint);
              if (!beforePrintFired) {
                notify(
                  'info',
                  'Gunakan tombol Unduh PDF jika dialog cetak browser dibatasi di pratinjau.'
                );
              }
            }, 350);
          }}
        />
      )}
    </AppShell>
  );
}
