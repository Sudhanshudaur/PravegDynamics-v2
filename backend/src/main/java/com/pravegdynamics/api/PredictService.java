package com.pravegdynamics.api;

import com.pravegdynamics.api.PredictResponse.*;
import com.pravegdynamics.common.BadRequestException;
import com.pravegdynamics.config.AppProperties;
import com.pravegdynamics.engine.GlideEngine;
import com.pravegdynamics.engine.GlideEngine.*;
import com.pravegdynamics.terrain.TerrainModel;
import com.pravegdynamics.weather.WeatherClient;
import com.pravegdynamics.weather.WindForecast;
import com.pravegdynamics.weather.WindMath;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Orchestrates terrain lookup, weather fetch, and {@link GlideEngine} execution.
 */
@Service
public class PredictService {

    private static final Logger log = LoggerFactory.getLogger(PredictService.class);

    private final TerrainModel terrain;
    private final WeatherClient weatherClient;
    private final GliderService gliderService;
    private final GlideEngine engine;

    public PredictService(
            AppProperties props,
            TerrainModel terrain,
            WeatherClient weatherClient,
            GliderService gliderService) {
        this.terrain = terrain;
        this.weatherClient = weatherClient;
        this.gliderService = gliderService;

        AppProperties.Physics p = props.physics();
        PhysicsConstants cfg = new PhysicsConstants(
                p.margin(),
                p.clearanceM(),
                p.terrainSamples(),
                p.simDt(),
                p.arrivalRadiusM(),
                p.tightRatioThreshold(),
                p.maxWindSpeedMs(),
                p.maxSimSteps(),
                p.maxPathPoints());
        this.engine = new GlideEngine(cfg, terrain);
    }

    public PredictResponse predict(PredictRequest req) {
        GliderPolar polar = resolvePolar(req.glider(), req.gliderId());

        double launchGroundM = terrain.heightAt(req.launch().lat(), req.launch().lon());
        double landingGroundM = terrain.heightAt(req.landing().lat(), req.landing().lon());

        if (req.launch().altitudeM() <= launchGroundM) {
            throw BadRequestException.launchAltitudeTooLow();
        }
        double h0 = req.launch().altitudeM() - landingGroundM;
        if (h0 <= 0) {
            throw BadRequestException.launchAltitudeTooLow();
        }

        WindForecast wind = weatherClient.fetchWind(
                req.launch().lat(), req.launch().lon(), req.launch().altitudeM());

        GlideResult res = engine.predict(
                new GeoPoint(req.launch().lat(), req.launch().lon()),
                req.launch().altitudeM(),
                new GeoPoint(req.landing().lat(), req.landing().lon()),
                h0,
                polar,
                new WindVector(wind.eastMs(), wind.northMs()),
                req.includePath());

        log.info("Prediction completed: verdict={}, ratio={}",
                res.verdict(), String.format("%.3f", res.ratio()));

        return toResponse(res, wind);
    }

    public record WindComparisonPoint(double windMs, PredictResponse result) {}

    public List<WindComparisonPoint> compareWinds(CompareWindsRequest req) {
        GliderPolar polar = resolvePolar(req.glider(), req.gliderId());

        double launchGroundM = terrain.heightAt(req.launch().lat(), req.launch().lon());
        double landingGroundM = terrain.heightAt(req.landing().lat(), req.landing().lon());
        if (req.launch().altitudeM() <= launchGroundM) {
            throw BadRequestException.launchAltitudeTooLow();
        }
        double h0 = req.launch().altitudeM() - landingGroundM;
        if (h0 <= 0) {
            throw BadRequestException.launchAltitudeTooLow();
        }

        // Unit vector along launch -> landing
        double cosLat = Math.cos(Math.toRadians(req.launch().lat()));
        double dEast = (req.landing().lon() - req.launch().lon()) * 111_320.0 * cosLat;
        double dNorth = (req.landing().lat() - req.launch().lat()) * 111_320.0;
        double dist = Math.hypot(dEast, dNorth);
        double ux = dist > 0.5 ? dEast / dist : 0.0;
        double uy = dist > 0.5 ? dNorth / dist : 1.0;

        GeoPoint launch = new GeoPoint(req.launch().lat(), req.launch().lon());
        GeoPoint landing = new GeoPoint(req.landing().lat(), req.landing().lon());

        List<WindComparisonPoint> points = new ArrayList<>(req.windSpeedsMs().size());
        Instant now = Instant.now();

        for (double wAlong : req.windSpeedsMs()) {
            double we = ux * wAlong;
            double wn = uy * wAlong;
            double speed = Math.hypot(we, wn);
            double toDeg = speed < 1e-6 ? 0.0 : WindMath.vectorToDegrees(we, wn);
            WindForecast wf = new WindForecast(we, wn, speed, toDeg, "sensitivity", now, false);

            GlideResult res = engine.predict(
                    launch, req.launch().altitudeM(), landing, h0,
                    polar, new WindVector(we, wn), req.includePath());
            points.add(new WindComparisonPoint(wAlong, toResponse(res, wf)));
        }
        return points;
    }

    private GliderPolar resolvePolar(PredictRequest.GliderSpec spec, Long gliderId) {
        if (spec != null) {
            if (spec.sinkMs() <= 0) {
                throw BadRequestException.negativeSinkRate();
            }
            return new GliderPolar(spec.trimKmh() / 3.6, spec.sinkMs());
        }
        if (gliderId != null) {
            GliderDto dto = gliderService.findById(gliderId);
            return new GliderPolar(dto.trimKmh() / 3.6, dto.sinkMs());
        }
        throw BadRequestException.invalidGlider("Either glider or gliderId must be provided.");
    }

    private static PredictResponse toResponse(GlideResult res, WindForecast wind) {
        double ratio = Double.isNaN(res.ratio()) ? 0.0 : res.ratio();
        double marginPct = Double.isNaN(res.ratio()) ? 0.0 : Math.max(0.0, (1.0 - res.ratio()) * 100.0);

        Double minClearance = Double.isNaN(res.minClearanceM()) ? null : res.minClearanceM();
        Double minClearanceDist = Double.isNaN(res.minClearanceAtDistanceM())
                ? null : res.minClearanceAtDistanceM();

        List<PathPointDto> pathDtos = res.path() == null ? null : res.path().stream()
                .map(p -> new PathPointDto(p.lat(), p.lon(), p.heightM(), p.groundM()))
                .toList();

        return new PredictResponse(
                res.verdict(),
                res.reason(),
                ratio,
                marginPct,
                new ReachCircle(new LatLon(res.circleCenter().lat(), res.circleCenter().lon()), res.circleRadiusM()),
                res.glideRatio(),
                res.timeToGroundS(),
                new WindInfo(wind.speedMs(), wind.toDegrees(), wind.eastMs(), wind.northMs(),
                        wind.source(), wind.fetchedAt(), wind.stale()),
                new ClearanceInfo(minClearance, minClearanceDist),
                pathDtos,
                PredictResponse.MANDATORY_DISCLAIMER);
    }
}
