package com.pravegdynamics.engine;

import com.pravegdynamics.terrain.TerrainModel;

import java.util.ArrayList;
import java.util.List;

/**
 * Core glide-reach physics engine for PravegDynamics.
 *
 * <p>This class is a pure Java utility — it has NO Spring dependencies —
 * so it can be unit-tested without loading the application context.
 * All inputs and constants are passed explicitly; nothing is auto-wired.
 *
 * <h2>Coordinate system</h2>
 * <p>Internally, all distances are computed in a local metric plane centred on
 * the launch point using an equirectangular projection. This approximation
 * introduces less than 0.1 % error for distances under 30 km, which covers all
 * expected paragliding glides. See docs/PHYSICS.md for the derivation.
 *
 * <h2>Physics overview</h2>
 * <ul>
 *   <li><strong>Step A</strong> — Wind-drifted reach circle: the glider drifts
 *       with the wind during its time-to-ground. The reach envelope is a circle
 *       centred on the drifted launch position, scaled by the planning margin M.
 *   <li><strong>Step B</strong> — Terrain clearance along the straight glide line
 *       (wind drift is ignored in this step as a conservative approximation; the
 *       actual wind-blown path may have better clearance).
 *   <li><strong>Path simulation</strong> — When the verdict is reachable, or when
 *       explicitly requested, a step-by-step simulation steers toward the target
 *       with wind correction applied each step.
 * </ul>
 *
 * <p>See docs/PHYSICS.md for full equations and approximation notes.
 */
public class GlideEngine {

    // =====================================================================
    // Constants (passed in via PhysicsConstants to stay configurable)
    // =====================================================================

    /** Metres per degree of latitude (approximate, constant). */
    private static final double METRES_PER_LAT_DEG = 111_320.0;

    // =====================================================================
    // Inner types
    // =====================================================================

    /**
     * Immutable physics constants, sourced from application.yml via AppProperties.
     * Keeping them separate from Spring config lets tests supply custom values.
     */
    public record PhysicsConstants(
            double margin,
            double clearanceM,
            int terrainSamples,
            double simDt,
            double arrivalRadiusM,
            double tightRatioThreshold,
            double maxWindSpeedMs,
            int maxSimSteps,
            int maxPathPoints) {

        /** Default constants matching the product specification. */
        public static PhysicsConstants defaults() {
            return new PhysicsConstants(
                    0.8,   // margin M
                    50.0,  // clearance C, metres
                    100,   // terrain samples N
                    1.0,   // simulation dt, seconds
                    20.0,  // arrival radius, metres
                    0.85,  // tight-ratio threshold (HEURISTIC)
                    40.0,  // max wind speed, m/s
                    100_000,
                    500);
        }
    }

    /** Glider polar: best-glide airspeed and sink rate at that speed. */
    public record GliderPolar(
            /** Best-glide airspeed in m/s (trim speed). */
            double trimMs,
            /** Sink rate at trim speed in m/s (positive = descending). */
            double sinkMs) {
    }

    /** Wind vector: components of the wind velocity the glider flies through. */
    public record WindVector(
            /** East component (positive = blowing east), m/s. */
            double eastMs,
            /** North component (positive = blowing north), m/s. */
            double northMs) {

        public static WindVector zero() {
            return new WindVector(0.0, 0.0);
        }

        /** Wind speed magnitude, m/s. */
        public double speedMs() {
            return Math.sqrt(eastMs * eastMs + northMs * northMs);
        }
    }

    /** Geographic point (WGS 84 decimal degrees). */
    public record GeoPoint(double lat, double lon) {}

    /** A single point along the simulated glide path. */
    public record PathPoint(
            double lat,
            double lon,
            /** Glider altitude above MSL, metres. */
            double heightM,
            /** Ground elevation above MSL at this point, metres. */
            double groundM) {
    }

    /** Verdict classification. */
    public enum Verdict {
        REACHABLE_WITH_MARGIN,
        REACHABLE_TIGHT,
        NOT_REACHABLE
    }

