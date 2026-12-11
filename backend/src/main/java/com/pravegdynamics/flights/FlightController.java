package com.pravegdynamics.flights;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/flights")
@Tag(name = "Flights", description = "Save and list planned flights")
public class FlightController {

    private final SavedFlightRepository repo;

    public FlightController(SavedFlightRepository repo) {
        this.repo = repo;
    }

    public record SaveFlightRequest(
            Long siteId,
            @NotNull Double launchLat,
            @NotNull Double launchLon,
            @NotNull Double launchAltM,
            @NotNull Double landingLat,
            @NotNull Double landingLon,
            @NotNull Double landingAltM,
            @NotNull Double h0M,
            String gliderName,
            @NotNull Double trimKmh,
            @NotNull Double sinkMs,
            @NotNull Double windEastMs,
            @NotNull Double windNorthMs,
            String windSource,
            @NotBlank String verdict,
            Double ratio,
            Double minClearanceM,
            String note) {
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Save a planned flight and its verdict snapshot")
    public SavedFlight saveFlight(
            @Valid @RequestBody SaveFlightRequest req,
            Authentication auth) {
        SavedFlight f = new SavedFlight();
        f.setUserRef(auth != null && auth.getName() != null ? auth.getName() : "dev-user");
        f.setSiteId(req.siteId());
        f.setLaunchLat(req.launchLat());
        f.setLaunchLon(req.launchLon());
        f.setLaunchAltM(req.launchAltM());
        f.setLandingLat(req.landingLat());
        f.setLandingLon(req.landingLon());
        f.setLandingAltM(req.landingAltM());
        f.setH0M(req.launchAltM() - req.landingAltM());
        f.setGliderName(req.gliderName());
        f.setTrimKmh(req.trimKmh());
        f.setSinkMs(req.sinkMs());
        f.setWindEastMs(req.windEastMs());
        f.setWindNorthMs(req.windNorthMs());
        f.setWindSource(req.windSource());
        f.setVerdict(req.verdict());
        f.setRatio(req.ratio());
        f.setMinClearanceM(req.minClearanceM());
        f.setNote(req.note());
        return repo.save(f);
    }

    @GetMapping
    @Operation(summary = "List recent saved flights")
    public List<SavedFlight> listFlights() {
        return repo.findTop50ByOrderByCreatedAtDesc();
    }
}
