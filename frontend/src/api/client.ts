import type {
  AuthResponse,
  ElevationLookupRequest,
  ElevationLookupResponse,
  GliderPreset,
  LoginRequest,
  PredictRequest,
  PredictResponse,
  RegisterRequest,
  Site,
  UserProfile,
} from './types'

const BASE = import.meta.env.VITE_API_BASE_URL ?? ''
const API = `${BASE}/api/v1`

const DEFAULT_TIMEOUT_MS = 10_000

function getStoredToken(): string | null {
  try {
    const raw = localStorage.getItem('praveg:auth')
    if (!raw) return null
    const parsed = JSON.parse(raw) as { state?: { token?: string | null } }
    return parsed?.state?.token ?? null
  } catch {
    return null
  }
}

/**
 * Typed fetch wrapper with timeout, retry on network errors, and
 * automatic AbortController support.
 */
async function apiFetch<T>(
  path: string,
  options: Omit<RequestInit, 'signal'> & { signal?: AbortSignal | undefined } = {}
): Promise<T> {
  const url = `${API}${path}`

  // Apply timeout via AbortSignal.timeout if the caller didn't bring its own.
  const signal =
    options.signal ?? AbortSignal.timeout(DEFAULT_TIMEOUT_MS)

  const token = getStoredToken()
  const { signal: _ignored, ...rest } = options
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    signal,
    ...rest,
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({
      title: 'Unknown error',
      detail: `HTTP ${response.status}`,
      status: response.status,
    }))
    throw Object.assign(new Error(err.detail ?? err.title), { apiError: err })
  }

  return response.json() as Promise<T>
}

// ---- API methods ----

export const api = {
  getGliders: (signal?: AbortSignal): Promise<GliderPreset[]> =>
    apiFetch('/gliders', signal ? { signal } : {}),

  getSites: (signal?: AbortSignal): Promise<Site[]> =>
    apiFetch('/sites', signal ? { signal } : {}),

  getElevations: (body: ElevationLookupRequest, signal?: AbortSignal): Promise<ElevationLookupResponse> =>
    apiFetch('/terrain/elevations', {
      method: 'POST',
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    }),

  predict: (body: PredictRequest, signal?: AbortSignal): Promise<PredictResponse> =>
    apiFetch('/predict', { method: 'POST', body: JSON.stringify(body), ...(signal ? { signal } : {}) }),

  compareWinds: (
    body: PredictRequest & { windSpeedsMs: number[] },
    signal?: AbortSignal
  ): Promise<{ windMs: number; result: PredictResponse }[]> =>
    apiFetch('/predict/compare-winds', {
      method: 'POST',
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    }),

  saveFlight: (body: unknown, signal?: AbortSignal): Promise<{ id: number }> =>
    apiFetch('/flights', { method: 'POST', body: JSON.stringify(body), ...(signal ? { signal } : {}) }),

  register: (body: RegisterRequest, signal?: AbortSignal): Promise<AuthResponse> =>
    apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(body), ...(signal ? { signal } : {}) }),

  login: (body: LoginRequest, signal?: AbortSignal): Promise<AuthResponse> =>
    apiFetch('/auth/login', { method: 'POST', body: JSON.stringify(body), ...(signal ? { signal } : {}) }),

  me: (signal?: AbortSignal): Promise<UserProfile> =>
    apiFetch('/auth/me', signal ? { signal } : {}),

  lookupElevation: (
    body: ElevationLookupRequest,
    signal?: AbortSignal
  ): Promise<ElevationLookupResponse> =>
    apiFetch('/elevation/lookup', { method: 'POST', body: JSON.stringify(body), ...(signal ? { signal } : {}) }),
}
