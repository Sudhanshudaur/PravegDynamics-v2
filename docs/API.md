# PravegDynamics API Contract (`/api/v1`)

Interactive OpenAPI / Swagger UI is served at `/swagger-ui.html` (and raw OpenAPI JSON at `/api/v1/api-docs`).

All 4xx/5xx errors return **RFC 7807 Problem Detail** JSON (`type`, `title`, `status`, `detail`).

---

## Endpoints

### `GET /api/v1/gliders`
Returns the glider polar presets loaded from `data/gliders.json`.

### `GET /api/v1/sites`
Returns the example flying sites loaded from `data/sites.json`.

### `POST /api/v1/terrain/elevations`
Resolves launch and landing DEM elevations for custom coordinates.

**Request:**
```json
{
  "launch": { "lat": 32.0506, "lon": 76.9219 },
  "landing": { "lat": 31.9843, "lon": 76.9611 }
}
```

**Response:**
```json
{
  "launchAltitudeM": 2420.0,
  "landingAltitudeM": 1370.0,
  "heightAboveLandingM": 1050.0
}
```

The frontend must send the absolute `launch.altitudeM` value to prediction requests. `h0M` is derived as `launchAltitudeM - landingAltitudeM`; it is not a substitute for launch MSL altitude.

### `POST /api/v1/predict`
Computes the glide-reach verdict, wind-drifted reach circle, minimum terrain clearance, and optional simulated path.

**Request:**
```json
{
  "launch": { "lat": 32.0506, "lon": 76.9219, "altitudeM": 2600 },
  "landing": { "lat": 31.9843, "lon": 76.9611 },
  "glider": { "trimKmh": 36.0, "sinkMs": 1.11 },
  "includePath": true
}
```
*(You may pass `gliderId` instead of `glider`.)*

**Error Codes:**
- `400 Bad Request` — Invalid coordinates, negative/zero sink rate, `altitudeM <= DEM(launch)`, or wind speed `> 40 m/s`.
- `422 Unprocessable Entity` — Launch or landing point outside all loaded DEM grids.
- `503 Service Unavailable` — Open-Meteo unreachable and no cached forecast exists.

### `POST /api/v1/predict/compare-winds`
Evaluates the same flight across a list of along-track wind speeds (`windSpeedsMs`) for the wind-sensitivity curve.

### `POST /api/v1/flights` & `GET /api/v1/flights`
Saves a planned flight with its verdict snapshot to MySQL (`saved_flights`) and lists the 50 most recent plans.

### `GET /actuator/health`
Spring Boot Actuator health endpoint.
