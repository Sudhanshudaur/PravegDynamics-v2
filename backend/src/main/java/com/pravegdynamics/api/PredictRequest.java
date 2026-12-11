package com.pravegdynamics.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record PredictRequest(
        @NotNull @Valid LaunchPoint launch,
        @NotNull @Valid LandingPoint landing,
        @Valid GliderSpec glider,
        Long gliderId,
        boolean includePath) {

    public record LaunchPoint(
            @DecimalMin("-90.0") @DecimalMax("90.0") double lat,
            @DecimalMin("-180.0") @DecimalMax("180.0") double lon,
            @Positive double altitudeM) {
    }

    public record LandingPoint(
            @DecimalMin("-90.0") @DecimalMax("90.0") double lat,
            @DecimalMin("-180.0") @DecimalMax("180.0") double lon) {
    }

    public record GliderSpec(
            @Positive double trimKmh,
            double sinkMs) {
    }
}
