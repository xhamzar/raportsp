import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureSeeded } from '@/lib/server/db/seed';
import { hasUserPermission, logAudit, requireApiAuth } from '@/lib/server/auth/session';
import {
  checkForUpdates,
  executeSafeUpdateFlow,
  getUpdateSummary,
  isSystemUpdateAdmin,
  listUpdateLogs,
  maybeAutoCheckIfDailyStale,
  rollbackUpdateBackup,
  saveUpdateConfig,
} from '@/lib/server/services/update-service';
import { UPDATE_CHECK_INTERVALS, UPDATE_SOURCE_MODES } from '@/lib/update-checker';

const updateConfigSchema = z.object({
  sourceMode: z.enum(UPDATE_SOURCE_MODES),
  manifestUrl: z.string().trim().max(500).optional().default(''),
  githubRepo: z.string().trim().max(200).optional().default(''),
  checkInterval: z.enum(UPDATE_CHECK_INTERVALS),
});

const updateActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('check'),
    sourceMode: z.enum(UPDATE_SOURCE_MODES).optional(),
    manifestUrl: z.string().trim().max(500).optional(),
    githubRepo: z.string().trim().max(200).optional(),
  }),
  z.object({
    action: z.literal('apply_safe_update'),
    targetVersion: z.string().trim().max(32).optional(),
    notes: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('rollback'),
    fileName: z.string().trim().min(5).max(160),
    logId: z.number().int().positive().optional(),
    confirmed: z.literal(true),
  }),
]);

export async function GET(req: NextRequest) {
  await ensureSeeded();
  const auth = await requireApiAuth(req);
  if ('error' in auth) return auth.error;

  if (!isSystemUpdateAdmin(auth.user)) {
    return NextResponse.json(
      { error: 'Akses ditolak: pemeriksaan dan pembaruan versi hanya untuk Administrator.' },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const refreshIfStale = searchParams.get('refreshIfStale') === '1';
  const summary = refreshIfStale
    ? await maybeAutoCheckIfDailyStale()
    : await getUpdateSummary();
  const logs = await listUpdateLogs();

  return NextResponse.json({
    summary,
    logs,
    canCreateBackup: hasUserPermission(auth.user, 'backup', 'create'),
    canRollback: hasUserPermission(auth.user, 'backup', 'approve'),
  });
}

export async function PUT(req: NextRequest) {
  await ensureSeeded();
  const auth = await requireApiAuth(req);
  if ('error' in auth) return auth.error;

  if (!isSystemUpdateAdmin(auth.user)) {
    return NextResponse.json(
      { error: 'Akses ditolak: hanya Administrator yang dapat mengubah konfigurasi pembaruan.' },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = updateConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Konfigurasi pembaruan tidak valid.' },
      { status: 400 }
    );
  }

  const saved = await saveUpdateConfig(parsed.data);
  if (!saved.ok) {
    return NextResponse.json({ error: saved.error }, { status: 400 });
  }

  await logAudit({
    userId: auth.user.id,
    actorName: auth.user.fullName,
    action: 'UPDATE_CHECKER_CONFIG',
    entityType: 'system_update',
    details: `Menyimpan konfigurasi Update Checker (mode: ${parsed.data.sourceMode}, interval: ${parsed.data.checkInterval}).`,
  });

  return NextResponse.json({ ok: true, summary: saved.summary });
}

export async function POST(req: NextRequest) {
  await ensureSeeded();
  const auth = await requireApiAuth(req);
  if ('error' in auth) return auth.error;

  if (!isSystemUpdateAdmin(auth.user)) {
    return NextResponse.json(
      { error: 'Akses ditolak: fitur pembaruan aplikasi hanya tersedia untuk Administrator.' },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = updateActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Permintaan pembaruan tidak valid.' },
      { status: 400 }
    );
  }

  if (parsed.data.action === 'check') {
    const summary = await checkForUpdates({
      sourceMode: parsed.data.sourceMode,
      manifestUrl: parsed.data.manifestUrl,
      githubRepo: parsed.data.githubRepo,
    });
    await logAudit({
      userId: auth.user.id,
      actorName: auth.user.fullName,
      action: 'CHECK_APP_UPDATE',
      entityType: 'system_update',
      details: `Memeriksa pembaruan aplikasi: versi terpasang v${summary.currentVersion}, versi terbaru v${summary.latestVersion} (${summary.status}).`,
    });
    return NextResponse.json({ ok: true, summary });
  }

  if (parsed.data.action === 'apply_safe_update') {
    if (!hasUserPermission(auth.user, 'backup', 'create')) {
      return NextResponse.json(
        { error: 'Akses ditolak: Anda tidak memiliki izin membuat cadangan SQLite pra-update.' },
        { status: 403 }
      );
    }
    const result = await executeSafeUpdateFlow({
      user: auth.user,
      targetVersion: parsed.data.targetVersion,
      notes: parsed.data.notes,
    });
    const logs = await listUpdateLogs();
    const summary = await getUpdateSummary();
    return NextResponse.json({ ...result, logs, summary }, { status: 201 });
  }

  if (!hasUserPermission(auth.user, 'backup', 'approve')) {
    return NextResponse.json(
      {
        error:
          'Akses ditolak: hanya Super Administrator (izin backup:approve) yang dapat memulihkan database pra-update.',
      },
      { status: 403 }
    );
  }

  const rollbackRes = await rollbackUpdateBackup({
    user: auth.user,
    fileName: parsed.data.fileName,
    logId: parsed.data.logId,
  });
  if (!rollbackRes.ok) {
    return NextResponse.json({ error: rollbackRes.message }, { status: 400 });
  }
  const logs = await listUpdateLogs();
  return NextResponse.json({ ...rollbackRes, logs });
}
