import { useEffect, useMemo } from 'react'
import { api } from '../api/client'
import type { PredictRequest } from '../api/types'
import { usePlannerStore } from '../store/plannerStore'
import { useVerdictStore } from '../store/verdictStore'
import { useUiStore } from '../store/uiStore'
import { useDebounce } from './useDebounce'
import { cachePrediction, getCachedPrediction } from '../utils/offlineDb'

/**
 * Watches planner parameters, debounces 300 ms, calls POST /api/v1/predict
 * with automatic abort on re-render, and falls back to IndexedDB when offline.
 */
export function usePredict(reloadToken = 0) {
  const {
    coordinatesModified,
    launchLat,
    launchLon,
    launchAltM,
    landingLat,
    landingLon,
    landingAltM,
    selectedGlider,
    customTrimKmh,
    customSinkMs,
    useCustomGlider,
    includePath,
  } = usePlannerStore()

  const { setLoading, setResult, setError } = useVerdictStore()
  const { setOffline } = useUiStore()

  const trimKmh = useCustomGlider ? customTrimKmh : (selectedGlider?.trimKmh ?? 36)
  const sinkMs = useCustomGlider ? customSinkMs : (selectedGlider?.sinkMs ?? 1.11)

  const coordInput = useMemo(
    () => ({ launchLat, launchLon, landingLat, landingLon, coordinatesModified }),
    [launchLat, launchLon, landingLat, landingLon, coordinatesModified]
  )
  const debouncedCoordinates = useDebounce(coordInput, 300)

  useEffect(() => {
    if (!debouncedCoordinates.coordinatesModified) return

    const controller = new AbortController()
    api.getElevations({
      launch: { lat: debouncedCoordinates.launchLat, lon: debouncedCoordinates.launchLon },
      landing: { lat: debouncedCoordinates.landingLat, lon: debouncedCoordinates.landingLon },
    }, controller.signal).then((elevations) => {
      usePlannerStore.getState().setAltitudes(
        elevations.launchAltitudeM,
        elevations.landingAltitudeM,
      )
    }).catch(() => {
      if (!controller.signal.aborted) {
        usePlannerStore.getState().clearCoordinatesModified()
      }
    })

    return () => controller.abort()
  }, [debouncedCoordinates])

  const predictInput = useMemo(
    () => ({
      launchLat,
      launchLon,
      launchAltM,
      landingLat,
      landingLon,
      landingAltM,
      trimKmh,
      sinkMs,
      includePath,
      coordinatesModified,
      reloadToken,
    }),
    [
      launchLat,
      launchLon,
      launchAltM,
      landingLat,
      landingLon,
      landingAltM,
      trimKmh,
      sinkMs,
      includePath,
      coordinatesModified,
      reloadToken,
    ]
  )
  const debouncedParams = useDebounce(predictInput, 300)

  useEffect(() => {
    if (debouncedParams.coordinatesModified) return

    if (debouncedParams.trimKmh <= 0 || debouncedParams.sinkMs <= 0) {
      setError('Glider trim speed and sink rate must both be positive.')
      return
    }

    const controller = new AbortController()
    const cacheKey = [
      debouncedParams.launchLat.toFixed(3),
      debouncedParams.launchLon.toFixed(3),
      Math.round(debouncedParams.launchAltM),
      debouncedParams.landingLat.toFixed(3),
      debouncedParams.landingLon.toFixed(3),
      Math.round(debouncedParams.landingAltM),
      debouncedParams.trimKmh.toFixed(1),
      debouncedParams.sinkMs.toFixed(2),
    ].join(':')

    const body: PredictRequest = {
      launch: {
        lat: debouncedParams.launchLat,
        lon: debouncedParams.launchLon,
        altitudeM: debouncedParams.launchAltM,
      },
      landing: {
        lat: debouncedParams.landingLat,
        lon: debouncedParams.landingLon,
      },
      glider: {
        trimKmh: debouncedParams.trimKmh,
        sinkMs: debouncedParams.sinkMs,
      },
      includePath: debouncedParams.includePath,
    }

    async function run() {
      setLoading()
      try {
        const res = await api.predict(body, controller.signal)
        if (controller.signal.aborted) return
        setResult(res)
        setOffline(res.wind.stale ? new Date(res.wind.fetchedAt) : null)
        await cachePrediction(cacheKey, res)
      } catch (err) {
        if (controller.signal.aborted) return
        const cached = await getCachedPrediction(cacheKey)
        if (!navigator.onLine && cached) {
          setResult(cached.response)
          setOffline(new Date(cached.timestamp))
          return
        }
        setError(err instanceof Error ? err.message : 'Prediction failed. Please retry.')
      }
    }

    run()
    return () => controller.abort()
  }, [debouncedParams, setError, setLoading, setOffline, setResult])
}
