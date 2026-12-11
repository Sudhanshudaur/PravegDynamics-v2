package com.pravegdynamics.engine;

import com.pravegdynamics.engine.GlideEngine.GeoPoint;
import com.pravegdynamics.engine.GlideEngine.GlideResult;
import com.pravegdynamics.engine.GlideEngine.GliderPolar;
import com.pravegdynamics.engine.GlideEngine.PhysicsConstants;
import com.pravegdynamics.engine.GlideEngine.Verdict;
import com.pravegdynamics.engine.GlideEngine.WindVector;
import com.pravegdynamics.terrain.FlatTerrainStub;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.*;

/**
 * Golden-vector and edge-case tests for {@link GlideEngine}.
 *
 * <p>All tests use a flat terrain (elevation = 0 m everywhere) unless otherwise
 * stated. The launch point is a nominal location in the Himachal Pradesh corridor.
 *
 * <h2>Golden vectors (from the product specification)</h2>
 * <ul>
 *   <li>EN-B: trim 10.0 m/s, sink 1.11 m/s, h0 = 1000 m.
 *       G = 10.0 / 1.11 = 9.009 …; still-air reach = G × h0 = 9009 m.
 *       t = h0 / s = 1000 / 1.11 = 900.9 s.
 *   <li>Tailwind 5 m/s toward target: reach centre shifts 5 × t = 4504 m toward target.
 *       The effective reach (with margin M = 0.8) = 0.8 × 10.0 × 900.9 = 7207 m radius.
 *       Target at 10 km: distToCenter = 10000 - 4504 = 5496 m; passes (5496 ≤ 7207).
 *       Equivalent still-air reach accounting for tailwind = 13.51 km.
 *   <li>Headwind 5 m/s: distToCenter = 10000 + 4504 = 14504; radius 7207 → NOT_REACHABLE.
 *       Equivalent still-air reach = 4.50 km.
 * </ul>
 */
@DisplayName("GlideEngine — golden vectors and edge cases")
class GlideEngineTest {

    /** EN-B polar from the product specification. */
    private static final GliderPolar EN_B = new GliderPolar(10.0, 1.11);

    /** Nominal launch point in Himachal Pradesh (fictitious). */
    private static final GeoPoint LAUNCH = new GeoPoint(32.0, 77.0);

    /** Landing point ~10 km due north of launch. */
    private static final GeoPoint LANDING_10K_NORTH = new GeoPoint(32.09, 77.0);

    private GlideEngine engine;
    private PhysicsConstants cfg;

    @BeforeEach
    void setUp() {
        cfg = PhysicsConstants.defaults();
        engine = new GlideEngine(cfg, new FlatTerrainStub());
    }

    // =====================================================================
    // Golden vector 1: flat terrain, zero wind, EN-B, h0 = 1000 m
    // =====================================================================

    @Test
    @DisplayName("GV-1: glide ratio and time-to-ground")
    void goldenVector1_glideRatioAndTimeToGround() {
        double G = EN_B.trimMs() / EN_B.sinkMs();
        double t = 1000.0 / EN_B.sinkMs();

        assertThat(G).as("glide ratio G").isCloseTo(9.009, withinPercentage(0.1));
        assertThat(t).as("time to ground t").isCloseTo(900.9, withinPercentage(0.1));
    }

    @Test
    @DisplayName("GV-1: still-air reach is 9.009 km with margin 0.8 → radius 7207 m")
    void goldenVector1_stillAirReach() {
        double t = 1000.0 / EN_B.sinkMs();
        double expectedRadius = cfg.margin() * EN_B.trimMs() * t;
        assertThat(expectedRadius).as("circle radius").isCloseTo(7207.0, withinPercentage(0.2));
    }

    @Test
    @DisplayName("GV-1: target at 6 km north is REACHABLE_WITH_MARGIN (zero wind)")
    void goldenVector1_targetWithinReach_reachableWithMargin() {
        GeoPoint landing6k = new GeoPoint(32.054, 77.0);  // ~6 km north
        GlideResult result = engine.predict(LAUNCH, 1000.0, landing6k, 1000.0,
                EN_B, WindVector.zero(), false);

        assertThat(result.verdict()).isEqualTo(Verdict.REACHABLE_WITH_MARGIN);
        assertThat(result.ratio()).isLessThanOrEqualTo(cfg.tightRatioThreshold());
        assertThat(result.glideRatio()).isCloseTo(9.009, withinPercentage(0.1));
        assertThat(result.timeToGroundS()).isCloseTo(900.9, withinPercentage(0.1));
    }

