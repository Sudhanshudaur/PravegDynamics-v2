package com.pravegdynamics.flights;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Persisted flight plan with its verdict snapshot (MySQL table {@code saved_flights}).
 */
@Entity
@Table(name = "saved_flights")
@Getter
@Setter
@NoArgsConstructor
public class SavedFlight {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_ref", length = 128)
    private String userRef;

    @Column(name = "site_id")
    private Long siteId;

    @Column(name = "launch_lat", nullable = false)
    private double launchLat;

    @Column(name = "launch_lon", nullable = false)
    private double launchLon;

    @Column(name = "launch_alt_m", nullable = false)
    private double launchAltM;

    @Column(name = "landing_lat", nullable = false)
    private double landingLat;

    @Column(name = "landing_lon", nullable = false)
    private double landingLon;

    @Column(name = "landing_alt_m", nullable = false)
    private double landingAltM;

    @Column(name = "h0_m", nullable = false)
    private double h0M;

    @Column(name = "glider_name", length = 100)
    private String gliderName;

    @Column(name = "trim_kmh", nullable = false)
    private double trimKmh;

    @Column(name = "sink_ms", nullable = false)
    private double sinkMs;

    @Column(name = "wind_east_ms", nullable = false)
    private double windEastMs;

    @Column(name = "wind_north_ms", nullable = false)
    private double windNorthMs;

    @Column(name = "wind_source", length = 50)
    private String windSource;

    @Column(name = "verdict", nullable = false, length = 30)
    private String verdict;

    @Column(name = "ratio")
    private Double ratio;

    @Column(name = "min_clearance_m")
    private Double minClearanceM;

    @Column(name = "note", columnDefinition = "TEXT")
    private String note;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();
}
