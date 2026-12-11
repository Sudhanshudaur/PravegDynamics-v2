package com.pravegdynamics.common;

/** Thrown when the weather service is down and no cached data is available (HTTP 503). */
public class ServiceUnavailableException extends RuntimeException {

    private final String slug;

    public ServiceUnavailableException(String slug, String message) {
        super(message);
        this.slug = slug;
    }

    public String getSlug() {
        return slug;
    }

    public static ServiceUnavailableException noWeatherData() {
        return new ServiceUnavailableException("weather-unavailable",
                "Weather forecast is temporarily unavailable and no cached data exists. " +
                        "Please try again in a few minutes.");
    }
}
