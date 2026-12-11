// =====================================================================
// PravegDynamics — API types
// Hand-written to match the OpenAPI spec in docs/API.md.
// Keep in sync with the backend DTOs.
// =====================================================================

export type VerdictType = 'REACHABLE_WITH_MARGIN' | 'REACHABLE_TIGHT' | 'NOT_REACHABLE'

export interface GliderPreset {
  id: number
  name: string
  category: 'EN_B' | 'EN_C' | 'CCC' | 'CUSTOM'
  trimKmh: number
  sinkMs: number
  notes?: string
}

export interface Site {
  id: number
  name: string
  launchLat: number
  launchLon: number
  launchAltM: number
  landingLat: number
  landingLon: number
  landingAltM: number
  country?: string
  region?: string
  notes?: string
}

export interface LatLon {
  lat: number
  lon: number
}

export interface WindInfo {
  speedMs: number
  /** Meteorological "to" direction in degrees (0=N, 90=E). */
  toDegrees: number
  eastMs: number
  northMs: number
  source: 'forecast' | 'stub' | 'observed+forecast'
  fetchedAt: string
  stale: boolean
}

export interface PathPoint {
  lat: number
  lon: number
  heightM: number
  groundM: number
}

export interface PredictResponse {
  verdict: VerdictType
  reason: string
  /** Ratio r = distToCircleCenter / circleRadius. Values > 1 → NOT_REACHABLE. */
  ratio: number
  marginPct: number
  reachCircle: {
    centre: LatLon
    radiusM: number
  }
  glideRatio: number
  timeToGroundS: number
  wind: WindInfo
  clearance: {
    minM: number
    atDistanceM: number
  }
  path: PathPoint[] | null
  disclaimer: string
}

export interface PredictRequest {
  launch: { lat: number; lon: number; altitudeM: number }
  landing: { lat: number; lon: number }
  glider: { trimKmh: number; sinkMs: number }
  includePath: boolean
}

export interface ElevationLookupRequest {
  launch: { lat: number; lon: number }
  landing: { lat: number; lon: number }
}

export interface ElevationLookupResponse {
  launchAltitudeM: number
  landingAltitudeM: number
  heightAboveLandingM: number
}

export interface SaveFlightRequest {
  launchLat: number
  launchLon: number
  launchAltM: number
  landingLat: number
  landingLon: number
  landingAltM: number
  h0M: number
  gliderName?: string
  trimKmh: number
  sinkMs: number
  note?: string
  verdictSnapshot: PredictResponse
}

export interface ApiError {
  type: string
  title: string
  status: number
  detail: string
}

export interface UserProfile {
  id: number
  email: string
  fullName: string
}

export interface AuthResponse {
  token: string
  user: UserProfile
}

export interface RegisterRequest {
  email: string
  fullName: string
  password: string
}

export interface LoginRequest {
  email: string
  password: string
}
