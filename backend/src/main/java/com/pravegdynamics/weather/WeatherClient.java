package com.pravegdynamics.weather;

/**
 * Contract for obtaining wind at a given location and altitude.
 */
public interface WeatherClient {

    /**
     * Returns the wind forecast at {@code (lat, lon)} interpolated to
     * {@code altitudeM} above MSL.
     */
    WindForecast fetchWind(double lat, double lon, double altitudeM);
}
