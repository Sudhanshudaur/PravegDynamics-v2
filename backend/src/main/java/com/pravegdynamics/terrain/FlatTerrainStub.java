package com.pravegdynamics.terrain;

/**
 * Flat-terrain stub used in unit tests that do not need real DEM data.
 *
 * <p>Always returns 0.0 metres elevation and always reports coverage.
 */
public class FlatTerrainStub implements TerrainModel {

    @Override
    public double heightAt(double lat, double lon) {
        return 0.0;
    }

    @Override
    public boolean covers(double lat, double lon) {
        return true;
    }
}