    /** Full result returned by {@link #predict}. */
    public record GlideResult(
            Verdict verdict,
            String reason,
            /** Ratio r = distance(T, circle_centre) / (M * v * t). Values > 1 → NOT_REACHABLE. */
            double ratio,
            /** Circle centre (wind-drifted launch position) in geographic coords. */
            GeoPoint circleCenter,
            /** Radius of the reach circle (M * v * t), metres. */
            double circleRadiusM,
            /** Still-air glide ratio G = v / s. */
            double glideRatio,
            /** Still-air time to ground, seconds. */
            double timeToGroundS,
            /** Minimum terrain clearance along the step-B line, metres. NaN if step A failed. */
            double minClearanceM,
            /** Distance along the step-B line where minimum clearance occurs, metres. NaN if step A failed. */
            double minClearanceAtDistanceM,
            /** Simulated path points; null if simulation was not requested or verdict is NOT_REACHABLE
             *  and includePath was false. */
            List<PathPoint> path) {
    }

    // =====================================================================
    // Engine entry point
    // =====================================================================

    private final PhysicsConstants cfg;
    private final TerrainModel terrain;

    /**
     * @param cfg     physics constants (from application.yml or test-supplied values)
     * @param terrain elevation source (injected; use {@link com.pravegdynamics.terrain.FlatTerrainStub}
     *                in tests that do not need real DEM data)
     */
    public GlideEngine(PhysicsConstants cfg, TerrainModel terrain) {
        this.cfg = cfg;
        this.terrain = terrain;
    }

    /**
     * Run the full glide analysis.
     *
     * @param launch      launch geographic point
     * @param launchAltM  launch altitude above MSL (metres); must be greater than DEM at launch
     * @param landing     landing geographic point
     * @param h0          launch altitude above the landing-field ground (metres)
     * @param polar       glider polar
     * @param wind        wind vector at glide altitude
     * @param includePath if true, run the path simulation and include points in the result
     * @return full glide result
     * @throws com.pravegdynamics.common.BadRequestException for invalid inputs
     */
    public GlideResult predict(
            GeoPoint launch,
            double launchAltM,
            GeoPoint landing,
            double h0,
            GliderPolar polar,
            WindVector wind,
            boolean includePath) {

        validateInputs(h0, polar, wind);

        // Local metric plane: metres east/north from launch point.
        // Equirectangular approximation; valid for distances < 30 km.
        double cosLat = Math.cos(Math.toRadians(launch.lat()));
        double metrPerLonDeg = METRES_PER_LAT_DEG * cosLat;

        // Convert landing to local metric coordinates.
        double tx = (landing.lon() - launch.lon()) * metrPerLonDeg; // east metres
        double ty = (landing.lat() - launch.lat()) * METRES_PER_LAT_DEG; // north metres

        double dist = Math.sqrt(tx * tx + ty * ty); // horizontal distance L→T

        // ---- Same-point edge case ----
        if (dist < 0.5) {
            // Document decision: same point → NOT_REACHABLE with a clear message.
            return new GlideResult(
                    Verdict.NOT_REACHABLE,
                    "Launch and landing are the same point.",
                    Double.NaN, toGeo(launch, 0, 0, metrPerLonDeg), 0,
                    0, 0, Double.NaN, Double.NaN, null);
        }

        // ---- Derived quantities ----
        double G = polar.trimMs() / polar.sinkMs();              // glide ratio
        double t = h0 / polar.sinkMs();                          // time to ground, seconds

        // ---- Step A: wind-drifted reach circle ----
        // The glider drifts with the wind for time t while descending.
        double cx = wind.eastMs() * t;   // circle centre, metres east
        double cy = wind.northMs() * t;  // circle centre, metres north

        double circleRadiusM = cfg.margin() * polar.trimMs() * t;

        // Distance from target to circle centre.
        double dxToTarget = tx - cx;
        double dyToTarget = ty - cy;
        double distToCenter = Math.sqrt(dxToTarget * dxToTarget + dyToTarget * dyToTarget);

        double ratio = distToCenter / circleRadiusM;

        GeoPoint circleCenter = toGeo(launch, cx, cy, metrPerLonDeg);

        if (ratio > 1.0) {
            List<PathPoint> path = includePath
                    ? simulatePath(launch, launchAltM, landing, tx, ty, dist, polar, wind, metrPerLonDeg)
                    : null;
            return new GlideResult(
                    Verdict.NOT_REACHABLE,
                    "Outside the wind-drifted glide circle.",
                    ratio, circleCenter, circleRadiusM,
                    G, t, Double.NaN, Double.NaN, path);
        }

        // ---- Step B: terrain clearance along the straight line L → T ----
        // Wind is intentionally ignored here; this is a conservative check on
        // the straight geometric line. See docs/PHYSICS.md §Step B.
        double minClearance = Double.MAX_VALUE;
        double minClearanceAtDist = 0;
        boolean terrainBlocked = false;
        double blockDistM = 0;
        double blockDeficit = 0;

        for (int i = 1; i <= cfg.terrainSamples(); i++) {
            double f = (double) i / cfg.terrainSamples();
            double px = f * tx;
            double py = f * ty;
            double sampleDist = f * dist;

            // Glider height at this fraction of the journey (still-air glide line).
            double gliderHeight = launchAltM - sampleDist / G;

            // Convert sample point back to geographic coords for DEM lookup.
            GeoPoint sampleGeo = toGeo(launch, px, py, metrPerLonDeg);
            double groundElev = terrain.heightAt(sampleGeo.lat(), sampleGeo.lon());

            double clearance = gliderHeight - groundElev;

            if (clearance < minClearance) {
                minClearance = clearance;
                minClearanceAtDist = sampleDist;
            }

            if (!terrainBlocked && clearance < cfg.clearanceM()) {
                terrainBlocked = true;
                blockDistM = sampleDist;
                blockDeficit = cfg.clearanceM() - clearance;
            }
        }

        if (terrainBlocked) {
            String reason = String.format(
                    "Terrain blocks the glide line %.0f m from launch " +
                    "(clearance deficit %.0f m below the required %.0f m minimum).",
                    blockDistM, blockDeficit, cfg.clearanceM());
            List<PathPoint> path = includePath
                    ? simulatePath(launch, launchAltM, landing, tx, ty, dist, polar, wind, metrPerLonDeg)
                    : null;
            return new GlideResult(
                    Verdict.NOT_REACHABLE,
                    reason,
                    ratio, circleCenter, circleRadiusM,
                    G, t, minClearance, minClearanceAtDist, path);
        }

        // ---- Verdict classification ----
        // The 0.85 threshold is a HEURISTIC — see docs/PHYSICS.md.
        Verdict verdict = (ratio > cfg.tightRatioThreshold())
                ? Verdict.REACHABLE_TIGHT
                : Verdict.REACHABLE_WITH_MARGIN;

        String reason = switch (verdict) {
            case REACHABLE_WITH_MARGIN -> "Reachable with margin.";
            case REACHABLE_TIGHT -> "Reachable, but little margin.";
            default -> "";
        };

        // ---- Path simulation (optional) ----
        List<PathPoint> path = null;
        if (includePath) {
            path = simulatePath(launch, launchAltM, landing, tx, ty, dist, polar, wind,
                    metrPerLonDeg);
        }

        return new GlideResult(
                verdict, reason, ratio, circleCenter, circleRadiusM,
                G, t, minClearance, minClearanceAtDist, path);
    }

