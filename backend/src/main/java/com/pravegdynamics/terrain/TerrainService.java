package com.pravegdynamics.terrain;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pravegdynamics.common.UnprocessableEntityException;
import com.pravegdynamics.config.AppProperties;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.stream.Stream;

/**
 * Loads pre-cropped DEM binary grids at startup and serves bilinearly
 * interpolated elevations.
 *
 * <p>No live DEM API calls are ever made in the hot path.
 */
@Service
@Primary
public class TerrainService implements TerrainModel {

    private static final Logger log = LoggerFactory.getLogger(TerrainService.class);

    private final AppProperties props;
    private final ObjectMapper objectMapper;
    private final List<TerrainGrid> grids = new ArrayList<>();

    public TerrainService(AppProperties props, ObjectMapper objectMapper) {
        this.props = props;
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    public void loadGrids() {
        Path dir = resolveTerrainDir(props.terrain().dataDir());
        if (dir == null) {
            log.warn("Terrain data directory '{}' does not exist; 0 DEM grids loaded.", props.terrain().dataDir());
            return;
        }

        try (Stream<Path> entries = Files.list(dir)) {
            entries.filter(Files::isDirectory).sorted().forEach(this::loadSingleGrid);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to scan terrain directory: " + dir, e);
        }

        log.info("Loaded {} DEM grid(s) from '{}'.", grids.size(), dir);
    }

    private static Path resolveTerrainDir(String configured) {
        Path p = Path.of(configured);
        if (Files.exists(p) && Files.isDirectory(p)) return p;
        Path parentRel = Path.of("..").resolve(configured).normalize();
        if (Files.exists(parentRel) && Files.isDirectory(parentRel)) return parentRel;
        return null;
    }

    private void loadSingleGrid(Path gridDir) {
        Path headerPath = gridDir.resolve("header.json");
        Path binPath = gridDir.resolve("grid.bin");
        if (!Files.exists(headerPath) || !Files.exists(binPath)) {
            return;
        }
        try {
            TerrainGrid.Header header = objectMapper.readValue(headerPath.toFile(), TerrainGrid.Header.class);
            byte[] raw = Files.readAllBytes(binPath);
            TerrainGrid grid = TerrainGrid.fromBytes(gridDir.getFileName().toString(), header, raw);
            grids.add(grid);
            log.info("Loaded DEM grid '{}' ({}x{}).", grid.id(), header.rows(), header.cols());
        } catch (IOException e) {
            throw new IllegalStateException("Failed to load DEM grid from " + gridDir, e);
        }
    }

    /** Package-private constructor helper for unit tests without Spring context. */
    void addGridForTest(TerrainGrid grid) {
        grids.add(grid);
    }

    public List<TerrainGrid> getLoadedGrids() {
        return Collections.unmodifiableList(grids);
    }

    @Override
    public boolean covers(double lat, double lon) {
        return grids.stream().anyMatch(g -> g.covers(lat, lon));
    }

    @Override
    public double heightAt(double lat, double lon) {
        for (TerrainGrid grid : grids) {
            if (grid.covers(lat, lon)) {
                return grid.interpolate(lat, lon);
            }
        }
        throw UnprocessableEntityException.pointOutsideDem(lat, lon);
    }
}
