# PravegDynamics — Architecture, Data Flow & Calculations

> **Disclaimer:** Decision support only. Not a safety guarantee. Thermals, gusts and local conditions are not modelled. Pilot judgement and official weather briefings take priority.

---

## 1. System Overview

```mermaid
flowchart LR
    UI["Frontend (React 18 + Vite PWA)"] -->|REST /api/v1| API["Spring Boot 3 API"]
    UI -.->|Offline Fallback| IDB[("IndexedDB")]
    API --> Engine["GlideEngine (Java)"]
    API --> Terrain["TerrainService (DEM .bin)"]
    API --> Weather["WeatherClient (Open-Meteo / Stub)"]
    API --> DB[("MySQL 8 / H2")]
    UI -->|3D Basemap & DEM Tiles| Tiles["OSM + Mapzen Terrarium"]
```

### Stack & Responsibilities

| Layer | Technology | Role |
|---|---|---|
| **Frontend** | React 18, TypeScript, Vite, Zustand | Interactive planner UI, state management, offline caching |
| **2D / 3D Maps & Charts** | Leaflet, MapLibre GL + Three.js, Recharts | 2D reach circle, 3D glide ribbon, terrain elevation profile, wind sensitivity |
| **Backend API** | Spring Boot 3 (Java 21), Spring Security (JWT) | REST endpoints, validation, auth, saved flights |
| **Physics Engine** | Pure Java (`GlideEngine`) | Reachability verdict (Step A & B) and simulated glide path |
| **Weather** | Open-Meteo API + Caffeine + Bucket4j + Resilience4j | Live 850/700 hPa wind forecast with caching & rate limiting (or `StubWeatherClient` in dev/test) |
| **Terrain** | Pre-cropped float32 `.bin` DEM grids | In-memory bilinear elevation lookup (zero live DEM API calls) |
| **Database** | MySQL 8 (`Praveg V2`) + Flyway | User accounts and saved flights |

---

## 2. End-to-End Request Flow

1. **Disclaimer Gate & Routing** (`frontend/src/App.tsx`):
   - Users must accept the safety disclaimer before accessing `/`, `/setup`, `/planner`, `/login`, `/register`, or `/privacy`.
2. **Input & Debounce** (`frontend/src/hooks/usePredict.ts`):
   - Changing launch/landing coordinates, altitude, or glider parameters updates `plannerStore` (Zustand).
   - `usePredict` debounces changes by **300 ms** and aborts any in-flight request if inputs change again.
   - When coordinates change, it first calls `POST /api/v1/terrain/elevations` to sync launch and landing ground elevations, then calls `POST /api/v1/predict`.
3. **Offline Fallback** (`frontend/src/utils/offlineDb.ts`):
   - Every successful prediction is cached in IndexedDB. If the network or backend is unavailable, the last cached prediction is served with an offline indicator.
4. **Backend Execution** (`PredictController` -> `PredictService`):
   - Resolves glider polar (`GliderService`), ground elevations (`TerrainService`), and wind vector (`WeatherClient`).
   - Runs `GlideEngine.predict(...)` and returns `PredictResponse` (verdict, ratio, reach circle, clearance stats, wind, and simulated `path`).
5. **Visualization**:
   - **2D Map** (`MapView.tsx`): Draggable pins, wind-drifted reach circle, wind direction arrow, and altitude-colored polyline.
   - **3D Map** (`Map3DView.tsx`): MapLibre 3D terrain (`terrarium` raster-dem) + Three.js custom layer rendering the altitude-gradient glide tube, ground shadow, drop lines, and animated glider playback.
   - **Charts** (`TerrainProfilePanel.tsx`, `SensitivityPanel.tsx`): Elevation vs. distance profile with 50 m clearance band, and wind-speed sensitivity comparison (`/api/v1/predict/compare-winds`).

---

## 3. How Data Is Gathered & Calculated

### A. Weather / Wind Data (`OpenMeteoClient` & `WindMath`)

When `praveg.dev.use-stub-weather=false`:

1. **Cache & Rate Limit**:
   - Coordinates `(lat, lon)` are rounded to `3` decimal places (~111 m) for the cache key.
   - Cached for **60 minutes** in memory.
   - Protected by a **Bucket4j** daily rate limiter (`9,000` calls/day) and a **Resilience4j** circuit breaker (5 s connect/read timeout). On failure, stale cache is returned if available; otherwise HTTP `503`.