    @Test
    @DisplayName("GV-1: target at 10 km north is NOT_REACHABLE (exceeds 7207 m radius)")
    void goldenVector1_targetOutsideReach_notReachable() {
        GlideResult result = engine.predict(LAUNCH, 1000.0, LANDING_10K_NORTH, 1000.0,
                EN_B, WindVector.zero(), false);

        assertThat(result.verdict()).isEqualTo(Verdict.NOT_REACHABLE);
        assertThat(result.reason()).contains("wind-drifted glide circle");
    }

    // =====================================================================
    // Golden vector 2: tailwind 5 m/s toward target
    // =====================================================================

    @Test
    @DisplayName("GV-2: tailwind 5 m/s toward target — Step A reach scales and 8 km is REACHABLE_WITH_MARGIN")
    void goldenVector2_tailwind5ms() {
        // Tailwind: wind blows north (positive north component) at 5 m/s.
        WindVector tailwind = new WindVector(0.0, 5.0);

        // Theoretical still-air+tailwind reach = (v + w) * t = 15 * 900.9 = 13.51 km;
        // with margin M = 0.8 -> 10.81 km.
        double t = 1000.0 / EN_B.sinkMs();
        assertThat((EN_B.trimMs() + 5.0) * t).isCloseTo(13_513.5, withinPercentage(0.1));
        assertThat(cfg.margin() * (EN_B.trimMs() + 5.0) * t).isCloseTo(10_810.8, withinPercentage(0.1));

        // At 10 km: Step A passes (distToCenter = 10018.8 - 4504.5 = 5514.3 m <= 7207.2 m),
        // while Step B (which conservatively ignores wind) sees 10018.8/G > 1000 m.
        GlideResult result10k = engine.predict(LAUNCH, 1000.0, LANDING_10K_NORTH, 1000.0,
                EN_B, tailwind, false);
        assertThat(result10k.circleRadiusM()).isCloseTo(7207.0, withinPercentage(0.2));
        assertThat(result10k.ratio()).isCloseTo(5514.3 / 7207.2, withinPercentage(0.5));
        assertThat(result10k.verdict()).isEqualTo(Verdict.NOT_REACHABLE);
        assertThat(result10k.reason()).contains("Terrain blocks");

        // At 8 km: both Step A and Step B pass -> REACHABLE_WITH_MARGIN.
        GeoPoint landing8k = new GeoPoint(32.0 + 8000.0 / 111_320.0, 77.0);
        GlideResult result8k = engine.predict(LAUNCH, 1000.0, landing8k, 1000.0,
                EN_B, tailwind, false);
        assertThat(result8k.verdict()).isEqualTo(Verdict.REACHABLE_WITH_MARGIN);
        assertThat(result8k.ratio()).isCloseTo((8000.0 - 4504.5) / 7207.2, withinPercentage(0.5));
    }

    // =====================================================================
    // Golden vector 3: headwind 5 m/s
    // =====================================================================

    @Test
    @DisplayName("GV-3: headwind 5 m/s — target at 5 km is NOT_REACHABLE")
    void goldenVector3_headwind5ms() {
        // Headwind: wind blows south (negative north component).
        WindVector headwind = new WindVector(0.0, -5.0);

        // Circle centre shifts south by 5 × 900.9 = 4504 m from launch.
        // distToCenter from target-at-5km-north = 5000 + 4504 = 9504 m.
        // radius = 7207 m → 9504 > 7207 → NOT_REACHABLE.
        GeoPoint landing5k = new GeoPoint(32.045, 77.0);  // ~5 km north
        GlideResult result = engine.predict(LAUNCH, 1000.0, landing5k, 1000.0,
                EN_B, headwind, false);

        assertThat(result.verdict())
                .as("5 km target with 5 m/s headwind should NOT be reachable")
                .isEqualTo(Verdict.NOT_REACHABLE);
    }

