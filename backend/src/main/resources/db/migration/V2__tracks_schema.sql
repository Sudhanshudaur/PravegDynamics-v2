-- =====================================================================
-- V2__tracks_schema.sql  –  Phase 2 GPS track tables (MySQL 8)
-- Replaces MongoDB time-series storage with MySQL 8 relational tables.
-- Raw track points are purged after 30 days (DPDPA 2023 retention).
-- =====================================================================

CREATE TABLE IF NOT EXISTS tracks (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    user_ref        VARCHAR(128) COMMENT 'Opt-in owner reference for export/delete; excluded from wind aggregates',
    glider_name     VARCHAR(100),
    trim_kmh        DOUBLE       NOT NULL,
    sink_ms         DOUBLE       NOT NULL,
    recorded_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_tracks_user (user_ref),
    INDEX idx_tracks_recorded (recorded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS track_points (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    track_id        BIGINT       NOT NULL,
    lat             DOUBLE       NOT NULL,
    lon             DOUBLE       NOT NULL,
    alt_m           DOUBLE       NOT NULL,
    heading_deg     DOUBLE       NOT NULL,
    ground_speed_ms DOUBLE       NOT NULL,
    recorded_at     DATETIME     NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_track_points_track FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE,
    INDEX idx_tp_recorded_coords (recorded_at, lat, lon)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
