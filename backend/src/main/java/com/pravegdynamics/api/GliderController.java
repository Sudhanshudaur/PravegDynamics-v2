package com.pravegdynamics.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/gliders")
@Tag(name = "Gliders", description = "Glider polar presets")
public class GliderController {

    private final GliderService gliderService;

    public GliderController(GliderService gliderService) {
        this.gliderService = gliderService;
    }

    @GetMapping
    @Operation(summary = "List glider polar presets")
    public List<GliderDto> listGliders() {
        return gliderService.listGliders();
    }
}