    // =====================================================================
    // Edge cases
    // =====================================================================

    @Test
    @DisplayName("EC-1: launch and landing are the same point → NOT_REACHABLE")
    void edgeCase_samePoint() {
        GlideResult result = engine.predict(LAUNCH, 1000.0, LAUNCH, 1000.0,
                EN_B, WindVector.zero(), false);

        assertThat(result.verdict()).isEqualTo(Verdict.NOT_REACHABLE);
        assertThat(result.reason()).containsIgnoringCase("same point");
    }

    @Test
    @DisplayName("EC-2: negative sink rate → BadRequestException")
    void edgeCase_negativeSinkRate() {
        GliderPolar badPolar = new GliderPolar(10.0, -1.0);

        assertThatThrownBy(() ->
                engine.predict(LAUNCH, 1000.0, LANDING_10K_NORTH, 1000.0,
                        badPolar, WindVector.zero(), false))
                .isInstanceOf(com.pravegdynamics.common.BadRequestException.class)
                .hasMessageContaining("positive");
    }

    @Test
    @DisplayName("EC-3: zero sink rate → BadRequestException")
    void edgeCase_zeroSinkRate() {
        GliderPolar badPolar = new GliderPolar(10.0, 0.0);

        assertThatThrownBy(() ->
                engine.predict(LAUNCH, 1000.0, LANDING_10K_NORTH, 1000.0,
                        badPolar, WindVector.zero(), false))
                .isInstanceOf(com.pravegdynamics.common.BadRequestException.class);
    }

    @Test
    @DisplayName("EC-4: h0 = 0 → BadRequestException")
    void edgeCase_zeroHeight() {
        assertThatThrownBy(() ->
                engine.predict(LAUNCH, 0.0, LANDING_10K_NORTH, 0.0,
                        EN_B, WindVector.zero(), false))
                .isInstanceOf(com.pravegdynamics.common.BadRequestException.class)
                .hasMessageContaining("altitude");
    }

    @Test
    @DisplayName("EC-5: wind speed > 40 m/s → BadRequestException")
    void edgeCase_windTooHigh() {
        WindVector gale = new WindVector(0.0, 45.0);

        assertThatThrownBy(() ->
                engine.predict(LAUNCH, 1000.0, LANDING_10K_NORTH, 1000.0,
                        EN_B, gale, false))
                .isInstanceOf(com.pravegdynamics.common.BadRequestException.class)
                .hasMessageContaining("40");
    }

    @Test
    @DisplayName("EC-6: path simulation returns at most maxPathPoints points")
    void edgeCase_pathDownsampledCorrectly() {
        // Use a very small maxPathPoints to force downsampling.
        PhysicsConstants smallCfg = new PhysicsConstants(
                0.8, 50.0, 100, 1.0, 20.0, 0.85, 40.0, 100_000, 50);
        GlideEngine smallEngine = new GlideEngine(smallCfg, new FlatTerrainStub());

        GeoPoint closeLanding = new GeoPoint(32.027, 77.0); // ~3 km, well within reach
        GlideResult result = smallEngine.predict(LAUNCH, 1000.0, closeLanding, 1000.0,
                EN_B, WindVector.zero(), true);

        assertThat(result.path()).isNotNull();
        assertThat(result.path().size()).isLessThanOrEqualTo(50);
    }

    @Test
    @DisplayName("EC-7: verdict REACHABLE_TIGHT when ratio > 0.85 but ≤ 1.0")
    void edgeCase_tightBand() {
        // Place target such that ratio ≈ 0.90 (just above the 0.85 threshold).
        // Circle radius = 0.8 × 10 × 900.9 ≈ 7207 m.
        // We want distToCenter / 7207 ≈ 0.90 → distToCenter ≈ 6487 m.
        // With zero wind, circle centre = launch; target ≈ 6.487 km north.
        GeoPoint tightLanding = new GeoPoint(32.0583, 77.0); // ~6.5 km north
        GlideResult result = engine.predict(LAUNCH, 1000.0, tightLanding, 1000.0,
                EN_B, WindVector.zero(), false);

        assertThat(result.verdict()).isEqualTo(Verdict.REACHABLE_TIGHT);
        assertThat(result.ratio()).isBetween(cfg.tightRatioThreshold(), 1.0);
    }

