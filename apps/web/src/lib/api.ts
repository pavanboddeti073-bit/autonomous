const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const res = await fetch(`${API_BASE}/api/v1${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers || {}),
    },
  });

  const json = await res.json().catch(() => ({
    success: false,
    error: { code: 'NETWORK_ERROR', message: 'Unable to parse server response' },
  }));

  if (!res.ok || !json.success) {
    throw new Error(json?.error?.message || `Request failed with status ${res.status}`);
  }

  return json.data as T;
}

export function getApiBaseUrl(): string {
  return API_BASE;
}
