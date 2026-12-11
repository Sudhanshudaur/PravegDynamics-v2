package com.pravegdynamics.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("API Integration Tests — /api/v1/predict, /gliders, /sites")
class PredictControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    @DisplayName("GET /api/v1/gliders returns 3 presets")
    void listGliders() throws Exception {
        mockMvc.perform(get("/api/v1/gliders"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[0].name", containsString("EN-B")));
    }

    @Test
    @DisplayName("GET /api/v1/sites returns 2 example sites")
    void listSites() throws Exception {
        mockMvc.perform(get("/api/v1/sites"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].name", containsString("Billing")));
    }

    @Test
    @DisplayName("POST /api/v1/predict returns verdict, path, and mandatory disclaimer")
    void predictSuccess() throws Exception {
        String body = """
                {
                  "launch": { "lat": 32.0506, "lon": 76.9219, "altitudeM": 2600 },
                  "landing": { "lat": 31.9843, "lon": 76.9611 },
                  "glider": { "trimKmh": 36.0, "sinkMs": 1.11 },
                  "includePath": true
                }
                """;

        mockMvc.perform(post("/api/v1/predict")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verdict", anyOf(
                        is("REACHABLE_WITH_MARGIN"),
                        is("REACHABLE_TIGHT"),
                        is("NOT_REACHABLE"))))
                .andExpect(jsonPath("$.disclaimer", containsString("Decision support only")))
                .andExpect(jsonPath("$.wind.source", is("stub")))
                .andExpect(jsonPath("$.path", notNullValue()));
    }

    @Test
    @DisplayName("POST /api/v1/predict rejects negative sink rate with HTTP 400 ProblemDetail")
    void predictRejectsNegativeSink() throws Exception {
        String body = """
                {
                  "launch": { "lat": 32.0506, "lon": 76.9219, "altitudeM": 2600 },
                  "landing": { "lat": 31.9843, "lon": 76.9611 },
                  "glider": { "trimKmh": 36.0, "sinkMs": -1.0 },
                  "includePath": false
                }
                """;

        mockMvc.perform(post("/api/v1/predict")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.detail", containsString("positive")));
    }

    @Test
    @DisplayName("POST /api/v1/predict returns HTTP 422 when landing is outside loaded DEM tiles")
    void predictOutsideDemReturns422() throws Exception {
        String body = """
                {
                  "launch": { "lat": 32.0506, "lon": 76.9219, "altitudeM": 2600 },
                  "landing": { "lat": 45.0, "lon": 10.0 },
                  "glider": { "trimKmh": 36.0, "sinkMs": 1.11 },
                  "includePath": false
                }
                """;

        mockMvc.perform(post("/api/v1/predict")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.status", is(422)));
    }

    @Test
    @DisplayName("POST /api/v1/terrain/elevations resolves launch and landing elevations")
    void terrainElevations() throws Exception {
        String body = """
                {
                  "launch": { "lat": 32.0506, "lon": 76.9219 },
                  "landing": { "lat": 31.9843, "lon": 76.9611 }
                }
                """;

        mockMvc.perform(post("/api/v1/terrain/elevations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.launchAltitudeM", greaterThan(0.0)))
                .andExpect(jsonPath("$.landingAltitudeM", greaterThan(0.0)))
                .andExpect(jsonPath("$.heightAboveLandingM", greaterThanOrEqualTo(0.0)));
    }
}
