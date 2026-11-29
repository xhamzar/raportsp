import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { ensureSeeded } from '@/lib/server/db/seed';
import { getDb } from '@/lib/server/db';
import { schools } from '@/lib/server/db/schema';
import { logAudit, requireApiAuth } from '@/lib/server/auth/session';
import {
  deleteSchoolAssetFile,
  MAX_SCHOOL_ASSET_BYTES,
  readSchoolAssetFile,
  saveSchoolAssetFile,
  type SchoolAssetType,
} from '@/lib/server/services/school-assets';
import { invalidateSchoolLogoCache } from '@/lib/server/services/school-logo-cache';
import {
  letterheadConfigSchema,
  parseLetterheadConfig,
  stringifyLetterheadConfig,
} from '@/lib/letterhead';

function parseAssetType(raw: string | null): SchoolAssetType | null {
  if (
    raw === 'signature' ||
    raw === 'stamp' ||
    raw === 'regional_logo' ||
    raw === 'school_logo'
  ) {
    return raw;
  }
  return null;
}

function getAssetPathByType(
  school: {
    principalSignaturePath?: string | null;
    schoolStampPath?: string | null;
    regionalLogoPath?: string | null;
    schoolLogoPath?: string | null;
  } | undefined,
  assetType: SchoolAssetType
): string | null | undefined {
  if (!school) return null;
  switch (assetType) {
    case 'signature':
      return school.principalSignaturePath;
    case 'stamp':
      return school.schoolStampPath;
    case 'regional_logo':
      return school.regionalLogoPath;
    case 'school_logo':
      return school.schoolLogoPath;
  }
}

