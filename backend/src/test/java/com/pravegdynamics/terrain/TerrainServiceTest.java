package com.pravegdynamics.terrain;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pravegdynamics.common.UnprocessableEntityException;
import com.pravegdynamics.config.AppProperties;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.*;

@DisplayName("TerrainService — DEM loading, bilinear interpolation, and bounds")
class TerrainServiceTest {

    @TempDir
    Path tempDir;

    /**
     * Creates a synthetic 5x5 DEM grid:
     * latTop = 32.04, lonLeft = 77.00, pixelSize = 0.01 deg.
     * Covers lat [32.00, 32.04], lon [77.00, 77.04].
     * Elevation(r, c) = 1000 + r * 100 + c * 10.
     */
    private Path createSyntheticGrid(Path root) throws Exception {
        Path gridDir = root.resolve("synthetic_5x5");
        Files.createDirectories(gridDir);

        int rows = 5;
        int cols = 5;
        String headerJson = """
                {
                  "version": 1,
                  "source": "Synthetic 5x5 test grid",
                  "licence": "Test only",
                  "crs": "EPSG:4326",
                  "rows": 5,
                  "cols": 5,
                  "latTop": 32.04,
                  "lonLeft": 77.00,
                  "pixelSizeLat": 0.01,
                  "pixelSizeLon": 0.01,
                  "latBottom": 32.00,
                  "lonRight": 77.04,
                  "dtype": "float32",
                  "rowOrder": "north_to_south"
                }
                """;
        Files.writeString(gridDir.resolve("header.json"), headerJson);

        ByteBuffer buf = ByteBuffer.allocate(rows * cols * Float.BYTES).order(ByteOrder.LITTLE_ENDIAN);
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                buf.putFloat(1000.0f + r * 100.0f + c * 10.0f);
            }
        }
        Files.write(gridDir.resolve("grid.bin"), buf.array());
        return root;
    }

    private TerrainService serviceForDir(Path dir) {
        AppProperties props = new AppProperties(
                null,
                null,
                new AppProperties.Terrain(dir.toString()),
                null,
                new AppProperties.Dev());
        TerrainService svc = new TerrainService(props, new ObjectMapper());
        svc.loadGrids();
        return svc;
    }

    @Test
    @DisplayName("Loads synthetic 5x5 grid and returns exact corner elevations")
    void exactGridNodes() throws Exception {
        TerrainService svc = serviceForDir(createSyntheticGrid(tempDir));

        assertThat(svc.getLoadedGrids()).hasSize(1);
        assertThat(svc.covers(32.04, 77.00)).isTrue();
        assertThat(svc.covers(32.00, 77.04)).isTrue();

        // Row 0, Col 0 -> 1000.0
        assertThat(svc.heightAt(32.04, 77.00)).isCloseTo(1000.0, within(0.01));
        // Row 4, Col 4 -> 1000 + 400 + 40 = 1440.0
        assertThat(svc.heightAt(32.00, 77.04)).isCloseTo(1440.0, within(0.01));
    }

    @Test
    @DisplayName("Performs bilinear interpolation between grid cells")
    void bilinearInterpolation() throws Exception {
        TerrainService svc = serviceForDir(createSyntheticGrid(tempDir));

        // Midpoint between r=0..1 and c=0..1:
        // (32.035, 77.005) -> average of 1000, 1010, 1100, 1110 = 1055.0
        assertThat(svc.heightAt(32.035, 77.005)).isCloseTo(1055.0, within(0.05));
    }

    @Test
    @DisplayName("Throws UnprocessableEntityException (422) when point is outside all loaded grids")
    void outOfBoundsThrows422() throws Exception {
        TerrainService svc = serviceForDir(createSyntheticGrid(tempDir));

        assertThat(svc.covers(35.0, 77.0)).isFalse();
        assertThatThrownBy(() -> svc.heightAt(35.0, 77.0))
                .isInstanceOf(UnprocessableEntityException.class)
                .hasMessageContaining("outside all loaded DEM tiles");
    }
}
