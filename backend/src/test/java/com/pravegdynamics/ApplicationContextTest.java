package com.pravegdynamics;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

/**
 * Smoke test: verifies the Spring application context loads cleanly.
 *
 * <p>Uses the {@code test} profile which switches to H2 in-memory database
 * and disables Flyway, so no Docker container is required for this test.
 */
@SpringBootTest
@ActiveProfiles("test")
class ApplicationContextTest {

    @Test
    void contextLoads() {
        // If the context fails to load, Spring will throw before reaching this line.
    }
}
