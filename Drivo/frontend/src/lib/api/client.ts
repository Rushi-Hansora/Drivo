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

  constructor(
    message: string,
    status: number,
    code: string,
    requestId?: string,
    details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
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
  const { skipAuth = false, skipAuthRetry = false, suppressAuthRedirect = false, ...init } = options;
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

  const response = await fetch(`/api/v1${path}`, {
    ...init,
    headers,
    credentials: 'same-origin',
    cache: init.cache ?? 'no-store',
  });

  const resolvedRequestId = response.headers.get('X-Request-Id') ?? requestId;

  if (response.status === 204) {
    return {
      data: undefined as T,
      requestId: resolvedRequestId,
    };
  }

  const rawPayload = (await response.json().catch(() => ({}))) as Record<string, unknown>;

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

    throw new ApiClientError(message, response.status, code, errRequestId, errorObj?.details);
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
}
