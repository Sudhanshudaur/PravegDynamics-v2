package com.pravegdynamics.config;

import java.util.concurrent.TimeUnit;

import org.springframework.cache.CacheManager;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.github.benmanes.caffeine.cache.Caffeine;

/**
 * Caffeine cache configuration.
 *
 * <p>Cache names and their TTLs:
 * <ul>
 *   <li>{@code weather-forecast} — 60-minute TTL, capped at 1 000 entries.
 *       Used by OpenMeteoClient to avoid redundant API calls.</li>
 *   <li>{@code glider-presets} — eternal (invalidated on startup only).</li>
 *   <li>{@code sites} — eternal (invalidated on startup only).</li>
 * </ul>
 */
@Configuration
public class CacheConfig {

    /** Weather forecast cache: 60-minute write-expiry. */
    public static final String CACHE_WEATHER = "weather-forecast";

    /** Glider presets cache (loaded from JSON on startup). */
    public static final String CACHE_GLIDERS = "glider-presets";

    /** Sites cache (loaded from JSON on startup). */
    public static final String CACHE_SITES = "sites";

    @Bean
    public CacheManager cacheManager(AppProperties props) {
        CaffeineCacheManager manager = new CaffeineCacheManager();

        // Weather forecasts expire after the configured window.
        int cacheMinutes = (props.weather() != null) ? props.weather().cacheMinutes() : 60;
        manager.registerCustomCache(
                CACHE_WEATHER,
                Caffeine.newBuilder()
                        .maximumSize(1_000)
                        .expireAfterWrite(cacheMinutes, TimeUnit.MINUTES)
                        .recordStats()
                        .build());

        // Gliders and sites are loaded at startup and are effectively eternal.
        manager.registerCustomCache(
                CACHE_GLIDERS,
                Caffeine.newBuilder().maximumSize(100).build());

        manager.registerCustomCache(
                CACHE_SITES,
                Caffeine.newBuilder().maximumSize(500).build());

        // Default for any other cache.
        manager.setCaffeine(
                Caffeine.newBuilder().maximumSize(1_000).expireAfterWrite(60, TimeUnit.MINUTES));

        return manager;
    }
}
