#!/usr/bin/env python3
"""
crop_dem.py — Crop a Copernicus DEM GLO-30 GeoTIFF to a bounding box
and save as a compact binary grid + JSON header for use by TerrainService.

Usage:
    python crop_dem.py \
        --tiff path/to/raw/tile.tif \
        --bbox "lat_min,lon_min,lat_max,lon_max" \
        --outdir data/dem/my_site

Requirements (see requirements.txt):
    rasterio, numpy, pyproj

Output files:
    <outdir>/grid.bin   — raw float32, row-major, row=north-to-south
    <outdir>/header.json — grid metadata for TerrainService

Copernicus DEM GLO-30:
    Download from: https://sentinels.copernicus.eu/web/sentinel/missions/copernicus-dem
    Free for any use. Attribution required. See docs/DATA.md.

IMPORTANT: Copernicus DEM is a Digital Surface Model (DSM), not a bare-earth
Digital Terrain Model (DTM). It includes vegetation and buildings. This is
documented in docs/DATA.md and shown as a note in the UI.
"""

import argparse
import json
import struct
import sys
from pathlib import Path

try:
    import numpy as np
    import rasterio
    from rasterio.windows import from_bounds
    from rasterio.transform import rowcol
except ImportError:
    print("ERROR: Missing dependencies. Run: pip install rasterio numpy")
    sys.exit(1)


def parse_bbox(s: str) -> tuple[float, float, float, float]:
    parts = [float(x.strip()) for x in s.split(",")]
    if len(parts) != 4:
        raise ValueError(f"Expected 4 comma-separated values, got: {s!r}")
    lat_min, lon_min, lat_max, lon_max = parts
    return lat_min, lon_min, lat_max, lon_max


def crop_dem(tiff_path: str, bbox: tuple, outdir: str) -> None:
    lat_min, lon_min, lat_max, lon_max = bbox
    out = Path(outdir)
    out.mkdir(parents=True, exist_ok=True)

    with rasterio.open(tiff_path) as src:
        # Copernicus DEM tiles are in EPSG:4326 (WGS 84 geographic).
        window = from_bounds(lon_min, lat_min, lon_max, lat_max, transform=src.transform)
        data = src.read(1, window=window)  # first band = elevation
        transform = src.window_transform(window)

        rows, cols = data.shape
        # Replace nodata values with 0 (sea level fallback).
        nodata = src.nodata
        if nodata is not None:
            data = np.where(data == nodata, 0.0, data)

        # Ensure row order is north-to-south (standard rasterio row 0 = top = north).
        # If the transform has a positive y step, flip.
        if transform.e > 0:
            data = np.flipud(data)
            # Recalculate the transform origin to the new top.
            top_lat = lat_min
        else:
            top_lat = lat_max

        grid_bin = out / "grid.bin"
        grid_bin.write_bytes(data.astype(np.float32).tobytes())

        pixel_size_lat = abs(transform.e)  # degrees per row (south step magnitude)
        pixel_size_lon = abs(transform.a)  # degrees per col (east step magnitude)

        header = {
            "version": 1,
            "source": "Copernicus DEM GLO-30 (DSM, includes vegetation/buildings)",
            "licence": "Free for any use. See docs/DATA.md for attribution.",
            "crs": "EPSG:4326",
            "rows": rows,
            "cols": cols,
            "latTop": top_lat,
            "lonLeft": lon_min,
            "pixelSizeLat": pixel_size_lat,
            "pixelSizeLon": pixel_size_lon,
            "latBottom": lat_min,
            "latTop_": lat_max,
            "lonRight": lon_max,
            "dtype": "float32",
            "rowOrder": "north_to_south",
        }
        (out / "header.json").write_text(json.dumps(header, indent=2))

        print(f"✓ Cropped DEM written to {out}")
        print(f"  Rows={rows}, Cols={cols}")
        print(f"  Lat range: {lat_min:.4f} → {lat_max:.4f}")
        print(f"  Lon range: {lon_min:.4f} → {lon_max:.4f}")
        print(f"  Pixel size: {pixel_size_lat:.6f}° × {pixel_size_lon:.6f}°")


def main():
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--tiff", required=True, help="Input GeoTIFF path")
    parser.add_argument("--bbox", required=True,
                        help="Bounding box: lat_min,lon_min,lat_max,lon_max")
    parser.add_argument("--outdir", required=True, help="Output directory")
    args = parser.parse_args()

    bbox = parse_bbox(args.bbox)
    crop_dem(args.tiff, bbox, args.outdir)


if __name__ == "__main__":
    main()
