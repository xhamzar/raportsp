'use client';

import React from 'react';
import { Award, Trophy } from 'lucide-react';
import type { RankedStudentEntry, TeacherTppSummaryRow } from '@/lib/server/services/print-metrics';
import {
  type LetterheadConfig,
  parseLetterheadConfig,
  resolveLetterheadLines,
} from '@/lib/letterhead';
import {
  formatIndoDate,
  formatIndoDateRange,
  formatIndoEndOfMonthDate,
  formatIndoMonthYear,
  resolveRaporRecipientName,
  toRomanNumeral,
} from '@/lib/utils';

export interface PrintSchoolInfo {
  name: string;
  npsn: string;
  jenjang?: string;
  naungan?: string;
  address: string;
  village?: string;
  district: string;
  regency: string;
  province: string;
  postalCode?: string | null;
  phone?: string | null;
  fax?: string | null;
  website?: string | null;
  email?: string | null;
  principalName: string;
  principalNip: string;
  logoUrl?: string | null;
  regionalLogoPath?: string | null;
  schoolLogoPath?: string | null;
  principalSignaturePath?: string | null;
  schoolStampPath?: string | null;
  letterheadConfigJson?: string | null;
  letterheadConfigOverride?: LetterheadConfig | null;
  showPrincipalSignature?: boolean;
  showSchoolStamp?: boolean;
  showLetterhead?: boolean;
  signatureCacheKey?: number;
  enableKeasramaan?: boolean;
}

export interface DailyCalendarDay {
  day: number;
  date: string;
  isWeekend: boolean;
  holidayType: 'weekend' | 'national' | 'semester' | null;
}

export interface TeacherDailyMatrixRow {
  teacherId: number;
  fullName: string;
  nip: string;
  gender: string;
  education: string;
  specialization: string;
  employmentStatus: string;
  dailyStatuses: Record<number, string>;
  counts: {
    hadir: number;
    izin: number;
    sakit: number;
    dinasLuar: number;
    cuti: number;
    alpa: number;
  };
}

export interface JournalPrintRow {
  id: number;
  date: string;
  lessonHour: string;
  className: string;
  subjectName: string;
  teacherName: string;
  material: string;
  objectiveSummary?: string;
  activities: string;
  completionStatus: string;
  notes?: string;
  attendanceSummary?: string;
}

export interface PrintClassInfo {
  id: number;
  name: string;
  gradeLevel: number;
  fase: string;
  homeroomTeacherName: string | null;
  homeroomTeacherNip: string | null;
}

export interface PrintStudentBiodata {
  id: number;
  nisn: string;
  nis: string;
  fullName: string;
  gender: string;
  birthPlace: string;
  birthDate: string;
  religion: string;
  address: string | null;
  rtRw?: string | null;
  village?: string | null;
  district?: string | null;
  regency?: string | null;
  province?: string | null;
  postalCode?: string | null;
  photoUrl?: string | null;
  phone?: string | null;
  previousSchool?: string | null;
  enrollmentDate?: string;
  fatherName: string | null;
  fatherJob?: string | null;
  motherName: string | null;
  motherJob?: string | null;
  parentPhone?: string | null;
  guardianName?: string | null;
  guardianRelation?: string | null;
  guardianJob?: string | null;
  guardianPhone?: string | null;
  guardianAddress?: string | null;
}

export interface SubjectGradeItem {
  no: number;
  subjectId: number;
  subjectName: string;
  category: string;
  finalScore: number | null;
  competencyDescription: string;
  achievedParagraph?: string;
  needsGuidanceParagraph?: string;
}

export interface KeasramaanGradeItem {
  no: number;
  indicatorId: number;
  category: string;
  name: string;
  predicate: string;
  achievedNote: string;
  guidanceNote: string;
  notes: string;
}

export interface ReportCardData {
  student: {
    id: number;
    nisn: string;
    nis: string;
    fullName: string;
    gender: string;
    birthPlace: string;
    birthDate: string;
    religion: string;
    address: string;
    fatherName: string;
    motherName: string;
  };
  subjectGrades: SubjectGradeItem[];
  cocurriculars: Array<{
    code: string;
    title: string;
    predicate: string;
    description: string;
  }>;
  extracurriculars: Array<{
    name: string;
    predicate: string;
    description: string;
  }>;
  attendance: { hadir: number; sakit: number; izin: number; alpa: number };
  homeroomNote: string;
  promotionDecision: string;
  availableDecisions?: string[];
  keasramaan?: KeasramaanGradeItem[];
  keasramaanSigners?: {
    waliAsramaName: string;
    waliAsuhName: string;
  };
}

function groupSubjects(grades: SubjectGradeItem[]) {
  const wajib = grades.filter((g) => g.category === 'Wajib');
  const mulok = grades.filter((g) => g.category === 'Muatan Lokal');
  const pilihan = grades.filter(
    (g) => g.category !== 'Wajib' && g.category !== 'Muatan Lokal'
  );
  const groups: Array<{ title: string; items: SubjectGradeItem[] }> = [];
  if (wajib.length > 0) groups.push({ title: 'A. Mata Pelajaran Wajib', items: wajib });
  if (mulok.length > 0) groups.push({ title: 'B. Muatan Lokal', items: mulok });
  if (pilihan.length > 0) groups.push({ title: 'C. Mata Pelajaran Pilihan', items: pilihan });
  return groups;
}

function groupKeasramaan(items: KeasramaanGradeItem[]) {
  const categories = Array.from(new Set(items.map((i) => i.category)));
  return categories.map((cat) => ({
    title: cat,
    items: items.filter((i) => i.category === cat),
  }));
}

function getSchoolLogoSrc(school: PrintSchoolInfo): string {
  return school.schoolLogoPath
    ? `/api/school/logo?v=${encodeURIComponent(school.schoolLogoPath)}`
    : '/api/school/logo';
}

export function KopSekolah({
  school,
  documentTitle,
  documentSubtitle,
  plainTitleWhenHidden = false,
  compactPreview = false,
}: {
  school: PrintSchoolInfo;
  documentTitle?: string;
  documentSubtitle?: string;
  plainTitleWhenHidden?: boolean;
  compactPreview?: boolean;
}) {
  if (school.showLetterhead === false) {
    if (!plainTitleWhenHidden || !documentTitle) return null;
    return (
      <div className="text-center pb-2 mb-2">
        <h2 className="text-sm sm:text-base font-bold uppercase tracking-wide text-black">
          {documentTitle}
        </h2>
        {documentSubtitle && (
          <p className="text-[11px] font-medium text-slate-600 mt-0.5">{documentSubtitle}</p>
        )}
      </div>
    );
  }

  const config = school.letterheadConfigOverride ?? parseLetterheadConfig(school.letterheadConfigJson);
  const lines = resolveLetterheadLines(school, config);
  const schoolLogoSrc = getSchoolLogoSrc(school);
  const regionalLogoSrc = school.regionalLogoPath
    ? `/api/school/assets?type=regional_logo&v=${encodeURIComponent(school.regionalLogoPath)}`
    : null;

  const logoSizeClass =
    config.logoSize === 'sm'
      ? 'w-14 h-14'
      : config.logoSize === 'lg'
        ? 'w-[74px] h-[74px] sm:w-20 sm:h-20'
        : 'w-16 h-16 sm:w-[68px] sm:h-[68px]';
  const spacerWidthClass =
    config.logoSize === 'sm'
      ? 'w-14'
      : config.logoSize === 'lg'
        ? 'w-[74px] sm:w-20'
        : 'w-16 sm:w-[68px]';

  const schoolNameSizeClass =
    config.schoolNameSize === 'sm'
      ? 'text-[15px] sm:text-base'
      : config.schoolNameSize === 'lg'
        ? 'text-lg sm:text-[21px]'
        : 'text-base sm:text-[18px]';

  const hasLeftVisual = config.showLeftLogo && (Boolean(regionalLogoSrc) || config.preset === 'dinas_1_logo_kiri');
  const leftFallbackToSchool = config.showLeftLogo && !regionalLogoSrc && config.preset === 'dinas_1_logo_kiri';
  const hasRightVisual = config.showRightLogo;

  return (
    <div>
      <div
        className={`flex items-center gap-3 sm:gap-4 ${
          config.fontStyle === 'serif' ? 'font-serif' : 'font-sans'
        }`}
      >
        {/* Sisi Kiri: Lambang Daerah */}
        {config.showLeftLogo && (
          regionalLogoSrc ? (
            <img
              src={regionalLogoSrc}
              alt="Lambang Daerah"
              referrerPolicy="no-referrer"
              className={`${logoSizeClass} object-contain shrink-0`}
            />
          ) : leftFallbackToSchool ? (
            <img
              src={schoolLogoSrc}
              alt="Logo Instansi"
              referrerPolicy="no-referrer"
              className={`${logoSizeClass} object-contain shrink-0`}
            />
          ) : compactPreview ? (
            <div
              className={`${logoSizeClass} shrink-0 border border-dashed border-slate-300 rounded flex flex-col items-center justify-center text-[9px] text-slate-400 text-center px-1 leading-tight`}
            >
              Lambang Daerah
            </div>
          ) : config.textAlign === 'center' && hasRightVisual ? (
            <div className={`${spacerWidthClass} shrink-0`} aria-hidden="true" />
          ) : null
        )}

        {/* Blok Teks Utama */}
        <div
          className={`flex-1 min-w-0 ${
            config.textAlign === 'left' ? 'text-left' : 'text-center'
          }`}
        >
          {lines.line1 && (
            <p className="text-[11px] sm:text-[13px] font-medium uppercase tracking-[0.04em] text-black leading-snug">
              {lines.line1}
            </p>
          )}
          {lines.subLine && (
            <p className="text-[11px] sm:text-[12px] font-semibold uppercase tracking-[0.03em] text-black leading-snug">
              {lines.subLine}
            </p>
          )}
          <h2
            className={`${schoolNameSizeClass} font-bold uppercase tracking-[0.02em] text-black leading-tight text-balance`}
          >
            {lines.schoolName}
          </h2>
          {lines.addressLine && (
            <p className="text-[10px] sm:text-[11px] text-slate-900 leading-snug mt-0.5">
              {lines.addressLine}
            </p>
          )}
          {lines.contactLine && (
            <p className="text-[10px] sm:text-[11px] text-slate-900 leading-snug tabular-nums">
              {lines.contactLine}
            </p>
          )}
        </div>

        {/* Sisi Kanan: Logo Sekolah */}
        {config.showRightLogo ? (
          <img
            src={schoolLogoSrc}
            alt="Logo Sekolah"
            referrerPolicy="no-referrer"
            className={`${logoSizeClass} object-contain shrink-0`}
          />
        ) : config.textAlign === 'center' && (hasLeftVisual || (compactPreview && config.showLeftLogo)) ? (
          <div className={`${spacerWidthClass} shrink-0`} aria-hidden="true" />
        ) : null}
      </div>

      {/* Garis Pemisah Kop Surat */}
      {config.borderStyle === 'permendagri_solid' && (
        <div className="mt-2.5 border-b-[2.5px] border-black" />
      )}
      {config.borderStyle === 'double_classic' && (
        <div className="mt-2.5 space-y-[2px]">
          <div className="border-b-[3px] border-black" />
          <div className="border-b border-black" />
        </div>
      )}
      {config.borderStyle === 'single_thin' && (
        <div className="mt-2.5 border-b border-slate-900" />
      )}

      {/* Judul Dokumen di Bawah Garis Kop */}
      {documentTitle && (
        <div className="text-center mt-4 mb-3">
          <h3 className="text-sm sm:text-base font-bold uppercase tracking-wide text-black">
            {documentTitle}
          </h3>
          {documentSubtitle && (
            <p className="text-[11px] font-medium text-slate-700 mt-0.5">{documentSubtitle}</p>
          )}
        </div>
      )}
    </div>
  );
}

