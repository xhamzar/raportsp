import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import { getDb } from '@/lib/server/db';
import {
  academicYears,
  classes,
  classStudents,
  graduationRecords,
  ijazahServiceRequests,
  schoolCalendars,
  schools,
  semesters,
  students,
  subjects,
  summativeScores,
  teachers,
} from '@/lib/server/db/schema';
import {
  canTeacherAccessScope,
  hasUserPermission,
  logAudit,
  type AuthenticatedUser,
} from '@/lib/server/auth/session';
import {
  calculateDntDeadline,
  calculateEarliestFormatDownloadDate,
  calculateOfficialGraduationDate,
  computeTranscriptAverage,
  evaluateStudentDnsEligibility,
  getDefaultFinalGradeLevel,
  inferSatpenCodeFromJenjang,
  normalizeIjazahNumberInput,
  parseAndValidateIjazahNumber,
  parseGraduationYearFromAcademicYear,
  roundHalfUpTwoDecimals,
  SERVICE_TYPE_META,
  SPTJM_STATUS_META,
  type IjazahNominationStatus,
  type IjazahServiceStatus,
  type IjazahServiceType,
  type SptjmStatus,
  type TranscriptSubjectItem,
} from '@/lib/ijazah';

function expandHolidayDates(
  rows: Array<{ startDate: string; endDate: string; isHoliday: boolean }>
): Set<string> {
  const holidays = new Set<string>();
  for (const row of rows) {
    if (!row.isHoliday) continue;
    const startMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(row.startDate || '');
    const endMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(row.endDate || row.startDate || '');
    if (!startMatch || !endMatch) continue;
    const cursor = new Date(
      Date.UTC(Number(startMatch[1]), Number(startMatch[2]) - 1, Number(startMatch[3]))
    );
    const end = new Date(
      Date.UTC(Number(endMatch[1]), Number(endMatch[2]) - 1, Number(endMatch[3]))
    );
    let guard = 0;
    while (cursor <= end && guard < 120) {
      const y = cursor.getUTCFullYear();
      const m = String(cursor.getUTCMonth() + 1).padStart(2, '0');
      const d = String(cursor.getUTCDate()).padStart(2, '0');
      holidays.add(`${y}-${m}-${d}`);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      guard += 1;
    }
  }
  return holidays;
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function buildDefaultTranscriptScoresForStudents(params: {
  studentIds: number[];
  gradeLevel: number;
  semesterIds: number[];
}): Promise<Map<number, TranscriptSubjectItem[]>> {
  const result = new Map<number, TranscriptSubjectItem[]>();
  if (params.studentIds.length === 0) return result;

  const db = getDb();
  const gradeSubjects = await db
    .select()
    .from(subjects)
    .where(eq(subjects.gradeLevel, params.gradeLevel))
    .orderBy(asc(subjects.sortOrder), asc(subjects.name));

  const sumRows =
    params.semesterIds.length > 0
      ? await db
          .select({
            studentId: summativeScores.studentId,
            subjectId: summativeScores.subjectId,
            finalScore: summativeScores.finalScore,
          })
          .from(summativeScores)
          .where(
            and(
              inArray(summativeScores.studentId, params.studentIds),
              inArray(summativeScores.semesterId, params.semesterIds)
            )
          )
      : [];

  const scoreMap = new Map<string, number[]>();
  for (const row of sumRows) {
    if (typeof row.finalScore === 'number' && Number.isFinite(row.finalScore)) {
      const key = `${row.studentId}:${row.subjectId}`;
      const list = scoreMap.get(key) || [];
      list.push(row.finalScore);
      scoreMap.set(key, list);
    }
  }

  for (const sid of params.studentIds) {
    const items: TranscriptSubjectItem[] = gradeSubjects.map((sub) => {
      const vals = scoreMap.get(`${sid}:${sub.id}`) || [];
      const avg =
        vals.length > 0
          ? roundHalfUpTwoDecimals(vals.reduce((a, b) => a + b, 0) / vals.length)
          : null;
      return {
        subjectId: sub.id,
        code: sub.code,
        name: sub.name,
        category: sub.category,
        finalScore: avg,
      };
    });
    result.set(sid, items);
  }

  return result;
}

export async function getIjazahWorkspaceData(
  user: AuthenticatedUser,
  options?: { classId?: number }
) {
  const db = getDb();
  const [school] = await db.select().from(schools).limit(1);
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);
  const [activeSemester] = await db
    .select()
    .from(semesters)
    .where(eq(semesters.isActive, true))
    .limit(1);

  if (!school || !activeYear || !activeSemester) {
    throw new Error('Data profil sekolah, tahun ajaran, atau semester aktif belum tersedia.');
  }

  const [allClasses, yearSemesters] = await Promise.all([
    db
      .select({
        id: classes.id,
        name: classes.name,
        gradeLevel: classes.gradeLevel,
        fase: classes.fase,
        homeroomTeacherId: classes.homeroomTeacherId,
        homeroomTeacherName: teachers.fullName,
        homeroomTeacherNip: teachers.nip,
      })
      .from(classes)
      .leftJoin(teachers, eq(classes.homeroomTeacherId, teachers.id))
      .orderBy(asc(classes.gradeLevel), asc(classes.name)),
    db
      .select()
      .from(semesters)
      .where(eq(semesters.academicYearId, activeYear.id)),
  ]);

  const semIds = yearSemesters.map((s) => s.id);
  const holidayRows =
    semIds.length > 0
      ? await db
          .select({
            startDate: schoolCalendars.startDate,
            endDate: schoolCalendars.endDate,
            isHoliday: schoolCalendars.isHoliday,
          })
          .from(schoolCalendars)
          .where(inArray(schoolCalendars.semesterId, semIds))
      : [];

  const holidayDates = expandHolidayDates(holidayRows);
  const graduationYear = parseGraduationYearFromAcademicYear(activeYear.name);
  const officialGrad = calculateOfficialGraduationDate(
    school.jenjang,
    graduationYear,
    holidayDates
  );
  const dntDeadline = calculateDntDeadline(officialGrad.date, holidayDates);
  const earliestDownloadDate = calculateEarliestFormatDownloadDate(dntDeadline);
  const expectedSatpen = inferSatpenCodeFromJenjang(school.jenjang);

  const scopedClasses = user.hasFullScope
    ? allClasses
    : allClasses.filter((c) => user.assignedClassIds.includes(c.id));

  const targetDefaultGrade = getDefaultFinalGradeLevel(school.jenjang);
  const maxClassGrade = allClasses.reduce((m, c) => Math.max(m, c.gradeLevel), 0);
  const defaultFinalGradeLevel = allClasses.some((c) => c.gradeLevel === targetDefaultGrade)
    ? targetDefaultGrade
    : maxClassGrade || targetDefaultGrade;

  const graduatingClasses = scopedClasses.filter((c) => c.gradeLevel === defaultFinalGradeLevel);

  const rawRecords = await db
    .select({
      record: graduationRecords,
      student: {
        id: students.id,
        nisn: students.nisn,
        nis: students.nis,
        nik: students.nik,
        fullName: students.fullName,
        gender: students.gender,
        birthPlace: students.birthPlace,
        birthDate: students.birthDate,
        religion: students.religion,
        address: students.address,
        fatherName: students.fatherName,
        motherName: students.motherName,
        guardianName: students.guardianName,
        photoPath: students.photoPath,
        updatedAt: students.updatedAt,
      },
      className: classes.name,
      gradeLevel: classes.gradeLevel,
    })
    .from(graduationRecords)
    .innerJoin(students, eq(graduationRecords.studentId, students.id))
    .leftJoin(classes, eq(graduationRecords.classId, classes.id))
    .where(eq(graduationRecords.academicYearId, activeYear.id))
    .orderBy(asc(classes.gradeLevel), asc(classes.name), asc(students.fullName));

  const filteredRecords = rawRecords.filter((row) => {
    if (!user.hasFullScope && !canTeacherAccessScope(user, row.record.classId)) {
      return false;
    }
    if (options?.classId && row.record.classId !== options.classId) {
      return false;
    }
    return true;
  });

  const records = filteredRecords.map((row) => {
    const dnsDiagnostics = evaluateStudentDnsEligibility(row.student);
    const ijazahValidation = row.record.ijazahNumber
      ? parseAndValidateIjazahNumber(row.record.ijazahNumber, {
          expectedJenjang: school.jenjang,
          expectedYear: graduationYear,
        })
      : null;
    const transkripScores = safeParseJson<TranscriptSubjectItem[]>(
      row.record.transkripScoresJson,
      []
    );
    const computedAvg = computeTranscriptAverage(transkripScores);

    return {
      ...row.record,
      nominationStatus: row.record.nominationStatus as IjazahNominationStatus,
      sptjmStatus: (row.record.sptjmStatus || 'BELUM_DIUNGGAH') as SptjmStatus,
      sptjmDate: row.record.sptjmDate || '',
      formatDownloadDate: row.record.formatDownloadDate || '',
      printDate: row.record.printDate || '',
      signedDate: row.record.signedDate || '',
      student: {
        ...row.student,
        photoUrl: row.student.photoPath
          ? `/api/students/${row.student.id}/photo?v=${encodeURIComponent(row.student.updatedAt)}`
          : null,
      },
      className: row.className || '-',
      gradeLevel: row.gradeLevel ?? defaultFinalGradeLevel,
      dnsDiagnostics,
      ijazahValidation,
      transkripScores,
      finalAverage: computedAvg ?? row.record.finalAverage ?? null,
    };
  });

  const scopedStudentIds = new Set(records.map((r) => r.studentId));
  const rawServices = await db
    .select()
    .from(ijazahServiceRequests)
    .orderBy(desc(ijazahServiceRequests.id));

  const serviceRequests = rawServices
    .filter((srv) => {
      if (user.hasFullScope) return true;
      if (srv.studentId && scopedStudentIds.has(srv.studentId)) return true;
      return srv.createdByUserId === user.id;
    })
    .map((srv) => ({
      ...srv,
      serviceType: srv.serviceType as IjazahServiceType,
      status: srv.status as IjazahServiceStatus,
      checklist: safeParseJson<Record<string, boolean>>(srv.checklistJson, {}),
    }));

  const canEdit =
    hasUserPermission(user, 'rapor', 'update') ||
    hasUserPermission(user, 'administrasi', 'update') ||
    hasUserPermission(user, 'administrasi', 'create');
  const canApprove =
    hasUserPermission(user, 'rapor', 'approve') ||
    hasUserPermission(user, 'administrasi', 'approve');
  const canDelete =
    hasUserPermission(user, 'rapor', 'delete') ||
    hasUserPermission(user, 'administrasi', 'delete');

  return {
    school,
    activeYear,
    activeSemester,
    defaultFinalGradeLevel,
    expectedSatpen,
    graduationYear,
    officialTimeline: {
      graduationDate: officialGrad.date,
      ruleLabel: officialGrad.ruleLabel,
      shiftedFromHoliday: officialGrad.shiftedFromHoliday,
      dntDeadline,
      earliestDownloadDate,
    },
    classes: scopedClasses,
    graduatingClasses,
    records,
    serviceRequests,
    permissions: {
      canEdit,
      canApprove,
      canDelete,
    },
  };
}

