package com.pravegdynamics.terrain;

/**
 * Contract for querying ground elevation above sea level.
 *
 * <p>Implementations must be thread-safe and are expected to perform bilinear
 * interpolation from a pre-loaded raster grid.
 *
 * <p><strong>Note:</strong> The Copernicus DEM GLO-30 source is a Digital
 * Surface Model (DSM), not a bare-earth Digital Terrain Model. It includes
 * vegetation, buildings, and other structures. This is documented in
 * docs/DATA.md.
 */
public interface TerrainModel {

    /**
     * Returns the ground elevation at the given geographic coordinates,
     * in metres above mean sea level.
     *
     * @param lat latitude in decimal degrees (WGS 84)
     * @param lon longitude in decimal degrees (WGS 84)
     * @return elevation in metres
     * @throws com.pravegdynamics.common.UnprocessableEntityException if the
     *         point falls outside all loaded DEM tiles
     */
    double heightAt(double lat, double lon);

    /**
     * Returns {@code true} if the given coordinates fall within a loaded DEM tile.
     * Use this to check inputs before calling {@link #heightAt} if you want to
     * give a friendlier error than an exception.
     */
    boolean covers(double lat, double lon);
}
