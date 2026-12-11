package com.pravegdynamics.weather;

import java.time.Instant;

/**
 * Wind forecast at glide altitude, with vector components pointing
 * <em>toward</em> which the wind blows.
 */
public record WindForecast(
        double eastMs,
        double northMs,
        double speedMs,
        double toDegrees,
        String source,
        Instant fetchedAt,
        boolean stale) {
}
