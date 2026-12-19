export class AuthError extends Error {
  constructor(public status: number, public code?: string) {
    super(code);
  }
}

interface RequestOptions {
  method?: 'POST' | 'PUT' | 'DELETE';
  body?: object;
  csrf?: string;
  version?: number;
  idempotencyKey?: string;
}

export async function api<T>(path: string, options?: RequestOptions, signal?: AbortSignal): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (options) headers.set('X-SecureLab-Request', '1');
  const isForm = options?.body instanceof FormData;
  if (options?.body && !isForm) headers.set('Content-Type', 'application/json');
  if (options?.csrf) headers.set('X-CSRF-Token', options.csrf);
  if (options?.version !== undefined) headers.set('If-Match', `"${options.version}"`);
  if (options?.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey);
  const response = await fetch('/api/v1' + path, {
    method: options ? options.method ?? 'POST' : 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers,
    signal,
    body: isForm ? options.body as FormData : options?.body ? JSON.stringify(options.body) : undefined,
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => null);
    throw new AuthError(response.status, failure?.code);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}