function PrincipalSignatureArea({
  school,
  heightClass = 'h-16',
  align = 'center',
}: {
  school: PrintSchoolInfo;
  heightClass?: 'h-16' | 'h-20';
  align?: 'center' | 'left';
}) {
  const showSig =
    (school.showPrincipalSignature ?? true) && Boolean(school.principalSignaturePath);
  const showStamp = (school.showSchoolStamp ?? true) && Boolean(school.schoolStampPath);
  const sigBust = school.principalSignaturePath
    ? `&v=${encodeURIComponent(school.principalSignaturePath)}`
    : '';
  const stampBust = school.schoolStampPath
    ? `&v=${encodeURIComponent(school.schoolStampPath)}`
    : '';

  return (
    <div
      className={`relative overflow-visible ${heightClass} flex items-center ${
        align === 'left' ? 'justify-start pl-6' : 'justify-center'
      }`}
    >
      {showStamp && (
        <img
          src={`/api/school/assets?type=stamp${stampBust}`}
          alt="Stempel Sekolah"
          referrerPolicy="no-referrer"
          className={`pointer-events-none select-none absolute top-1/2 -translate-y-1/2 w-28 h-28 print:w-[30mm] print:h-[30mm] object-contain opacity-85 mix-blend-multiply z-10 ${
            align === 'left' ? '-left-3' : 'left-1/2 -translate-x-[72%]'
          }`}
        />
      )}
      {showSig && (
        <img
          src={`/api/school/assets?type=signature${sigBust}`}
          alt="Tanda Tangan Kepala Sekolah"
          referrerPolicy="no-referrer"
          className="relative z-0 max-h-14 max-w-[160px] object-contain"
        />
      )}
    </div>
  );
}

export function CoverRaporSheet({
  school,
  student,
  pageBreak,
}: {
  school: PrintSchoolInfo;
  academicYear?: string;
  student: PrintStudentBiodata;
  pageBreak?: boolean;
}) {
  const jenjangLabel = (school.jenjang || 'SEKOLAH DASAR (SD)').toUpperCase();

  return (
    <>
      {/* Halaman 1: Sampul Depan */}
      <article className="print-portrait bg-white text-black border border-slate-300 shadow-sm mx-auto max-w-[210mm] min-h-[275mm] px-12 py-14 flex flex-col items-center justify-between text-center print:border-0 print:shadow-none print:px-8 print:py-10 rapor-page-break">
        <div className="space-y-1.5 pt-4">
          <p className="text-xl font-bold uppercase tracking-[0.35em] text-black">LAPORAN</p>
          <p className="text-base font-bold uppercase text-black">HASIL BELAJAR MURID</p>
          <p className="text-base font-bold uppercase text-black">{school.name}</p>
        </div>

        <div className="my-10 flex items-center justify-center">
          <img
            src={getSchoolLogoSrc(school)}
            alt="Lambang Sekolah"
            referrerPolicy="no-referrer"
            className="w-36 h-36 object-contain"
          />
        </div>

        <div className="w-full max-w-[430px] space-y-5">
          <div>
            <p className="text-xs text-black mb-1.5">Nama Murid</p>
            <div className="border border-black py-2.5 px-4">
              <p className="text-sm font-bold uppercase tracking-wide text-black">
                {student.fullName}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs text-black mb-1.5">NISN / NIS</p>
            <div className="border border-black py-2.5 px-4">
              <p className="text-sm font-bold tabular-nums text-black">
                {student.nisn} / {student.nis}
              </p>
            </div>
          </div>
        </div>

        <div className="pt-10 pb-2 space-y-1">
          <p className="text-sm font-bold uppercase text-black">
            KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH
          </p>
          <p className="text-sm font-bold uppercase text-black">REPUBLIK INDONESIA</p>
        </div>
      </article>

      {/* Halaman 2: Identitas Satuan Pendidikan */}
      <article
        className={`print-portrait relative overflow-hidden bg-white text-black border border-slate-300 shadow-sm mx-auto max-w-[210mm] min-h-[275mm] px-12 py-14 print:border-0 print:shadow-none print:px-8 print:py-10 ${
          pageBreak ? 'rapor-page-break' : ''
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.09]"
        >
          <img
            src={getSchoolLogoSrc(school)}
            alt=""
            referrerPolicy="no-referrer"
            className="w-72 h-72 object-contain grayscale"
          />
        </div>

        <div className="relative z-10 text-center space-y-1.5 mb-12 pt-4">
          <p className="text-xl font-bold uppercase tracking-[0.35em] text-black">LAPORAN</p>
          <p className="text-base font-bold uppercase text-black">HASIL BELAJAR MURID</p>
          <p className="text-base font-normal uppercase text-black">{jenjangLabel}</p>
        </div>

        <table className="relative z-10 w-full max-w-[540px] mx-auto border-collapse text-xs text-black">
          <tbody>
            {[
              ['Nama Sekolah', school.name],
              ['NPSN', school.npsn],
              ['Alamat Sekolah', school.address],
              ['Kode Pos', school.postalCode || '—'],
              ['Desa / Kelurahan', school.village || '—'],
              ['Kecamatan', school.district || '—'],
              ['Kabupaten / Kota', school.regency || '—'],
              ['Provinsi', school.province || '—'],
              ['Website', school.website || '—'],
              ['E-mail', school.email || '—'],
            ].map(([label, value]) => (
              <tr key={label}>
                <td className="py-2 pr-4 w-48 font-bold align-top">{label}</td>
                <td className="py-2 pr-2 w-4 align-top">:</td>
                <td className="py-2 align-top">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </article>
    </>
  );
}

export function BiodataMuridSheet({
  school,
  semester,
  student,
  pageBreak,
}: {
  school: PrintSchoolInfo;
  semester: { name: string; reportDate: string };
  cls?: PrintClassInfo;
  student: PrintStudentBiodata;
  pageBreak?: boolean;
}) {
  const dash = '—';
  const orDash = (v: string | null | undefined) => (v && v.trim() ? v.trim() : dash);

  const addressParts = [
    student.address?.trim() || '',
    student.village?.trim() || '',
    student.district?.trim() || '',
    student.regency?.trim() || '',
    student.province?.trim() || '',
  ].filter(Boolean);
  const formattedAddress = addressParts.length > 0 ? addressParts.join(', ') : dash;

  const birthDateText = student.birthDate ? formatIndoDate(student.birthDate) : dash;
  const birthPlaceText = orDash(student.birthPlace);
  const ttlText =
    birthPlaceText === dash && birthDateText === dash
      ? dash
      : `${birthPlaceText} / ${birthDateText}`;

  const guardianNameDisplay = student.guardianName?.trim()
    ? student.guardianRelation?.trim()
      ? `${student.guardianName.trim()} (${student.guardianRelation.trim()})`
      : student.guardianName.trim()
    : dash;

  const biodataRows: Array<{
    key: string;
    no: string;
    label: string;
    value: string;
    isSub?: boolean;
    isGroupHeader?: boolean;
  }> = [
    { key: '1', no: '1.', label: 'Nama Murid', value: student.fullName.toUpperCase() },
    { key: '2', no: '2.', label: 'NIS / NISN', value: `${orDash(student.nis)} / ${orDash(student.nisn)}` },
    { key: '3', no: '3.', label: 'Tempat / Tanggal Lahir', value: ttlText },
    {
      key: '4',
      no: '4.',
      label: 'Jenis Kelamin',
      value: student.gender === 'L' ? 'Laki-laki' : 'Perempuan',
    },
    { key: '5', no: '5.', label: 'Agama', value: orDash(student.religion) },
    {
      key: '6',
      no: '6.',
      label: 'Pendidikan Sebelumnya',
      value: orDash(student.previousSchool),
    },
    { key: '7', no: '7.', label: 'Alamat Murid', value: formattedAddress },
    { key: '8', no: '8.', label: 'Nama Orang Tua', value: '', isGroupHeader: true },
    { key: '8a', no: '', label: 'a.  Ayah', value: orDash(student.fatherName), isSub: true },
    { key: '8b', no: '', label: 'b.  Ibu', value: orDash(student.motherName), isSub: true },
    { key: '9', no: '9.', label: 'Pekerjaan Orang Tua', value: '', isGroupHeader: true },
    { key: '9a', no: '', label: 'a.  Ayah', value: orDash(student.fatherJob), isSub: true },
    { key: '9b', no: '', label: 'b.  Ibu', value: orDash(student.motherJob), isSub: true },
    { key: '10', no: '10.', label: 'Alamat Orang Tua', value: '', isGroupHeader: true },
    { key: '10a', no: '', label: 'a.  Jalan', value: orDash(student.address), isSub: true },
    {
      key: '10b',
      no: '',
      label: 'b.  Kelurahan/Desa',
      value: orDash(student.village),
      isSub: true,
    },
    {
      key: '10c',
      no: '',
      label: 'c.  Kecamatan',
      value: orDash(student.district),
      isSub: true,
    },
    {
      key: '10d',
      no: '',
      label: 'd.  Kabupaten/Kota',
      value: orDash(student.regency),
      isSub: true,
    },
    {
      key: '10e',
      no: '',
      label: 'e.  Provinsi',
      value: orDash(student.province),
      isSub: true,
    },
    { key: '11', no: '11.', label: 'Wali Murid', value: '', isGroupHeader: true },
    { key: '11a', no: '', label: 'a.  Nama Wali', value: guardianNameDisplay, isSub: true },
    {
      key: '11b',
      no: '',
      label: 'b.  Pekerjaan Wali',
      value: orDash(student.guardianJob),
      isSub: true,
    },
    {
      key: '11c',
      no: '',
      label: 'c.  Alamat Wali',
      value: orDash(student.guardianAddress),
      isSub: true,
    },
  ];

  const showKop = school.showLetterhead !== false;

  return (
    <article
      className={`print-portrait bg-white text-black border border-slate-300 shadow-sm mx-auto max-w-[210mm] px-10 py-10 sm:px-14 sm:py-12 print:border-0 print:shadow-none print:px-8 print:py-6 ${
        pageBreak ? 'rapor-page-break' : ''
      }`}
    >
      {showKop ? (
        <>
          <KopSekolah school={school} />
          <div className="text-center mt-5 mb-6">
            <h3 className="text-lg font-bold uppercase tracking-wide text-black">
              IDENTITAS MURID
            </h3>
          </div>
        </>
      ) : (
        <div className="text-center pt-1 mb-7 space-y-1">
          <h2 className="text-[20px] font-bold uppercase tracking-wide text-black leading-tight">
            IDENTITAS MURID
          </h2>
          <p className="text-xs font-medium uppercase tracking-wide text-black">
            {school.name}
          </p>
        </div>
      )}

      <table className="w-full text-[12px] leading-[1.45] border-collapse mb-8 text-black">
        <tbody>
          {biodataRows.map((row) => (
            <tr key={row.key}>
              <td className="py-[3px] pr-2 w-8 align-top text-black">{row.no}</td>
              <td
                className={`py-[3px] pr-3 w-[210px] align-top text-black ${
                  row.isSub ? 'pl-5' : ''
                }`}
              >
                {row.label}
              </td>
              <td className="py-[3px] pr-3 w-4 align-top text-black">:</td>
              <td className="py-[3px] align-top font-bold text-black">
                {row.isGroupHeader ? '' : row.value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="rapor-signature-block flex items-start justify-end gap-12 pt-4 pr-2 text-xs text-black">
        <div className="w-[3cm] h-[4cm] border-[1.5px] border-black flex items-center justify-center text-center text-[11px] text-black overflow-hidden bg-white shrink-0">
          {student.photoUrl ? (
            <img
              src={student.photoUrl}
              alt={`Foto ${student.fullName}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <span>PAS FOTO 3x4</span>
          )}
        </div>

        <div className="text-center min-w-[220px] pt-1">
          <p>
            {school.regency}, {formatIndoDate(semester.reportDate)}
          </p>
          <p>Kepala Sekolah</p>
          <PrincipalSignatureArea school={school} heightClass="h-16" />
          <p className="font-bold text-black">{school.principalName}</p>
          <p className="text-[11px] text-black">
            {school.principalNip ? `NIP ${school.principalNip}` : '-'}
          </p>
        </div>
      </div>
    </article>
  );
}

