package com.pravegdynamics.weather;

/**
 * Meteorological wind conversions and pressure-level interpolation.
 */
public final class WindMath {

    /** Approximate standard-atmosphere altitude of 850 hPa, metres MSL. */
    public static final double ALT_850_HPA_M = 1500.0;
    /** Approximate standard-atmosphere altitude of 700 hPa, metres MSL. */
    public static final double ALT_700_HPA_M = 3000.0;

    private WindMath() {
    }

    /**
     * Converts meteorological wind ("from" degrees, clockwise from north) and
     * speed (m/s) into a Cartesian vector (east, north) pointing <em>toward</em>
     * which the wind blows.
     */
    public static double[] fromMeteorologicalToVector(double speedMs, double fromDegrees) {
        double toDegrees = (fromDegrees + 180.0) % 360.0;
        double toRad = Math.toRadians(toDegrees);
        double east = speedMs * Math.sin(toRad);
        double north = speedMs * Math.cos(toRad);
        return new double[]{east, north};
    }

    /**
     * Computes the "to" bearing in degrees [0, 360) from Cartesian (east, north).
     */
    public static double vectorToDegrees(double eastMs, double northMs) {
        double deg = Math.toDegrees(Math.atan2(eastMs, northMs));
        return (deg + 360.0) % 360.0;
    }

    /**
     * Linearly interpolates wind vectors between 850 hPa (~1500 m) and 700 hPa (~3000 m),
     * clamped outside [1500 m, 3000 m].
     */
    public static double[] interpolateByAltitude(
            double altitudeM,
            double east850, double north850,
            double east700, double north700) {
        double f = (altitudeM - ALT_850_HPA_M) / (ALT_700_HPA_M - ALT_850_HPA_M);
        f = Math.max(0.0, Math.min(1.0, f));
        double east = east850 + f * (east700 - east850);
        double north = north850 + f * (north700 - north850);
        return new double[]{east, north};
    }
}
