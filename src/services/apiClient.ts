export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: Record<string, unknown>;
  error_code?: string;
  details?: Array<{ field?: string; issue: string }>;
}

export class ApiClientError extends Error {
  status: number;
  errorCode: string;
  details?: Array<{ field?: string; issue: string }>;

  constructor(
    status: number,
    errorCode: string,
    message: string,
    details?: Array<{ field?: string; issue: string }>
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errorCode = errorCode;
    this.details = details;
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = fetch('/api/v1/auth/refresh', {
    method: 'POST',
    credentials: 'include',
  })
    .then((res) => res.ok)
    .catch(() => false)
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  allowRetry = true
): Promise<ApiEnvelope<T>> {
  const isFormData = options.body instanceof FormData;
  const headers = new Headers(options.headers);
  if (!isFormData && !headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  if (
    res.status === 401 &&
    allowRetry &&
    !path.includes('/auth/login') &&
    !path.includes('/auth/refresh') &&
    !path.includes('/auth/logout')
  ) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return apiRequest<T>(path, options, false);
    }
  }

  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!res.ok || !json || !json.success) {
    throw new ApiClientError(
      res.status,
      json?.error_code || 'REQUEST_FAILED',
      json?.message || `Permintaan gagal (HTTP ${res.status})`,
      json?.details
    );
  }

  return json;
}

export async function uploadReceiptFile(file: File): Promise<{
  receipt_url: string;
  receipt_name: string;
}> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await apiRequest<{
    receipt_url: string;
    receipt_name: string;
  }>('/api/v1/transactions/upload-receipt', {
    method: 'POST',
    body: formData,
  });

  return res.data;
}

export async function downloadMonthlyReportPdf(params: {
  month: number;
  year: number;
  pocketId?: string;
  userId?: string;
}): Promise<void> {
  const query = new URLSearchParams({
    month: String(params.month),
    year: String(params.year),
  });
  if (params.pocketId && params.pocketId !== 'all') query.set('pocket_id', params.pocketId);
  if (params.userId && params.userId !== 'all') query.set('user_id', params.userId);

  const url = `/api/v1/reports/monthly/pdf?${query.toString()}`;
  let res = await fetch(url, { credentials: 'include', cache: 'no-store' });

  if (res.status === 401) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      res = await fetch(url, { credentials: 'include', cache: 'no-store' });
    }
  }

  if (!res.ok) {
    const errJson = (await res.json().catch(() => null)) as ApiEnvelope<unknown> | null;
    throw new ApiClientError(
      res.status,
      errJson?.error_code || 'PDF_DOWNLOAD_FAILED',
      errJson?.message || 'Gagal mengunduh laporan PDF.'
    );
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const mm = String(params.month).padStart(2, '0');
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `Laporan_Celengan_Kita_${params.year}-${mm}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}
