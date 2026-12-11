package com.pravegdynamics.common;

/** Thrown when a point is outside the loaded DEM tiles (HTTP 422). */
public class UnprocessableEntityException extends RuntimeException {

    private final String slug;

    public UnprocessableEntityException(String slug, String message) {
        super(message);
        this.slug = slug;
    }

    public String getSlug() {
        return slug;
    }

    public static UnprocessableEntityException pointOutsideDem(double lat, double lon) {
        // Coordinates are rounded to 2 decimals in the message to avoid logging precise locations.
        return new UnprocessableEntityException("point-outside-dem",
                String.format("The point at approximately (%.2f, %.2f) is outside all loaded " +
                        "DEM tiles. Please select a location within the supported area.", lat, lon));
    }
}
