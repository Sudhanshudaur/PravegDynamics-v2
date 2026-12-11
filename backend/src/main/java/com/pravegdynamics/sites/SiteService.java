package com.pravegdynamics.sites;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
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
 * Loads flying sites from {@code data/sites.json}.
 */
@Service
public class SiteService {

    private static final Logger log = LoggerFactory.getLogger(SiteService.class);

    private final AppProperties props;
    private final ObjectMapper objectMapper;
    private List<SiteDto> sites = List.of();

    public SiteService(AppProperties props, ObjectMapper objectMapper) {
        this.props = props;
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    public void init() {
        Path path = resolvePath(props.data().sitesJson());
        if (path == null) {
            log.warn("Sites JSON not found at '{}'; returning empty list.", props.data().sitesJson());
            return;
        }
        try {
            sites = Collections.unmodifiableList(
                    objectMapper.readValue(path.toFile(), new TypeReference<>() {}));
            log.info("Loaded {} site(s) from '{}'.", sites.size(), path);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to load sites JSON: " + path, e);
        }
    }

    @Cacheable(CacheConfig.CACHE_SITES)
    public List<SiteDto> listSites() {
        return sites;
    }

    private static Path resolvePath(String configured) {
        Path p = Path.of(configured);
        if (Files.exists(p)) return p;
        Path parentRel = Path.of("..").resolve(configured).normalize();
        if (Files.exists(parentRel)) return parentRel;
        return null;
    }
}
