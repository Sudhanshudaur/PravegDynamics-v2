-- =====================================================================
-- V1__init.sql  –  Initial PravegDynamics schema
-- Compatible with MySQL 8.x.
-- =====================================================================

-- Glider polar presets
CREATE TABLE IF NOT EXISTS glider_presets (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    name        VARCHAR(100) NOT NULL,
    category    VARCHAR(20)  NOT NULL COMMENT 'EN_B | EN_C | CCC | CUSTOM',
    trim_kmh    DOUBLE       NOT NULL COMMENT 'Trim / best-glide airspeed, km/h',
    sink_ms     DOUBLE       NOT NULL COMMENT 'Sink rate at trim speed, m/s (positive = descending)',
    notes       TEXT         COMMENT 'Verification note (manufacturer sheet, etc.)',
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_glider_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Flying sites (launch + landing pairs)
CREATE TABLE IF NOT EXISTS sites (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    name            VARCHAR(150) NOT NULL,
    launch_lat      DOUBLE       NOT NULL,
    launch_lon      DOUBLE       NOT NULL,
    launch_alt_m    DOUBLE       NOT NULL COMMENT 'Launch MSL altitude, metres (from DEM)',
    landing_lat     DOUBLE       NOT NULL,
    landing_lon     DOUBLE       NOT NULL,
    landing_alt_m   DOUBLE       NOT NULL COMMENT 'Landing MSL altitude, metres (from DEM)',
    dem_grid_id     VARCHAR(100) COMMENT 'ID of the pre-processed DEM grid covering this site',
    country         VARCHAR(80),
    region          VARCHAR(80),
    notes           TEXT,
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_site_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Saved flight plans (verdict snapshots)
CREATE TABLE IF NOT EXISTS saved_flights (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    -- Phase 3: user_id FK to a users table once Firebase Auth is added.
    user_ref        VARCHAR(128) COMMENT 'Firebase UID (Phase 3; nullable in Phase 1)',
    site_id         BIGINT       REFERENCES sites(id),
    launch_lat      DOUBLE       NOT NULL,
    launch_lon      DOUBLE       NOT NULL,
    launch_alt_m    DOUBLE       NOT NULL,
    landing_lat     DOUBLE       NOT NULL,
    landing_lon     DOUBLE       NOT NULL,
    h0_m            DOUBLE       NOT NULL COMMENT 'Height above landing field, metres',
    glider_name     VARCHAR(100),
    trim_kmh        DOUBLE       NOT NULL,
    sink_ms         DOUBLE       NOT NULL,
    wind_east_ms    DOUBLE       NOT NULL,
    wind_north_ms   DOUBLE       NOT NULL,
    wind_source     VARCHAR(50)  COMMENT 'forecast | stub | observed+forecast',
    verdict         VARCHAR(30)  NOT NULL COMMENT 'REACHABLE_WITH_MARGIN | REACHABLE_TIGHT | NOT_REACHABLE',
    ratio           DOUBLE,
    min_clearance_m DOUBLE,
    note            TEXT,
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_flights_user (user_ref),
    INDEX idx_flights_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
