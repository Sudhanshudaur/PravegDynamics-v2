-- =====================================================================
-- V2__tracks_schema.sql  –  Phase 2 GPS track tables (PostgreSQL)
-- =====================================================================

CREATE TABLE IF NOT EXISTS tracks (
    id              BIGSERIAL        PRIMARY KEY,
    user_ref        VARCHAR(128),
    glider_name     VARCHAR(100),
    trim_kmh        DOUBLE PRECISION NOT NULL,
    sink_ms         DOUBLE PRECISION NOT NULL,
    recorded_at     TIMESTAMPTZ      NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tracks_user ON tracks(user_ref);
CREATE INDEX IF NOT EXISTS idx_tracks_recorded ON tracks(recorded_at);

CREATE TABLE IF NOT EXISTS track_points (
    id              BIGSERIAL        PRIMARY KEY,
    track_id        BIGINT           NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
    lat             DOUBLE PRECISION NOT NULL,
    lon             DOUBLE PRECISION NOT NULL,
    alt_m           DOUBLE PRECISION NOT NULL,
    heading_deg     DOUBLE PRECISION NOT NULL,
    ground_speed_ms DOUBLE PRECISION NOT NULL,
    recorded_at     TIMESTAMPTZ      NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tp_recorded_coords ON track_points(recorded_at, lat, lon);
