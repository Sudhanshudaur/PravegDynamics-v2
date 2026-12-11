package com.pravegdynamics.api;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record GliderDto(
        Long id,
        String name,
        String category,
        double trimKmh,
        double sinkMs,
        String notes) {
}
