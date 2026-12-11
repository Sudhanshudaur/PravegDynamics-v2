-- Add the independent landing elevation to saved flight snapshots (PostgreSQL).
ALTER TABLE saved_flights
    ADD COLUMN IF NOT EXISTS landing_alt_m DOUBLE PRECISION NOT NULL DEFAULT 0;

UPDATE saved_flights
SET landing_alt_m = launch_alt_m - h0_m
WHERE landing_alt_m = 0;