export async function GET(req: NextRequest) {
  await ensureSeeded();
  const auth = await requireApiAuth(req);
  if ('error' in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const assetType = parseAssetType(searchParams.get('type'));
  if (!assetType) {
    return NextResponse.json({ error: 'Parameter jenis aset tidak valid.' }, { status: 400 });
  }

  const db = getDb();
  const [school] = await db
    .select({
      principalSignaturePath: schools.principalSignaturePath,
      schoolStampPath: schools.schoolStampPath,
      regionalLogoPath: schools.regionalLogoPath,
      schoolLogoPath: schools.schoolLogoPath,
    })
    .from(schools)
    .limit(1);

  const fileName = getAssetPathByType(school, assetType);
  const file = readSchoolAssetFile(fileName);
  if (!file) {
    return NextResponse.json({ error: 'Berkas belum diunggah.' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      'Content-Type': file.contentType,
      'Content-Length': String(file.buffer.byteLength),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function POST(req: NextRequest) {
  await ensureSeeded();
  const auth = await requireApiAuth(req, 'sekolah', 'update');
  if ('error' in auth) return auth.error;

  const formData = await req.formData().catch(() => null);
  const assetType = parseAssetType(
    typeof formData?.get('type') === 'string' ? (formData.get('type') as string) : null
  );
  if (!assetType) {
    return NextResponse.json(
      { error: 'Pilih jenis aset (signature, stamp, regional_logo, atau school_logo).' },
      { status: 400 }
    );
  }

  const uploaded = formData?.get('file');
  if (!(uploaded instanceof File)) {
    return NextResponse.json(
      { error: 'Silakan pilih file gambar PNG/JPG/WebP terlebih dahulu.' },
      { status: 400 }
    );
  }

  if (uploaded.size > MAX_SCHOOL_ASSET_BYTES) {
    return NextResponse.json(
      { error: 'Ukuran gambar maksimal 2 MB.' },
      { status: 400 }
    );
  }

  const db = getDb();
  const [school] = await db.select().from(schools).limit(1);
  if (!school) {
    return NextResponse.json({ error: 'Data sekolah tidak ditemukan.' }, { status: 404 });
  }

  const previousPath = getAssetPathByType(school, assetType);
  const buffer = Buffer.from(await uploaded.arrayBuffer());

  let saved: { fileName: string; contentType: string };
  try {
    saved = saveSchoolAssetFile(assetType, buffer, previousPath);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menyimpan file gambar.' },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const updatePayload: Partial<typeof schools.$inferInsert> = { updatedAt: now };
  if (assetType === 'signature') {
    updatePayload.principalSignaturePath = saved.fileName;
    updatePayload.showPrincipalSignature = true;
  } else if (assetType === 'stamp') {
    updatePayload.schoolStampPath = saved.fileName;
    updatePayload.showSchoolStamp = true;
  } else if (assetType === 'regional_logo') {
    updatePayload.regionalLogoPath = saved.fileName;
  } else if (assetType === 'school_logo') {
    updatePayload.schoolLogoPath = saved.fileName;
  }

  await db.update(schools).set(updatePayload).where(eq(schools.id, school.id));

  if (assetType === 'school_logo') {
    invalidateSchoolLogoCache();
  }

  const auditMap: Record<SchoolAssetType, { action: string; details: string }> = {
    signature: {
      action: 'UPLOAD_PRINCIPAL_SIGNATURE',
      details: 'Mengunggah tanda tangan Kepala Sekolah untuk dokumen cetak.',
    },
    stamp: {
      action: 'UPLOAD_SCHOOL_STAMP',
      details: 'Mengunggah stempel resmi sekolah untuk dokumen cetak.',
    },
    regional_logo: {
      action: 'UPLOAD_REGIONAL_LOGO',
      details: 'Mengunggah lambang daerah (kiri) untuk kop surat resmi.',
    },
    school_logo: {
      action: 'UPLOAD_SCHOOL_LOGO',
      details: 'Mengunggah logo sekolah (kanan) untuk kop surat dan dokumen resmi.',
    },
  };

  await logAudit({
    userId: auth.user.id,
    actorName: auth.user.fullName,
    action: auditMap[assetType].action,
    entityType: 'school',
    entityId: school.id,
    details: auditMap[assetType].details,
  });

  return NextResponse.json({
    ok: true,
    type: assetType,
    fileName: saved.fileName,
    assetUrl: `/api/school/assets?type=${assetType}&v=${Date.now()}`,
  });
}

const toggleSchema = z.object({
  showPrincipalSignature: z.boolean().optional(),
  showSchoolStamp: z.boolean().optional(),
  showLetterhead: z.boolean().optional(),
  letterheadConfig: letterheadConfigSchema.optional(),
});

export async function PATCH(req: NextRequest) {
  await ensureSeeded();
  const auth = await requireApiAuth(req, 'sekolah', 'update');
  if ('error' in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Format pembaruan tidak valid.' }, { status: 400 });
  }

  const db = getDb();
  const [school] = await db.select().from(schools).limit(1);
  if (!school) {
    return NextResponse.json({ error: 'Data sekolah tidak ditemukan.' }, { status: 404 });
  }

  const nextShowSig = parsed.data.showPrincipalSignature ?? school.showPrincipalSignature;
  const nextShowStamp = parsed.data.showSchoolStamp ?? school.showSchoolStamp;
  const nextShowLetterhead = parsed.data.showLetterhead ?? school.showLetterhead;
  const nextLetterheadConfig = parsed.data.letterheadConfig
    ? stringifyLetterheadConfig(parsed.data.letterheadConfig)
    : school.letterheadConfigJson || '';

  await db
    .update(schools)
    .set({
      showPrincipalSignature: nextShowSig,
      showSchoolStamp: nextShowStamp,
      showLetterhead: nextShowLetterhead,
      letterheadConfigJson: nextLetterheadConfig,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schools.id, school.id));

  await logAudit({
    userId: auth.user.id,
    actorName: auth.user.fullName,
    action: parsed.data.letterheadConfig
      ? 'UPDATE_LETTERHEAD_CONFIG'
      : 'TOGGLE_PRINT_SIGNATURE_STAMP',
    entityType: 'school',
    entityId: school.id,
    details: parsed.data.letterheadConfig
      ? `Memperbarui desain kop surat resmi (preset: ${parsed.data.letterheadConfig.preset}).`
      : `Mengatur tampilan cetak: Kop Surat (${nextShowLetterhead ? 'On' : 'Off'}), Tanda Tangan (${nextShowSig ? 'On' : 'Off'}), Stempel (${nextShowStamp ? 'On' : 'Off'}).`,
  });

  return NextResponse.json({
    ok: true,
    showPrincipalSignature: nextShowSig,
    showSchoolStamp: nextShowStamp,
    showLetterhead: nextShowLetterhead,
    letterheadConfig: parseLetterheadConfig(nextLetterheadConfig),
    letterheadConfigJson: nextLetterheadConfig,
  });
}

export async function DELETE(req: NextRequest) {
  await ensureSeeded();
  const auth = await requireApiAuth(req, 'sekolah', 'update');
  if ('error' in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const assetType = parseAssetType(searchParams.get('type'));
  if (!assetType) {
    return NextResponse.json({ error: 'Parameter jenis aset tidak valid.' }, { status: 400 });
  }

  const db = getDb();
  const [school] = await db.select().from(schools).limit(1);
  if (!school) {
    return NextResponse.json({ error: 'Data sekolah tidak ditemukan.' }, { status: 404 });
  }

  const currentPath = getAssetPathByType(school, assetType);
  deleteSchoolAssetFile(currentPath);

  const now = new Date().toISOString();
  const clearPayload: Partial<typeof schools.$inferInsert> = { updatedAt: now };
  if (assetType === 'signature') clearPayload.principalSignaturePath = '';
  else if (assetType === 'stamp') clearPayload.schoolStampPath = '';
  else if (assetType === 'regional_logo') clearPayload.regionalLogoPath = '';
  else if (assetType === 'school_logo') clearPayload.schoolLogoPath = '';

  await db.update(schools).set(clearPayload).where(eq(schools.id, school.id));

  if (assetType === 'school_logo') {
    invalidateSchoolLogoCache();
  }

  const deleteAuditMap: Record<SchoolAssetType, { action: string; details: string }> = {
    signature: {
      action: 'DELETE_PRINCIPAL_SIGNATURE',
      details: 'Menghapus gambar tanda tangan Kepala Sekolah.',
    },
    stamp: {
      action: 'DELETE_SCHOOL_STAMP',
      details: 'Menghapus gambar stempel sekolah.',
    },
    regional_logo: {
      action: 'DELETE_REGIONAL_LOGO',
      details: 'Menghapus gambar lambang daerah.',
    },
    school_logo: {
      action: 'DELETE_SCHOOL_LOGO',
      details: 'Menghapus logo sekolah unggahan dan kembali ke logo bawaan.',
    },
  };

  await logAudit({
    userId: auth.user.id,
    actorName: auth.user.fullName,
    action: deleteAuditMap[assetType].action,
    entityType: 'school',
    entityId: school.id,
    details: deleteAuditMap[assetType].details,
  });

  return NextResponse.json({ ok: true, type: assetType });
}
