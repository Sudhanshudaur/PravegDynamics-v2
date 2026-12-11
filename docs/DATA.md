# Data Sources, Licences, and Attribution

PravegDynamics relies exclusively on free-tier, open-data sources. No paid data or APIs are used.

---

## 1. Copernicus DEM GLO-30 (Terrain Elevation)

- **Source:** European Space Agency (ESA) / Copernicus Programme — Copernicus DEM GLO-30 (30 m resolution, WGS 84 / EPSG:4326).
- **Licence:** Free for any use (commercial or non-commercial) under the Copernicus DEM Licence.
- **Attribution:**
  > © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
- **Important Caveat (DSM vs. DTM):**
  Copernicus DEM GLO-30 is a **Digital Surface Model (DSM)**, not a bare-earth Digital Terrain Model (DTM). Elevations include tree canopies, vegetation, and buildings. Clearance calculations are therefore relative to the surface model.

### How to Download and Pre-Crop a DEM Tile

No live DEM API calls are made at runtime. Instead, tiles are cropped locally into a compact binary grid (`grid.bin`) + metadata (`header.json`):

1. Download the 1°×1° GeoTIFF tile(s) covering your flying site from the Copernicus Data Space Ecosystem or the AWS Open Data Registry (`s3://copernicus-dem-30m/`).
2. Install the Python dependencies:
   ```bash
   pip install -r data/requirements.txt
   ```
3. Run the crop script (example for Bir–Billing):
   ```bash
   python data/scripts/crop_dem.py \
     --tiff path/to/Copernicus_DSM_COG_10_N32_00_E076_00_DEM.tif \
     --bbox "31.90,76.80,32.15,77.10" \
     --outdir data/dem/bir_billing
   ```
4. Start the backend; `TerrainService` automatically scans `TERRAIN_DATA_DIR` (`./data/dem`) at startup and loads all subdirectories containing `header.json` and `grid.bin`.

---

## 2. Open-Meteo Forecast API (Wind Data)

- **Source:** [Open-Meteo](https://open-meteo.com/) Weather Forecast API (pressure-level winds at 850 hPa and 700 hPa).
- **Terms:** Free for non-commercial use without an API key, subject to fair-use rate limits (< 10,000 calls/day).
- **Attribution:**
  > Weather data by Open-Meteo.com (CC BY 4.0).
- **Rate-limit & Caching Protection:**
  - Forecasts are cached in Caffeine for **60 minutes** per coordinate rounded to 3 decimal places (~111 m).
  - Requests are guarded by a **Bucket4j** token bucket configured below 10,000 calls/day (`OPENMETEO_RATE_LIMIT_PER_DAY`, default `9000`) and a **Resilience4j** circuit breaker.

---

## 3. OpenStreetMap (Base Map Tiles)

- **Source:** OpenStreetMap contributors (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`).
- **Licence:** Open Database License (ODbL).
- **Attribution:**
  > © OpenStreetMap contributors.

---

## 4. Glider Polars (`data/gliders.json`) and Example Sites (`data/sites.json`)

- Glider presets (`EN-B Progression`, `EN-C Performance`, `CCC Competition`) are representative trim-speed values. Pilots must **verify against the manufacturer's certification sheet** for their specific wing and take-off weight.
- Example sites (`Billing – Bir`, `Kamshet – Shelar`) use illustrative coordinates and elevations and are **not surveyed**.
