package com.pravegdynamics.terrain;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/**
 * In-memory representation of a single pre-cropped DEM raster tile.
 *
 * <p>Rows are ordered north-to-south (row 0 is {@code latTop}).
 * Columns are ordered west-to-east (col 0 is {@code lonLeft}).
 * Values are float32 elevations in metres above mean sea level.
 */
public final class TerrainGrid {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Header(
            int version,
            String source,
            String licence,
            String crs,
            int rows,
            int cols,
            double latTop,
            double lonLeft,
            double pixelSizeLat,
            double pixelSizeLon,
            double latBottom,
            double lonRight,
            String dtype,
            String rowOrder) {
    }

    private final String id;
    private final Header header;
    private final float[] elevations;

    private TerrainGrid(String id, Header header, float[] elevations) {
        this.id = id;
        this.header = header;
        this.elevations = elevations;
    }

    /**
     * Loads a {@link TerrainGrid} from a parsed {@link Header} and raw little-endian
     * float32 bytes.
     */
    public static TerrainGrid fromBytes(String id, Header header, byte[] rawBytes) {
        int expectedCount = header.rows() * header.cols();
        if (rawBytes.length != expectedCount * Float.BYTES) {
            throw new IllegalArgumentException(String.format(
                    "DEM grid '%s' byte length %d does not match %dx%d float32 (%d bytes)",
                    id, rawBytes.length, header.rows(), header.cols(), expectedCount * Float.BYTES));
        }

        float[] data = new float[expectedCount];
        ByteBuffer.wrap(rawBytes)
                .order(ByteOrder.LITTLE_ENDIAN)
                .asFloatBuffer()
                .get(data);
        return new TerrainGrid(id, header, data);
    }

    public String id() {
        return id;
    }

    public Header header() {
        return header;
    }

    /**
     * Returns {@code true} if {@code (lat, lon)} lies within the inclusive
     * bounding box of this grid.
     */
    public boolean covers(double lat, double lon) {
        double latMin = header.latTop() - (header.rows() - 1) * header.pixelSizeLat();
        double lonMax = header.lonLeft() + (header.cols() - 1) * header.pixelSizeLon();
        // Allow small half-pixel tolerance at edges or strict grid bounds:
        return lat >= Math.min(header.latBottom(), latMin) - 1e-9
                && lat <= header.latTop() + 1e-9
                && lon >= header.lonLeft() - 1e-9
                && lon <= Math.max(header.lonRight(), lonMax) + 1e-9;
    }

    /**
     * Bilinearly interpolates elevation at {@code (lat, lon)}.
     *
     * <p>Coordinates outside the grid cell centres up to the outer bounding box
     * are clamped to the nearest edge cell.
     */
    public double interpolate(double lat, double lon) {
        double r = (header.latTop() - lat) / header.pixelSizeLat();
        double c = (lon - header.lonLeft()) / header.pixelSizeLon();

        // Clamp to [0, rows - 1] and [0, cols - 1]
        r = Math.max(0.0, Math.min(header.rows() - 1.0, r));
        c = Math.max(0.0, Math.min(header.cols() - 1.0, c));

        int r0 = (int) Math.floor(r);
        int c0 = (int) Math.floor(c);
        int r1 = Math.min(r0 + 1, header.rows() - 1);
        int c1 = Math.min(c0 + 1, header.cols() - 1);

        double dr = r - r0;
        double dc = c - c0;

        float v00 = get(r0, c0);
        float v01 = get(r0, c1);
        float v10 = get(r1, c0);
        float v11 = get(r1, c1);

        double top = v00 * (1.0 - dc) + v01 * dc;
        double bottom = v10 * (1.0 - dc) + v11 * dc;
        return top * (1.0 - dr) + bottom * dr;
    }

    private float get(int row, int col) {
        return elevations[row * header.cols() + col];
    }
}