export async function syncGraduationCandidates(
  user: AuthenticatedUser,
  input: { classId?: number; gradeLevel?: number; graduationDate?: string }
) {
  const db = getDb();
  const [school] = await db.select().from(schools).limit(1);
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);
  const [activeSemester] = await db
    .select()
    .from(semesters)
    .where(eq(semesters.isActive, true))
    .limit(1);

  if (!school || !activeYear || !activeSemester) {
    throw new Error('Data tahun ajaran atau semester aktif tidak ditemukan.');
  }

  const allClasses = await db.select().from(classes);
  const yearSemesters = await db
    .select()
    .from(semesters)
    .where(eq(semesters.academicYearId, activeYear.id));
  const yearSemesterIds = yearSemesters.map((s) => s.id);

  let targetClasses = allClasses;
  if (input.classId) {
    if (!canTeacherAccessScope(user, input.classId)) {
      throw new Error('FORBIDDEN: Anda tidak memiliki akses ke rombongan belajar ini.');
    }
    targetClasses = allClasses.filter((c) => c.id === input.classId);
  } else {
    const defaultGrade = input.gradeLevel ?? getDefaultFinalGradeLevel(school.jenjang);
    targetClasses = allClasses.filter(
      (c) =>
        c.gradeLevel === defaultGrade &&
        (user.hasFullScope || canTeacherAccessScope(user, c.id))
    );
    if (targetClasses.length === 0 && !input.gradeLevel) {
      const maxGrade = allClasses.reduce((m, c) => Math.max(m, c.gradeLevel), 0);
      targetClasses = allClasses.filter(
        (c) =>
          c.gradeLevel === maxGrade &&
          (user.hasFullScope || canTeacherAccessScope(user, c.id))
      );
    }
  }

  if (targetClasses.length === 0) {
    return { createdCount: 0, updatedCount: 0, totalCandidates: 0 };
  }

  const targetClassIds = targetClasses.map((c) => c.id);
  const enrolledRows = await db
    .select({
      classId: classStudents.classId,
      student: students,
    })
    .from(classStudents)
    .innerJoin(students, eq(classStudents.studentId, students.id))
    .where(
      and(
        inArray(classStudents.classId, targetClassIds),
        eq(classStudents.semesterId, activeSemester.id)
      )
    );

  if (enrolledRows.length === 0) {
    return { createdCount: 0, updatedCount: 0, totalCandidates: 0 };
  }

  const holidayRows =
    yearSemesterIds.length > 0
      ? await db
          .select({
            startDate: schoolCalendars.startDate,
            endDate: schoolCalendars.endDate,
            isHoliday: schoolCalendars.isHoliday,
          })
          .from(schoolCalendars)
          .where(inArray(schoolCalendars.semesterId, yearSemesterIds))
      : [];
  const holidayDates = expandHolidayDates(holidayRows);
  const gradYear = parseGraduationYearFromAcademicYear(activeYear.name);
  const defaultGradDate =
    input.graduationDate ||
    calculateOfficialGraduationDate(school.jenjang, gradYear, holidayDates).date;
  const defaultDntDate = calculateDntDeadline(defaultGradDate, holidayDates);

  const studentIds = enrolledRows.map((r) => r.student.id);
  const gradeForTranscript = targetClasses[0].gradeLevel;
  const transcriptDefaults = await buildDefaultTranscriptScoresForStudents({
    studentIds,
    gradeLevel: gradeForTranscript,
    semesterIds: yearSemesterIds,
  });

  const existingRecords = await db
    .select()
    .from(graduationRecords)
    .where(
      and(
        eq(graduationRecords.academicYearId, activeYear.id),
        inArray(graduationRecords.studentId, studentIds)
      )
    );
  const existingByStudentId = new Map(existingRecords.map((r) => [r.studentId, r]));

  const now = new Date().toISOString();
  const isNonAccredited = (school.accreditation || '').toLowerCase().includes('tidak');

  let createdCount = 0;
  let updatedCount = 0;

  for (const row of enrolledRows) {
    const diag = evaluateStudentDnsEligibility(row.student);
    const existing = existingByStudentId.get(row.student.id);
    const defaultScores = transcriptDefaults.get(row.student.id) || [];
    const defaultAvg = computeTranscriptAverage(defaultScores);

    if (!existing) {
      await db.insert(graduationRecords).values({
        studentId: row.student.id,
        academicYearId: activeYear.id,
        classId: row.classId,
        nominationStatus: diag.eligibleForDns ? 'DNS' : 'RESIDU',
        residueNotesJson: JSON.stringify(diag.missingFields),
        graduationDate: defaultGradDate,
        dntDate: defaultDntDate,
        sklDate: defaultGradDate,
        transkripDate: defaultGradDate,
        transkripScoresJson: JSON.stringify(defaultScores),
        finalAverage: defaultAvg,
        isNonAccreditedInduk: isNonAccredited,
        updatedByUserId: user.id,
        createdAt: now,
        updatedAt: now,
      });
      createdCount += 1;
    } else {
      let nextStatus = existing.nominationStatus as IjazahNominationStatus;
      if (nextStatus === 'RESIDU' && diag.eligibleForDns) {
        nextStatus = 'DNS';
      } else if (nextStatus === 'DNS' && !diag.eligibleForDns) {
        nextStatus = 'RESIDU';
      }

      const existingScores = safeParseJson<TranscriptSubjectItem[]>(
        existing.transkripScoresJson,
        []
      );
      const nextScores = existingScores.length > 0 ? existingScores : defaultScores;
      const nextAvg = computeTranscriptAverage(nextScores) ?? existing.finalAverage;

      await db
        .update(graduationRecords)
        .set({
          classId: row.classId,
          nominationStatus: nextStatus,
          residueNotesJson: JSON.stringify(diag.missingFields),
          graduationDate: existing.graduationDate || defaultGradDate,
          dntDate: existing.dntDate || defaultDntDate,
          sklDate: existing.sklDate || defaultGradDate,
          transkripDate: existing.transkripDate || defaultGradDate,
          transkripScoresJson: JSON.stringify(nextScores),
          finalAverage: nextAvg,
          updatedByUserId: user.id,
          updatedAt: now,
        })
        .where(eq(graduationRecords.id, existing.id));
      updatedCount += 1;
    }
  }

  await logAudit({
    userId: user.id,
    actorName: user.fullName,
    action: 'SYNC_IJAZAH_DNS',
    entityType: 'graduation_records',
    details: `Menarik ${enrolledRows.length} calon lulusan (baru: ${createdCount}, diperbarui: ${updatedCount}) tahun ajaran ${activeYear.name}`,
  });

  return {
    createdCount,
    updatedCount,
    totalCandidates: enrolledRows.length,
  };
}