export type CertificateThemeKey =
  | 'emas_klasik'
  | 'biru_akademik'
  | 'zamrud_merdeka'
  | 'minimalis_elegan';

export interface CertificateThemeOption {
  id: CertificateThemeKey;
  label: string;
  description: string;
  defaultTitle: string;
  swatchBg: string;
  swatchText: string;
}

export const CERTIFICATE_THEME_OPTIONS: CertificateThemeOption[] = [
  {
    id: 'emas_klasik',
    label: 'Emas Klasik',
    description: 'Bingkai emas resmi bernuansa piagam tradisional',
    defaultTitle: 'PIAGAM PENGHARGAAN',
    swatchBg: 'bg-amber-100 border-amber-300',
    swatchText: 'text-amber-700',
  },
  {
    id: 'biru_akademik',
    label: 'Biru Akademik',
    description: 'Bingkai biru navy & aksen emas modern formal',
    defaultTitle: 'SERTIFIKAT PRESTASI BELAJAR',
    swatchBg: 'bg-[#0F2942] border-[#0F2942]',
    swatchText: 'text-amber-300',
  },
  {
    id: 'zamrud_merdeka',
    label: 'Zamrud Merdeka',
    description: 'Nuansa hijau zamrud segar Kurikulum Merdeka',
    defaultTitle: 'PIAGAM BINTANG PELAJAR',
    swatchBg: 'bg-emerald-700 border-emerald-700',
    swatchText: 'text-white',
  },
  {
    id: 'minimalis_elegan',
    label: 'Minimalis Elegan',
    description: 'Putih bersih hemat tinta dengan garis tegas',
    defaultTitle: 'SERTIFIKAT PENGHARGAAN',
    swatchBg: 'bg-white border-slate-400',
    swatchText: 'text-slate-800',
  },
];

const CERTIFICATE_THEME_STYLES: Record<
  CertificateThemeKey,
  {
    surfaceBg: string;
    outerBorder: string;
    innerBorder: string;
    cornerBg: string;
    titleColor: string;
    dividerBg: string;
    badgeClass: string;
  }
> = {
  emas_klasik: {
    surfaceBg: 'bg-[#FFFDF6]',
    outerBorder: 'border-[#D97706]',
    innerBorder: 'border-[#F59E0B]/70',
    cornerBg: 'bg-[#B45309]',
    titleColor: 'text-[#451A03]',
    dividerBg: 'bg-[#D97706]',
    badgeClass: 'bg-[#FEF3C7] border border-[#F59E0B]/70 text-[#78350F]',
  },
  biru_akademik: {
    surfaceBg: 'bg-white',
    outerBorder: 'border-[#0F2942]',
    innerBorder: 'border-[#D97706]/75',
    cornerBg: 'bg-[#D97706]',
    titleColor: 'text-[#0F2942]',
    dividerBg: 'bg-[#D97706]',
    badgeClass: 'bg-[#0F2942] border border-[#0F2942] text-white',
  },
  zamrud_merdeka: {
    surfaceBg: 'bg-white',
    outerBorder: 'border-[#047857]',
    innerBorder: 'border-[#10B981]/60',
    cornerBg: 'bg-[#065F46]',
    titleColor: 'text-[#064E3B]',
    dividerBg: 'bg-[#059669]',
    badgeClass: 'bg-[#047857] border border-[#047857] text-white',
  },
  minimalis_elegan: {
    surfaceBg: 'bg-white',
    outerBorder: 'border-[#0F172A]',
    innerBorder: 'border-slate-400',
    cornerBg: 'bg-[#0F172A]',
    titleColor: 'text-[#0F172A]',
    dividerBg: 'bg-[#0F172A]',
    badgeClass: 'bg-slate-50 border border-slate-300 text-slate-900',
  },
};

