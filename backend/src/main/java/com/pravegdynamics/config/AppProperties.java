package com.pravegdynamics.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

/**
 * Strongly-typed binding for all {@code praveg.*} properties in application.yml.
 *
 * <p>Physics constants are documented in docs/PHYSICS.md. Do not change them
 * without updating that document and the corresponding golden tests.
 */
@ConfigurationProperties(prefix = "praveg")
public record AppProperties(
        Physics physics,
        Weather weather,
        Terrain terrain,
        Data data,
        Dev dev) {

    /** Core physics and simulation constants. */
    public record Physics(
            /** Planning margin applied to the glide envelope (0 < margin ≤ 1). */
            @Positive double margin,

            /** Minimum vertical clearance above terrain along the glide line, metres. */
            @Positive double clearanceM,

            /** Number of terrain sample points along the straight-line path (Step B). */
            @Min(10) @Max(10000) int terrainSamples,

            /** Simulation time step, seconds. */
            @Positive double simDt,

            /** Arrival radius from target, metres. */
            @Positive double arrivalRadiusM,

            /**
             * Ratio threshold above which the verdict is REACHABLE_TIGHT.
             * HEURISTIC — not certified; see docs/PHYSICS.md.
             */
            @Min(0) @Max(1) double tightRatioThreshold,

            /** Requests with wind speed above this value are rejected (m/s). */
            @Positive double maxWindSpeedMs,

            /** Safety cap on path simulation steps. */
            @Positive int maxSimSteps,

            /** Maximum path points returned to the frontend after downsampling. */
            @Positive int maxPathPoints) {
    }

    /** Open-Meteo weather client configuration. */
    public record Weather(
            /** Cache duration for weather forecasts, minutes. */
            @Positive int cacheMinutes,

            /** Decimal places for rounding coordinates used as cache keys. */
            @Min(1) @Max(6) int coordinatePrecision,

            /** Maximum API calls per day (must stay well below Open-Meteo's 10 000 limit). */
            @Positive int rateLimitCallsPerDay,

            /** Open-Meteo base URL. */
            @NotBlank String baseUrl) {
    }

    /** Terrain service configuration. */
    public record Terrain(
            /** Directory containing pre-processed DEM .bin + .json header files. */
            @NotBlank String dataDir) {
    }

    /** Static data file locations. */
    public record Data(
            @NotBlank String glidersJson,
            @NotBlank String sitesJson) {
    }

    /** Developer-profile overrides (dev profile only). */
    public record Dev(
            /** When true, the StubWeatherClient is active. */
            boolean useStubWeather,

            /** Stub wind east component, m/s. */
            double stubWindEastMs,

            /** Stub wind north component, m/s. */
            double stubWindNorthMs) {

        // Provide safe defaults when the dev block is absent (e.g., prod profile).
        public Dev() {
            this(false, 0.0, 0.0);
        }
    }
}