export async function updateGraduationRecord(
  user: AuthenticatedUser,
  input: {
    id: number;
    nominationStatus?: IjazahNominationStatus;
    sptjmStatus?: SptjmStatus;
    sptjmDate?: string;
    formatDownloadDate?: string;
    printDate?: string;
    signedDate?: string;
    ijazahNumber?: string;
    skKelulusanNumber?: string;
    graduationDate?: string;
    dntDate?: string;
    sklNumber?: string;
    sklDate?: string;
    transkripNumber?: string;
    transkripDate?: string;
    isNonAccreditedInduk?: boolean;
    indukSchoolName?: string;
    indukSchoolNpsn?: string;
    indukPrincipalName?: string;
    indukPrincipalNip?: string;
    transkripScores?: TranscriptSubjectItem[];
    handoverDate?: string;
    handoverRecipient?: string;
    notes?: string;
  }
) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(graduationRecords)
    .where(eq(graduationRecords.id, input.id))
    .limit(1);

  if (!existing) {
    throw new Error('NOT_FOUND: Data nominasi ijazah tidak ditemukan.');
  }

  if (!user.hasFullScope && !canTeacherAccessScope(user, existing.classId)) {
    throw new Error('FORBIDDEN: Anda tidak berwenang mengubah data murid di luar cakupan rombel.');
  }

  const [school] = await db.select().from(schools).limit(1);
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.id, existing.academicYearId))
    .limit(1);
  const [studentRow] = await db
    .select()
    .from(students)
    .where(eq(students.id, existing.studentId))
    .limit(1);

  const yearSemesters = await db
    .select({ id: semesters.id })
    .from(semesters)
    .where(eq(semesters.academicYearId, existing.academicYearId));
  const semIds = yearSemesters.map((s) => s.id);
  const holidayRows =
    semIds.length > 0
      ? await db
          .select({
            startDate: schoolCalendars.startDate,
            endDate: schoolCalendars.endDate,
            isHoliday: schoolCalendars.isHoliday,
          })
          .from(schoolCalendars)
          .where(inArray(schoolCalendars.semesterId, semIds))
      : [];
  const holidayDates = expandHolidayDates(holidayRows);
  const gradYear = parseGraduationYearFromAcademicYear(activeYear?.name);

  let normalizedIjazah = existing.ijazahNumber || '';
  if (input.ijazahNumber !== undefined) {
    const cleaned = normalizeIjazahNumberInput(input.ijazahNumber);
    if (cleaned) {
      const check = parseAndValidateIjazahNumber(cleaned, {
        expectedJenjang: school?.jenjang,
        expectedYear: gradYear,
      });
      if (!check.valid) {
        throw new Error(`VALIDATION: ${check.errors.join(' ')}`);
      }
      const duplicate = await db
        .select({ id: graduationRecords.id })
        .from(graduationRecords)
        .where(
          and(
            eq(graduationRecords.ijazahNumber, check.normalized),
            ne(graduationRecords.id, existing.id)
          )
        )
        .limit(1);
      if (duplicate.length > 0) {
        throw new Error(
          `VALIDATION: Nomor Ijazah ${check.normalized} sudah terdaftar untuk peserta didik lain.`
        );
      }
      normalizedIjazah = check.normalized;
    } else {
      normalizedIjazah = '';
    }
  }

  let nextScoresJson = existing.transkripScoresJson;
  let nextAverage = existing.finalAverage;
  if (input.transkripScores) {
    const roundedItems = input.transkripScores.map((item) => ({
      ...item,
      finalScore:
        typeof item.finalScore === 'number' && Number.isFinite(item.finalScore)
          ? roundHalfUpTwoDecimals(item.finalScore)
          : null,
    }));
    nextScoresJson = JSON.stringify(roundedItems);
    nextAverage = computeTranscriptAverage(roundedItems);
  }

  const effectiveFormatDownloadDate = (
    input.formatDownloadDate ??
    existing.formatDownloadDate ??
    ''
  ).trim();
  const effectivePrintDate = (input.printDate ?? existing.printDate ?? '').trim();
  const effectiveSignedDate = (input.signedDate ?? existing.signedDate ?? '').trim();

  let nextStatus = (input.nominationStatus || existing.nominationStatus) as IjazahNominationStatus;
  if (
    normalizedIjazah &&
    effectivePrintDate &&
    input.nominationStatus === undefined &&
    ['RESIDU', 'DNS', 'LULUS', 'DNT'].includes(nextStatus)
  ) {
    nextStatus = 'TERBIT';
  }
  if (
    input.handoverDate &&
    input.nominationStatus === undefined &&
    nextStatus !== 'DIBATALKAN'
  ) {
    nextStatus = 'DISERAHKAN';
  }

  const nextSptjmStatus = (
    input.sptjmStatus ??
    existing.sptjmStatus ??
    'BELUM_DIUNGGAH'
  ) as SptjmStatus;
  const nextSptjmDate = (input.sptjmDate ?? existing.sptjmDate ?? '').trim();

  // F2: Tolak penetapan DNT bila SPTJM Kepala Sekolah belum berstatus DISETUJUI
  if (nextStatus === 'DNT' && nextSptjmStatus !== 'DISETUJUI') {
    const sptjmLabel = SPTJM_STATUS_META[nextSptjmStatus]?.label || nextSptjmStatus;
    throw new Error(
      `VALIDATION: Penetapan status DNT ditolak — SPTJM Kepala Sekolah wajib berstatus Disetujui Dinas terlebih dahulu (status saat ini: ${sptjmLabel}).`
    );
  }

  // F1 & F19: Status TERBIT / penetapan nomor Ijazah hanya untuk murid bebas residu dan nilai terisi lengkap
  const dnsDiag = studentRow ? evaluateStudentDnsEligibility(studentRow) : null;
  const isAssigningNewNumber =
    Boolean(normalizedIjazah) && normalizedIjazah !== (existing.ijazahNumber || '');
  if (nextStatus === 'TERBIT' || isAssigningNewNumber) {
    if (!dnsDiag || !dnsDiag.eligibleForDns) {
      const missingText = dnsDiag
        ? dnsDiag.missingFields.join(', ')
        : 'Data murid tidak ditemukan';
      throw new Error(
        `VALIDATION: Murid masih residu (${missingText}) — lengkapi data dulu sebelum menetapkan nomor ijazah.`
      );
    }
  }

  if (nextStatus === 'TERBIT') {
    // F6: TERBIT hanya boleh bila Nomor Ijazah 15 digit sudah diisi DAN Tanggal Cetak Ijazah (printDate) terisi
    if (!normalizedIjazah) {
      throw new Error(
        'VALIDATION: Status Ijazah Terbit hanya dapat ditetapkan setelah Nomor Ijazah Nasional (15 digit) diisi.'
      );
    }
    if (!effectivePrintDate) {
      throw new Error(
        'VALIDATION: Status Ijazah Terbit hanya dapat ditetapkan setelah Tanggal Cetak Ijazah diisi.'
      );
    }

    const effectiveScores = safeParseJson<TranscriptSubjectItem[]>(nextScoresJson, []);
    const emptySubjects = effectiveScores
      .filter((s) => typeof s.finalScore !== 'number' || !Number.isFinite(s.finalScore))
      .map((s) => s.name);
    if (effectiveScores.length === 0 || emptySubjects.length > 0) {
      throw new Error(
        `VALIDATION: Nilai mata pelajaran (${
          emptySubjects.length > 0 ? emptySubjects.join(', ') : 'Transkrip'
        }) masih kosong — lengkapi di modul asesmen atau editor nilai sebelum menerbitkan Ijazah.`
      );
    }
  }

  // F3, F12, F15: Validasi tanggal kelulusan resmi, tanggal SKL = kelulusan, dan pas foto sebelum TERBIT
  const officialGrad = calculateOfficialGraduationDate(school?.jenjang, gradYear, holidayDates);
  const effectiveGradDate = (input.graduationDate ?? existing.graduationDate ?? '').trim();
  const effectiveDntDate = (input.dntDate ?? existing.dntDate ?? '').trim();
  const effectiveSklDate = (input.sklDate ?? existing.sklDate ?? '').trim();
  const validationWarnings: string[] = [];

  if (effectiveGradDate && effectiveGradDate !== officialGrad.date) {
    validationWarnings.push(
      `Tanggal kelulusan (${effectiveGradDate}) menyimpang dari tanggal resmi ${officialGrad.date} (${officialGrad.ruleLabel}); pastikan ada dasar perubahan.`
    );
  }

  if (effectiveSklDate && effectiveGradDate && effectiveSklDate !== effectiveGradDate) {
    validationWarnings.push(
      'Tanggal SKL harus sama dengan tanggal penetapan kelulusan sesuai Pedoman Bab II.D.2.g.'
    );
  }

  if (nextStatus === 'TERBIT' && !(studentRow?.photoPath || '').trim()) {
    validationWarnings.push(
      'Peringatan keras: Murid belum memiliki pas foto 3x4 — pas foto wajib dibubuhkan pada Ijazah sebelum ditandatangani (Pedoman Bab II.F.2.c).'
    );
  }

  if (effectiveDntDate) {
    if (effectiveGradDate && effectiveDntDate < effectiveGradDate) {
      throw new Error(
        `VALIDATION: Tanggal DNT (${effectiveDntDate}) tidak boleh lebih awal dari tanggal kelulusan (${effectiveGradDate}).`
      );
    }
    const baseGradDate = effectiveGradDate || officialGrad.date;
    const dntDeadline = calculateDntDeadline(baseGradDate, holidayDates);
    if (dntDeadline && effectiveDntDate > dntDeadline) {
      throw new Error(
        `VALIDATION: Tanggal DNT (${effectiveDntDate}) melewati batas maksimal 14 hari kerja setelah kelulusan (${dntDeadline}).`
      );
    }
  }

  // F7: Wajib lengkapi data Sekolah Induk apabila status Menginduk aktif
  const nextIsInduk = input.isNonAccreditedInduk ?? existing.isNonAccreditedInduk;
  const nextIndukSchoolName = (input.indukSchoolName ?? existing.indukSchoolName ?? '').trim();
  const nextIndukSchoolNpsn = (input.indukSchoolNpsn ?? existing.indukSchoolNpsn ?? '').trim();
  const nextIndukPrincipalName = (
    input.indukPrincipalName ??
    existing.indukPrincipalName ??
    ''
  ).trim();
  if (nextIsInduk) {
    const missingInduk: string[] = [];
    if (!nextIndukSchoolName) missingInduk.push('Nama Sekolah Induk');
    if (!nextIndukSchoolNpsn) missingInduk.push('NPSN Sekolah Induk');
    if (!nextIndukPrincipalName) missingInduk.push('Nama Kepala Sekolah Induk');
    if (missingInduk.length > 0) {
      throw new Error(
        `VALIDATION: Data Satuan Pendidikan Induk wajib diisi lengkap (${missingInduk.join(', ')}).`
      );
    }
  }

  const now = new Date().toISOString();
  const [updated] = await db
    .update(graduationRecords)
    .set({
      nominationStatus: nextStatus,
      sptjmStatus: nextSptjmStatus,
      sptjmDate: nextSptjmDate,
      formatDownloadDate: effectiveFormatDownloadDate,
      printDate: effectivePrintDate,
      signedDate: effectiveSignedDate,
      ijazahNumber: normalizedIjazah,
      skKelulusanNumber: input.skKelulusanNumber ?? existing.skKelulusanNumber,
      graduationDate: input.graduationDate ?? existing.graduationDate,
      dntDate: input.dntDate ?? existing.dntDate,
      sklNumber: input.sklNumber ?? existing.sklNumber,
      sklDate: input.sklDate ?? existing.sklDate,
      transkripNumber: input.transkripNumber ?? existing.transkripNumber,
      transkripDate: input.transkripDate ?? existing.transkripDate,
      isNonAccreditedInduk: nextIsInduk,
      indukSchoolName: nextIndukSchoolName,
      indukSchoolNpsn: nextIndukSchoolNpsn,
      indukPrincipalName: nextIndukPrincipalName,
      indukPrincipalNip: input.indukPrincipalNip ?? existing.indukPrincipalNip,
      transkripScoresJson: nextScoresJson,
      finalAverage: nextAverage,
      handoverDate: input.handoverDate ?? existing.handoverDate,
      handoverRecipient: input.handoverRecipient ?? existing.handoverRecipient,
      notes: input.notes ?? existing.notes,
      updatedByUserId: user.id,
      updatedAt: now,
    })
    .where(eq(graduationRecords.id, existing.id))
    .returning();

  await logAudit({
    userId: user.id,
    actorName: user.fullName,
    action: 'UPDATE_IJAZAH_RECORD',
    entityType: 'graduation_records',
    entityId: existing.id,
    details: `Memperbarui status nominasi=${nextStatus}, sptjm=${nextSptjmStatus}, nomor ijazah=${normalizedIjazah || '-'}`,
  });

  return {
    ...updated,
    validationWarnings,
  };
}