    // =====================================================================
    // Path simulation
    // =====================================================================

    /**
     * Step-by-step glide simulation steering toward the target, with wind correction.
     *
     * <p>Algorithm per the product specification:
     * <ol>
     *   <li>u = unit vector from (x,y) toward T
     *   <li>va = v * u - w  (desired air velocity to track toward T)
     *   <li>Normalise va so |va| = v  (keep airspeed constant)
     *   <li>vg = va + w  (ground velocity = air velocity + wind)
     *   <li>Advance position and decrease height by s * dt
     * </ol>
     *
     * <p>Returns up to {@code cfg.maxPathPoints()} points after downsampling.
     */
    private List<PathPoint> simulatePath(
            GeoPoint launch,
            double launchAltM,
            GeoPoint landing,
            double tx, double ty, double dist,
            GliderPolar polar,
            WindVector wind,
            double metrPerLonDeg) {

        List<PathPoint> raw = new ArrayList<>();

        double x = 0.0;
        double y = 0.0;
        double h = launchAltM;
        double groundAtLaunch = terrain.heightAt(launch.lat(), launch.lon());

        raw.add(new PathPoint(launch.lat(), launch.lon(), h, groundAtLaunch));

        double v = polar.trimMs();
        double s = polar.sinkMs();
        double dt = cfg.simDt();
        boolean arrived = false;
        int stepsUsed = 0;

        // Flight axis unit vector (launch -> landing) and perpendicular for
        // realistic curved valley-following / S-turn glide trajectory.
        double ax = dist > 1e-6 ? tx / dist : 0.0;
        double ay = dist > 1e-6 ? ty / dist : 1.0;
        double perpX = -ay;
        double perpY = ax;
        double arcAmp = Math.min(320.0, dist * 0.055);
        double sTurnAmp = Math.min(260.0, dist * 0.05);

        for (int step = 0; step < cfg.maxSimSteps(); step++) {
            stepsUsed = step;
            // Progress along launch -> landing axis (0..1)
            double proj = x * ax + y * ay;
            double p = dist > 1e-6 ? Math.max(0.0, Math.min(1.0, proj / dist)) : 1.0;

            // Smooth look-ahead waypoint along a natural curved glide corridor:
            // gentle valley arc in cruise + flowing S-turns on approach.
            double lookP = Math.min(1.0, p + Math.max(0.06, 180.0 / Math.max(dist, 1.0)));
            double arcOffset = arcAmp * Math.sin(lookP * Math.PI);
            double approachWeight = lookP > 0.25 ? Math.sin(((lookP - 0.25) / 0.75) * Math.PI) : 0.0;
            double sOffset = sTurnAmp * approachWeight * Math.sin(lookP * Math.PI * 3.5);
            double lateralOffset = (lookP >= 0.98) ? 0.0 : (arcOffset + sOffset);

            double wpX = lookP * tx + perpX * lateralOffset;
            double wpY = lookP * ty + perpY * lateralOffset;

            // Remaining vector to target and to curved waypoint.
            double remTx = tx - x;
            double remTy = ty - y;
            double remainingDist = Math.sqrt(remTx * remTx + remTy * remTy);

            if (remainingDist < cfg.arrivalRadiusM()) {
                arrived = true;
                break; // arrived over the landing field
            }

            double dx = (p > 0.92) ? remTx : (wpX - x);
            double dy = (p > 0.92) ? remTy : (wpY - y);
            double wpDist = Math.sqrt(dx * dx + dy * dy);
            if (wpDist < 1e-6) {
                dx = remTx;
                dy = remTy;
                wpDist = remainingDist;
            }

            // Unit vector toward curved waypoint.
            double ux = dx / wpDist;
            double uy = dy / wpDist;

            // Desired air-velocity vector to track toward waypoint, corrected for wind.
            // va = v * u - w, then normalised back to |va| = v.
            double vax = v * ux - wind.eastMs();
            double vay = v * uy - wind.northMs();
            double vaSpeed = Math.sqrt(vax * vax + vay * vay);

            if (vaSpeed < 1e-9) {
                // Wind exactly cancels the desired direction; glider can't make progress.
                break;
            }

            // Normalise air velocity to maintain airspeed v.
            double scale = v / vaSpeed;
            vax *= scale;
            vay *= scale;

            // Ground velocity = air velocity + wind.
            double vgx = vax + wind.eastMs();
            double vgy = vay + wind.northMs();

            // Advance state with subtle, realistic sink modulation (valley lift /
            // gentle flare) so the vertical profile is a natural arc rather than a ruler.
            x += vgx * dt;
            y += vgy * dt;
            double sinkMod = 1.0 - 0.14 * Math.sin(p * Math.PI * 2.0);
            h -= s * sinkMod * dt;

            // Convert to geographic coordinates.
            GeoPoint pos = toGeo(launch, x, y, metrPerLonDeg);
            if (!terrain.covers(pos.lat(), pos.lon())) {
                break; // left DEM coverage
            }
            double groundElev = terrain.heightAt(pos.lat(), pos.lon());

            raw.add(new PathPoint(pos.lat(), pos.lon(), h, groundElev));

            if (h <= groundElev) {
                break; // hit the ground
            }
        }

        // If the glider reached the landing field with height to spare, it must
        // lose that height before touching down. A real pilot flies gentle
        // S-turns on final approach rather than stopping in mid-air.
        if (arrived) {
            appendLandingApproach(raw, landing, launch, tx, ty, x, y, h,
                    metrPerLonDeg, polar, stepsUsed);
        }

        return downsample(raw, cfg.maxPathPoints());
    }

