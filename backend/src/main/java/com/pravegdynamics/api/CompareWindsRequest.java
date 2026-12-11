package com.pravegdynamics.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record CompareWindsRequest(
        @NotNull @Valid PredictRequest.LaunchPoint launch,
        @NotNull @Valid PredictRequest.LandingPoint landing,
        @Valid PredictRequest.GliderSpec glider,
        Long gliderId,
        boolean includePath,
        @NotEmpty List<Double> windSpeedsMs) {
}