2. **API Call**:
   - `GET https://api.open-meteo.com/v1/forecast`
   - Query params: `hourly=windspeed_850hPa,winddirection_850hPa,windspeed_700hPa,winddirection_700hPa`, `wind_speed_unit=ms`, `forecast_days=1`.
3. **Meteorological-to-Vector Conversion** (`WindMath.fromMeteorologicalToVector`):
   - Open-Meteo reports meteorological **"from" degrees**. The engine converts this to a **"to" vector** $(w_e, w_n)$ pointing where the wind blows:
     $$\text{toDeg} = (\text{fromDeg} + 180) \bmod 360$$
     $$w_e = s \cdot \sin(\text{toRad}), \quad w_n = s \cdot \cos(\text{toRad})$$
4. **Altitude Interpolation** (`WindMath.interpolateByAltitude`):
   - Linearly interpolates between **850 hPa (~1,500 m MSL)** and **700 hPa (~3,000 m MSL)** based on `launch.altitudeM` (clamped outside `[1500, 3000]`).

*(In `dev` and `test` profiles with `praveg.dev.use-stub-weather=true`, `StubWeatherClient` returns the configured `stub-wind-east-ms` / `stub-wind-north-ms` values instead of calling Open-Meteo.)*

---

### B. Terrain Elevation Data (`TerrainService` & `TerrainGrid`)

1. **Startup Loading**:
   - `TerrainService` scans `TERRAIN_DATA_DIR` (`./data/dem`) at startup and loads each `grid.bin` (little-endian `float32` elevation matrix) and `header.json` metadata into memory.
2. **Bilinear Interpolation** (`TerrainGrid.interpolate`):
   - Converts `(lat, lon)` to fractional row/column coordinates `(r, c)` and bilinearly interpolates across the 4 nearest DEM cells.
3. **3D Map Terrain Anchoring** (`Map3DView.tsx`):
   - Because the backend's example DEM grids do not align identically with live Mapzen Terrarium 3D tiles, `Map3DView` samples the live MapLibre terrain at the launch and landing endpoints and interpolates the smooth glide altitude between them so the 3D track departs from the visible ridge and touches down on the visible landing field.

---

### C. Glide Physics & Path Simulation (`GlideEngine`)

1. **Local Metric Plane**:
   - Equirectangular projection centered on launch:
     $$x = (\text{lon} - \text{lon}_L) \cdot 111{,}320 \cdot \cos(\text{lat}_L), \quad y = (\text{lat} - \text{lat}_L) \cdot 111{,}320$$
2. **Derived Polar Quantities**:
   - Height above landing ground: $h_0 = A_{\text{launch}} - \text{DEM}(\text{landing})$
   - Still-air glide ratio: $G = v / s$
   - Still-air time to ground: $t = h_0 / s$
3. **Step A — Wind-Drifted Reach Circle**:
   - Drifted center: $\mathbf{c} = (w_e \cdot t,\; w_n \cdot t)$
   - Planning radius ($M = 0.8$): $R = M \cdot v \cdot t$
   - Reach ratio: $r = \|\mathbf{T} - \mathbf{c}\| / R$. If $r > 1.0 \rightarrow$ `NOT_REACHABLE`.
4. **Step B — Straight-Line Terrain Clearance**:
   - Samples `100` points along the straight line from launch to landing.
   - At fraction $f$, verifies $A_{\text{launch}} - \dfrac{f \cdot D}{G} \ge \text{DEM}(\mathbf{p}_f) + 50\text{ m}$. If violated $\rightarrow$ `NOT_REACHABLE`.
5. **Verdict**:
   - $r > 0.85 \rightarrow$ `REACHABLE_TIGHT`
   - Otherwise $\rightarrow$ `REACHABLE_WITH_MARGIN`
6. **Path Simulation** (`simulatePath` + `appendLandingApproach`):
   - Forward Euler simulation ($\Delta t = 1\text{ s}$) steering along a smooth curved glide corridor with wind-crabbing correction ($\mathbf{v}_a = v\mathbf{u} - \mathbf{w}$ normalized to $|\mathbf{v}_a| = v$, $\mathbf{v}_g = \mathbf{v}_a + \mathbf{w}$) and subtle vertical sink modulation.
   - If the glider arrives above the landing field, `appendLandingApproach` bleeds off remaining altitude via gentle S-turns down to ground level.
   - Uniformly downsampled to at most `500` `PathPoint`s.
