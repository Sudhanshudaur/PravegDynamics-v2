package com.pravegdynamics.sites;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record SiteDto(
        Long id,
        String name,
        double launchLat,
        double launchLon,
        double launchAltM,
        double landingLat,
        double landingLon,
        double landingAltM,
        String country,
        String region,
        String demGridId,
        String notes) {
}