export function PiagamPrestasiSheet({
  school,
  academicYear,
  semester,
  cls,
  entry,
  totalStudents,
  theme = 'emas_klasik',
  certificateTitle,
  certificateIntro,
  emblemType = 'trophy',
  showAverageScore = true,
  pageBreak,
}: {
  school: PrintSchoolInfo;
  academicYear: string;
  semester: { name: string; reportDate: string };
  cls: PrintClassInfo;
  entry: RankedStudentEntry;
  totalStudents?: number;
  theme?: CertificateThemeKey;
  certificateTitle?: string;
  certificateIntro?: string;
  emblemType?: 'trophy' | 'logo';
  showAverageScore?: boolean;
  pageBreak?: boolean;
}) {
  const themeStyle = CERTIFICATE_THEME_STYLES[theme] || CERTIFICATE_THEME_STYLES.emas_klasik;
  const themeMeta =
    CERTIFICATE_THEME_OPTIONS.find((t) => t.id === theme) || CERTIFICATE_THEME_OPTIONS[0];
  const resolvedTitle = (certificateTitle || themeMeta.defaultTitle).trim() || themeMeta.defaultTitle;
  const resolvedIntro = (certificateIntro || 'Diberikan dengan bangga kepada:').trim();
  const schoolAddressLine = [
    school.address,
    school.district ? `Kec. ${school.district}` : '',
    school.regency,
    school.postalCode || '',
  ]
    .filter(Boolean)
    .join(', ');
  const romanRank = toRomanNumeral(entry.rank);
  const classPopulation = totalStudents && totalStudents > 0 ? totalStudents : entry.rank;

  return (
    <article
      className={`print-landscape ${themeStyle.surfaceBg} text-slate-900 border border-slate-300 shadow-sm mx-auto max-w-[297mm] p-6 sm:p-8 print:border-0 print:shadow-none print:p-0 print:max-w-none ${
        pageBreak ? 'rapor-page-break' : ''
      }`}
    >
      <div className={`relative border-[3px] ${themeStyle.outerBorder} p-2.5 min-h-[184mm] flex flex-col`}>
        {/* Corner square accents */}
        <span className={`pointer-events-none absolute -top-1 -left-1 w-2.5 h-2.5 ${themeStyle.cornerBg}`} />
        <span className={`pointer-events-none absolute -top-1 -right-1 w-2.5 h-2.5 ${themeStyle.cornerBg}`} />
        <span className={`pointer-events-none absolute -bottom-1 -left-1 w-2.5 h-2.5 ${themeStyle.cornerBg}`} />
        <span className={`pointer-events-none absolute -bottom-1 -right-1 w-2.5 h-2.5 ${themeStyle.cornerBg}`} />

        <div
          className={`border ${themeStyle.innerBorder} flex-1 px-8 py-7 sm:px-14 sm:py-8 flex flex-col justify-between text-center`}
        >
          {/* Header Emblem + School Name */}
          <div>
            {emblemType === 'logo' ? (
              <img
                src={getSchoolLogoSrc(school)}
                alt={`Logo ${school.name}`}
                referrerPolicy="no-referrer"
                className="w-12 h-12 object-contain mx-auto"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
                <Trophy className="w-5 h-5 text-amber-600" />
              </div>
            )}

            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-800 mt-2.5">
              {school.name}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">{schoolAddressLine}</p>

            <h2
              className={`text-2xl sm:text-[28px] font-bold uppercase tracking-[0.2em] leading-tight mt-3.5 ${themeStyle.titleColor}`}
            >
              {resolvedTitle}
            </h2>
            <div className={`w-20 h-[2px] mx-auto mt-2.5 ${themeStyle.dividerBg}`} />
          </div>

          {/* Recipient & Achievement */}
          <div className="my-4 space-y-2.5">
            {resolvedIntro && <p className="text-xs text-slate-600">{resolvedIntro}</p>}

            <p className="text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight">
              {entry.fullName}
            </p>

            <p className="text-[11px] text-slate-600 tabular-nums">
              NIS / NISN: <strong className="text-slate-800">{entry.nis}</strong> /{' '}
              <strong className="text-slate-800">{entry.nisn}</strong> · Kelas{' '}
              <strong className="text-slate-800">{cls.name}</strong> (Fase {cls.fase})
            </p>

            <div className="pt-1.5 pb-1 flex justify-center">
              <div
                className={`inline-flex items-center gap-2 px-5 py-2 rounded-md text-xs font-bold uppercase tracking-[0.12em] tabular-nums ${themeStyle.badgeClass}`}
              >
                <Award className="w-4 h-4 shrink-0" />
                <span>
                  JUARA {romanRank} · PERINGKAT KE-{entry.rank} DARI {classPopulation} SISWA
                </span>
              </div>
            </div>

            <p className="max-w-2xl mx-auto text-xs leading-relaxed text-slate-700 pt-1">
              Atas prestasi belajar dan ketekunan yang sangat membanggakan pada{' '}
              <strong className="text-slate-900">
                {semester.name} Tahun Pelajaran {academicYear}
              </strong>
              {showAverageScore ? (
                <>
                  {' '}
                  dengan nilai rata-rata{' '}
                  <strong className="tabular-nums text-slate-900">
                    {entry.averageScore.toFixed(2)}
                  </strong>
                </>
              ) : null}
              . Semoga prestasi ini menjadi motivasi untuk terus berkarya dan berakhlak mulia.
            </p>
          </div>

          {/* Signatures */}
          <div className="rapor-signature-block grid grid-cols-2 gap-12 pt-3 text-xs text-slate-800">
            <div className="text-center">
              <p>Mengetahui,</p>
              <p className="font-semibold">Kepala Sekolah</p>
              <PrincipalSignatureArea school={school} heightClass="h-16" />
              <p className="font-bold underline text-slate-900">{school.principalName}</p>
              <p className="font-mono text-[10px] tabular-nums text-slate-500 mt-0.5">
                NIP. {school.principalNip || '-'}
              </p>
            </div>
            <div className="text-center">
              <p>
                {school.regency}, {formatIndoDate(semester.reportDate)}
              </p>
              <p className="font-semibold">Wali Kelas {cls.name}</p>
              <div className="h-16" />
              <p className="font-bold underline text-slate-900">
                {cls.homeroomTeacherName || 'Wali Kelas'}
              </p>
              <p className="font-mono text-[10px] tabular-nums text-slate-500 mt-0.5">
                NIP. {cls.homeroomTeacherNip || '-'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function RaporIdentitasHeader({
  school,
  academicYear,
  semesterName,
  cls,
  student,
}: {
  school: PrintSchoolInfo;
  academicYear: string;
  semesterName: string;
  cls: PrintClassInfo;
  student: ReportCardData['student'];
}) {
  const fullSchoolAddress = [
    school.address,
    school.village ? `Desa ${school.village}` : '',
    school.district ? `Kecamatan ${school.district}` : '',
    school.regency,
    school.province,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <table className="w-full border-collapse text-xs text-black my-4">
      <tbody>
        <tr>
          <td className="py-0.5 pr-2 w-[96px] font-bold whitespace-nowrap align-top">
            Nama Murid
          </td>
          <td className="py-0.5 pr-1.5 w-3 align-top">:</td>
          <td className="py-0.5 pr-6 font-bold uppercase align-top">{student.fullName}</td>
          <td className="py-0.5 pr-2 w-[96px] font-bold whitespace-nowrap align-top">Kelas</td>
          <td className="py-0.5 pr-1.5 w-3 align-top">:</td>
          <td className="py-0.5 w-[110px] align-top">{cls.name}</td>
        </tr>
        <tr>
          <td className="py-0.5 pr-2 font-bold whitespace-nowrap align-top">NIS / NISN</td>
          <td className="py-0.5 pr-1.5 align-top">:</td>
          <td className="py-0.5 pr-6 tabular-nums align-top">
            {student.nis} / {student.nisn}
          </td>
          <td className="py-0.5 pr-2 font-bold whitespace-nowrap align-top">Fase</td>
          <td className="py-0.5 pr-1.5 align-top">:</td>
          <td className="py-0.5 align-top">{cls.fase}</td>
        </tr>
        <tr>
          <td className="py-0.5 pr-2 font-bold whitespace-nowrap align-top">Sekolah</td>
          <td className="py-0.5 pr-1.5 align-top">:</td>
          <td className="py-0.5 pr-6 uppercase align-top">{school.name}</td>
          <td className="py-0.5 pr-2 font-bold whitespace-nowrap align-top">Semester</td>
          <td className="py-0.5 pr-1.5 align-top">:</td>
          <td className="py-0.5 align-top">{semesterName}</td>
        </tr>
        <tr>
          <td className="py-0.5 pr-2 font-bold whitespace-nowrap align-top">Alamat</td>
          <td className="py-0.5 pr-1.5 align-top">:</td>
          <td className="py-0.5 pr-6 align-top leading-snug">
            {fullSchoolAddress || school.regency}
          </td>
          <td className="py-0.5 pr-2 font-bold whitespace-nowrap align-top">Tahun Ajaran</td>
          <td className="py-0.5 pr-1.5 align-top">:</td>
          <td className="py-0.5 tabular-nums align-top">{academicYear}</td>
        </tr>
      </tbody>
    </table>
  );
}

export function RaporAkademikSheet({
  school,
  academicYear,
  semester,
  cls,
  rep,
  pageBreak,
}: {
  school: PrintSchoolInfo;
  academicYear: string;
  semester: { name: string; reportDate: string };
  cls: PrintClassInfo;
  rep: ReportCardData;
  availableDecisions?: string[];
  pageBreak?: boolean;
}) {
  const subjectGroups = groupSubjects(rep.subjectGrades);

  return (
    <article
      data-footer-left={`${cls.name} | ${rep.student.fullName} | ${rep.student.nis}`}
      data-footer-right={`${school.name} · ${academicYear}`}
      className={`print-portrait bg-white text-black border border-slate-300 shadow-sm mx-auto max-w-[210mm] p-8 sm:p-10 print:border-0 print:shadow-none print:p-0 ${
        pageBreak ? 'rapor-page-break' : ''
      }`}
    >
      <div className="text-center mb-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-black">
          LAPORAN HASIL BELAJAR
        </h2>
        <p className="text-xs text-black mt-0.5">(RAPOR)</p>
      </div>

      <RaporIdentitasHeader
        school={school}
        academicYear={academicYear}
        semesterName={semester.name}
        cls={cls}
        student={rep.student}
      />

      {/* Tabel Nilai Intrakurikuler */}
      <table className="rapor-table w-full border-collapse border border-black text-xs mb-4">
        <thead>
          <tr>
            <th className="border border-black py-2 px-2 text-center font-bold w-10">No</th>
            <th className="border border-black py-2 px-2.5 text-center font-bold w-44">
              Mata Pelajaran
            </th>
            <th className="border border-black py-2 px-2 text-center font-bold w-20">
              Nilai Akhir
            </th>
            <th className="border border-black py-2 px-2.5 text-center font-bold">
              Capaian Kompetensi
            </th>
          </tr>
        </thead>
        <tbody>
          {subjectGroups.map((group) => (
            <React.Fragment key={group.title}>
              <tr>
                <td colSpan={4} className="border border-black py-1.5 px-2.5 font-bold text-black">
                  {group.title}
                </td>
              </tr>
              {group.items.map((g, gIdx) => (
                <tr key={g.subjectId} className={gIdx === 0 ? 'first-data-row' : undefined}>
                  <td className="border border-black py-2 px-2 text-center tabular-nums align-top">
                    {g.no}
                  </td>
                  <td className="border border-black py-2 px-2.5 align-top">{g.subjectName}</td>
                  <td className="border border-black py-2 px-2 text-center tabular-nums align-top">
                    {g.finalScore !== null ? g.finalScore : '-'}
                  </td>
                  <td className="border border-black py-2 px-2.5 leading-snug align-top">
                    <div className="space-y-1 text-justify">
                      <p>{g.achievedParagraph || g.competencyDescription}</p>
                      {g.needsGuidanceParagraph && <p>{g.needsGuidanceParagraph}</p>}
                    </div>
                  </td>
                </tr>
              ))}
            </React.Fragment>
          ))}
        </tbody>
      </table>

      {/* Kokurikuler (Box Penuh Satu Kolom Sesuai Contoh PDF) */}
      {rep.cocurriculars.length > 0 && (
        <table className="rapor-table w-full border-collapse border border-black text-xs mb-4">
          <thead>
            <tr>
              <th className="border border-black py-1.5 px-2.5 text-center font-bold">
                Kokurikuler
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="first-data-row">
              <td className="border border-black py-2.5 px-3 leading-snug text-justify space-y-1.5">
                {rep.cocurriculars.map((c) => (
                  <p key={c.code}>{c.description}</p>
                ))}
              </td>
            </tr>
          </tbody>
        </table>
      )}

      {/* Ekstrakurikuler (3 Kolom: No | Ekstrakurikuler | Keterangan) */}
      <table className="rapor-table w-full border-collapse border border-black text-xs mb-4">
        <thead>
          <tr>
            <th className="border border-black py-1.5 px-2 text-center font-bold w-10">No</th>
            <th className="border border-black py-1.5 px-2.5 text-center font-bold w-44">
              Ekstrakurikuler
            </th>
            <th className="border border-black py-1.5 px-2.5 text-center font-bold">Keterangan</th>
          </tr>
        </thead>
        <tbody>
          {rep.extracurriculars.length === 0 ? (
            <tr className="first-data-row">
              <td className="border border-black py-2 px-2 text-center">1</td>
              <td className="border border-black py-2 px-2.5">-</td>
              <td className="border border-black py-2 px-2.5">
                Belum ada keikutsertaan ekstrakurikuler tercatat.
              </td>
            </tr>
          ) : (
            rep.extracurriculars.map((e, i) => (
              <tr key={e.name} className={i === 0 ? 'first-data-row' : undefined}>
                <td className="border border-black py-2 px-2 text-center tabular-nums align-top">
                  {i + 1}
                </td>
                <td className="border border-black py-2 px-2.5 align-top">{e.name}</td>
                <td className="border border-black py-2 px-2.5 text-justify align-top">
                  {e.description && e.description !== '-'
                    ? e.description
                    : `Predikat ${e.predicate} dalam kegiatan ${e.name.toLowerCase()}.`}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Ketidakhadiran & Catatan Wali Kelas Berdampingan */}
      <div className="rapor-keep-together grid grid-cols-12 gap-4 mb-3">
        <div className="col-span-5">
          <table className="w-full border-collapse border border-black text-xs">
            <thead>
              <tr>
                <th colSpan={2} className="border border-black py-1.5 px-2.5 text-center font-bold">
                  Ketidakhadiran
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-black py-1.5 px-2.5">Sakit</td>
                <td className="border border-black py-1.5 px-2.5 text-center tabular-nums">
                  {rep.attendance.sakit} Hari
                </td>
              </tr>
              <tr>
                <td className="border border-black py-1.5 px-2.5">Izin</td>
                <td className="border border-black py-1.5 px-2.5 text-center tabular-nums">
                  {rep.attendance.izin} Hari
                </td>
              </tr>
              <tr>
                <td className="border border-black py-1.5 px-2.5">Tanpa Keterangan</td>
                <td className="border border-black py-1.5 px-2.5 text-center tabular-nums">
                  {rep.attendance.alpa} Hari
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="col-span-7 flex flex-col">
          <table className="w-full border-collapse border border-black text-xs flex-1">
            <thead>
              <tr>
                <th className="border border-black py-1.5 px-2.5 text-center font-bold">
                  Catatan Wali Kelas
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-black p-2.5 text-xs leading-snug align-top min-h-[60px] h-[64px] text-justify">
                  {rep.homeroomNote || '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Tanggapan Orang Tua / Wali */}
      <table className="rapor-keep-together w-full border-collapse border border-black text-xs mb-4">
        <thead>
          <tr>
            <th className="border border-black py-1.5 px-2.5 text-center font-bold">
              Tanggapan Orang Tua / Wali
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-black p-2.5 h-[56px]" />
          </tr>
        </tbody>
      </table>

      {/* Tanda Tangan & Footer Identitas Murid (Terikat Utuh) */}
      <div className="rapor-keep-together pt-1">
        <div className="rapor-signature-block text-xs space-y-3">
          <div className="grid grid-cols-2 gap-8">
            <div className="text-center">
              <p className="invisible">Tanggal</p>
              <p className="font-bold">Orang Tua / Wali Murid</p>
              <div className="h-16" />
              <p className="font-bold">____________________</p>
            </div>
            <div className="text-center">
              <p>
                {school.regency}, {formatIndoDate(semester.reportDate)}
              </p>
              <p className="font-bold">Wali Kelas</p>
              <div className="h-16" />
              <p className="font-bold underline">{cls.homeroomTeacherName || 'Wali Kelas'}</p>
              <p className="text-[11px]">
                {cls.homeroomTeacherNip ? `NIP ${cls.homeroomTeacherNip}` : '-'}
              </p>
            </div>
          </div>
          <div className="text-center">
            <p className="font-bold">Kepala Sekolah</p>
            <PrincipalSignatureArea school={school} heightClass="h-16" />
            <p className="font-bold underline">{school.principalName}</p>
            <p className="text-[11px]">
              {school.principalNip ? `NIP ${school.principalNip}` : '-'}
            </p>
          </div>
        </div>

        {/* Footer Identitas Murid */}
        <div className="rapor-inline-footer mt-4 pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
          <span>
            {cls.name} | {rep.student.fullName} | {rep.student.nis}
          </span>
          <span>
            {school.name} · {academicYear}
          </span>
        </div>
      </div>
    </article>
  );
}

export function RaporKeasramaanSheet({
  school,
  academicYear,
  semester,
  cls,
  rep,
  pageBreak,
}: {
  school: PrintSchoolInfo;
  academicYear: string;
  semester: { name: string; reportDate: string };
  cls: PrintClassInfo;
  rep: ReportCardData;
  pageBreak?: boolean;
}) {
  const keasGroups = groupKeasramaan(rep.keasramaan || []);

  return (
    <article
      data-footer-left={`${cls.name} | ${rep.student.fullName} | ${rep.student.nis}`}
      data-footer-right={`${school.name} · ${academicYear}`}
      className={`print-portrait relative overflow-hidden bg-white text-black border border-slate-300 shadow-sm mx-auto max-w-[210mm] p-8 sm:p-10 print:border-0 print:shadow-none print:p-0 ${
        pageBreak ? 'rapor-page-break' : ''
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.08]"
      >
        <img
          src={getSchoolLogoSrc(school)}
          alt=""
          referrerPolicy="no-referrer"
          className="w-72 h-72 object-contain"
        />
      </div>

      <div className="relative z-10">
        <div className="text-center mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-black">
            LAPORAN KEGIATAN KEASRAMAAN
          </h2>
          <p className="text-xs text-black mt-0.5">(RAPOR)</p>
        </div>

        <RaporIdentitasHeader
          school={school}
          academicYear={academicYear}
          semesterName={semester.name}
          cls={cls}
          student={rep.student}
        />

        <table className="rapor-table w-full border-collapse border border-black text-xs mb-4">
          <thead>
            <tr>
              <th className="border border-black py-2 px-2 text-center font-bold w-10">No</th>
              <th className="border border-black py-2 px-2.5 text-center font-bold w-48">
                Indikator
              </th>
              <th className="border border-black py-2 px-2 text-center font-bold w-20">
                Predikat
              </th>
              <th className="border border-black py-2 px-2.5 text-center font-bold">Deskripsi</th>
            </tr>
          </thead>
          <tbody>
            {keasGroups.length === 0 ? (
              <tr>
                <td colSpan={4} className="border border-black py-3 px-3 text-center text-slate-600">
                  Belum ada indikator keasramaan aktif untuk semester ini.
                </td>
              </tr>
            ) : (
              keasGroups.map((grp) => (
                <React.Fragment key={grp.title}>
                  <tr>
                    <td
                      colSpan={4}
                      className="border border-black py-1.5 px-2.5 font-bold text-black"
                    >
                      {grp.title}
                    </td>
                  </tr>
                  {grp.items.map((item, iIdx) => (
                    <tr key={item.indicatorId} className={iIdx === 0 ? 'first-data-row' : undefined}>
                      <td className="border border-black py-2 px-2 text-center tabular-nums align-top">
                        {iIdx + 1}
                      </td>
                      <td className="border border-black py-2 px-2.5 align-top">{item.name}</td>
                      <td className="border border-black py-2 px-2 text-center align-top">
                        {item.predicate}
                      </td>
                      <td className="border border-black py-2 px-2.5 leading-snug align-top">
                        <div className="space-y-1 text-justify">
                          <p>{item.achievedNote}</p>
                          {item.guidanceNote && <p>{item.guidanceNote}</p>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>

        {/* Ketidakhadiran Lebar Penuh Sesuai Contoh PDF */}
        <table className="w-full border-collapse border border-black text-xs mb-6">
          <thead>
            <tr>
              <th colSpan={2} className="border border-black py-1.5 px-2.5 text-center font-bold">
                Ketidakhadiran
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black py-1.5 px-3 w-[65%]">Sakit</td>
              <td className="border border-black py-1.5 px-3 text-center tabular-nums">
                {rep.attendance.sakit} Hari
              </td>
            </tr>
            <tr>
              <td className="border border-black py-1.5 px-3">Izin</td>
              <td className="border border-black py-1.5 px-3 text-center tabular-nums">
                {rep.attendance.izin} Hari
              </td>
            </tr>
            <tr>
              <td className="border border-black py-1.5 px-3">Tanpa Keterangan</td>
              <td className="border border-black py-1.5 px-3 text-center tabular-nums">
                {rep.attendance.alpa} Hari
              </td>
            </tr>
          </tbody>
        </table>

        <div className="rapor-keep-together pt-2">
          <div className="rapor-signature-block text-xs space-y-5">
            <div className="grid grid-cols-2 gap-8">
              <div className="text-center">
                <p className="invisible">Tanggal</p>
                <p className="font-bold">Wali Asrama</p>
                <div className="h-16" />
                <p className="font-bold underline">
                  {rep.keasramaanSigners?.waliAsramaName || 'Pembina Asrama'}
                </p>
                <p className="text-[11px]">-</p>
              </div>
              <div className="text-center">
                <p>
                  {school.regency}, {formatIndoDate(semester.reportDate)}
                </p>
                <p className="font-bold">Wali Asuh</p>
                <div className="h-16" />
                <p className="font-bold underline">
                  {rep.keasramaanSigners?.waliAsuhName || 'Wali Asuh'}
                </p>
                <p className="text-[11px]">-</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-8">
              <div className="text-center">
                <p className="font-bold">Orang Tua / Wali Murid</p>
                <div className="h-16" />
                <p className="font-bold">____________________</p>
              </div>
              <div className="text-center">
                <p className="font-bold">Kepala Sekolah</p>
                <PrincipalSignatureArea school={school} heightClass="h-16" />
                <p className="font-bold underline">{school.principalName}</p>
                <p className="text-[11px]">
                  {school.principalNip ? `NIP ${school.principalNip}` : '-'}
                </p>
              </div>
            </div>
          </div>

          <div className="rapor-inline-footer mt-4 pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
            <span>
              {cls.name} | {rep.student.fullName} | {rep.student.nis}
            </span>
            <span>
              {school.name} · {academicYear}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function JurnalMengajarPrintSheet({
  school,
  academicYear,
  semester,
  cls,
  monthLabel,
  journals,
}: {
  school: PrintSchoolInfo;
  academicYear: string;
  semester: { name: string; reportDate: string };
  cls: PrintClassInfo | null;
  monthLabel: string;
  journals: JournalPrintRow[];
}) {
  const uniqueTeachers = Array.from(new Set(journals.map((j) => j.teacherName).filter(Boolean)));
  const teacherDisplay =
    uniqueTeachers.length === 1
      ? uniqueTeachers[0]
      : cls?.homeroomTeacherName || uniqueTeachers[0] || 'Guru Kelas / Mapel';

  const dates = journals
    .map((j) => j.date)
    .filter(Boolean)
    .sort();
  const periodDisplay =
    dates.length > 0 ? formatIndoDateRange(dates[0], dates[dates.length - 1]) : monthLabel;
  const lastDateIndo =
    dates.length > 0 ? formatIndoDate(dates[dates.length - 1]) : formatIndoDate(semester.reportDate);

  return (
    <article className="print-landscape bg-white text-black border border-slate-300 shadow-sm mx-auto max-w-[297mm] p-8 print:border-0 print:shadow-none print:p-0 print:max-w-none">
      {school.showLetterhead !== false ? (
        <KopSekolah
          school={school}
          documentTitle="JURNAL MENGAJAR"
          documentSubtitle={`Tahun Ajaran ${academicYear} · Semester ${semester.name}`}
          plainTitleWhenHidden
        />
      ) : (
        <div className="text-center mb-4">
          <h2 className="text-base font-bold uppercase tracking-wide text-black">JURNAL MENGAJAR</h2>
          <p className="text-xs font-semibold text-black mt-0.5">{school.name}</p>
          <p className="text-xs text-slate-700 mt-0.5">
            Tahun Ajaran {academicYear} - Semester {semester.name}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs mb-3 text-black">
        <span>
          <strong>Pendidik:</strong> {teacherDisplay}
        </span>
        <span>
          <strong>Periode:</strong> {periodDisplay}
        </span>
      </div>

      <table className="rapor-table w-full border-collapse border border-black text-[11px] mb-6">
        <thead>
          <tr className="bg-slate-200">
            <th className="border border-black py-2 px-2 text-center font-bold w-24">Tanggal</th>
            <th className="border border-black py-2 px-2 text-center font-bold w-14">Kelas</th>
            <th className="border border-black py-2 px-2 text-center font-bold w-32">
              Mata Pelajaran
            </th>
            <th className="border border-black py-2 px-1.5 text-center font-bold w-14">Jam</th>
            <th className="border border-black py-2 px-2 text-center font-bold w-36">Materi</th>
            <th className="border border-black py-2 px-2 text-center font-bold">
              Tujuan Pembelajaran
            </th>
            <th className="border border-black py-2 px-2 text-center font-bold w-24">
              Kehadiran (H/S/I/TK)
            </th>
            <th className="border border-black py-2 px-2 text-center font-bold w-48">Catatan</th>
          </tr>
        </thead>
        <tbody>
          {journals.length === 0 ? (
            <tr>
              <td colSpan={8} className="border border-black py-4 text-center text-slate-600">
                Belum ada catatan jurnal mengajar pada filter yang dipilih.
              </td>
            </tr>
          ) : (
            journals.map((j, idx) => (
              <tr key={j.id} className={idx === 0 ? 'first-data-row' : undefined}>
                <td className="border border-black py-1.5 px-2 text-center align-top">
                  {formatIndoDate(j.date)}
                </td>
                <td className="border border-black py-1.5 px-2 text-center align-top">
                  {j.className}
                </td>
                <td className="border border-black py-1.5 px-2 align-top">{j.subjectName}</td>
                <td className="border border-black py-1.5 px-1.5 text-center tabular-nums align-top">
                  {j.lessonHour}
                </td>
                <td className="border border-black py-1.5 px-2 align-top">{j.material}</td>
                <td className="border border-black py-1.5 px-2 align-top">
                  {j.objectiveSummary || j.activities}
                </td>
                <td className="border border-black py-1.5 px-2 text-center tabular-nums align-top">
                  {j.attendanceSummary || '0/0/0/0'}
                </td>
                <td className="border border-black py-1.5 px-2 align-top">
                  {j.notes || j.activities || j.completionStatus}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="rapor-signature-block grid grid-cols-2 gap-12 pt-4 text-xs">
        <div className="text-center">
          <p className="font-bold">Mengetahui</p>
          <p>Kepala Sekolah</p>
          <PrincipalSignatureArea school={school} heightClass="h-20" />
          <p className="font-bold underline">{school.principalName}</p>
          <p className="text-[11px]">{school.principalNip || '-'}</p>
        </div>
        <div className="text-center">
          <p>
            {school.regency}, {lastDateIndo}
          </p>
          <p>Wali Kelas</p>
          <div className="h-20" />
          <p className="font-bold underline">{cls?.homeroomTeacherName || teacherDisplay}</p>
          <p className="text-[11px]">{cls?.homeroomTeacherNip || '-'}</p>
        </div>
      </div>
    </article>
  );
}

export function BukuTamuPrintSheet({
  school,
  semester,
  monthLabel,
  guests,
}: {
  school: PrintSchoolInfo;
  semester: { name: string; reportDate: string };
  monthLabel: string;
  guests: Array<{
    id: number;
    visitDate: string;
    visitorName: string;
    institution: string;
    purpose: string;
    personToMeet: string;
    phone: string | null;
  }>;
}) {
  return (
    <article className="print-portrait bg-white text-slate-900 border border-slate-300 shadow-sm mx-auto max-w-[210mm] p-8 sm:p-10 print:border-0 print:shadow-none print:p-0">
      <KopSekolah
        school={school}
        documentTitle="BUKU TAMU RESMI SEKOLAH"
        documentSubtitle={`${semester.name} · Periode ${monthLabel}`}
        plainTitleWhenHidden
      />

      <table className="rapor-table w-full border-collapse border border-slate-800 text-xs my-5">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-800 py-2 px-2 text-center w-9">No</th>
            <th className="border border-slate-800 py-2 px-2 text-left w-32">Tanggal</th>
            <th className="border border-slate-800 py-2 px-2 text-left w-36">Nama Tamu</th>
            <th className="border border-slate-800 py-2 px-2 text-left w-36">Instansi / Alamat</th>
            <th className="border border-slate-800 py-2 px-2 text-left">Keperluan</th>
            <th className="border border-slate-800 py-2 px-2 text-left w-28">Menemui</th>
          </tr>
        </thead>
        <tbody>
          {guests.length === 0 ? (
            <tr>
              <td colSpan={6} className="border border-slate-800 py-4 text-center text-slate-500">
                Belum ada catatan buku tamu pada periode yang dipilih.
              </td>
            </tr>
          ) : (
            guests.map((g, idx) => (
              <tr key={g.id} className={idx === 0 ? 'first-data-row' : undefined}>
                <td className="border border-slate-800 py-2 px-2 text-center font-mono tabular-nums align-top">
                  {idx + 1}
                </td>
                <td className="border border-slate-800 py-2 px-2 tabular-nums align-top whitespace-nowrap">
                  {formatIndoDate(g.visitDate)}
                </td>
                <td className="border border-slate-800 py-2 px-2 align-top">
                  <div className="font-semibold">{g.visitorName}</div>
                  {g.phone && (
                    <div className="text-[11px] font-mono text-slate-600">{g.phone}</div>
                  )}
                </td>
                <td className="border border-slate-800 py-2 px-2 align-top">{g.institution}</td>
                <td className="border border-slate-800 py-2 px-2 align-top text-justify">
                  {g.purpose}
                </td>
                <td className="border border-slate-800 py-2 px-2 align-top">{g.personToMeet}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="rapor-signature-block flex justify-end pt-4 text-xs">
        <div className="text-center min-w-[220px]">
          <p>
            {school.regency}, {formatIndoDate(semester.reportDate)}
          </p>
          <p>Mengetahui, Kepala Sekolah</p>
          <PrincipalSignatureArea school={school} heightClass="h-16" />
          <p className="font-semibold underline">{school.principalName}</p>
          <p className="font-mono text-[11px]">NIP {school.principalNip || '-'}</p>
        </div>
      </div>
    </article>
  );
}

export function PresensiGuruPrintSheet({
  school,
  academicYear,
  semester,
  resolvedMonth,
  learningDaysCount,
  dailyCalendar,
  dailyMatrixRows,
}: {
  school: PrintSchoolInfo;
  academicYear: string;
  semester: { name: string; reportDate: string };
  resolvedMonth: string;
  learningDaysCount: number;
  dailyCalendar: DailyCalendarDay[];
  dailyMatrixRows: TeacherDailyMatrixRow[];
}) {
  const monthTitle = formatIndoMonthYear(resolvedMonth);
  const endMonthDate = formatIndoEndOfMonthDate(resolvedMonth) || formatIndoDate(semester.reportDate);

  const dayBg = (holidayType: DailyCalendarDay['holidayType']) => {
    if (holidayType === 'national') return 'bg-rose-100';
    if (holidayType === 'semester') return 'bg-amber-100';
    if (holidayType === 'weekend') return 'bg-slate-100';
    return '';
  };

  return (
    <article className="print-landscape bg-white text-black border border-slate-300 shadow-sm mx-auto max-w-[297mm] p-6 print:border-0 print:shadow-none print:p-0 print:max-w-none">
      {school.showLetterhead !== false ? (
        <KopSekolah
          school={school}
          documentTitle="KEADAAN PERSONIL & PRESENSI GURU"
          documentSubtitle={`Tahun Pelajaran ${academicYear} · Semester ${semester.name} · Bulan ${monthTitle} (${learningDaysCount} hari belajar)`}
          plainTitleWhenHidden
        />
      ) : (
        <div className="text-center mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-black">KEADAAN PERSONIL</h2>
          <p className="text-xs font-semibold text-black">{school.name}</p>
          <p className="text-[11px] text-slate-700">
            Tahun Pelajaran {academicYear} - Semester {semester.name}
          </p>
          <p className="text-[11px] font-semibold text-black">
            Bulan {monthTitle} ({learningDaysCount} hari belajar)
          </p>
        </div>
      )}

      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full border-collapse border border-black text-[8.5px] leading-tight">
          <thead>
            <tr>
              <th rowSpan={2} className="border border-black px-1 py-1 text-center font-bold w-6">
                NO
              </th>
              <th rowSpan={2} className="border border-black px-1.5 py-1 text-center font-bold min-w-[96px]">
                NAMA/NIP
              </th>
              <th rowSpan={2} className="border border-black px-0.5 py-1 text-center font-bold w-8">
                <div className="[writing-mode:vertical-rl] rotate-180 mx-auto whitespace-nowrap py-1 text-[7.5px]">
                  TEMPAT &amp; TANGGAL LAHIR
                </div>
              </th>
              <th rowSpan={2} className="border border-black px-0.5 py-1 text-center font-bold w-5">
                <div className="[writing-mode:vertical-rl] rotate-180 mx-auto whitespace-nowrap py-1 text-[7.5px]">
                  JENIS KELAMIN
                </div>
              </th>
              <th rowSpan={2} className="border border-black px-0.5 py-1 text-center font-bold w-6">
                <div className="[writing-mode:vertical-rl] rotate-180 mx-auto whitespace-nowrap py-1 text-[7.5px]">
                  IJAZAH/TAHUN
                </div>
              </th>
              <th rowSpan={2} className="border border-black px-0.5 py-1 text-center font-bold w-7">
                <div className="[writing-mode:vertical-rl] rotate-180 mx-auto whitespace-nowrap py-1 text-[7.5px]">
                  JABATAN
                </div>
              </th>
              <th rowSpan={2} className="border border-black px-0.5 py-1 text-center font-bold w-6">
                <div className="[writing-mode:vertical-rl] rotate-180 mx-auto whitespace-nowrap py-1 text-[7.5px]">
                  GOL GAJI TMT
                </div>
              </th>
              <th colSpan={2} className="border border-black px-1 py-1 text-center font-bold text-[7.5px]">
                TANGGAL MULAI
              </th>
              <th rowSpan={2} className="border border-black px-0.5 py-1 text-center font-bold w-7">
                <div className="[writing-mode:vertical-rl] rotate-180 mx-auto whitespace-nowrap py-1 text-[7.5px]">
                  STATUS KEPEGAWAIAN
                </div>
              </th>
              <th colSpan={2} className="border border-black px-1 py-1 text-center font-bold text-[7.5px]">
                TGL KENAIKAN
              </th>
              <th
                colSpan={dailyCalendar.length || 30}
                className="border border-black px-1 py-1 text-center font-bold text-[8px]"
              >
                TANGGAL DAFTAR HADIR
              </th>
              <th colSpan={6} className="border border-black px-1 py-1 text-center font-bold text-[8px]">
                JUMLAH
              </th>
            </tr>
            <tr>
              <th className="border border-black px-0.5 py-1 text-center font-bold w-5">
                <div className="[writing-mode:vertical-rl] rotate-180 mx-auto whitespace-nowrap text-[7px]">
                  DIANGKAT
                </div>
              </th>
              <th className="border border-black px-0.5 py-1 text-center font-bold w-5">
                <div className="[writing-mode:vertical-rl] rotate-180 mx-auto whitespace-nowrap text-[7px]">
                  KERJA DI SEKOLAH INI
                </div>
              </th>
              <th className="border border-black px-0.5 py-1 text-center font-bold w-5">
                <div className="[writing-mode:vertical-rl] rotate-180 mx-auto whitespace-nowrap text-[7px]">
                  GAJI BERKALA
                </div>
              </th>
              <th className="border border-black px-0.5 py-1 text-center font-bold w-5">
                <div className="[writing-mode:vertical-rl] rotate-180 mx-auto whitespace-nowrap text-[7px]">
                  PANGKAT
                </div>
              </th>
              {dailyCalendar.map((d) => (
                <th
                  key={d.day}
                  className={`border border-black px-0.5 py-1 text-center font-bold w-4 tabular-nums text-[7.5px] ${dayBg(
                    d.holidayType
                  )}`}
                >
                  {d.day}
                </th>
              ))}
              {['H', 'I', 'S', 'DL', 'CT', 'TK'].map((lbl) => (
                <th
                  key={lbl}
                  className="border border-black px-0.5 py-1 text-center font-bold w-4 text-[7.5px]"
                >
                  {lbl}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dailyMatrixRows.map((r, idx) => (
              <tr key={r.teacherId}>
                <td className="border border-black px-1 py-1 text-center tabular-nums">
                  {idx + 1}
                </td>
                <td className="border border-black px-1.5 py-1">
                  <div className="font-semibold">{r.fullName}</div>
                  <div className="text-[7.5px] text-slate-700">{r.nip}</div>
                </td>
                <td className="border border-black px-0.5 py-1 text-center">—</td>
                <td className="border border-black px-0.5 py-1 text-center">{r.gender}</td>
                <td className="border border-black px-0.5 py-1 text-center">—</td>
                <td className="border border-black px-0.5 py-1 text-center">Guru</td>
                <td className="border border-black px-0.5 py-1 text-center">—</td>
                <td className="border border-black px-0.5 py-1 text-center">—</td>
                <td className="border border-black px-0.5 py-1 text-center">—</td>
                <td className="border border-black px-0.5 py-1 text-center">
                  {r.employmentStatus}
                </td>
                <td className="border border-black px-0.5 py-1 text-center">—</td>
                <td className="border border-black px-0.5 py-1 text-center">—</td>
                {dailyCalendar.map((d) => (
                  <td
                    key={d.day}
                    className={`border border-black px-0.5 py-1 text-center font-bold ${dayBg(
                      d.holidayType
                    )}`}
                  >
                    {r.dailyStatuses[d.day] || ''}
                  </td>
                ))}
                <td className="border border-black px-0.5 py-1 text-center tabular-nums">
                  {r.counts.hadir || ''}
                </td>
                <td className="border border-black px-0.5 py-1 text-center tabular-nums">
                  {r.counts.izin || ''}
                </td>
                <td className="border border-black px-0.5 py-1 text-center tabular-nums">
                  {r.counts.sakit || ''}
                </td>
                <td className="border border-black px-0.5 py-1 text-center tabular-nums">
                  {r.counts.dinasLuar || ''}
                </td>
                <td className="border border-black px-0.5 py-1 text-center tabular-nums">
                  {r.counts.cuti || ''}
                </td>
                <td className="border border-black px-0.5 py-1 text-center tabular-nums">
                  {r.counts.alpa || ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Legend Bar */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-4 text-[10px] text-black">
        <div className="flex items-center gap-4">
          <span>
            <strong>Guru</strong> : Guru
          </span>
          <span>
            <strong>Ct</strong> : Cuti
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 border border-black bg-slate-100" />
            Libur akhir pekan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 border border-black bg-rose-100" />
            Libur nasional
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 border border-black bg-amber-100" />
            Libur semester
          </span>
        </div>
      </div>

      <div className="rapor-signature-block flex justify-end pt-5 text-xs">
        <div className="text-left min-w-[200px]">
          <p>{endMonthDate}</p>
          <p>Kepala</p>
          <p>{school.name}</p>
          <PrincipalSignatureArea school={school} heightClass="h-16" align="left" />
          <p className="font-bold">{school.principalName}</p>
          <p className="text-[11px]">NIP. {school.principalNip || '-'}</p>
        </div>
      </div>
    </article>
  );
}

export function LaporanTppPrintSheet({
  school,
  academicYear,
  semester,
  monthLabel,
  effectiveWorkDays,
  rows,
}: {
  school: PrintSchoolInfo;
  academicYear: string;
  semester: { name: string; reportDate: string };
  monthLabel: string;
  effectiveWorkDays: number;
  rows: TeacherTppSummaryRow[];
}) {
  return (
    <article className="bg-white text-slate-900 border border-slate-300 shadow-sm mx-auto max-w-[210mm] p-8 sm:p-10 print:border-0 print:shadow-none print:p-0">
      <KopSekolah
        school={school}
        documentTitle="LAPORAN DISIPLIN KERJA & TAMBAHAN PENGHASILAN PEGAWAI (TPP)"
        documentSubtitle={`Tahun Ajaran ${academicYear} · ${semester.name} · Periode ${monthLabel} · Basis Hari Efektif: ${effectiveWorkDays} Hari`}
        plainTitleWhenHidden
      />

      <p className="text-[11px] text-slate-700 my-3 leading-relaxed">
        Rekapitulasi otomatis tingkat kehadiran dan kedisiplinan jam masuk PTK (&le; 07:15 WIB) sebagai
        dasar perhitungan komponen disiplin Tambahan Penghasilan Pegawai (TPP).
      </p>

      <table className="rapor-table w-full border-collapse border border-slate-800 text-xs mb-5">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-800 py-2 px-1.5 text-center w-8">No</th>
            <th className="border border-slate-800 py-2 px-2 text-left">Nama PTK / NIP</th>
            <th className="border border-slate-800 py-2 px-1.5 text-center w-12">JP/Mg</th>
            <th className="border border-slate-800 py-2 px-1.5 text-center w-12">Tepat</th>
            <th className="border border-slate-800 py-2 px-1.5 text-center w-12">Telat</th>
            <th className="border border-slate-800 py-2 px-1.5 text-center w-12">S/I</th>
            <th className="border border-slate-800 py-2 px-1.5 text-center w-10">A</th>
            <th className="border border-slate-800 py-2 px-1.5 text-right w-16">Skor TPP</th>
            <th className="border border-slate-800 py-2 px-2 text-left w-36">Kategori Capaian</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, idx) => (
            <tr key={r.teacherId} className={idx === 0 ? 'first-data-row' : undefined}>
              <td className="border border-slate-800 py-1.5 px-1.5 text-center font-mono tabular-nums">
                {idx + 1}
              </td>
              <td className="border border-slate-800 py-1.5 px-2">
                <div className="font-semibold">{r.fullName}</div>
                <div className="text-[11px] font-mono text-slate-600">
                  {r.employmentStatus} · NIP {r.nip}
                </div>
              </td>
              <td className="border border-slate-800 py-1.5 px-1.5 text-center font-mono tabular-nums">
                {r.weeklyHours}
              </td>
              <td className="border border-slate-800 py-1.5 px-1.5 text-center font-mono tabular-nums">
                {r.tepatWaktu + r.dinasLuar}
              </td>
              <td className="border border-slate-800 py-1.5 px-1.5 text-center font-mono tabular-nums">
                {r.terlambat}
              </td>
              <td className="border border-slate-800 py-1.5 px-1.5 text-center font-mono tabular-nums">
                {r.sakit + r.izin}
              </td>
              <td className="border border-slate-800 py-1.5 px-1.5 text-center font-mono tabular-nums">
                {r.alpa}
              </td>
              <td className="border border-slate-800 py-1.5 px-1.5 text-right font-mono tabular-nums font-bold">
                {r.tppDisciplineScore.toFixed(1)}%
              </td>
              <td className="border border-slate-800 py-1.5 px-2 font-medium">{r.tppCategory}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="rapor-signature-block grid grid-cols-2 gap-8 pt-4 text-xs">
        <div className="text-center">
          <p>Mengetahui,</p>
          <p>Bendahara / Operator Sekolah</p>
          <div className="h-16" />
          <p className="font-semibold border-b border-slate-700 inline-block min-w-[160px]">
            ..............................
          </p>
        </div>
        <div className="text-center">
          <p>
            {school.regency}, {formatIndoDate(semester.reportDate)}
          </p>
          <p>Kepala Sekolah</p>
          <PrincipalSignatureArea school={school} heightClass="h-16" />
          <p className="font-semibold underline">{school.principalName}</p>
          <p className="font-mono text-[11px]">NIP {school.principalNip || '-'}</p>
        </div>
      </div>
    </article>
  );
}

export function DaftarPenerimaRaporSheet({
  school,
  academicYear,
  semester,
  cls,
  students,
  autoFillRecipient,
  zigzagSignature,
}: {
  school: PrintSchoolInfo;
  academicYear: string;
  semester: { name: string; reportDate: string };
  cls: PrintClassInfo;
  students: PrintStudentBiodata[];
  autoFillRecipient: boolean;
  zigzagSignature: boolean;
}) {
  const showKop = school.showLetterhead !== false;
  const metaLine = `Kelas ${cls.name} · Fase ${cls.fase} · Semester ${semester.name} · Tahun Pelajaran ${academicYear}`;

  return (
    <article className="print-portrait bg-white text-black border border-slate-300 shadow-sm mx-auto max-w-[210mm] p-8 sm:p-10 print:border-0 print:shadow-none print:p-0">
      {showKop ? (
        <>
          <KopSekolah school={school} />
          <div className="text-center mt-5 mb-5">
            <h2 className="text-base font-bold uppercase tracking-wide text-black">
              DAFTAR NAMA PENERIMA RAPOR
            </h2>
            <p className="text-[11px] text-slate-700 mt-0.5">{metaLine}</p>
          </div>
        </>
      ) : (
        <div className="text-center pb-3 mb-5 border-b border-black">
          <h2 className="text-base font-bold uppercase tracking-wide text-black">
            DAFTAR NAMA PENERIMA RAPOR
          </h2>
          <p className="text-xs font-bold text-black mt-0.5">{school.name}</p>
          <p className="text-[11px] text-slate-700 mt-0.5">{metaLine}</p>
        </div>
      )}

      <table className="rapor-table w-full border-collapse border border-slate-500 text-xs mb-6">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-500 py-2 px-2 text-center font-bold w-14">
              Nomor
            </th>
            <th className="border border-slate-500 py-2 px-3 text-left font-bold">
              Nama Siswa
            </th>
            <th className="border border-slate-500 py-2 px-3 text-left font-bold w-[26%]">
              Penerima Rapor
            </th>
            <th className="border border-slate-500 py-2 px-3 text-center font-bold w-[30%]">
              Tanda Tangan
            </th>
          </tr>
        </thead>
        <tbody>
          {students.length === 0 ? (
            <tr>
              <td
                colSpan={4}
                className="border border-slate-500 py-5 px-3 text-center text-slate-500"
              >
                Belum ada murid terdaftar pada kelas {cls.name}.
              </td>
            </tr>
          ) : (
            students.map((stu, idx) => {
              const rowNumber = idx + 1;
              const isEvenZigzag = zigzagSignature && rowNumber % 2 === 0;
              const recipientName = autoFillRecipient ? resolveRaporRecipientName(stu) : '';

              return (
                <tr key={stu.id} className={idx === 0 ? 'first-data-row' : undefined}>
                  <td className="border border-slate-500 py-2.5 px-2 text-center tabular-nums align-middle">
                    {rowNumber}
                  </td>
                  <td className="border border-slate-500 py-2.5 px-3 align-middle text-black">
                    {stu.fullName}
                  </td>
                  <td className="border border-slate-500 py-2.5 px-3 align-middle text-black">
                    {recipientName}
                  </td>
                  <td className="border border-slate-500 py-2.5 px-3 align-middle text-slate-700">
                    <div
                      className={`flex items-baseline gap-1.5 text-[11px] tabular-nums ${
                        isEvenZigzag ? 'pl-8 sm:pl-9' : 'pl-0'
                      }`}
                    >
                      <span className="shrink-0">{rowNumber}.</span>
                      <span className="flex-1 border-b border-dotted border-slate-500 translate-y-[-2px]" />
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      <div className="rapor-signature-block grid grid-cols-2 gap-10 pt-4 text-xs text-black">
        <div className="text-center">
          <p>Mengetahui,</p>
          <p>Kepala Sekolah</p>
          <PrincipalSignatureArea school={school} heightClass="h-16" />
          <p className="font-bold text-black">{school.principalName}</p>
          <p className="text-[11px] tabular-nums text-slate-700">
            {school.principalNip ? `NIP. ${school.principalNip}` : 'NIP. -'}
          </p>
        </div>
        <div className="text-center">
          <p>
            {school.regency}, {formatIndoDate(semester.reportDate)}
          </p>
          <p>Wali Kelas {cls.name}</p>
          <div className="h-16" />
          <p className="font-bold text-black">{cls.homeroomTeacherName || 'Wali Kelas'}</p>
          <p className="text-[11px] tabular-nums text-slate-700">
            {cls.homeroomTeacherNip ? `NIP. ${cls.homeroomTeacherNip}` : 'NIP. -'}
          </p>
        </div>
      </div>
    </article>
  );
}
