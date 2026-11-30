'use client';

import React from 'react';
import {
  KopSekolah,
  type PrintSchoolInfo,
} from '@/components/print/RaporDocumentSheets';
import {
  computeTranscriptAverage,
  formatIjazahNumberGrouped,
  formatScoreTwoDecimals,
  type IjazahServiceType,
  type TranscriptSubjectItem,
} from '@/lib/ijazah';
import { formatIndoDate } from '@/lib/utils';

export interface IjazahPrintStudent {
  id: number;
  nisn: string;
  nis: string;
  nik?: string | null;
  fullName: string;
  gender: string;
  birthPlace: string;
  birthDate: string;
  religion: string;
  address?: string | null;
  fatherName?: string | null;
  motherName?: string | null;
  guardianName?: string | null;
  photoUrl?: string | null;
}

export interface IjazahPrintRecord {
  id: number;
  className: string;
  nominationStatus: string;
  skKelulusanNumber?: string | null;
  graduationDate?: string | null;
  dntDate?: string | null;
  sptjmStatus?: string | null;
  sptjmDate?: string | null;
  ijazahNumber?: string | null;
  sklNumber?: string | null;
  sklDate?: string | null;
  transkripNumber?: string | null;
  transkripDate?: string | null;
  transkripScores: TranscriptSubjectItem[];
  finalAverage: number | null;
  isNonAccreditedInduk?: boolean;
  indukSchoolName?: string | null;
  indukSchoolNpsn?: string | null;
  indukPrincipalName?: string | null;
  indukPrincipalNip?: string | null;
  student: IjazahPrintStudent;
}

function sanitizePrincipalTitleForIjazah(): string {
  // Pedoman Bab II.F.2.f: Tidak diperkenankan mencantumkan "Plt." atau "Pelaksana Tugas"
  return 'Kepala Satuan Pendidikan';
}

function resolveSignerInfo(school: PrintSchoolInfo, record?: Partial<IjazahPrintRecord>) {
  if (record?.isNonAccreditedInduk) {
    const indukSchoolName = (record.indukSchoolName || '').trim();
    const indukSchoolNpsn = (record.indukSchoolNpsn || '').trim();
    const indukPrincipalName = (record.indukPrincipalName || '').trim();
    const rawIndukNip = (record.indukPrincipalNip || '').trim();

    if (!indukSchoolName || !indukSchoolNpsn || !indukPrincipalName) {
      return {
        useInduk: true,
        signerName: 'DATA INDUK BELUM LENGKAP',
        signerNip: '-',
        signerTitle: 'DATA INDUK BELUM LENGKAP',
      };
    }

    const signerNip = rawIndukNip && rawIndukNip !== '-' ? rawIndukNip : '-';
    return {
      useInduk: true,
      signerName: indukPrincipalName,
      signerNip,
      signerTitle: `Kepala ${indukSchoolName}`,
    };
  }

  const rawNip = (school.principalNip || '').trim();
  // Pedoman Bab II.F.2.d-e: ASN menulis NIP, non-ASN menulis "-"
  const signerNip = rawNip && rawNip !== '-' ? rawNip : '-';
  return {
    useInduk: false,
    signerName: school.principalName,
    signerNip,
    signerTitle: sanitizePrincipalTitleForIjazah(),
  };
}

