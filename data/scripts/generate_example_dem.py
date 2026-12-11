#!/usr/bin/env python3
"""
Generate synthetic example DEM grids for the two example sites in data/sites.json
so the dev environment works out-of-the-box without downloading 100 MB GeoTIFFs.

For real flying sites, replace these with cropped Copernicus DEM GLO-30 tiles
using data/scripts/crop_dem.py (see docs/DATA.md).
"""
import json
import math
import struct
from pathlib import Path


def write_synthetic_site(outdir: Path, name: str, lat_min: float, lon_min: float,
                         lat_max: float, lon_max: float,
                         launch_lat: float, launch_lon: float, launch_alt: float,
                         landing_lat: float, landing_lon: float, landing_alt: float) -> None:
    outdir.mkdir(parents=True, exist_ok=True)
    rows, cols = 60, 60
    pix_lat = (lat_max - lat_min) / (rows - 1)
    pix_lon = (lon_max - lon_min) / (cols - 1)

    # Smooth mountain slope from launch_alt down to landing_alt
    buf = bytearray()
    for r in range(rows):
        lat = lat_max - r * pix_lat
        for c in range(cols):
            lon = lon_min + c * pix_lon
            d_launch = math.hypot(lat - launch_lat, lon - launch_lon)
            d_land = math.hypot(lat - landing_lat, lon - landing_lon)
            total = d_launch + d_land + 1e-9
            w_land = d_launch / total
            elev = launch_alt * (1.0 - w_land) + landing_alt * w_land
            # Add a gentle mid-valley bump
            elev += 40.0 * math.sin((lat - lat_min) * 40.0) * math.cos((lon - lon_min) * 40.0)
            elev = max(landing_alt - 50.0, elev)
            buf.extend(struct.pack("<f", elev))

    (outdir / "grid.bin").write_bytes(bytes(buf))
    header = {
        "version": 1,
        "source": f"Synthetic example grid for {name} (replace with Copernicus DEM GLO-30)",
        "licence": "Example synthetic data only",
        "crs": "EPSG:4326",
        "rows": rows,
        "cols": cols,
        "latTop": lat_max,
        "lonLeft": lon_min,
        "pixelSizeLat": pix_lat,
        "pixelSizeLon": pix_lon,
        "latBottom": lat_min,
        "lonRight": lon_max,
        "dtype": "float32",
        "rowOrder": "north_to_south",
    }
    (outdir / "header.json").write_text(json.dumps(header, indent=2))
    print(f"Wrote synthetic DEM grid to {outdir}")


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[2]
    for base in [root / "data" / "dem", root / "backend" / "src" / "test" / "resources" / "dem"]:
        write_synthetic_site(
            base / "bir_billing", "Billing - Bir",
            31.90, 76.85, 32.12, 77.05,
            32.0506, 76.9219, 2420.0,
            31.9843, 76.9611, 1370.0,
        )
        write_synthetic_site(
            base / "kamshet_shelar", "Kamshet - Shelar",
            18.60, 73.50, 18.74, 73.64,
            18.6766, 73.5674, 1050.0,
            18.6612, 73.5513, 540.0,
        )
