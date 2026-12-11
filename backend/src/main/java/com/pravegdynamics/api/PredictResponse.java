package com.pravegdynamics.api;

import com.pravegdynamics.engine.GlideEngine.Verdict;

import java.time.Instant;
import java.util.List;

public record PredictResponse(
        Verdict verdict,
        String reason,
        double ratio,
        double marginPct,
        ReachCircle reachCircle,
        double glideRatio,
        double timeToGroundS,
        WindInfo wind,
        ClearanceInfo clearance,
        List<PathPointDto> path,
        String disclaimer) {

    public static final String MANDATORY_DISCLAIMER =
            "Decision support only. Not a safety guarantee. Thermals, gusts and local " +
            "conditions are not modelled. Pilot judgement and official weather briefings " +
            "take priority.";

    public record LatLon(double lat, double lon) {}

    public record ReachCircle(LatLon centre, double radiusM) {}

    public record WindInfo(
            double speedMs,
            double toDegrees,
            double eastMs,
            double northMs,
            String source,
            Instant fetchedAt,
            boolean stale) {}

    public record ClearanceInfo(Double minM, Double atDistanceM) {}

    public record PathPointDto(double lat, double lon, double heightM, double groundM) {}
}