function IjazahSignatureStampArea({
  school,
  showImageAssets = true,
}: {
  school: PrintSchoolInfo;
  showImageAssets?: boolean;
}) {
  const showSig =
    showImageAssets &&
    (school.showPrincipalSignature ?? true) &&
    Boolean(school.principalSignaturePath);
  const showStamp =
    showImageAssets &&
    (school.showSchoolStamp ?? true) &&
    Boolean(school.schoolStampPath);

  const sigBust = school.principalSignaturePath
    ? `&v=${encodeURIComponent(school.principalSignaturePath)}`
    : '';
  const stampBust = school.schoolStampPath
    ? `&v=${encodeURIComponent(school.schoolStampPath)}`
    : '';

  return (
    <div className="relative h-20 flex items-center justify-start pl-6 overflow-visible">
      {showStamp && (
        <img
          src={`/api/school/assets?type=stamp${stampBust}`}
          alt="Stempel Sekolah"
          referrerPolicy="no-referrer"
          className="pointer-events-none select-none absolute top-1/2 -translate-y-1/2 -left-3 w-28 h-28 print:w-[28mm] print:h-[28mm] object-contain opacity-85 mix-blend-multiply z-10"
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

function resolveParentName(student: IjazahPrintStudent): string {
  return (
    student.fatherName?.trim() ||
    student.motherName?.trim() ||
    student.guardianName?.trim() ||
    '-'
  );
}

function groupTranscriptSubjects(items: TranscriptSubjectItem[]) {
  const wajib = items.filter((i) => i.category === 'Wajib');
  const mulok = items.filter((i) => i.category === 'Muatan Lokal');
  const pilihan = items.filter((i) => i.category !== 'Wajib' && i.category !== 'Muatan Lokal');
  const groups: Array<{ title: string; items: TranscriptSubjectItem[] }> = [];
  if (wajib.length > 0) groups.push({ title: 'A. Mata Pelajaran Wajib', items: wajib });
  if (mulok.length > 0) groups.push({ title: 'B. Muatan Lokal', items: mulok });
  if (pilihan.length > 0) groups.push({ title: 'C. Mata Pelajaran Pilihan', items: pilihan });
  return groups;
}

// ============================================================================
// 1. SURAT KETERANGAN LULUS (SKL)
// ============================================================================

export function SklPrintSheet({
  school,
  academicYearName,
  record,
  pageBreak,
  showImageAssets = true,
}: {
  school: PrintSchoolInfo;
  academicYearName: string;
  record: IjazahPrintRecord;
  pageBreak?: boolean;
  showImageAssets?: boolean;
}) {
  const signer = resolveSignerInfo(school, record);
  const avg = computeTranscriptAverage(record.transkripScores) ?? record.finalAverage;
  const issueDate = record.sklDate || record.graduationDate || new Date().toISOString().slice(0, 10);
  const docNumber = record.sklNumber?.trim() || '421.2/     /SKL/2026';
  const hasCompleteInduk = Boolean(
    record.isNonAccreditedInduk &&
      record.indukSchoolName?.trim() &&
      record.indukSchoolNpsn?.trim() &&
      record.indukPrincipalName?.trim()
  );

  return (
    <article
      className={`print-portrait bg-white text-black border border-slate-300 shadow-sm mx-auto max-w-[210mm] min-h-[275mm] p-8 sm:p-10 print:border-0 print:shadow-none print:p-6 ${
        pageBreak ? 'rapor-page-break' : ''
      }`}
    >
      <KopSekolah
        school={school}
        documentTitle="SURAT KETERANGAN LULUS"
        documentSubtitle={`Nomor: ${docNumber}`}
        plainTitleWhenHidden
      />

      <div className="text-[12px] leading-relaxed text-black space-y-4 mt-2">
        <p className="text-justify">
          {hasCompleteInduk ? (
            <>
              Yang bertanda tangan di bawah ini, <strong>{signer.signerName}</strong>, Kepala{' '}
              <strong>{record.indukSchoolName}</strong> (NPSN:{' '}
              <span className="font-mono tabular-nums">{record.indukSchoolNpsn}</span>), menerangkan
              bahwa peserta didik dari <strong>{school.name}</strong> (NPSN:{' '}
              <span className="font-mono tabular-nums">{school.npsn}</span>), {school.regency},{' '}
              {school.province}:
            </>
          ) : (
            <>
              Yang bertanda tangan di bawah ini, {signer.signerTitle} <strong>{school.name}</strong>{' '}
              (NPSN: <span className="font-mono tabular-nums">{school.npsn}</span>), {school.regency},{' '}
              {school.province}, menerangkan bahwa:
            </>
          )}
        </p>

        <table className="w-full text-[12px] border-collapse ml-2">
          <tbody>
            {[
              ['Nama Lengkap', record.student.fullName.toUpperCase()],
              [
                'Tempat, Tanggal Lahir',
                `${record.student.birthPlace}, ${formatIndoDate(record.student.birthDate)}`,
              ],
              ['NIS / NISN', `${record.student.nis} / ${record.student.nisn}`],
              ['Nama Orang Tua / Wali', resolveParentName(record.student)],
              ['Satuan Pendidikan Asal', `${school.name} (NPSN ${school.npsn})`],
              ...(record.ijazahNumber
                ? [['Nomor Ijazah Nasional', formatIjazahNumberGrouped(record.ijazahNumber)]]
                : []),
            ].map(([label, val]) => (
              <tr key={label}>
                <td className="py-1 w-[195px] align-top">{label}</td>
                <td className="py-1 w-4 align-top">:</td>
                <td className="py-1 font-semibold font-sans">{val}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="text-justify">
          Berdasarkan hasil rapat Dewan Guru dan Surat Keputusan Kepala Satuan Pendidikan Nomor{' '}
          <span className="font-semibold">
            {record.skKelulusanNumber?.trim() || '421.2/     /SK-LULUS'}
          </span>{' '}
          tanggal{' '}
          <span className="font-semibold">
            {formatIndoDate(record.graduationDate || issueDate)}
          </span>
          , peserta didik tersebut di atas dinyatakan:
        </p>

        <div className="border-2 border-black py-2 px-6 text-center mx-auto max-w-[260px]">
          <p className="text-base font-bold tracking-[0.2em] text-black">L U L U S</p>
        </div>

        <p className="text-justify">
          dari {school.jenjang || 'satuan pendidikan'} pada Tahun Ajaran {academicYearName} dengan
          daftar nilai capaian pembelajaran sebagai berikut:
        </p>

        <table className="w-full border-collapse text-[11px] text-black">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-black px-2 py-1.5 w-10 text-center">No</th>
              <th className="border border-black px-2.5 py-1.5 text-left">Mata Pelajaran</th>
              <th className="border border-black px-2.5 py-1.5 w-28 text-center">Nilai Akhir</th>
            </tr>
          </thead>
          <tbody>
            {record.transkripScores.length === 0 ? (
              <tr>
                <td colSpan={3} className="border border-black px-3 py-3 text-center text-slate-600">
                  Data nilai mata pelajaran belum diisi pada Transkrip Nilai.
                </td>
              </tr>
            ) : (
              record.transkripScores.map((item, idx) => (
                <tr key={`${item.code}-${idx}`}>
                  <td className="border border-black px-2 py-1 text-center tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border border-black px-2.5 py-1">{item.name}</td>
                  <td className="border border-black px-2.5 py-1 text-center font-mono tabular-nums font-medium">
                    {formatScoreTwoDecimals(item.finalScore)}
                  </td>
                </tr>
              ))
            )}
            <tr className="bg-slate-50 font-bold">
              <td colSpan={2} className="border border-black px-2.5 py-1.5 text-right">
                Rata-Rata Nilai Akhir
              </td>
              <td className="border border-black px-2.5 py-1.5 text-center font-mono tabular-nums">
                {formatScoreTwoDecimals(avg)}
              </td>
            </tr>
          </tbody>
        </table>

        <p className="text-[11px] text-justify text-slate-800">
          Surat Keterangan Lulus ini bersifat sementara sampai diterbitkannya Ijazah dan Transkrip
          Nilai resmi. Apabila di kemudian hari terdapat kekeliruan, akan diadakan perbaikan
          sebagaimana mestinya.
        </p>

        <div className="rapor-signature-block pt-4 flex items-end justify-between gap-6">
          <div className="pl-6">
            {record.student.photoUrl ? (
              <div className="w-[28mm] h-[38mm] border border-black overflow-hidden">
                <img
                  src={record.student.photoUrl}
                  alt={`Pas Foto ${record.student.fullName}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="w-[28mm] h-[38mm] border border-black flex items-center justify-center text-[10px] text-center text-slate-600 px-2">
                Pas Foto
                <br />
                3 x 4 cm
              </div>
            )}
          </div>

          <div className="w-[260px] text-[12px]">
            <p>
              {school.regency}, {formatIndoDate(issueDate)}
            </p>
            <p>{signer.signerTitle},</p>
            <IjazahSignatureStampArea
              school={school}
              showImageAssets={showImageAssets && !signer.useInduk}
            />
            <p className="font-bold underline">{signer.signerName}</p>
            <p className="tabular-nums text-[11px]">NIP. {signer.signerNip}</p>
          </div>
        </div>
      </div>
    </article>
  );
}

// ============================================================================
// 2. TRANSKRIP NILAI (A4 / F4, KETELITIAN 2 DESIMAL SKALA 0-100)
// ============================================================================

export function TranskripNilaiPrintSheet({
  school,
  academicYearName,
  record,
  paperSize = 'A4',
  pageBreak,
  showImageAssets = true,
}: {
  school: PrintSchoolInfo;
  academicYearName: string;
  record: IjazahPrintRecord;
  paperSize?: 'A4' | 'F4';
  pageBreak?: boolean;
  showImageAssets?: boolean;
}) {
  const signer = resolveSignerInfo(school, record);
  const avg = computeTranscriptAverage(record.transkripScores) ?? record.finalAverage;
  const issueDate =
    record.transkripDate || record.graduationDate || new Date().toISOString().slice(0, 10);
  const groups = groupTranscriptSubjects(record.transkripScores);

  return (
    <article
      data-footer-left={`${school.name} · Transkrip Nilai (${paperSize})`}
      data-footer-right={`${record.student.fullName} (${record.student.nisn})`}
      className={`print-portrait bg-white text-black border border-slate-300 shadow-sm mx-auto max-w-[210mm] ${
        paperSize === 'F4' ? 'min-h-[310mm]' : 'min-h-[275mm]'
      } p-8 sm:p-10 print:border-0 print:shadow-none print:p-6 ${
        pageBreak ? 'rapor-page-break' : ''
      }`}
    >
      <KopSekolah
        school={school}
        documentTitle="TRANSKRIP NILAI"
        documentSubtitle={
          record.transkripNumber?.trim()
            ? `Nomor: ${record.transkripNumber.trim()}`
            : `Tahun Ajaran ${academicYearName}`
        }
        plainTitleWhenHidden
      />

      <div className="text-[11.5px] text-black space-y-4 mt-2">
        <table className="w-full border-collapse">
          <tbody>
            {[
              ['Satuan Pendidikan', `${school.name}${record.isNonAccreditedInduk && record.indukSchoolName ? ` (Menginduk: ${record.indukSchoolName})` : ''}`],
              ['NPSN', school.npsn],
              ['Nama Peserta Didik', record.student.fullName.toUpperCase()],
              [
                'Tempat, Tanggal Lahir',
                `${record.student.birthPlace}, ${formatIndoDate(record.student.birthDate)}`,
              ],
              ['Nomor Induk Siswa Nasional (NISN)', record.student.nisn],
              ['Nomor Induk Siswa (NIS)', record.student.nis],
              [
                'Nomor Ijazah Nasional',
                record.ijazahNumber
                  ? formatIjazahNumberGrouped(record.ijazahNumber)
                  : '(Menunggu Penetapan Nomor Ijazah 15 Digit)',
              ],
              ['Tanggal Kelulusan', formatIndoDate(record.graduationDate || issueDate)],
            ].map(([label, val]) => (
              <tr key={label}>
                <td className="py-0.5 w-[210px] align-top">{label}</td>
                <td className="py-0.5 w-4 align-top">:</td>
                <td className="py-0.5 font-semibold">{val}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <table className="rapor-table w-full border-collapse text-[11px] text-black">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-black px-2 py-2 w-10 text-center">No</th>
              <th className="border border-black px-3 py-2 text-left">Mata Pelajaran</th>
              <th className="border border-black px-3 py-2 w-32 text-center">
                Nilai (0–100)
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.length === 0 ? (
              <tr>
                <td colSpan={3} className="border border-black px-3 py-4 text-center text-slate-600">
                  Belum ada data mata pelajaran pada Transkrip Nilai.
                </td>
              </tr>
            ) : (
              groups.map((grp) => (
                <React.Fragment key={grp.title}>
                  <tr>
                    <td
                      colSpan={3}
                      className="border border-black bg-slate-50 px-3 py-1.5 font-bold"
                    >
                      {grp.title}
                    </td>
                  </tr>
                  {grp.items.map((item, idx) => (
                    <tr key={`${grp.title}-${item.code}-${idx}`} className={idx === 0 ? 'first-data-row' : ''}>
                      <td className="border border-black px-2 py-1.5 text-center tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-black px-3 py-1.5">{item.name}</td>
                      <td className="border border-black px-3 py-1.5 text-center font-mono tabular-nums font-medium">
                        {formatScoreTwoDecimals(item.finalScore)}
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              ))
            )}
            <tr className="bg-slate-100 font-bold">
              <td colSpan={2} className="border border-black px-3 py-2 text-right">
                Rata-Rata Nilai Transkrip
              </td>
              <td className="border border-black px-3 py-2 text-center font-mono tabular-nums">
                {formatScoreTwoDecimals(avg)}
              </td>
            </tr>
          </tbody>
        </table>

        <p className="text-[10.5px] text-slate-700">
          Catatan: Nilai disajikan dalam rentang 0–100 dengan ketelitian 2 (dua) angka di belakang
          koma sesuai Pedoman Pengelolaan Ijazah Kemendikdasmen Tahun 2025 (Kertas {paperSize} &ge;
          80 gsm).
        </p>

        <div className="rapor-signature-block pt-4 flex justify-end">
          <div className="w-[260px] text-[11.5px]">
            <p>
              {school.regency}, {formatIndoDate(issueDate)}
            </p>
            <p>{signer.signerTitle},</p>
            <IjazahSignatureStampArea
              school={school}
              showImageAssets={showImageAssets && !signer.useInduk}
            />
            <p className="font-bold underline">{signer.signerName}</p>
            <p className="tabular-nums text-[11px]">NIP. {signer.signerNip}</p>
          </div>
        </div>
      </div>
    </article>
  );
}

// ============================================================================
// 3. SPTJM KEPALA SATUAN PENDIDIKAN (DNS / DNT)
// ============================================================================

export function SptjmIjazahPrintSheet({
  school,
  academicYearName,
  skKelulusanNumber,
  graduationDate,
  dntDate,
  candidateCount,
  indukInfo,
}: {
  school: PrintSchoolInfo & { accreditation?: string; status?: string };
  academicYearName: string;
  skKelulusanNumber: string;
  graduationDate: string;
  dntDate: string;
  candidateCount: number;
  indukInfo?: {
    isNonAccreditedInduk: boolean;
    indukSchoolName?: string;
    indukSchoolNpsn?: string;
    indukPrincipalName?: string;
    indukPrincipalNip?: string;
  };
}) {
  const signer = resolveSignerInfo(school, indukInfo);

  return (
    <article className="print-portrait bg-white text-black border border-slate-300 shadow-sm mx-auto max-w-[210mm] min-h-[275mm] p-8 sm:p-10 print:border-0 print:shadow-none print:p-6">
      <KopSekolah
        school={school}
        documentTitle="SURAT PERTANGGUNGJAWABAN MUTLAK (SPTJM)"
        documentSubtitle={`PENETAPAN DAFTAR NOMINASI TETAP (DNT) CALON PENERIMA IJAZAH TAHUN AJARAN ${academicYearName}`}
        plainTitleWhenHidden
      />

      <div className="text-[12px] leading-relaxed text-black space-y-4 mt-3">
        <p>Saya yang bertanda tangan di bawah ini:</p>

        <table className="w-full border-collapse ml-3">
          <tbody>
            {[
              ['Nama Lengkap', signer.signerName],
              ['NIP', signer.signerNip],
              ['Jabatan', signer.signerTitle],
              ['Satuan Pendidikan', school.name],
              ['NPSN', school.npsn],
              ['Status Akreditasi', school.accreditation || 'Terakreditasi'],
              ['Alamat Sekolah', `${school.address}, ${school.district}, ${school.regency}, ${school.province}`],
            ].map(([label, val]) => (
              <tr key={label}>
                <td className="py-1 w-[170px] align-top">{label}</td>
                <td className="py-1 w-4 align-top">:</td>
                <td className="py-1 font-semibold">{val}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="text-justify">
          Dengan ini menyatakan bertanggung jawab secara penuh dan mutlak atas kebenaran dan
          keabsahan data calon penerima Ijazah pada Daftar Nominasi Tetap (DNT) Tahun Ajaran{' '}
          <strong>{academicYearName}</strong> sebanyak{' '}
          <strong className="tabular-nums">{candidateCount}</strong> peserta didik berdasarkan
          Surat Keputusan Penetapan Kelulusan Nomor{' '}
          <strong>{skKelulusanNumber || '421.2/     /SK-LULUS'}</strong> tanggal{' '}
          <strong>{formatIndoDate(graduationDate)}</strong> (DNT tanggal{' '}
          <strong>{formatIndoDate(dntDate)}</strong>).
        </p>

        <ol className="list-decimal pl-6 space-y-1.5 text-justify">
          <li>
            Seluruh data identitas peserta didik (NIK, NISN, Nama Lengkap, Tempat dan Tanggal Lahir,
            serta Nama Orang Tua/Wali) telah diverifikasi sesuai dokumen kependudukan dan Dapodik
            tanpa residu.
          </li>
          <li>
            Seluruh peserta didik pada daftar nominasi tersebut telah memenuhi syarat kelulusan
            sesuai ketentuan Peraturan Menteri Pendidikan, Kebudayaan, Riset, dan Teknologi Nomor 58
            Tahun 2024 tentang Ijazah Jenjang Pendidikan Dasar dan Pendidikan Menengah.
          </li>
          <li>
            Pengelolaan dan penyerahan Ijazah dilaksanakan tanpa memungut biaya apa pun kepada
            peserta didik maupun orang tua/wali.
          </li>
          <li>
            Apabila di kemudian hari ditemukan ketidaksesuaian data yang mengakibatkan kerugian
            negara atau kesalahan administratif, saya bersedia mempertanggungjawabkannya sesuai
            ketentuan peraturan perundang-undangan.
          </li>
        </ol>

        <p className="text-justify">
          Demikian Surat Pertanggungjawaban Mutlak ini dibuat dengan sebenarnya untuk digunakan
          sebagaimana mestinya dalam proses penetapan DNT dan penerbitan Ijazah.
        </p>

        <div className="rapor-signature-block pt-6 flex justify-end">
          <div className="w-[270px] text-[12px]">
            <p>
              {school.regency}, {formatIndoDate(dntDate || graduationDate)}
            </p>
            <p>Yang Membuat Pernyataan,</p>
            <p>{signer.signerTitle},</p>
            <div className="relative h-24 flex items-center gap-3 my-1">
              <div className="border border-dashed border-slate-500 px-2.5 py-2 text-[10px] text-center text-slate-600 leading-tight shrink-0">
                Meterai
                <br />
                Rp10.000
              </div>
              <div className="flex-1">
                <IjazahSignatureStampArea school={school} showImageAssets={!signer.useInduk} />
              </div>
            </div>
            <p className="font-bold underline">{signer.signerName}</p>
            <p className="tabular-nums text-[11px]">NIP. {signer.signerNip}</p>
          </div>
        </div>
      </div>
    </article>
  );
}

// ============================================================================
// 4. SURAT PERNYATAAN TANGGUNG JAWAB MUTLAK PEMOHON & SURAT PERNYATAAN SAKSI
// (LAMPIRAN BAB IV.D.1 & IV.D.2 PEDOMAN 2025)
// ============================================================================

export function SuratPernyataanPedomanSheet({
  mode,
  school,
  applicantName,
  applicantNik,
  applicantBirth,
  applicantAddress,
  applicantPhone,
  applicantRegency,
  applicantProvince,
  applicantCountry,
  graduationYear,
  ijazahNumber,
  serviceType,
  reason,
  witnessName,
  witnessNik,
  witnessBirth,
  witnessAddress,
  witnessPhone,
  witnessSchoolAndYear,
  issueDate,
}: {
  mode: 'sptjm_pemohon' | 'saksi';
  school: PrintSchoolInfo;
  applicantName: string;
  applicantNik?: string;
  applicantBirth: string;
  applicantAddress: string;
  applicantPhone: string;
  applicantRegency?: string;
  applicantProvince?: string;
  applicantCountry?: string;
  graduationYear: string;
  ijazahNumber: string;
  serviceType: IjazahServiceType;
  reason: string;
  witnessName?: string;
  witnessNik?: string;
  witnessBirth?: string;
  witnessAddress?: string;
  witnessPhone?: string;
  witnessSchoolAndYear?: string;
  issueDate: string;
}) {
  const isSaksi = mode === 'saksi';
  const title = isSaksi
    ? 'SURAT PERNYATAAN SAKSI'
    : 'SURAT PERNYATAAN TANGGUNG JAWAB MUTLAK';

  const serviceLabel =
    serviceType === 'PERBAIKAN'
      ? 'Perbaikan Kesalahan Penulisan Ijazah'
      : serviceType === 'PENERBITAN_ULANG'
      ? 'Penerbitan Ulang Ijazah'
      : serviceType === 'RALAT_PRA_2024'
      ? 'Surat Keterangan Kesalahan Penulisan Ijazah'
      : 'Surat Keterangan Pengganti Ijazah';

  return (
    <article className="print-portrait bg-white text-black border border-slate-300 shadow-sm mx-auto max-w-[210mm] min-h-[275mm] p-10 print:border-0 print:shadow-none print:p-8">
      <div className="text-center mb-6">
        <h2 className="text-base font-bold uppercase tracking-wide underline text-black">
          {title}
        </h2>
      </div>

      <div className="text-[12px] leading-relaxed text-black space-y-4">
        <p>Saya yang bertanda tangan di bawah ini:</p>

        <table className="w-full border-collapse ml-3">
          <tbody>
            {(isSaksi
              ? [
                  ['Nama Lengkap', witnessName || '................................................'],
                  ['NIK', witnessNik || '................................................'],
                  ['Tempat, Tanggal Lahir', witnessBirth || '................................................'],
                  ['Alamat', witnessAddress || '................................................'],
                  ['Nomor HP/Telepon', witnessPhone || '................................................'],
                  [
                    'Lulus dari',
                    witnessSchoolAndYear || `${school.name} (Tahun Lulus ${graduationYear || '........'})`,
                  ],
                ]
              : [
                  ['Nama Lengkap', applicantName || '................................................'],
                  ['NIK', applicantNik || '................................................'],
                  ['Tempat, Tanggal Lahir', applicantBirth || '................................................'],
                  ['Alamat', applicantAddress || '................................................'],
                  ['Nomor HP/Telepon', applicantPhone || '................................................'],
                ]
            ).map(([label, val]) => (
              <tr key={label}>
                <td className="py-1 w-[175px] align-top">{label}</td>
                <td className="py-1 w-4 align-top">:</td>
                <td className="py-1 font-medium">{val}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {isSaksi ? (
          <>
            <p className="text-justify">
              Dengan ini menyatakan bersedia menjadi saksi sebagai{' '}
              <strong>teman lulus satu angkatan</strong> dan menyatakan dengan sesungguhnya bahwa:
            </p>
            <table className="w-full border-collapse ml-3">
              <tbody>
                {[
                  ['Nama Pemohon', applicantName || '................................................'],
                  ['NIK Pemohon', applicantNik || '................................................'],
                  ['Tempat, Tanggal Lahir', applicantBirth || '................................................'],
                  ['Alamat', applicantAddress || '................................................'],
                  ['Nama Satuan Pendidikan', school.name],
                  ['Alamat Satuan Pendidikan', `${school.address}, ${school.regency}, ${school.province}`],
                  ['Tahun Lulus', graduationYear || '........'],
                  ['Nomor Ijazah', ijazahNumber || '................................................'],
                ].map(([label, val]) => (
                  <tr key={label}>
                    <td className="py-1 w-[175px] align-top">{label}</td>
                    <td className="py-1 w-4 align-top">:</td>
                    <td className="py-1 font-medium">{val}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-justify">
              Adalah benar teman lulus satu angkatan saya yang telah menyelesaikan pendidikan dan
              lulus dari <strong>{school.name}</strong> pada tahun lulus{' '}
              <strong>{graduationYear}</strong>. Keterangan pengajuan: {reason || serviceLabel}.
            </p>
          </>
        ) : (
          <>
            <p className="text-justify">
              Adalah pemilik sah Ijazah / pemohon layanan{' '}
              <strong>{serviceLabel}</strong> dari satuan pendidikan:
            </p>
            <table className="w-full border-collapse ml-3">
              <tbody>
                {[
                  ['Nama Satuan Pendidikan', school.name],
                  ['Alamat Satuan Pendidikan', `${school.address}, ${school.regency}, ${school.province}`],
                  ['Kabupaten/Kota', applicantRegency?.trim() || school.regency || '-'],
                  ['Provinsi', applicantProvince?.trim() || school.province || '-'],
                  ['Negara', applicantCountry?.trim() || 'Indonesia'],
                  ['Tahun Lulus', graduationYear || '........'],
                  ['Nomor Ijazah', ijazahNumber || '................................................'],
                  ['Keterangan / Alasan', reason || serviceLabel],
                ].map(([label, val]) => (
                  <tr key={label}>
                    <td className="py-1 w-[175px] align-top">{label}</td>
                    <td className="py-1 w-4 align-top">:</td>
                    <td className="py-1 font-medium">{val}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-justify">
              Dengan ini menyatakan bahwa seluruh data dan dokumen persyaratan yang saya sampaikan
              dalam pengajuan layanan ini adalah benar dan dapat dipertanggungjawabkan secara
              hukum. Apabila di kemudian hari ditemukan data atau dokumen yang tidak benar, saya
              bersedia menerima sanksi hukum sesuai peraturan perundang-undangan yang berlaku dan
              pembatalan dokumen yang diterbitkan.
            </p>
          </>
        )}

        <p className="text-justify">
          Demikian surat pernyataan ini saya buat dalam keadaan sadar, tanpa paksaan dari pihak mana
          pun, dan untuk dipergunakan sebagaimana mestinya.
        </p>

        <div className="rapor-signature-block pt-8 flex justify-end">
          <div className="w-[240px] text-[12px]">
            <p>
              {school.regency}, {formatIndoDate(issueDate)}
            </p>
            <p>Yang Membuat Pernyataan,</p>
            <div className="h-20 flex items-center">
              <div className="border border-dashed border-slate-500 px-3 py-2 text-[10px] text-center text-slate-600 leading-tight">
                Meterai
                <br />
                Rp10.000
              </div>
            </div>
            <p className="font-bold underline">
              {isSaksi
                ? witnessName || '................................'
                : applicantName || '................................'}
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}

// ============================================================================
// 5. BERITA ACARA PEMUSNAHAN IJAZAH (LAMPIRAN BAB IV.D.3/4 PEDOMAN 2025)
// ============================================================================

export function BeritaAcaraPemusnahanSheet({
  school,
  recordNumber,
  destructionDate,
  ownerName,
  ownerBirth,
  ownerParentName,
  ownerNis,
  ownerNisn,
  ijazahNumber,
  graduationYear,
  academicYearName,
  reason,
  witness1Name,
  witness2Name,
}: {
  school: PrintSchoolInfo;
  recordNumber: string;
  destructionDate: string;
  ownerName: string;
  ownerBirth?: string;
  ownerParentName?: string;
  ownerNis?: string;
  ownerNisn: string;
  ijazahNumber: string;
  graduationYear: string;
  academicYearName?: string;
  reason: string;
  witness1Name: string;
  witness2Name: string;
}) {
  const signer = resolveSignerInfo(school);

  return (
    <article className="print-portrait bg-white text-black border border-slate-300 shadow-sm mx-auto max-w-[210mm] min-h-[275mm] p-8 sm:p-10 print:border-0 print:shadow-none print:p-6">
      <KopSekolah
        school={school}
        documentTitle="BERITA ACARA PEMUSNAHAN IJAZAH"
        documentSubtitle={`Nomor: ${recordNumber || '421.2/     /BA-PEMUSNAHAN/2026'}`}
        plainTitleWhenHidden
      />

      <div className="text-[12px] leading-relaxed text-black space-y-4 mt-3">
        <p className="text-justify">
          Pada hari ini, tanggal <strong>{formatIndoDate(destructionDate)}</strong>, bertempat di{' '}
          <strong>{school.name}</strong>, {school.regency}, {school.province}, kami yang bertanda
          tangan di bawah ini telah melaksanakan pemusnahan fisik Ijazah dengan rincian sebagai
          berikut:
        </p>

        <table className="w-full border-collapse text-[11px] text-black">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-black px-2 py-1.5 w-8 text-center">No</th>
              <th className="border border-black px-2.5 py-1.5 text-left">Identitas Pemilik Ijazah</th>
              <th className="border border-black px-2.5 py-1.5 text-left">Nomor Ijazah</th>
              <th className="border border-black px-2 py-1.5 w-28 text-center">Tahun Ajaran / Lulus</th>
              <th className="border border-black px-2.5 py-1.5 text-left">Alasan Pemusnahan</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black px-2 py-2 text-center tabular-nums align-top">1</td>
              <td className="border border-black px-2.5 py-2 align-top space-y-0.5">
                <p className="font-semibold">{ownerName || '-'}</p>
                <p className="text-[10.5px] text-slate-700">
                  Tempat, Tanggal Lahir: {ownerBirth?.trim() || '-'}
                </p>
                <p className="text-[10.5px] text-slate-700">
                  Nama Orang Tua/Wali: {ownerParentName?.trim() || '-'}
                </p>
                <p className="text-[10.5px] font-mono tabular-nums text-slate-700">
                  Nomor Induk Siswa (NIS): {ownerNis?.trim() || '-'} · NISN: {ownerNisn || '-'}
                </p>
              </td>
              <td className="border border-black px-2.5 py-2 font-mono tabular-nums align-top">
                {ijazahNumber || '-'}
              </td>
              <td className="border border-black px-2 py-2 text-center tabular-nums align-top">
                <span className="block font-medium">{academicYearName?.trim() || '-'}</span>
                <span className="block text-[10px] text-slate-600">Lulus {graduationYear || '-'}</span>
              </td>
              <td className="border border-black px-2.5 py-2 align-top">
                {reason || 'Kesalahan penulisan / penerbitan ulang sesuai ketentuan'}
              </td>
            </tr>
          </tbody>
        </table>

        <p className="text-justify">
          Pemusnahan Ijazah dilakukan dengan cara memotong/membakar/menghancurkan fisik dokumen
          sehingga tidak dapat digunakan kembali oleh pihak mana pun. Berita Acara ini dibuat
          sebagai bukti administratif yang sah sesuai Pedoman Pengelolaan Ijazah Kemendikdasmen
          Tahun 2025.
        </p>

        <div className="rapor-signature-block pt-6 grid grid-cols-2 gap-x-10 gap-y-10 text-[12px]">
          <div>
            <p>Pemilik Ijazah / Pemohon,</p>
            <div className="h-20" />
            <p className="font-bold underline">{ownerName || '................................'}</p>
          </div>

          <div>
            <p>
              {school.regency}, {formatIndoDate(destructionDate)}
            </p>
            <p>{signer.signerTitle},</p>
            <IjazahSignatureStampArea school={school} />
            <p className="font-bold underline">{signer.signerName}</p>
            <p className="tabular-nums text-[11px]">NIP. {signer.signerNip}</p>
          </div>

          <div>
            <p>Saksi I,</p>
            <div className="h-16" />
            <p className="font-bold underline">{witness1Name || '................................'}</p>
          </div>

          <div>
            <p>Saksi II,</p>
            <div className="h-16" />
            <p className="font-bold underline">{witness2Name || '................................'}</p>
          </div>
        </div>
      </div>
    </article>
  );
}
