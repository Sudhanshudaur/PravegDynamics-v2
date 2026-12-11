package com.pravegdynamics.terrain;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/terrain")
@Tag(name = "Terrain", description = "DEM elevation lookup for launch and landing points")
public class TerrainController {

    private final TerrainModel terrain;

    public TerrainController(TerrainModel terrain) {
        this.terrain = terrain;
    }

    public record ElevationRequest(
            @NotNull @Valid Point launch,
            @NotNull @Valid Point landing) {
    }

    public record Point(
            @DecimalMin("-90.0") @DecimalMax("90.0") double lat,
            @DecimalMin("-180.0") @DecimalMax("180.0") double lon) {
    }

    public record ElevationResponse(
            double launchAltitudeM,
            double landingAltitudeM,
            double heightAboveLandingM) {
    }

    @PostMapping("/elevations")
    @Operation(summary = "Resolve DEM elevations for launch and landing coordinates")
    public ElevationResponse elevations(@Valid @RequestBody ElevationRequest request) {
        double launchAltitudeM = terrain.heightAt(
                request.launch().lat(), request.launch().lon());
        double landingAltitudeM = terrain.heightAt(
                request.landing().lat(), request.landing().lon());
        return new ElevationResponse(
                launchAltitudeM,
                landingAltitudeM,
                Math.max(0.0, launchAltitudeM - landingAltitudeM));
    }
}
