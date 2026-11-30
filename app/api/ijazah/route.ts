import { NextRequest, NextResponse } from 'next/server';
import { ensureSeeded } from '@/lib/server/db/seed';
import { requireApiAuth } from '@/lib/server/auth/session';
import {
  graduationRecordUpdateSchema,
  graduationSyncSchema,
  ijazahBulkImportSchema,
  ijazahServiceCreateSchema,
  ijazahServiceUpdateSchema,
} from '@/lib/ijazah';
import {
  createIjazahServiceRequest,
  deleteGraduationRecord,
  deleteIjazahServiceRequest,
  getIjazahWorkspaceData,
  importIjazahNumbers,
  syncGraduationCandidates,
  updateGraduationRecord,
  updateIjazahServiceRequest,
} from '@/lib/server/services/ijazah-service';

function handleServiceError(err: unknown) {
  const msg = err instanceof Error ? err.message : 'Terjadi kesalahan pada server.';
  if (msg.startsWith('FORBIDDEN:')) {
    return NextResponse.json({ error: msg.replace(/^FORBIDDEN:\s*/, '') }, { status: 403 });
  }
  if (msg.startsWith('NOT_FOUND:')) {
    return NextResponse.json({ error: msg.replace(/^NOT_FOUND:\s*/, '') }, { status: 404 });
  }
  if (msg.startsWith('VALIDATION:')) {
    return NextResponse.json({ error: msg.replace(/^VALIDATION:\s*/, '') }, { status: 400 });
  }
  return NextResponse.json({ error: msg }, { status: 400 });
}

export async function GET(req: NextRequest) {
  await ensureSeeded();
  const auth = await requireApiAuth(req, ['rapor', 'administrasi'], 'read');
  if ('error' in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const classIdParam = Number(searchParams.get('classId') || 0);

  try {
    const data = await getIjazahWorkspaceData(auth.user, {
      classId: classIdParam > 0 ? classIdParam : undefined,
    });
    return NextResponse.json(data);
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function POST(req: NextRequest) {
  await ensureSeeded();
  const auth = await requireApiAuth(req, ['rapor', 'administrasi'], 'create');
  if ('error' in auth) {
    if (auth.error.status === 403) {
      const fallbackAuth = await requireApiAuth(req, ['rapor', 'administrasi'], 'update');
      if ('error' in fallbackAuth) return auth.error;
      return handlePost(req, fallbackAuth.user);
    }
    return auth.error;
  }
  return handlePost(req, auth.user);
}

async function handlePost(
  req: NextRequest,
  user: Parameters<typeof syncGraduationCandidates>[0]
) {
  try {
    const body = await req.json();
    const action = body?.action;

    if (action === 'sync_candidates') {
      const parsed = graduationSyncSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || 'Parameter sinkronisasi tidak valid.' },
          { status: 400 }
        );
      }
      const res = await syncGraduationCandidates(user, parsed.data);
      return NextResponse.json({ ok: true, ...res });
    }

    if (action === 'import_numbers') {
      const parsed = ijazahBulkImportSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || 'Data impor nomor Ijazah tidak valid.' },
          { status: 400 }
        );
      }
      const res = await importIjazahNumbers(user, parsed.data.entries);
      return NextResponse.json({ ok: true, ...res });
    }

    if (action === 'create_service') {
      const parsed = ijazahServiceCreateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || 'Data permohonan layanan tidak valid.' },
          { status: 400 }
        );
      }
      const created = await createIjazahServiceRequest(user, parsed.data);
      return NextResponse.json({ ok: true, service: created }, { status: 201 });
    }

    return NextResponse.json({ error: 'Aksi POST tidak dikenali.' }, { status: 400 });
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function PUT(req: NextRequest) {
  await ensureSeeded();
  const auth = await requireApiAuth(req, ['rapor', 'administrasi'], 'update');
  if ('error' in auth) return auth.error;

  try {
    const body = await req.json();
    const parsed = graduationRecordUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Data nominasi Ijazah tidak valid.' },
        { status: 400 }
      );
    }

    if (
      parsed.data.nominationStatus &&
      ['LULUS', 'DNT', 'TERBIT'].includes(parsed.data.nominationStatus) &&
      !auth.user.permissions.some((p) =>
        ['rapor:approve', 'administrasi:approve', 'rapor:update', 'administrasi:update'].includes(p)
      )
    ) {
      return NextResponse.json(
        { error: 'Anda tidak memiliki izin menetapkan status kelulusan atau DNT.' },
        { status: 403 }
      );
    }

    const updated = await updateGraduationRecord(auth.user, parsed.data);
    return NextResponse.json({ ok: true, record: updated });
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function PATCH(req: NextRequest) {
  await ensureSeeded();
  const auth = await requireApiAuth(req, ['rapor', 'administrasi'], 'update');
  if ('error' in auth) return auth.error;

  try {
    const body = await req.json();
    const parsed = ijazahServiceUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Data pembaruan layanan tidak valid.' },
        { status: 400 }
      );
    }

    const updated = await updateIjazahServiceRequest(auth.user, parsed.data);
    return NextResponse.json({ ok: true, service: updated });
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function DELETE(req: NextRequest) {
  await ensureSeeded();
  const auth = await requireApiAuth(req, ['rapor', 'administrasi'], 'delete');
  if ('error' in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || 'record';
  const id = Number(searchParams.get('id') || 0);

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: 'ID data tidak valid.' }, { status: 400 });
  }

  try {
    if (type === 'service') {
      await deleteIjazahServiceRequest(auth.user, id);
    } else {
      await deleteGraduationRecord(auth.user, id);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleServiceError(err);
  }
}
