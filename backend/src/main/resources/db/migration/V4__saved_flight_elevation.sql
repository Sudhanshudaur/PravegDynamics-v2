-- Add the independent landing elevation to saved flight snapshots.
ALTER TABLE saved_flights
    ADD COLUMN landing_alt_m DOUBLE NOT NULL DEFAULT 0 AFTER landing_lon;

-- Existing rows are best represented using h0 plus unavailable historical landing DEM data.
UPDATE saved_flights
SET landing_alt_m = launch_alt_m - h0_m
WHERE landing_alt_m = 0;
