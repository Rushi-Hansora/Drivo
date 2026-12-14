import {
  beginNetworkTransfer,
  completeNetworkTransfer,
  updateNetworkTransfer,
} from '@/lib/network/network-progress';

export interface ApiErrorPayload {
  code: string;
  message: string;
  requestId?: string;
  details?: unknown;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly requestId?: string;
  public readonly details?: unknown;
  public readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    status: number,
    code: string,
    requestId?: string,
    details?: unknown,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

interface AuthClientBridge {
  getAccessToken: () => string | null;
  refreshAccessToken: () => Promise<string | null>;
  onSessionEnded: () => void;
  onReauthRequired: () => void;
}

let bridge: AuthClientBridge = {
  getAccessToken: () => null,
  refreshAccessToken: async () => null,
  onSessionEnded: () => {},
  onReauthRequired: () => {},
};

export function configureApiAuthBridge(nextBridge: AuthClientBridge): void {
  bridge = nextBridge;
}

let activeRequestCount = 0;
const loadingListeners = new Set<() => void>();

function notifyLoadingListeners(): void {
  for (const listener of loadingListeners) {
    listener();
  }
}

export function getActiveRequestCount(): number {
  return activeRequestCount;
}

export function subscribeGlobalLoading(listener: () => void): () => void {
  loadingListeners.add(listener);
  return () => {
    loadingListeners.delete(listener);
  };
}

function createRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

export interface ApiFetchOptions extends RequestInit {
  skipAuth?: boolean;
  skipAuthRetry?: boolean;
  suppressAuthRedirect?: boolean;
  skipGlobalLoader?: boolean;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<{ data: T; requestId: string }> {
  return executeFetch<T>(path, options, false);
}

async function executeFetch<T>(
  path: string,
  options: ApiFetchOptions,
  hasRetried: boolean,
): Promise<{ data: T; requestId: string }> {
  const {
    skipAuth = false,
    skipAuthRetry = false,
    suppressAuthRedirect = false,
    skipGlobalLoader = false,
    ...init
  } = options;

  if (!skipGlobalLoader) {
    activeRequestCount += 1;
    notifyLoadingListeners();
  }
  const transferId = beginNetworkTransfer();
  let transferredBytes = 0;

  try {
    const requestId = createRequestId();
    const headers = new Headers(init.headers);

    headers.set('X-Requested-With', 'drivo');
    if (!headers.has('X-Request-Id')) {
      headers.set('X-Request-Id', requestId);
    }
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    if (!skipAuth) {
      const token = bridge.getAccessToken();
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }

    const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/$/, '');
    const response = await fetch(`${apiBase}/api/v1${path}`, {
      ...init,
      headers,
      credentials: 'include',
      cache: init.cache ?? 'no-store',
    });

    const resolvedRequestId = response.headers.get('X-Request-Id') ?? requestId;
    const rawContentLength = response.headers.get('Content-Length');
    const expectedBytes = rawContentLength ? Number.parseInt(rawContentLength, 10) : 0;

    if (response.status === 204) {
      return {
        data: undefined as T,
        requestId: resolvedRequestId,
      };
    }

    let rawPayload: Record<string, unknown> = {};
    if (response.body) {
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let loaded = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        if (value) {
          chunks.push(value);
          loaded += value.byteLength;
          updateNetworkTransfer(
            transferId,
            loaded,
            Number.isFinite(expectedBytes) && expectedBytes > 0 ? expectedBytes : undefined,
          );
        }
      }
      transferredBytes = loaded;
      const merged = new Uint8Array(loaded);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }
      const decodedText = new TextDecoder().decode(merged);
      if (decodedText.trim().length > 0) {
        try {
          rawPayload = JSON.parse(decodedText) as Record<string, unknown>;
        } catch {
          rawPayload = {};
        }
      }
    } else {
      rawPayload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    }

    if (!response.ok) {
      const errorObj = rawPayload.error as ApiErrorPayload | undefined;
      const code = errorObj?.code ?? 'API_ERROR';
      const message = errorObj?.message ?? 'API request failed';
      const errRequestId = errorObj?.requestId ?? resolvedRequestId;

      if (response.status === 401 && code === 'TOKEN_EXPIRED' && !hasRetried && !skipAuthRetry) {
        const refreshedToken = await bridge.refreshAccessToken();
        if (refreshedToken) {
          return executeFetch<T>(path, options, true);
        }
        if (!suppressAuthRedirect) {
          bridge.onSessionEnded();
        }
      } else if (response.status === 401 && code === 'SESSION_REVOKED' && !suppressAuthRedirect) {
        bridge.onSessionEnded();
      } else if (response.status === 403 && code === 'REAUTH_REQUIRED' && !suppressAuthRedirect) {
        bridge.onReauthRequired();
      }

      const rawRetryAfter =
        response.headers.get('Retry-After') ?? response.headers.get('RateLimit-Reset');
      let retryAfterSeconds: number | undefined;
      if (rawRetryAfter) {
        const parsed = Number.parseInt(rawRetryAfter, 10);
        if (Number.isFinite(parsed) && parsed > 0) {
          retryAfterSeconds = parsed;
        }
      }

      throw new ApiClientError(
        message,
        response.status,
        code,
        errRequestId,
        errorObj?.details,
        retryAfterSeconds,
      );
    }

    const resolvedData =
      rawPayload &&
      typeof rawPayload === 'object' &&
      'success' in rawPayload &&
      'data' in rawPayload
        ? (rawPayload.data as T)
        : (rawPayload as T);

    return {
      data: resolvedData,
      requestId: resolvedRequestId,
    };
  } finally {
    completeNetworkTransfer(transferId, transferredBytes);
    if (!skipGlobalLoader) {
      activeRequestCount = Math.max(0, activeRequestCount - 1);
      notifyLoadingListeners();
    }
  }
}
