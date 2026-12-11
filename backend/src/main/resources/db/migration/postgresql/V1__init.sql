-- =====================================================================
-- V1__init.sql  –  Initial PravegDynamics schema (PostgreSQL)
-- =====================================================================

CREATE TABLE IF NOT EXISTS glider_presets (
    id          BIGSERIAL        PRIMARY KEY,
    name        VARCHAR(100)     NOT NULL UNIQUE,
    category    VARCHAR(20)      NOT NULL,
    trim_kmh    DOUBLE PRECISION NOT NULL,
    sink_ms     DOUBLE PRECISION NOT NULL,
    notes       TEXT,
    created_at  TIMESTAMPTZ      NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sites (
    id              BIGSERIAL        PRIMARY KEY,
    name            VARCHAR(150)     NOT NULL UNIQUE,
    launch_lat      DOUBLE PRECISION NOT NULL,
    launch_lon      DOUBLE PRECISION NOT NULL,
    launch_alt_m    DOUBLE PRECISION NOT NULL,
    landing_lat     DOUBLE PRECISION NOT NULL,
    landing_lon     DOUBLE PRECISION NOT NULL,
    landing_alt_m   DOUBLE PRECISION NOT NULL,
    dem_grid_id     VARCHAR(100),
    country         VARCHAR(80),
    region          VARCHAR(80),
    notes           TEXT,
    created_at      TIMESTAMPTZ      NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS saved_flights (
    id              BIGSERIAL        PRIMARY KEY,
    user_ref        VARCHAR(128),
    site_id         BIGINT           REFERENCES sites(id),
    launch_lat      DOUBLE PRECISION NOT NULL,
    launch_lon      DOUBLE PRECISION NOT NULL,
    launch_alt_m    DOUBLE PRECISION NOT NULL,
    landing_lat     DOUBLE PRECISION NOT NULL,
    landing_lon     DOUBLE PRECISION NOT NULL,
    h0_m            DOUBLE PRECISION NOT NULL,
    glider_name     VARCHAR(100),
    trim_kmh        DOUBLE PRECISION NOT NULL,
    sink_ms         DOUBLE PRECISION NOT NULL,
    wind_east_ms    DOUBLE PRECISION NOT NULL,
    wind_north_ms   DOUBLE PRECISION NOT NULL,
    wind_source     VARCHAR(50),
    verdict         VARCHAR(30)      NOT NULL,
    ratio           DOUBLE PRECISION,
    min_clearance_m DOUBLE PRECISION,
    note            TEXT,
    created_at      TIMESTAMPTZ      NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_flights_user ON saved_flights(user_ref);
CREATE INDEX IF NOT EXISTS idx_flights_created ON saved_flights(created_at);
