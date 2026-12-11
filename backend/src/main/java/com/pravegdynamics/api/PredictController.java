package com.pravegdynamics.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/predict")
@Tag(name = "Predict", description = "Glide-reach prediction and wind sensitivity")
public class PredictController {

    private final PredictService predictService;

    public PredictController(PredictService predictService) {
        this.predictService = predictService;
    }

    @PostMapping
    @Operation(summary = "Compute glide-reach verdict and optional simulated path")
    public PredictResponse predict(@Valid @RequestBody PredictRequest request) {
        return predictService.predict(request);
    }

    @PostMapping("/compare-winds")
    @Operation(summary = "Run prediction across a range of along-track wind speeds")
    public List<PredictService.WindComparisonPoint> compareWinds(
            @Valid @RequestBody CompareWindsRequest request) {
        return predictService.compareWinds(request);
    }
}
