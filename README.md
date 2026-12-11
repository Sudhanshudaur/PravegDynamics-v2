# PravegDynamics

**Paragliding glide-reach decision support web application.**

> **Disclaimer:** Decision support only. Not a safety guarantee. Thermals, gusts and local conditions are not modelled. Pilot judgement and official weather briefings take priority.

---

## Architecture

```mermaid
flowchart LR
    UI["React 18 PWA\n(Leaflet + Recharts + Zustand)"] -->|REST /api/v1| API["Spring Boot 3\nPredictController"]
    API --> Engine["GlideEngine\n(Pure Java)"]
    API --> Terrain["TerrainService\n(Pre-cropped DEM .bin)"]
    API --> Weather["WeatherClient\n(Open-Meteo + Caffeine + Bucket4j)"]
    API --> MySQL[("MySQL 8\nSaved Flights")]
    UI -.->|Offline| IDB[("IndexedDB + Workbox")]
```

---

## Quick Start (Under 10 Commands)

```bash
# 1. Copy environment template
cp .env.example .env

# 2. Start MySQL (optional for dev; H2 test profile works standalone)
docker compose up -d mysql

# 3. Generate synthetic example DEM grids (if not already present)
python data/scripts/generate_example_dem.py

# 4. Run backend tests
cd backend && mvn test -Dspring.profiles.active=test

# 5. Start backend (dev profile with stub wind)
mvn spring-boot:run -Dspring-boot.run.profiles=dev

# 6. Install & test frontend (in a new terminal)
cd frontend && pnpm install && pnpm test

# 7. Start frontend dev server
pnpm dev
```

Open **http://localhost:5173** (and Swagger UI at **http://localhost:8080/swagger-ui.html**).

---

## Plain-Language Physics

1. **Wind-Drifted Reach Circle (Step A):** Knowing your glider's trim speed and sink rate, the app calculates how many seconds you can stay airborne before reaching landing elevation. Wind pushes your reachable area downwind during that time. Your landing field must fall inside $80\%$ of that wind-drifted circle (`margin = 0.8`). If it's in the outer $85\text{–}100\%$ band (`r > 0.85`, a configurable heuristic), the verdict is **tight**.
2. **Terrain Clearance (Step B):** Along the straight line from launch to landing, the app checks 100 points against the pre-cropped Copernicus DEM to verify at least **50 m** of clearance above terrain (ignoring wind as a conservative check).
3. **Path Simulation:** For reachable flights, a 1-second step simulation steers toward the landing field while correcting for wind drift, producing the altitude-coloured map track and terrain profile.

---

## Documentation

- [Physics Specification](docs/PHYSICS.md)
- [API Contract](docs/API.md)
- [Data Sources & Licences](docs/DATA.md)
- [Privacy Policy (DPDPA 2023)](docs/PRIVACY.md)
