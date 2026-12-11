package com.pravegdynamics.common;

/** Thrown when input is semantically invalid (HTTP 400). */
public class BadRequestException extends RuntimeException {

    private final String slug;

    public BadRequestException(String slug, String message) {
        super(message);
        this.slug = slug;
    }

    public String getSlug() {
        return slug;
    }

    // ---- Factory helpers ----

    public static BadRequestException negativeSinkRate() {
        return new BadRequestException("invalid-sink-rate",
                "Sink rate must be positive (greater than 0 m/s).");
    }

    public static BadRequestException launchAltitudeTooLow() {
        return new BadRequestException("invalid-launch-altitude",
                "Launch altitude must be above the ground at the launch point (h0 > DEM elevation).");
    }

    public static BadRequestException windTooHigh(double limitMs) {
        return new BadRequestException("wind-too-high",
                String.format("Wind speed exceeds the sanity limit of %.0f m/s. " +
                        "Please check your inputs.", limitMs));
    }

    public static BadRequestException invalidGlider(String detail) {
        return new BadRequestException("invalid-glider", detail);
    }
}