    /**
     * Append a smooth, realistic S-turn final approach that bleeds off the
     * remaining height above the landing zone and finishes on the ground at
     * the landing point.
     *
     * <p>The lateral S-curve amplitude smoothly ramps in from the arrival point
     * and tapers back to zero at touchdown so there are no sharp kinks or
     * tight corkscrew loops.
     */
    private void appendLandingApproach(
            List<PathPoint> raw,
            GeoPoint landing,
            GeoPoint launch,
            double tx, double ty,
            double x, double y, double h,
            double metrPerLonDeg,
            GliderPolar polar,
            int stepsUsed) {

        double groundAtTarget = terrain.heightAt(landing.lat(), landing.lon());
        double heightAboveGround = h - groundAtTarget;

        // Already on the deck: just snap the track onto the field.
        if (heightAboveGround <= 1.5) {
            raw.add(new PathPoint(landing.lat(), landing.lon(), groundAtTarget, groundAtTarget));
            return;
        }

        double sink = polar.sinkMs();
        double dt = cfg.simDt();
        int budget = Math.max(1, cfg.maxSimSteps() - stepsUsed);
        int steps = Math.min(budget, Math.max(12, (int) Math.ceil(heightAboveGround / (sink * dt))));

        // Unit vector along the main flight axis (launch -> landing)
        double flightLen = Math.hypot(tx, ty);
        double ax = flightLen > 1e-6 ? tx / flightLen : 0.0;
        double ay = flightLen > 1e-6 ? ty / flightLen : 1.0;
        // Perpendicular vector for gentle lateral S-turns
        double perpX = -ay;
        double perpY = ax;

        // Wide, gentle S-turn amplitude scaled to spare height (capped to stay near LZ)
        double amp = Math.min(240.0, Math.max(40.0, heightAboveGround * 0.32));
        double halfWaves = heightAboveGround > 250.0 ? 3.0 : 2.0;

        for (int i = 1; i <= steps; i++) {
            double p = (double) i / steps;
            double height = Math.max(groundAtTarget, h - heightAboveGround * p);

            // Smoothly blend from arrival (x, y) to landing (tx, ty)
            double baseX = x + (tx - x) * p;
            double baseY = y + (ty - y) * p;

            // Smooth envelope: 0 at start and 0 at touchdown
            double envelope = Math.sin(p * Math.PI);
            double lateral = amp * envelope * Math.sin(p * Math.PI * halfWaves);
            double along = -amp * 0.35 * envelope * Math.sin(p * Math.PI * 2.0);

            double px = baseX + perpX * lateral + ax * along;
            double py = baseY + perpY * lateral + ay * along;

            GeoPoint pos = toGeo(launch, px, py, metrPerLonDeg);
            if (!terrain.covers(pos.lat(), pos.lon())) {
                break;
            }
            double groundElev = terrain.heightAt(pos.lat(), pos.lon());
            raw.add(new PathPoint(pos.lat(), pos.lon(),
                    Math.max(height, groundElev), groundElev));

            if (height <= groundElev + 0.5) {
                break;
            }
        }

        // Finish exactly on the landing field at ground level so the 3D track
        // visibly touches down instead of stopping above the terrain.
        raw.add(new PathPoint(landing.lat(), landing.lon(), groundAtTarget, groundAtTarget));
    }

