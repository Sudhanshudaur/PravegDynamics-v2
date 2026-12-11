package com.pravegdynamics.weather;

import com.pravegdynamics.config.AppProperties;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.Instant;

/**
 * Fixed stub weather client used when {@code praveg.dev.use-stub-weather=true}
 * (dev and test profiles). Allows full-stack testing without calling Open-Meteo.
 */
@Component
@ConditionalOnProperty(name = "praveg.dev.use-stub-weather", havingValue = "true")
public class StubWeatherClient implements WeatherClient {

    private final AppProperties props;

    public StubWeatherClient(AppProperties props) {
        this.props = props;
    }

    @Override
    public WindForecast fetchWind(double lat, double lon, double altitudeM) {
        double east = props.dev() != null ? props.dev().stubWindEastMs() : 0.0;
        double north = props.dev() != null ? props.dev().stubWindNorthMs() : 0.0;
        double speed = Math.hypot(east, north);
        double toDeg = speed < 1e-6 ? 0.0 : WindMath.vectorToDegrees(east, north);
        return new WindForecast(east, north, speed, toDeg, "stub", Instant.now(), false);
    }
}
