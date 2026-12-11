package com.pravegdynamics.weather;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.pravegdynamics.common.ServiceUnavailableException;
import com.pravegdynamics.config.AppProperties;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static com.github.tomakehurst.wiremock.client.WireMock.*;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.wireMockConfig;
import static org.assertj.core.api.Assertions.*;

@DisplayName("OpenMeteoClient — wind vector conversion, caching, and stale fallback")
class OpenMeteoClientTest {

    private WireMockServer wireMock;
    private OpenMeteoClient client;

    @BeforeEach
    void setUp() {
        wireMock = new WireMockServer(wireMockConfig().dynamicPort());
        wireMock.start();

        AppProperties props = new AppProperties(
                null,
                new AppProperties.Weather(60, 3, 9000, wireMock.baseUrl()),
                null,
                null,
                new AppProperties.Dev(false, 0, 0));
        client = new OpenMeteoClient(props);
    }

    @AfterEach
    void tearDown() {
        wireMock.stop();
    }

    @Test
    @DisplayName("Converts meteorological 'from' direction to 'toward' vector and caches by rounded coord")
    void fetchesAndCachesWind() {
        // Wind FROM 270 deg (west) at 10 m/s -> blows TOWARD 90 deg (east): east=+10, north=0
        wireMock.stubFor(get(urlPathEqualTo("/forecast"))
                .willReturn(okJson("""
                        {
                          "hourly": {
                            "windspeed_850hPa": [10.0],
                            "winddirection_850hPa": [270.0],
                            "windspeed_700hPa": [10.0],
                            "winddirection_700hPa": [270.0]
                          }
                        }
                        """)));

        WindForecast f1 = client.fetchWind(32.0501, 76.9219, 2200.0);
        assertThat(f1.eastMs()).isCloseTo(10.0, within(0.01));
        assertThat(f1.northMs()).isCloseTo(0.0, within(0.01));
        assertThat(f1.toDegrees()).isCloseTo(90.0, within(0.1));
        assertThat(f1.stale()).isFalse();

        // Second call within 3-decimal rounding hits cache (only 1 HTTP call total)
        WindForecast f2 = client.fetchWind(32.0504, 76.9218, 2200.0);
        assertThat(f2.eastMs()).isCloseTo(10.0, within(0.01));
        wireMock.verify(1, getRequestedFor(urlPathEqualTo("/forecast")));
    }

    @Test
    @DisplayName("Throws 503 ServiceUnavailableException when Open-Meteo is down and no cache exists")
    void throws503WhenNoCache() {
        wireMock.stubFor(get(urlPathEqualTo("/forecast"))
                .willReturn(serverError()));

        assertThatThrownBy(() -> client.fetchWind(32.05, 76.92, 2000.0))
                .isInstanceOf(ServiceUnavailableException.class);
    }
}
