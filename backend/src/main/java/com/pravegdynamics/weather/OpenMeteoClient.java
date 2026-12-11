package com.pravegdynamics.weather;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.pravegdynamics.common.ServiceUnavailableException;
import com.pravegdynamics.config.AppProperties;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Live Open-Meteo forecast client for 850 hPa and 700 hPa winds.
 *
 * <p>Protections:
 * <ul>
 *   <li>60-minute cache per coordinate rounded to 3 decimal places (~111 m).</li>
 *   <li>Bucket4j daily rate limiter (configured well below 10,000 calls/day).</li>
 *   <li>Resilience4j circuit breaker + 5 s HTTP timeout.</li>
 *   <li>Stale-cache fallback if Open-Meteo is unreachable; HTTP 503 if no cached data exists.</li>
 * </ul>
 */
@Component
@ConditionalOnProperty(name = "praveg.dev.use-stub-weather", havingValue = "false", matchIfMissing = true)
public class OpenMeteoClient implements WeatherClient {

    private static final Logger log = LoggerFactory.getLogger(OpenMeteoClient.class);

    private final AppProperties props;
    private final RestClient restClient;
    private final Bucket rateLimiter;
    private final Map<String, CacheEntry> cache = new ConcurrentHashMap<>();

    private record CacheEntry(WindForecast forecast, Instant expiresAt) {
        boolean isFresh(Instant now) {
            return now.isBefore(expiresAt);
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record OpenMeteoResponse(Hourly hourly) {
        @JsonIgnoreProperties(ignoreUnknown = true)
        record Hourly(
                @JsonProperty("windspeed_850hPa") List<Double> windspeed850hPa,
                @JsonProperty("winddirection_850hPa") List<Double> winddirection850hPa,
                @JsonProperty("windspeed_700hPa") List<Double> windspeed700hPa,
                @JsonProperty("winddirection_700hPa") List<Double> winddirection700hPa) {
        }
    }

    public OpenMeteoClient(AppProperties props) {
        this.props = props;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(5));

        this.restClient = RestClient.builder()
                .baseUrl(props.weather().baseUrl())
                .requestFactory(factory)
                .build();

        long limit = props.weather().rateLimitCallsPerDay();
        this.rateLimiter = Bucket.builder()
                .addLimit(Bandwidth.builder()
                        .capacity(limit)
                        .refillGreedy(limit, Duration.ofDays(1))
                        .build())
                .build();
    }

    @Override
    @CircuitBreaker(name = "openmeteo", fallbackMethod = "fallbackWind")
    public WindForecast fetchWind(double lat, double lon, double altitudeM) {
        String key = cacheKey(lat, lon);
        Instant now = Instant.now();
        CacheEntry existing = cache.get(key);
        if (existing != null && existing.isFresh(now)) {
            return existing.forecast();
        }

        if (!rateLimiter.tryConsume(1)) {
            log.warn("Open-Meteo daily rate limit reached; serving stale cache if available.");
            return fallbackOrThrow(key);
        }

        OpenMeteoResponse body;
        try {
            body = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/forecast")
                            .queryParam("latitude", roundCoord(lat))
                            .queryParam("longitude", roundCoord(lon))
                            .queryParam("hourly", "windspeed_850hPa,winddirection_850hPa,windspeed_700hPa,winddirection_700hPa")
                            .queryParam("wind_speed_unit", "ms")
                            .queryParam("forecast_days", 1)
                            .build())
                    .retrieve()
                    .body(OpenMeteoResponse.class);
        } catch (Exception ex) {
            log.warn("Open-Meteo request failed: {}", ex.getMessage());
            return fallbackOrThrow(key);
        }

        if (body == null || body.hourly() == null
                || body.hourly().windspeed850hPa() == null || body.hourly().windspeed850hPa().isEmpty()
                || body.hourly().windspeed700hPa() == null || body.hourly().windspeed700hPa().isEmpty()) {
            return fallbackOrThrow(key);
        }

        double spd850 = body.hourly().windspeed850hPa().get(0);
        double dir850 = body.hourly().winddirection850hPa().get(0);
        double spd700 = body.hourly().windspeed700hPa().get(0);
        double dir700 = body.hourly().winddirection700hPa().get(0);

        double[] v850 = WindMath.fromMeteorologicalToVector(spd850, dir850);
        double[] v700 = WindMath.fromMeteorologicalToVector(spd700, dir700);
        double[] interp = WindMath.interpolateByAltitude(altitudeM, v850[0], v850[1], v700[0], v700[1]);

        double speed = Math.hypot(interp[0], interp[1]);
        double toDeg = speed < 1e-6 ? 0.0 : WindMath.vectorToDegrees(interp[0], interp[1]);

        WindForecast forecast = new WindForecast(
                interp[0], interp[1], speed, toDeg, "forecast", now, false);

        cache.put(key, new CacheEntry(
                forecast, now.plus(Duration.ofMinutes(props.weather().cacheMinutes()))));

        return forecast;
    }

    @SuppressWarnings("unused")
    private WindForecast fallbackWind(double lat, double lon, double altitudeM, Throwable t) {
        log.warn("Open-Meteo fallback triggered: {}", t.getMessage());
        return fallbackOrThrow(cacheKey(lat, lon));
    }

    private WindForecast fallbackOrThrow(String key) {
        CacheEntry existing = cache.get(key);
        if (existing != null) {
            WindForecast f = existing.forecast();
            return new WindForecast(
                    f.eastMs(), f.northMs(), f.speedMs(), f.toDegrees(),
                    f.source(), f.fetchedAt(), true);
        }
        throw ServiceUnavailableException.noWeatherData();
    }

    private String cacheKey(double lat, double lon) {
        return roundCoord(lat) + "," + roundCoord(lon);
    }

    private double roundCoord(double val) {
        double scale = Math.pow(10, props.weather().coordinatePrecision());
        return Math.round(val * scale) / scale;
    }
}
