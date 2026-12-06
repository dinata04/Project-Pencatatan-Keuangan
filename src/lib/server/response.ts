import { NextResponse } from 'next/server';
import type { ZodError } from 'zod';

export interface ApiMeta {
  page?: number;
  limit?: number;
  total_items?: number;
  total_pages?: number;
  [key: string]: unknown;
}

export interface ApiErrorDetail {
  field?: string;
  issue: string;
}

export function ok<T>(data: T, message = 'Berhasil', meta?: ApiMeta, status = 200) {
  const body: Record<string, unknown> = {
    success: true,
    message,
    data,
  };
  if (meta) body.meta = meta;
  return NextResponse.json(body, { status });
}

export function created<T>(data: T, message = 'Berhasil dibuat', meta?: ApiMeta) {
  return ok(data, message, meta, 201);
}

export function apiError(
  status: number,
  errorCode: string,
  message: string,
  details?: ApiErrorDetail[]
) {
  const body: Record<string, unknown> = {
    success: false,
    error_code: errorCode,
    message,
  };
  if (details && details.length > 0) {
    body.details = details;
  }
  return NextResponse.json(body, { status });
}

export function validationError(error: ZodError) {
  const details: ApiErrorDetail[] = error.issues.map((issue) => ({
    field: issue.path.join('.') || undefined,
    issue: issue.message,
  }));
  return apiError(400, 'VALIDATION_ERROR', details[0]?.issue || 'Input tidak valid', details);
}

export function sanitizeText(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .replace(/[<>]/g, '')
    .replace(/\u0000/g, '')
    .trim();
}

function formatRupiahSimple(n: number): string {
  return `Rp ${Math.abs(Math.round(n)).toLocaleString('id-ID')}`;
}

export function mapRpcError(error: { message?: string; code?: string } | null | undefined) {
  const raw = error?.message || 'Terjadi kesalahan pada server';

  if (error?.code === '23505') {
    return apiError(409, 'DUPLICATE_RESOURCE', 'Data sudah terdaftar (duplikat).');
  }

  if (error?.code === '22P02') {
    return apiError(400, 'INVALID_IDENTIFIER', 'Format ID tidak valid.');
  }

  const parts = raw.split('|');
  const code = parts[0]?.trim();
  const msg = parts[1]?.trim() || raw;

  switch (code) {
    case 'INSUFFICIENT_POCKET_BALANCE': {
      const available = Number(parts[2]);
      const requested = Number(parts[3]);
      const details: ApiErrorDetail[] =
        !Number.isNaN(available) && !Number.isNaN(requested)
          ? [
              {
                field: 'amount',
                issue: `Nominal ${formatRupiahSimple(requested)} melebihi saldo ${formatRupiahSimple(available)}`,
              },
            ]
          : [];
      return apiError(422, 'INSUFFICIENT_POCKET_BALANCE', msg, details);
    }
    case 'POCKET_HAS_BALANCE': {
      const bal = Number(parts[2]);
      return apiError(
        422,
        'POCKET_HAS_BALANCE',
        msg,
        !Number.isNaN(bal)
          ? [{ field: 'balance', issue: `Saldo kantong saat ini ${formatRupiahSimple(bal)}` }]
          : undefined
      );
    }
    case 'INVALID_TRANSFER':
      return apiError(422, 'INVALID_TRANSFER', msg);
    case 'LAST_ACTIVE_ADMIN':
      return apiError(422, 'LAST_ACTIVE_ADMIN', msg);
    case 'CANNOT_DELETE_SELF':
      return apiError(422, 'CANNOT_DELETE_SELF', msg);
    case 'USER_HAS_HISTORY':
      return apiError(422, 'USER_HAS_HISTORY', msg);
    case 'VALIDATION_ERROR':
      return apiError(400, 'VALIDATION_ERROR', msg);
    case 'FORBIDDEN':
      return apiError(403, 'FORBIDDEN', msg);
    case 'NOT_FOUND':
      return apiError(404, 'NOT_FOUND', msg);
    default:
      return apiError(500, 'INTERNAL_SERVER_ERROR', raw);
  }
}