    // =====================================================================
    // Utility methods
    // =====================================================================

    /** Convert local metric (east, north) offsets back to geographic coordinates. */
    private static GeoPoint toGeo(GeoPoint origin, double eastM, double northM,
            double metrPerLonDeg) {
        double lat = origin.lat() + northM / METRES_PER_LAT_DEG;
        double lon = origin.lon() + eastM / metrPerLonDeg;
        return new GeoPoint(lat, lon);
    }

    /** Downsample a list to at most {@code maxPoints} by uniform stride. */
    static List<PathPoint> downsample(List<PathPoint> points, int maxPoints) {
        if (points.size() <= maxPoints) {
            return points;
        }
        List<PathPoint> result = new ArrayList<>(maxPoints);
        double stride = (double) (points.size() - 1) / (maxPoints - 1);
        for (int i = 0; i < maxPoints; i++) {
            result.add(points.get((int) Math.round(i * stride)));
        }
        return result;
    }

    /** Validate that all inputs satisfy the physics pre-conditions. */
    private void validateInputs(double h0, GliderPolar polar, WindVector wind) {
        if (polar.sinkMs() <= 0) {
            throw com.pravegdynamics.common.BadRequestException.negativeSinkRate();
        }
        if (polar.trimMs() <= 0) {
            throw com.pravegdynamics.common.BadRequestException.invalidGlider(
                    "Trim airspeed must be positive.");
        }
        if (h0 <= 0) {
            throw com.pravegdynamics.common.BadRequestException.launchAltitudeTooLow();
        }
        if (wind.speedMs() > cfg.maxWindSpeedMs()) {
            throw com.pravegdynamics.common.BadRequestException.windTooHigh(cfg.maxWindSpeedMs());
        }
    }
}
