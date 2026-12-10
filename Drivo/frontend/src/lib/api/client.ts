export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    requestId?: string;
    details?: unknown;
  };
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly requestId?: string;

  constructor(message: string, status: number, code: string, requestId?: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api/v1';

/**
 * Generates a lightweight correlation ID for tracing browser -> API calls.
 */
function createRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T; requestId: string }> {
  const requestId = createRequestId();
  const headers = new Headers(init.headers);
  if (!headers.has('X-Request-Id')) {
    headers.set('X-Request-Id', requestId);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    cache: init.cache ?? 'no-store',
  });

  const payload = (await response.json()) as ApiEnvelope<T>;
  const resolvedRequestId = response.headers.get('X-Request-Id') ?? requestId;

  if (!payload.data && !response.ok) {
    throw new ApiClientError(
      payload.error?.message ?? 'API request failed',
      response.status,
      payload.error?.code ?? 'API_ERROR',
      payload.error?.requestId ?? resolvedRequestId,
    );
  }

  return {
    data: payload.data as T,
    requestId: resolvedRequestId,
  };
}