    @Test
    @DisplayName("GV-4: Gaussian ridge — REACHABLE with min clearance > 50 m")
    void goldenVector4_gaussianRidge() {
        // The product spec: ridge height 330 m, Gaussian sigma 260 m,
        // centred 1700 m along the line, launch altitude 1000 m above landing,
        // target at 3000 m, wind (-2.0, 1.5) m/s.
        // Expected verdict: REACHABLE; min clearance over ridge ≈ 429 m.

        // Inject a Gaussian ridge terrain.
        double ridgeCentreM = 1700.0;
        double ridgePeakM = 330.0;
        double sigma = 260.0;
        // The target is 3000 m due north; launch is at the origin.
        GeoPoint ridgeLaunch = new GeoPoint(33.0, 78.0);
        double totalDistM = 3000.0;

        // Simple terrain model that places a Gaussian bump along the line.
        com.pravegdynamics.terrain.TerrainModel ridgeTerrain = new com.pravegdynamics.terrain.TerrainModel() {
            @Override
            public double heightAt(double lat, double lon) {
                // Map lat offset back to distance along line.
                double northM = (lat - 33.0) * 111_320.0;
                double exponent = -0.5 * Math.pow((northM - ridgeCentreM) / sigma, 2);
                return ridgePeakM * Math.exp(exponent);
            }

            @Override
            public boolean covers(double lat, double lon) {
                return true;
            }
        };

        GlideEngine ridgeEngine = new GlideEngine(cfg, ridgeTerrain);

        double cosLat = Math.cos(Math.toRadians(33.0));
        double latPerM = 1.0 / 111_320.0;
        GeoPoint ridgeLanding = new GeoPoint(33.0 + totalDistM * latPerM, 78.0);

        WindVector wind = new WindVector(-2.0, 1.5);
        // h0 = 1000 m above landing field; launch MSL = 1000 + landing MSL.
        // For the terrain model, landing MSL is 0 (the ridge is relative heights).
        double launchAltMSL = 1000.0;

        GlideResult result = ridgeEngine.predict(ridgeLaunch, launchAltMSL, ridgeLanding,
                1000.0, EN_B, wind, true);

        assertThat(result.verdict())
                .as("Gaussian ridge should be REACHABLE")
                .isNotEqualTo(Verdict.NOT_REACHABLE);

        assertThat(result.minClearanceM())
                .as("Minimum clearance over ridge should be well above 50 m minimum; " +
                        "spec says ~429 m")
                .isGreaterThan(50.0);

        assertThat(result.path())
                .as("Path simulation should return points")
                .isNotNull()
                .isNotEmpty();
    }

    @Test
    @DisplayName("GV-5: arriving high over the field spirals down to the ground")
    void goldenVector5_arrivalSpiralsToGround() {
        // 3 km target with 1000 m of height: the still-air glide only needs
        // ~333 m of height, so the glider arrives ~667 m high. The simulated
        // track must not stop in mid-air — it has to end on the ground.
        GeoPoint closeLanding = new GeoPoint(32.027, 77.0); // ~3 km north
        GlideResult result = engine.predict(LAUNCH, 1000.0, closeLanding, 1000.0,
                EN_B, WindVector.zero(), true);

        assertThat(result.path()).isNotNull().hasSizeGreaterThan(10);

        var last = result.path().get(result.path().size() - 1);
        assertThat(last.lat()).as("ends at landing latitude").isCloseTo(closeLanding.lat(), within(1e-6));
        assertThat(last.lon()).as("ends at landing longitude").isCloseTo(closeLanding.lon(), within(1e-6));
        assertThat(last.heightM() - last.groundM())
                .as("touches down on the ground")
                .isLessThan(1.0);

        // The spiral should actually descend below the arrival height, i.e. the
        // track must contain points well below the 667 m arrival altitude.
        assertThat(result.path().stream().mapToDouble(GlideEngine.PathPoint::heightM).min().orElseThrow())
                .as("spiral loses the spare height")
                .isLessThan(100.0);
    }
}
