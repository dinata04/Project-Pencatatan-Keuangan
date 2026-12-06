import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { apiError, created } from '@/lib/server/response';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);
const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'application/pdf': 'pdf',
};

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return apiError(400, 'FILE_REQUIRED', 'File struk wajib dilampirkan pada field "file".');
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return apiError(
        400,
        'INVALID_FILE_TYPE',
        'Format file tidak didukung. Hanya JPG, PNG, atau PDF yang diperbolehkan.',
        [{ field: 'file', issue: `MIME type ${file.type || 'unknown'} tidak diizinkan` }]
      );
    }

    if (file.size <= 0 || file.size > MAX_SIZE_BYTES) {
      return apiError(
        400,
        'FILE_TOO_LARGE',
        'Ukuran file maksimal 2MB.',
        [{ field: 'file', issue: `Ukuran file ${(file.size / 1024 / 1024).toFixed(2)}MB melebihi batas 2MB` }]
      );
    }

    const ext = EXT_BY_MIME[file.type] || 'bin';
    const objectPath = `${auth.user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const arrayBuffer = await file.arrayBuffer();

    const supabase = getSupabaseAdmin();
    const { error: uploadError } = await supabase.storage
      .from('receipts')
      .upload(objectPath, new Uint8Array(arrayBuffer), {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error('[upload-receipt] storage error:', uploadError);
      return apiError(500, 'STORAGE_UPLOAD_FAILED', 'Gagal mengunggah bukti transaksi ke storage.');
    }

    const { data: signedData } = await supabase.storage
      .from('receipts')
      .createSignedUrl(objectPath, 60 * 60 * 24 * 7);

    return created(
      {
        receipt_path: objectPath,
        receipt_url: `/api/v1/transactions/receipt?path=${encodeURIComponent(objectPath)}`,
        signed_url: signedData?.signedUrl || null,
        receipt_name: file.name,
        mime_type: file.type,
        size_bytes: file.size,
      },
      'Bukti transaksi berhasil diunggah.'
    );
  } catch (err) {
    console.error('[POST /api/v1/transactions/upload-receipt]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memproses unggahan struk.');
  }
}