export async function importIjazahNumbers(
  user: AuthenticatedUser,
  entries: Array<{ nisn: string; ijazahNumber: string; sklNumber?: string }>
) {
  const db = getDb();
  const [school] = await db.select().from(schools).limit(1);
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  if (!activeYear) {
    throw new Error('Tahun ajaran aktif belum tersedia.');
  }

  const gradYear = parseGraduationYearFromAcademicYear(activeYear.name);
  const nisns = Array.from(new Set(entries.map((e) => e.nisn.trim())));
  const matchedStudents = await db
    .select({
      studentId: students.id,
      nisn: students.nisn,
      nik: students.nik,
      fullName: students.fullName,
      birthPlace: students.birthPlace,
      birthDate: students.birthDate,
      fatherName: students.fatherName,
      motherName: students.motherName,
      guardianName: students.guardianName,
      photoPath: students.photoPath,
      recordId: graduationRecords.id,
      classId: graduationRecords.classId,
      nominationStatus: graduationRecords.nominationStatus,
      printDate: graduationRecords.printDate,
      transkripScoresJson: graduationRecords.transkripScoresJson,
    })
    .from(students)
    .leftJoin(
      graduationRecords,
      and(
        eq(graduationRecords.studentId, students.id),
        eq(graduationRecords.academicYearId, activeYear.id)
      )
    )
    .where(inArray(students.nisn, nisns));

  const studentByNisn = new Map(matchedStudents.map((s) => [s.nisn, s]));
  const existingNumbers = await db
    .select({ id: graduationRecords.id, ijazahNumber: graduationRecords.ijazahNumber })
    .from(graduationRecords)
    .where(eq(graduationRecords.academicYearId, activeYear.id));
  const numberOwnerMap = new Map<string, number>();
  for (const row of existingNumbers) {
    if (row.ijazahNumber) numberOwnerMap.set(row.ijazahNumber, row.id);
  }

  const seenInBatch = new Set<string>();
  let updatedCount = 0;
  let skippedCount = 0;
  const errors: string[] = [];
  const now = new Date().toISOString();

  for (const entry of entries) {
    const stu = studentByNisn.get(entry.nisn.trim());
    if (!stu || !stu.recordId) {
      skippedCount += 1;
      errors.push(`NISN ${entry.nisn}: belum terdaftar pada DNS/Nominasi tahun ajaran aktif.`);
      continue;
    }

    if (!user.hasFullScope && !canTeacherAccessScope(user, stu.classId)) {
      skippedCount += 1;
      errors.push(`NISN ${entry.nisn} (${stu.fullName}): berada di luar cakupan rombel Anda.`);
      continue;
    }

    // F1: Tolak murid yang masih residu DNS
    const dnsDiag = evaluateStudentDnsEligibility(stu);
    if (!dnsDiag.eligibleForDns) {
      skippedCount += 1;
      errors.push(
        `NISN ${entry.nisn} (${stu.fullName}): Murid masih residu (${dnsDiag.missingFields.join(
          ', '
        )}) — lengkapi data dulu sebelum menetapkan nomor ijazah.`
      );
      continue;
    }

    // F19: Tolak murid yang nilai mata pelajarannya masih kosong
    const stuScores = safeParseJson<TranscriptSubjectItem[]>(stu.transkripScoresJson, []);
    const emptySubjects = stuScores
      .filter((s) => typeof s.finalScore !== 'number' || !Number.isFinite(s.finalScore))
      .map((s) => s.name);
    if (stuScores.length === 0 || emptySubjects.length > 0) {
      skippedCount += 1;
      errors.push(
        `NISN ${entry.nisn} (${stu.fullName}): Nilai mata pelajaran (${
          emptySubjects.length > 0 ? emptySubjects.join(', ') : 'Transkrip'
        }) masih kosong — lengkapi nilai sebelum menetapkan nomor ijazah.`
      );
      continue;
    }

    const validation = parseAndValidateIjazahNumber(entry.ijazahNumber, {
      expectedJenjang: school?.jenjang,
      expectedYear: gradYear,
    });
    if (!validation.valid) {
      skippedCount += 1;
      errors.push(`NISN ${entry.nisn} (${stu.fullName}): ${validation.errors.join(' ')}`);
      continue;
    }

    if (seenInBatch.has(validation.normalized)) {
      skippedCount += 1;
      errors.push(`NISN ${entry.nisn}: nomor Ijazah ${validation.normalized} duplikat di berkas impor.`);
      continue;
    }

    const ownerRecordId = numberOwnerMap.get(validation.normalized);
    if (ownerRecordId && ownerRecordId !== stu.recordId) {
      skippedCount += 1;
      errors.push(
        `NISN ${entry.nisn}: nomor Ijazah ${validation.normalized} sudah digunakan murid lain.`
      );
      continue;
    }

    seenInBatch.add(validation.normalized);
    numberOwnerMap.set(validation.normalized, stu.recordId);

    const nextStatus =
      (stu.printDate || '').trim() &&
      ['RESIDU', 'DNS', 'LULUS', 'DNT'].includes(stu.nominationStatus || '')
        ? 'TERBIT'
        : stu.nominationStatus || 'DNT';

    await db
      .update(graduationRecords)
      .set({
        ijazahNumber: validation.normalized,
        ...(entry.sklNumber ? { sklNumber: entry.sklNumber.trim() } : {}),
        nominationStatus: nextStatus,
        updatedByUserId: user.id,
        updatedAt: now,
      })
      .where(eq(graduationRecords.id, stu.recordId));

    updatedCount += 1;
  }

  await logAudit({
    userId: user.id,
    actorName: user.fullName,
    action: 'IMPORT_IJAZAH_NUMBERS',
    entityType: 'graduation_records',
    details: `Impor nomor Ijazah 15 digit: ${updatedCount} berhasil, ${skippedCount} dilewati.`,
  });

  return { updatedCount, skippedCount, errors };
}

