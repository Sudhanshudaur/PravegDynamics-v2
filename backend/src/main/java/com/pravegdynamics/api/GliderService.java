package com.pravegdynamics.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.pravegdynamics.common.BadRequestException;
import com.pravegdynamics.config.AppProperties;
import com.pravegdynamics.config.CacheConfig;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collections;
import java.util.List;

/**
 * Loads glider polar presets from {@code data/gliders.json}.
 */
@Service
public class GliderService {

    private static final Logger log = LoggerFactory.getLogger(GliderService.class);

    private final AppProperties props;
    private final ObjectMapper objectMapper;
    private List<GliderDto> gliders = List.of();

    public GliderService(AppProperties props, ObjectMapper objectMapper) {
        this.props = props;
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    public void init() {
        Path path = resolvePath(props.data().glidersJson());
        if (path == null) {
            log.warn("Gliders JSON not found at '{}'; returning empty list.", props.data().glidersJson());
            return;
        }
        try {
            gliders = Collections.unmodifiableList(
                    objectMapper.readValue(path.toFile(), new TypeReference<>() {}));
            log.info("Loaded {} glider preset(s) from '{}'.", gliders.size(), path);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to load gliders JSON: " + path, e);
        }
    }

    @Cacheable(CacheConfig.CACHE_GLIDERS)
    public List<GliderDto> listGliders() {
        return gliders;
    }

    public GliderDto findById(Long id) {
        return gliders.stream()
                .filter(g -> g.id().equals(id))
                .findFirst()
                .orElseThrow(() -> BadRequestException.invalidGlider(
                        "Unknown glider preset ID: " + id));
    }

    private static Path resolvePath(String configured) {
        Path p = Path.of(configured);
        if (Files.exists(p)) return p;
        Path parentRel = Path.of("..").resolve(configured).normalize();
        if (Files.exists(parentRel)) return parentRel;
        return null;
    }
}
