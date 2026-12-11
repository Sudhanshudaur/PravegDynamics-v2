import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GliderPreset, Site } from '../api/types'

interface PlannerState {
  // Selected site (null = custom points mode)
  selectedSite: Site | null
  coordinatesModified: boolean
  setSelectedSite: (site: Site | null) => void

  // Launch and landing coordinates and elevations
  launchLat: number
  launchLon: number
  launchAltM: number
  landingLat: number
  landingLon: number
  landingAltM: number
  h0M: number

  setLaunch: (lat: number, lon: number) => void
  setLanding: (lat: number, lon: number) => void
  setAltitudes: (launchGroundM: number, landingGroundM: number) => void
  clearCoordinatesModified: () => void
  setLaunchAltM: (altitudeM: number) => void
  setLandingAltM: (altitudeM: number) => void
  setH0: (h0: number) => void

  // Glider selection
  selectedGlider: GliderPreset | null
  customTrimKmh: number
  customSinkMs: number
  useCustomGlider: boolean
  setSelectedGlider: (glider: GliderPreset | null) => void
  setCustomGlider: (trimKmh: number, sinkMs: number) => void
  setUseCustomGlider: (use: boolean) => void

  // Options
  includePath: boolean
  setIncludePath: (v: boolean) => void
}

export const usePlannerStore = create<PlannerState>()(
  persist(
    (set) => ({
      selectedSite: null,
      coordinatesModified: false,
      setSelectedSite: (site) => set(site ? {
        selectedSite: site,
        coordinatesModified: false,
        launchLat: site.launchLat,
        launchLon: site.launchLon,
        launchAltM: site.launchAltM,
        landingLat: site.landingLat,
        landingLon: site.landingLon,
        landingAltM: site.landingAltM,
        h0M: Math.max(0, site.launchAltM - site.landingAltM),
      } : {
        selectedSite: null,
        coordinatesModified: true,
      }),

      launchLat: 32.1,
      launchLon: 77.1,
      launchAltM: 2500,
      landingLat: 32.0,
      landingLon: 77.0,
      landingAltM: 1700,
      h0M: 800,

      setLaunch: (lat, lon) => set((state) => ({
        launchLat: lat,
        launchLon: lon,
        coordinatesModified: true,
        selectedSite: state.selectedSite
          ? { ...state.selectedSite, launchLat: lat, launchLon: lon }
          : null,
      })),
      setLanding: (lat, lon) => set((state) => ({
        landingLat: lat,
        landingLon: lon,
        coordinatesModified: true,
        selectedSite: state.selectedSite
          ? { ...state.selectedSite, landingLat: lat, landingLon: lon }
          : null,
      })),
      setAltitudes: (launchGroundM, landingGroundM) => set((state) => {
        const minLaunchAlt = launchGroundM + 50
        const desiredLaunchAlt = landingGroundM + Math.max(100, state.h0M)
        const launchAltM = Math.max(minLaunchAlt, desiredLaunchAlt)
        return {
          launchAltM,
          landingAltM: landingGroundM,
          h0M: Math.max(100, Math.round(launchAltM - landingGroundM)),
          coordinatesModified: false,
        }
      }),
      clearCoordinatesModified: () => set({ coordinatesModified: false }),
      setLaunchAltM: (launchAltM) => set((state) => ({
        launchAltM,
        h0M: Math.max(0, launchAltM - state.landingAltM),
      })),
      setLandingAltM: (landingAltM) => set((state) => ({
        landingAltM,
        h0M: Math.max(0, state.launchAltM - landingAltM),
      })),
      setH0: (h0) => set((state) => ({
        h0M: h0,
        launchAltM: state.landingAltM + h0,
      })),

      selectedGlider: null,
      customTrimKmh: 36,
      customSinkMs: 1.11,
      useCustomGlider: false,
      setSelectedGlider: (glider) => set({ selectedGlider: glider }),
      setCustomGlider: (trimKmh, sinkMs) =>
        set({ customTrimKmh: trimKmh, customSinkMs: sinkMs }),
      setUseCustomGlider: (use) => set({ useCustomGlider: use }),

      includePath: true,
      setIncludePath: (v) => set({ includePath: v }),
    }),
    {
      name: 'praveg:planner',
      partialize: (s) => ({
        selectedGlider: s.selectedGlider,
        customTrimKmh: s.customTrimKmh,
        customSinkMs: s.customSinkMs,
        useCustomGlider: s.useCustomGlider,
        includePath: s.includePath,
        launchAltM: s.launchAltM,
        landingAltM: s.landingAltM,
        h0M: s.h0M,
      }),
    }
  )
)