export async function createIjazahServiceRequest(
  user: AuthenticatedUser,
  input: {
    graduationRecordId?: number | null;
    studentId?: number | null;
    applicantName: string;
    applicantNisn?: string;
    serviceType: IjazahServiceType;
    oldIjazahNumber?: string;
    newIjazahNumber?: string;
    reason: string;
    witness1Name?: string;
    witness2Name?: string;
    policeReportNumber?: string;
    checklist?: Record<string, boolean>;
    notes?: string;
  }
) {
  const db = getDb();
  const [school] = await db.select().from(schools).limit(1);

  if (input.newIjazahNumber?.trim()) {
    const val = parseAndValidateIjazahNumber(input.newIjazahNumber, {
      expectedJenjang: school?.jenjang,
    });
    if (!val.valid) {
      throw new Error(`VALIDATION: Nomor Ijazah baru tidak valid. ${val.errors.join(' ')}`);
    }
  }

  const defaultChecklist: Record<string, boolean> = {};
  for (const reqItem of SERVICE_TYPE_META[input.serviceType].requiredChecklist) {
    defaultChecklist[reqItem] = Boolean(input.checklist?.[reqItem]);
  }

  const now = new Date().toISOString();
  const [created] = await db
    .insert(ijazahServiceRequests)
    .values({
      graduationRecordId: input.graduationRecordId ?? null,
      studentId: input.studentId ?? null,
      applicantName: input.applicantName.trim(),
      applicantNisn: (input.applicantNisn || '').trim(),
      serviceType: input.serviceType,
      status: 'DIAJUKAN',
      oldIjazahNumber: (input.oldIjazahNumber || '').trim(),
      newIjazahNumber: normalizeIjazahNumberInput(input.newIjazahNumber || ''),
      reason: input.reason.trim(),
      witness1Name: (input.witness1Name || '').trim(),
      witness2Name: (input.witness2Name || '').trim(),
      policeReportNumber: (input.policeReportNumber || '').trim(),
      checklistJson: JSON.stringify(defaultChecklist),
      notes: (input.notes || '').trim(),
      createdByUserId: user.id,
      actorName: user.fullName,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  await logAudit({
    userId: user.id,
    actorName: user.fullName,
    action: 'CREATE_IJAZAH_SERVICE',
    entityType: 'ijazah_service_requests',
    entityId: created.id,
    details: `Membuat pengajuan layanan ${input.serviceType} atas nama ${input.applicantName}`,
  });

  return created;
}

export async function updateIjazahServiceRequest(
  user: AuthenticatedUser,
  input: {
    id: number;
    status?: IjazahServiceStatus;
    newIjazahNumber?: string;
    oldIjazahNumber?: string;
    policeReportNumber?: string;
    witness1Name?: string;
    witness2Name?: string;
    destructionRecordNumber?: string;
    destructionDate?: string;
    checklist?: Record<string, boolean>;
    notes?: string;
  }
) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(ijazahServiceRequests)
    .where(eq(ijazahServiceRequests.id, input.id))
    .limit(1);

  if (!existing) {
    throw new Error('NOT_FOUND: Permohonan layanan ijazah tidak ditemukan.');
  }

  if (!user.hasFullScope && existing.createdByUserId !== user.id) {
    throw new Error('FORBIDDEN: Anda tidak berwenang mengubah permohonan ini.');
  }

  const [school] = await db.select().from(schools).limit(1);
  let normalizedNew = existing.newIjazahNumber || '';
  if (input.newIjazahNumber !== undefined) {
    const cleaned = normalizeIjazahNumberInput(input.newIjazahNumber);
    if (cleaned) {
      const val = parseAndValidateIjazahNumber(cleaned, { expectedJenjang: school?.jenjang });
      if (!val.valid) {
        throw new Error(`VALIDATION: Nomor Ijazah baru tidak valid. ${val.errors.join(' ')}`);
      }
      normalizedNew = val.normalized;
    } else {
      normalizedNew = '';
    }
  }

  const nextStatus = (input.status ?? existing.status) as IjazahServiceStatus;
  const parsedChecklist = input.checklist
    ? input.checklist
    : safeParseJson<Record<string, boolean>>(existing.checklistJson, {});
  const nextChecklistJson = input.checklist
    ? JSON.stringify(input.checklist)
    : existing.checklistJson;

  // F8: Tolak penyelesaian (SELESAI) apabila checklist syarat layanan BAB IV belum lengkap
  if (nextStatus === 'SELESAI') {
    const requiredItems =
      SERVICE_TYPE_META[existing.serviceType as IjazahServiceType]?.requiredChecklist || [];
    const missingChecklist = requiredItems.filter((item) => !parsedChecklist[item]);
    if (missingChecklist.length > 0) {
      throw new Error(
        `VALIDATION: Tidak dapat menyelesaikan layanan karena syarat berkas BAB IV belum lengkap: ${missingChecklist.join(
          '; '
        )}.`
      );
    }
  }

  const now = new Date().toISOString();
  let effectiveOldNumber = input.oldIjazahNumber ?? existing.oldIjazahNumber ?? '';
  let replacementNote = '';

  // F5: Jika PERBAIKAN berstatus SELESAI dan newIjazahNumber terisi, tulis nomor baru ke graduation_records
  if (
    nextStatus === 'SELESAI' &&
    existing.serviceType === 'PERBAIKAN' &&
    normalizedNew &&
    existing.graduationRecordId
  ) {
    const [gradRec] = await db
      .select()
      .from(graduationRecords)
      .where(eq(graduationRecords.id, existing.graduationRecordId))
      .limit(1);

    if (gradRec) {
      const duplicate = await db
        .select({ id: graduationRecords.id })
        .from(graduationRecords)
        .where(
          and(
            eq(graduationRecords.ijazahNumber, normalizedNew),
            ne(graduationRecords.id, gradRec.id)
          )
        )
        .limit(1);

      if (duplicate.length > 0) {
        throw new Error(
          `VALIDATION: Nomor Ijazah baru ${normalizedNew} sudah digunakan pada data nominasi murid lain.`
        );
      }

      const previousNumber = (
        effectiveOldNumber ||
        gradRec.ijazahNumber ||
        ''
      ).trim();
      if (!effectiveOldNumber && previousNumber) {
        effectiveOldNumber = previousNumber;
      }

      await db
        .update(graduationRecords)
        .set({
          ijazahNumber: normalizedNew,
          updatedByUserId: user.id,
          updatedAt: now,
        })
        .where(eq(graduationRecords.id, gradRec.id));

      replacementNote = ` | Pembaruan nomor Ijazah nominasi: ${previousNumber || '-'} → ${normalizedNew}`;
    }
  }

  const [updated] = await db
    .update(ijazahServiceRequests)
    .set({
      status: nextStatus,
      newIjazahNumber: normalizedNew,
      oldIjazahNumber: effectiveOldNumber,
      policeReportNumber: input.policeReportNumber ?? existing.policeReportNumber,
      witness1Name: input.witness1Name ?? existing.witness1Name,
      witness2Name: input.witness2Name ?? existing.witness2Name,
      destructionRecordNumber:
        input.destructionRecordNumber ?? existing.destructionRecordNumber,
      destructionDate: input.destructionDate ?? existing.destructionDate,
      checklistJson: nextChecklistJson,
      notes: input.notes ?? existing.notes,
      updatedAt: now,
    })
    .where(eq(ijazahServiceRequests.id, existing.id))
    .returning();

  await logAudit({
    userId: user.id,
    actorName: user.fullName,
    action: 'UPDATE_IJAZAH_SERVICE',
    entityType: 'ijazah_service_requests',
    entityId: existing.id,
    details: `Memperbarui layanan ijazah #${existing.id} (status=${updated.status})${replacementNote}`,
  });

  return updated;
}

export async function deleteGraduationRecord(user: AuthenticatedUser, id: number) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(graduationRecords)
    .where(eq(graduationRecords.id, id))
    .limit(1);

  if (!existing) {
    throw new Error('NOT_FOUND: Data nominasi ijazah tidak ditemukan.');
  }
  if (!user.hasFullScope && !canTeacherAccessScope(user, existing.classId)) {
    throw new Error('FORBIDDEN: Anda tidak berwenang menghapus data rombel ini.');
  }

  await db.delete(graduationRecords).where(eq(graduationRecords.id, id));
  await logAudit({
    userId: user.id,
    actorName: user.fullName,
    action: 'DELETE_IJAZAH_RECORD',
    entityType: 'graduation_records',
    entityId: id,
    details: `Menghapus entri nominasi kelulusan #${id}`,
  });
}

export async function deleteIjazahServiceRequest(user: AuthenticatedUser, id: number) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(ijazahServiceRequests)
    .where(eq(ijazahServiceRequests.id, id))
    .limit(1);

  if (!existing) {
    throw new Error('NOT_FOUND: Permohonan layanan tidak ditemukan.');
  }
  if (!user.hasFullScope && existing.createdByUserId !== user.id) {
    throw new Error('FORBIDDEN: Anda tidak berwenang menghapus permohonan ini.');
  }

  await db.delete(ijazahServiceRequests).where(eq(ijazahServiceRequests.id, id));
  await logAudit({
    userId: user.id,
    actorName: user.fullName,
    action: 'DELETE_IJAZAH_SERVICE',
    entityType: 'ijazah_service_requests',
    entityId: id,
    details: `Menghapus permohonan layanan ijazah #${id} (${existing.applicantName})`,
  });
}
