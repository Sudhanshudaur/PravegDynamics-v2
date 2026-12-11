import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import type { CustomLayerInterface } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
// MapLibre resolves its worker from `import.meta.url`, which Vite cannot see
// through while bundling. Point it at the emitted worker asset explicitly or
// every map fails with "Worker failed to load".
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

maplibregl.setWorkerUrl(maplibreWorkerUrl)
import * as THREE from 'three'
import { Play, Square, RotateCcw } from 'lucide-react'
import type { PathPoint, PredictResponse, VerdictType } from '../../api/types'
import { usePlannerStore } from '../../store/plannerStore'
import { useUiStore } from '../../store/uiStore'

interface Map3DViewProps {
  result: PredictResponse | null
}

// ---------------------------------------------------------------------------
// Geometry / colour helpers
// ---------------------------------------------------------------------------

const METRES_PER_DEG = 111_320
const FORWARD = new THREE.Vector3(0, 0, 1)
const DEBUG_3D =
  import.meta.env.DEV ||
  (typeof window !== 'undefined' && window.localStorage.getItem('pg-debug-3d') === '1')

/** Ground resolution in metres per screen pixel at a given latitude and zoom. */
function metresPerPixel(latDeg: number, zoom: number): number {
  return (156_543.03392 * Math.cos((latDeg * Math.PI) / 180)) / Math.pow(2, zoom)
}

function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * METRES_PER_DEG
  const dLon = (lon2 - lon1) * METRES_PER_DEG * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180))
  return Math.hypot(dLat, dLon)
}

function verdictColorHex(v?: VerdictType): string {
  switch (v) {
    case 'REACHABLE_WITH_MARGIN':
      return '#2FB38A'
    case 'REACHABLE_TIGHT':
      return '#E0A526'
    case 'NOT_REACHABLE':
      return '#E5604F'
    default:
      return '#1482A5'
  }
}

function verdictLabel(v?: VerdictType): string {
  switch (v) {
    case 'REACHABLE_WITH_MARGIN':
      return 'Reachable with margin'
    case 'REACHABLE_TIGHT':
      return 'Tight — little margin'
    case 'NOT_REACHABLE':
      return 'Not reachable'
    default:
      return 'Prediction'
  }
}

/** Sky / haze colours matched to the app theme. */
function skyForTheme(theme: 'dark' | 'light') {
  return {
    'sky-color': theme === 'dark' ? '#0b1b26' : '#b4d3e2',
    'sky-horizon-blend': 0.6,
    'horizon-color': theme === 'dark' ? '#142834' : '#e8f1f5',
    'horizon-fog-blend': 0.5,
    'fog-color': theme === 'dark' ? '#0b1b26' : '#d1e0e5',
    'fog-ground-blend': 0.35,
    'atmosphere-blend': 0.25,
  }
}

/** Green high → amber mid → cobalt low, matching the 2D map's altitude colours. */
function altitudeColor(t: number): THREE.Color {
  const clamped = Math.max(0, Math.min(1, t))
  const low = new THREE.Color('#1482A5')
  const mid = new THREE.Color('#E0A526')
  const high = new THREE.Color('#2FB38A')
  return clamped < 0.5
    ? low.lerp(mid, clamped / 0.5)
    : mid.lerp(high, (clamped - 0.5) / 0.5)
}

/**
 * Cached predictions produced before the engine learned to flare down can end
 * in mid-air. Append a gentle descending S-turn approach so the rendered track
 * always reaches the ground smoothly without tight corkscrew loops.
 */
function ensureGroundTouchdown(path: PathPoint[]): PathPoint[] {
  if (path.length < 2) return path
  const first = path[0]
  const last = path[path.length - 1]
  const dropM = last.heightM - last.groundM
  if (dropM <= 5) return path

  const out = path.slice()
  const steps = Math.max(10, Math.min(80, Math.round(dropM / 3)))
  const cosLat = Math.cos((last.lat * Math.PI) / 180)
  const dEast = (last.lon - first.lon) * METRES_PER_DEG * cosLat
  const dNorth = (last.lat - first.lat) * METRES_PER_DEG
  const len = Math.hypot(dEast, dNorth) || 1
  const ax = dEast / len
  const ay = dNorth / len
  const perpX = -ay
  const perpY = ax
  const amp = Math.min(200, Math.max(35, dropM * 0.3))
  const halfWaves = dropM > 250 ? 3 : 2

  for (let i = 1; i <= steps; i++) {
    const p = i / steps
    const envelope = Math.sin(p * Math.PI)
    const lateral = amp * envelope * Math.sin(p * Math.PI * halfWaves)
    const along = -amp * 0.3 * envelope * Math.sin(p * Math.PI * 2)
    const eastM = perpX * lateral + ax * along
    const northM = perpY * lateral + ay * along
    out.push({
      lat: last.lat + northM / METRES_PER_DEG,
      lon: last.lon + eastM / (METRES_PER_DEG * cosLat),
      heightM: Math.max(last.groundM, last.heightM - dropM * p),
      groundM: last.groundM,
    })
  }
  out.push({ lat: last.lat, lon: last.lon, heightM: last.groundM, groundM: last.groundM })
  return out
}

/**
 * View padding that keeps the trajectory clear of the planner sidebar (left),
 * terrain-profile panel (bottom-right) and mobile bottom sheet.
 */
function flightPadding(map: maplibregl.Map): { padding: maplibregl.PaddingOptions; pitch: number } {
  const el = map.getContainer()
  const w = el.clientWidth || 900
  const h = el.clientHeight || 600

  if (window.innerWidth < 768) {
    return {
      padding: {
        left: 22,
        right: 22,
        top: 96,
        bottom: Math.max(240, Math.round(h * 0.46)),
      },
      pitch: 56,
    }
  }

  let left = Math.min(400, Math.round(w * 0.30))
  let right = Math.min(480, Math.round(w * 0.34))
  const maxSum = Math.round(w * 0.68)
  if (left + right > maxSum) {
    const k = maxSum / (left + right)
    left = Math.round(left * k)
    right = Math.round(right * k)
  }
  return {
    padding: { left, right, top: 116, bottom: Math.max(180, Math.round(h * 0.27)) },
    pitch: 62,
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Interactive 3D Map + real 3D glide trajectory.
 *
 * The path is the simulated glide track at true altitude above the 3D terrain:
 * it starts on the mountain launch, descends at the glider's polar, follows the
 * wind-corrected ground track and (when it arrives high) spirals down to touch
 * the landing field. A Three.js custom layer draws it as an altitude-gradient
 * tube with a terrain shadow, drop lines and launch/landing markers.
 */
export function Map3DView({ result }: Map3DViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const frameRef = useRef<(() => void) | null>(null)
  const labelMarkersRef = useRef<maplibregl.Marker[]>([])
  const lastFlyKeyRef = useRef('')
  const demRetryRef = useRef(0)

  const curveRef = useRef<THREE.CatmullRomCurve3 | null>(null)
  const gliderRef = useRef<THREE.Group | null>(null)
  const playingRef = useRef(false)
  const progressRef = useRef(0)
  const lastFrameMsRef = useRef(0)
  const durationRef = useRef(14)

  const { launchLat, launchLon, landingLat, landingLon } = usePlannerStore()
  const { theme } = useUiStore()
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    playingRef.current = playing
    const map = mapRef.current

    if (playing) {
      progressRef.current = 0
      lastFrameMsRef.current = 0
      if (gliderRef.current && curveRef.current) {
        gliderRef.current.visible = true
        gliderRef.current.position.copy(curveRef.current.getPointAt(0))
      }
      map?.triggerRepaint()
    } else if (gliderRef.current) {
      gliderRef.current.visible = false
    }
  }, [playing])

  // Initialize the MapLibre 3D map once.
  useEffect(() => {
    if (!containerRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      center: [(launchLon + landingLon) / 2, (launchLat + landingLat) / 2],
      zoom: 12,
      pitch: 58,
      bearing: 0,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '&copy; OpenStreetMap contributors',
          },
          terrarium: {
            type: 'raster-dem',
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            tileSize: 256,
            encoding: 'terrarium',
            maxzoom: 15,
            attribution: 'Terrain: Mapzen / Amazon',
          },
          // MapLibre warns that hillshade and 3D terrain should not share a
          // source; the terrain mesh mutates tile data used for shading.
          'terrarium-hillshade': {
            type: 'raster-dem',
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            tileSize: 256,
            encoding: 'terrarium',
            maxzoom: 15,
          },
        },
        layers: [
          {
            id: 'osm-tiles',
            type: 'raster',
            source: 'osm',
            paint: {
              'raster-brightness-max': theme === 'dark' ? 0.62 : 1.0,
              'raster-saturation': theme === 'dark' ? -0.22 : 0.0,
            },
          },
          {
            id: 'terrain-hillshade',
            type: 'hillshade',
            source: 'terrarium-hillshade',
            paint: {
              'hillshade-exaggeration': 0.45,
              'hillshade-shadow-color': theme === 'dark' ? '#04121b' : '#5c6b74',
              'hillshade-highlight-color': theme === 'dark' ? '#cfe3ee' : '#ffffff',
              'hillshade-accent-color': theme === 'dark' ? '#235078' : '#b7c6cf',
            },
          },
        ],
        terrain: {
          source: 'terrarium',
          exaggeration: 1.0,
        },
      },
    })

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    map.on('load', () => map.setSky(skyForTheme(theme)))
    if (DEBUG_3D) {
      ;(window as unknown as { __pgMap?: maplibregl.Map }).__pgMap = map
    }
    mapRef.current = map

    return () => {
      labelMarkersRef.current.forEach((m) => m.remove())
      labelMarkersRef.current = []
      lastFlyKeyRef.current = ''
      map.remove()
      mapRef.current = null
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Follow the app theme.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !map.isStyleLoaded()) return
    if (map.getLayer('osm-tiles')) {
      map.setPaintProperty('osm-tiles', 'raster-brightness-max', theme === 'dark' ? 0.62 : 1.0)
      map.setPaintProperty('osm-tiles', 'raster-saturation', theme === 'dark' ? -0.22 : 0.0)
    }
    if (map.getLayer('terrain-hillshade')) {
      map.setPaintProperty('terrain-hillshade', 'hillshade-shadow-color', theme === 'dark' ? '#04121b' : '#5c6b74')
      map.setPaintProperty('terrain-hillshade', 'hillshade-highlight-color', theme === 'dark' ? '#cfe3ee' : '#ffffff')
    }
    map.setSky(skyForTheme(theme))
  }, [theme])

  // Build / rebuild the 3D trajectory layer whenever the prediction changes.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    demRetryRef.current = 0
    const layerId = 'glide-3d-trajectory'
    const pointsSourceId = 'glide-endpoints-src'
    const pointsLayerId = 'glide-endpoints-circles'

    const attachLayer = () => {
      // Clean previous render artefacts (including HTML elevation labels).
      labelMarkersRef.current.forEach((m) => m.remove())
      labelMarkersRef.current = []
      curveRef.current = null
      gliderRef.current = null

      if (map.getLayer(layerId)) map.removeLayer(layerId)
      if (map.getLayer(pointsLayerId)) map.removeLayer(pointsLayerId)
      if (map.getSource(pointsSourceId)) map.removeSource(pointsSourceId)

      const rawPts = result?.path ?? null
      const pts = rawPts && rawPts.length > 1 ? ensureGroundTouchdown(rawPts) : null
      const pathColorHex = verdictColorHex(result?.verdict)
      const pathColor = new THREE.Color(pathColorHex)

      // Ground anchors always visible, even before a path exists.
      map.addSource(pointsSourceId, {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: { color: '#2FB38A' },
              geometry: { type: 'Point', coordinates: [launchLon, launchLat] },
            },
            {
              type: 'Feature',
              properties: { color: '#E0A526' },
              geometry: { type: 'Point', coordinates: [landingLon, landingLat] },
            },
          ],
        },
      })
      map.addLayer({
        id: pointsLayerId,
        type: 'circle',
        source: pointsSourceId,
        paint: {
          'circle-radius': 5,
          'circle-color': ['get', 'color'],
          'circle-opacity': 0.85,
          'circle-stroke-width': 2,
          'circle-stroke-color': '#E8F1F5',
        },
      })

      if (!pts) {
        frameRef.current = null
        return
      }

      // ---- Local metric frame anchored on the launch point -----------------
      const terrainReady = !!map.getTerrain() && map.isSourceLoaded('terrarium')
      const sampleTerrain = (lon: number, lat: number): number | null => {
        if (!terrainReady) return null
        const h = map.queryTerrainElevation([lon, lat])
        return typeof h === 'number' && Number.isFinite(h) && h > 0 ? h : null
      }
      // The backend DEM is a synthetic example grid that does not line up with
      // the real basemap terrain. Re-anchor the launch and landing endpoints to
      // the real terrain drawn here and preserve the smooth, monotonic glide
      // descent between them (never adding intermediate terrain ridges to the
      // airborne altitude, which would make the glider bob over hills).
      const sampled = pts.map((p) => sampleTerrain(p.lon, p.lat))
      const anchored = sampled.every((h): h is number => h !== null)
      const groundAt = (i: number) => (anchored ? (sampled[i] as number) : pts[i].groundM)

      const launchAGL = Math.max(0, pts[0].heightM - pts[0].groundM)
      const endAGL = Math.max(0, pts[pts.length - 1].heightM - pts[pts.length - 1].groundM)
      const startAltM = groundAt(0) + launchAGL
      const endAltM = groundAt(pts.length - 1) + endAGL
      const rawStartH = pts[0].heightM
      const rawDrop = rawStartH - pts[pts.length - 1].heightM

      const heightAt = (i: number) => {
        if (!anchored) return pts[i].heightM
        const frac =
          rawDrop > 1
            ? Math.max(0, Math.min(1, (rawStartH - pts[i].heightM) / rawDrop))
            : i / Math.max(1, pts.length - 1)
        const smoothAlt = startAltM - frac * (startAltM - endAltM)
        return i < pts.length - 1 ? Math.max(smoothAlt, groundAt(i) + 4) : smoothAlt
      }

      const originAltM = groundAt(0)
      const origin = maplibregl.MercatorCoordinate.fromLngLat(
        [pts[0].lon, pts[0].lat],
        originAltM
      )
      const scale = origin.meterInMercatorCoordinateUnits()

      const toLocal = (lon: number, lat: number, altM: number) => {
        const mc = maplibregl.MercatorCoordinate.fromLngLat([lon, lat], altM)
        return new THREE.Vector3(
          (mc.x - origin.x) / scale,
          (mc.y - origin.y) / scale,
          (mc.z - origin.z) / scale
        )
      }

      const airVecs = pts.map((p, i) => toLocal(p.lon, p.lat, heightAt(i)))
      const groundVecs = pts.map((p, i) => toLocal(p.lon, p.lat, groundAt(i) + 1.5))
      const heights = pts.map((_, i) => heightAt(i))
      const minH = Math.min(...heights)
      const maxH = Math.max(...heights)
      const heightSpan = Math.max(1, maxH - minH)

      // ---- Camera frame -----------------------------------------------------
      const bounds = new maplibregl.LngLatBounds()
      pts.forEach((p) => bounds.extend([p.lon, p.lat]))
      bounds.extend([launchLon, launchLat])
      bounds.extend([landingLon, landingLat])

      const midLat = (launchLat + landingLat) / 2
      const flightDistM =
        haversineM(launchLat, launchLon, landingLat, landingLon) || 1
      const dEast = (landingLon - launchLon) * METRES_PER_DEG * Math.cos((midLat * Math.PI) / 180)
      const dNorth = (landingLat - launchLat) * METRES_PER_DEG
      const flightBearingDeg = (Math.atan2(dEast, dNorth) * 180) / Math.PI
      // Look across the flight line so the loss of altitude is visible rather
      // than the track foreshortening into a point.
      const bearing = (flightBearingDeg + 76 + 360) % 360
      const { padding, pitch } = flightPadding(map)

      const fitCam = map.cameraForBounds(bounds, { padding, maxZoom: 14 })
      // cameraForBounds already accounts for the overlay padding and the
      // asymmetric centre. Do not zoom out further or the flight shrinks to a
      // hairline in the middle of the screen.
      const zoom = Math.max(9, Math.min(15, fitCam?.zoom ?? 12.5))
      const center = fitCam?.center ?? bounds.getCenter()

      const mpp = metresPerPixel(midLat, zoom)
      // Radius in metres chosen to stay about 3 px wide on screen at any zoom.
      const tubeRadius = Math.max(8, Math.min(900, mpp * 3.0))
      const markerRadius = Math.max(12, Math.min(1200, mpp * 6.5))

      const frame = () => {
        map.flyTo({ center, zoom, pitch, bearing, duration: 950, essential: true })
      }
      frameRef.current = frame

      // ---- HTML elevation labels -------------------------------------------
      const makeLabel = (text: string, accent: string) => {
        const el = document.createElement('div')
        el.className = 'panel px-2.5 py-1 pointer-events-none'
        el.style.borderColor = accent
        el.style.color = 'var(--text)'
        el.style.fontSize = '10px'
        el.style.fontWeight = '600'
        el.style.whiteSpace = 'nowrap'
        el.textContent = text
        return el
      }
      const launchLabel = new maplibregl.Marker({
        element: makeLabel(`Launch · ${Math.round(heightAt(0))} m`, 'rgba(47,179,138,0.55)'),
        anchor: 'bottom',
      })
        .setLngLat([launchLon, launchLat])
        .addTo(map)
      const last = pts[pts.length - 1]
      const landingLabel = new maplibregl.Marker({
        element: makeLabel(`Landing · ${Math.round(groundAt(pts.length - 1))} m`, 'rgba(224,165,38,0.55)'),
        anchor: 'top',
      })
        .setLngLat([landingLon, landingLat])
        .addTo(map)
      labelMarkersRef.current = [launchLabel, landingLabel]

      // ---- Three.js scene ---------------------------------------------------
      let camera: THREE.Camera
      let scene: THREE.Scene
      let renderer: THREE.WebGLRenderer

      const customLayer: CustomLayerInterface = {
        id: layerId,
        type: 'custom',
        renderingMode: '3d',
        onAdd(_m, gl) {
          camera = new THREE.Camera()
          scene = new THREE.Scene()

          // Deduplicate closely spaced points so Catmull-Rom tangents and
          // TubeGeometry Frenet frames stay smooth and never flip/explode.
          const minStep = Math.max(2, tubeRadius * 0.6)
          const unique: THREE.Vector3[] = []
          for (let i = 0; i < airVecs.length; i++) {
            const v = airVecs[i]
            const isLast = i === airVecs.length - 1
            if (unique.length === 0 || isLast || v.distanceTo(unique[unique.length - 1]) > minStep) {
              if (isLast && unique.length > 0 && v.distanceTo(unique[unique.length - 1]) <= 0.5) {
                unique[unique.length - 1] = v
              } else {
                unique.push(v)
              }
            }
          }
          if (unique.length < 2) return

          const curve = new THREE.CatmullRomCurve3(unique, false, 'centripetal', 0.5)
          curveRef.current = curve
          const tubularSegments = Math.max(64, Math.min(520, unique.length * 3))
          const radialSegments = 12

          // Soft translucent halo makes the glide ribbon stand out cleanly
          // without blowing out to white where segments overlap.
          const haloGeo = new THREE.TubeGeometry(
            curve,
            tubularSegments,
            tubeRadius * 2.1,
            radialSegments,
            false
          )
          const halo = new THREE.Mesh(
            haloGeo,
            new THREE.MeshBasicMaterial({
              color: pathColor,
              transparent: true,
              opacity: 0.18,
              blending: THREE.NormalBlending,
              depthWrite: false,
              depthTest: false,
            })
          )
          halo.frustumCulled = false
          scene.add(halo)

          // Solid tube with a per-vertex altitude gradient.
          const tubeGeo = new THREE.TubeGeometry(
            curve,
            tubularSegments,
            tubeRadius,
            radialSegments,
            false
          )
          const colors = new Float32Array((tubularSegments + 1) * (radialSegments + 1) * 3)
          const originAlt = originAltM
          for (let i = 0; i <= tubularSegments; i++) {
            const localAlt = originAlt + curve.getPointAt(i / tubularSegments).z
            const color = altitudeColor((localAlt - minH) / heightSpan)
            for (let j = 0; j <= radialSegments; j++) {
              const idx = (i * (radialSegments + 1) + j) * 3
              colors[idx] = color.r
              colors[idx + 1] = color.g
              colors[idx + 2] = color.b
            }
          }
          tubeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
          const tube = new THREE.Mesh(
            tubeGeo,
            new THREE.MeshBasicMaterial({ vertexColors: true, depthWrite: false, depthTest: false })
          )
          tube.frustumCulled = false
          scene.add(tube)

          // Shadow track draped on the terrain, plus vertical drop lines that
          // make the height above ground legible from the oblique camera.
          const shadowGeo = new THREE.BufferGeometry().setFromPoints(groundVecs)
          const shadow = new THREE.Line(
            shadowGeo,
            new THREE.LineBasicMaterial({
              color: 0x061420,
              transparent: true,
              opacity: 0.65,
              depthWrite: false,
              depthTest: false,
            })
          )
          shadow.frustumCulled = false
          scene.add(shadow)

          const dropPositions: number[] = []
          const dropColors: number[] = []
          const stride = Math.max(1, Math.floor(pts.length / 22))
          for (let i = 0; i < pts.length; i += stride) {
            const top = airVecs[i]
            const bottom = groundVecs[i]
            const color = altitudeColor((heightAt(i) - minH) / heightSpan)
            dropPositions.push(top.x, top.y, top.z, bottom.x, bottom.y, bottom.z)
            for (let k = 0; k < 2; k++) {
              const fade = k === 0 ? 1 : 0.35
              dropColors.push(color.r * fade, color.g * fade, color.b * fade)
            }
          }
          const dropGeo = new THREE.BufferGeometry()
          dropGeo.setAttribute('position', new THREE.Float32BufferAttribute(dropPositions, 3))
          dropGeo.setAttribute('color', new THREE.Float32BufferAttribute(dropColors, 3))
          const drops = new THREE.LineSegments(
            dropGeo,
            new THREE.LineBasicMaterial({
              vertexColors: true,
              transparent: true,
              opacity: 0.5,
              depthWrite: false,
              depthTest: false,
            })
          )
          drops.frustumCulled = false
          scene.add(drops)

          // Vertical launch column: shows how far the launch sits above the
          // mountain surface, so the flight visibly starts on the mountain.
          const launchAir = airVecs[0]
          const launchGround = toLocal(pts[0].lon, pts[0].lat, groundAt(0))
          const columnHeight = Math.max(0.5, launchAir.z - launchGround.z)
          const column = new THREE.Mesh(
            new THREE.CylinderGeometry(tubeRadius * 0.55, tubeRadius * 0.55, columnHeight, 8),
            new THREE.MeshBasicMaterial({
              color: 0x2fb38a,
              transparent: true,
              opacity: 0.5,
              depthWrite: false,
              depthTest: false,
            })
          )
          // Cylinders are Y-up; the local frame is Z-up.
          column.rotation.x = Math.PI / 2
          column.position.set(
            launchAir.x,
            launchAir.y,
            launchGround.z + columnHeight / 2
          )
          column.frustumCulled = false
          scene.add(column)

          // Launch sphere at true altitude and a landing ring on the ground.
          const launchMarker = new THREE.Mesh(
            new THREE.SphereGeometry(markerRadius, 16, 12),
            new THREE.MeshBasicMaterial({ color: 0x2fb38a, depthWrite: false, depthTest: false })
          )
          launchMarker.position.copy(launchAir)
          launchMarker.frustumCulled = false
          scene.add(launchMarker)

          const landingGround = toLocal(last.lon, last.lat, groundAt(pts.length - 1) + 2)
          const landingRing = new THREE.Mesh(
            new THREE.RingGeometry(markerRadius * 1.6, markerRadius * 2.2, 32),
            new THREE.MeshBasicMaterial({
              color: 0xe0a526,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.9,
              depthWrite: false,
              depthTest: false,
            })
          )
          landingRing.position.copy(landingGround)
          landingRing.frustumCulled = false
          scene.add(landingRing)

          const landingDot = new THREE.Mesh(
            new THREE.SphereGeometry(markerRadius * 0.7, 16, 12),
            new THREE.MeshBasicMaterial({ color: 0xe0a526, depthWrite: false, depthTest: false })
          )
          landingDot.position.copy(toLocal(last.lon, last.lat, groundAt(pts.length - 1)))
          landingDot.frustumCulled = false
          scene.add(landingDot)

          // Stylised paraglider that flies the path during playback.
          const glider = new THREE.Group()
          const wingW = markerRadius * 2.7
          const wingL = markerRadius * 2.1
          const wingGeo = new THREE.BufferGeometry()
          wingGeo.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(
              [0, 0, wingL, wingW, 0, -wingL * 0.4, 0, 0, -wingL, -wingW, 0, -wingL * 0.4],
              3
            )
          )
          wingGeo.setIndex([0, 1, 2, 0, 2, 3])
          wingGeo.computeVertexNormals()
          const wing = new THREE.Mesh(
            wingGeo,
            new THREE.MeshBasicMaterial({
              color: 0xe8f1f5,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.95,
              depthWrite: false,
              depthTest: false,
            })
          )
          glider.add(wing)
          const pilot = new THREE.Mesh(
            new THREE.SphereGeometry(markerRadius * 0.32, 10, 8),
            new THREE.MeshBasicMaterial({ color: 0x1482a5, depthWrite: false, depthTest: false })
          )
          pilot.position.set(0, -markerRadius * 0.35, -wingL * 0.15)
          glider.add(pilot)
          glider.position.copy(unique[0])
          glider.visible = false
          glider.frustumCulled = false
          gliderRef.current = glider
          scene.add(glider)

          durationRef.current = Math.max(6, Math.min(18, flightDistM / 90))

          renderer = new THREE.WebGLRenderer({
            canvas: map.getCanvas(),
            context: gl,
            antialias: true,
          })
          renderer.autoClear = false
        },
        onRemove() {
          scene?.traverse((obj) => {
            if (
              obj instanceof THREE.Mesh ||
              obj instanceof THREE.Line ||
              obj instanceof THREE.LineSegments
            ) {
              obj.geometry?.dispose()
              if (Array.isArray(obj.material)) {
                obj.material.forEach((m) => m.dispose())
              } else {
                obj.material?.dispose()
              }
            }
          })
          renderer?.dispose()
        },
        render(_gl, args) {
          const mainMatrix = args.defaultProjectionData?.mainMatrix
          if (!mainMatrix) return

          const modelMatrix = new THREE.Matrix4()
            .makeTranslation(origin.x, origin.y, origin.z)
            .scale(new THREE.Vector3(scale, scale, scale))

          camera.projectionMatrix = new THREE.Matrix4()
            .fromArray(mainMatrix)
            .multiply(modelMatrix)

          if (DEBUG_3D) {
            const m = new THREE.Matrix4().fromArray(mainMatrix).multiply(modelMatrix)
            const v = new THREE.Vector4()
            const cw = map.getCanvas().width
            const ch = map.getCanvas().height
            const screen = airVecs.map((p) => {
              v.set(p.x, p.y, p.z, 1).applyMatrix4(m)
              const iw = v.w || 1
              return [
                ((v.x / iw) * 0.5 + 0.5) * cw,
                (0.5 - (v.y / iw) * 0.5) * ch,
              ]
            })
            ;(
              window as unknown as { __pgScreen?: number[][]; __pgScreenSize?: number[] }
            ).__pgScreen = screen
            ;(
              window as unknown as { __pgScreenSize?: number[] }
            ).__pgScreenSize = [cw, ch]
            ;(
              window as unknown as { __pgDebug?: Record<string, number | boolean> }
            ).__pgDebug = {
              anchored,
              launchRenderedM: heightAt(0),
              launchDataM: pts[0].heightM,
              launchGroundM: groundAt(0),
              landingRenderedM: groundAt(pts.length - 1),
              landingDataM: pts[pts.length - 1].groundM,
            }
          }

          // Advance the glider flight with real elapsed time.
          if (playingRef.current && curveRef.current && gliderRef.current) {
            const now = performance.now()
            const dt = lastFrameMsRef.current
              ? Math.min(0.1, (now - lastFrameMsRef.current) / 1000)
              : 0
            lastFrameMsRef.current = now
            progressRef.current = Math.min(
              1,
              progressRef.current + dt / Math.max(1, durationRef.current)
            )

            const t = progressRef.current
            const point = curveRef.current.getPointAt(t)
            const tangent = curveRef.current
              .getTangentAt(Math.min(0.9999, t))
              .normalize()
            const glider = gliderRef.current
            glider.position.copy(point)
            if (tangent.lengthSq() > 1e-8) {
              glider.quaternion.setFromUnitVectors(FORWARD, tangent)
            }
            glider.visible = true

            if (t >= 1) {
              playingRef.current = false
              setPlaying(false)
            }
            map.triggerRepaint()
          }

          // Depth-test against the terrain, then draw the custom layer.
          renderer.resetState()
          renderer.render(scene, camera)
        },
      }

      map.addLayer(customLayer)
      map.triggerRepaint()

      // Frame on first data and whenever the flight endpoints change.
      const flyKey = `${launchLat.toFixed(4)},${launchLon.toFixed(4)},${landingLat.toFixed(4)},${landingLon.toFixed(4)}`
      if (lastFlyKeyRef.current !== flyKey) {
        lastFlyKeyRef.current = flyKey
        frame()
      }
    }

    // The DEM streams in after the style loads. Rebuild once the tiles around
    // the flight are available so the path anchors to the real terrain rather
    // than to the synthetic backend heights.
    const onIdle = () => {
      if (demRetryRef.current !== 0) return
      if (!map.isSourceLoaded('terrarium') || !map.areTilesLoaded()) return
      if (!map.getTerrain()) return
      demRetryRef.current = 1
      attachLayer()
    }
    map.on('idle', onIdle)

    if (map.isStyleLoaded()) {
      attachLayer()
    } else {
      const onReady = () => attachLayer()
      map.once('style.load', onReady)
    }

    return () => {
      map.off('idle', onIdle)
    }
  }, [result, launchLat, launchLon, landingLat, landingLon])

  const resetCamera = () => frameRef.current?.()

  const flightM = haversineM(launchLat, launchLon, landingLat, landingLon)
  const distanceText = flightM >= 1000 ? `${(flightM / 1000).toFixed(1)} km` : `${Math.round(flightM)} m`

  return (
    <div className="relative w-full h-full" aria-label="3D glide trajectory map">
      <div ref={containerRef} className="w-full h-full" />

      <div className="absolute top-20 right-16 z-[400] flex items-center gap-2">
        <button
          type="button"
          onClick={resetCamera}
          className="panel px-3 py-2 flex items-center gap-1.5 text-xs font-medium text-primary hover:border-[var(--border-hover)] transition-base"
          aria-label="Reset 3D camera"
        >
          <RotateCcw size={13} />
          <span>Reset 3D</span>
        </button>

        {result?.path && result.path.length > 1 && (
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="panel px-3.5 py-2 flex items-center gap-2 text-xs font-medium text-primary hover:border-[var(--border-hover)] transition-base"
            aria-label={playing ? 'Stop 3D glide animation' : 'Play 3D glide animation'}
          >
            {playing ? <Square size={13} /> : <Play size={13} />}
            <span>{playing ? 'Stop' : 'Fly 3D'}</span>
          </button>
        )}
      </div>

      {/* Desktop flight summary */}
      {result && result.path && result.path.length > 1 && (
        <div className="hidden md:flex absolute top-20 left-1/2 -translate-x-1/2 z-[400] panel px-4 py-2.5 items-center gap-4 pointer-events-none">
          <div className="flex items-center gap-2">
            <span
              className="inline-block w-2.5 h-2.5 rounded-full"
              style={{ background: verdictColorHex(result.verdict) }}
            />
            <div>
              <p className="text-[11px] font-semibold text-primary leading-none">
                {verdictLabel(result.verdict)}
              </p>
              <p className="text-[10px] text-muted mt-1">
                {Math.round(result.path[0].heightM).toLocaleString()} m →{' '}
                {Math.round(result.path[result.path.length - 1].groundM).toLocaleString()} m
              </p>
            </div>
          </div>
          <div className="w-px h-7" style={{ background: 'var(--border)' }} />
          <div className="flex items-center gap-3 text-[10px] text-muted">
            <span className="font-mono" data-numeric>{distanceText}</span>
            <span className="font-mono" data-numeric>{result.glideRatio.toFixed(1)}:1</span>
            {result.clearance.minM != null && (
              <span className="font-mono" data-numeric>
                min clr {Math.round(result.clearance.minM)} m
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] text-muted">low</span>
            <span
              className="inline-block h-1.5 w-16 rounded-full"
              style={{ background: 'linear-gradient(90deg,#1482A5,#E0A526,#2FB38A)' }}
            />
            <span className="text-[9px] text-muted">high</span>
          </div>
        </div>
      )}

      {/* Compact mobile summary */}
      {result && result.path && result.path.length > 1 && (
        <div className="md:hidden absolute top-20 left-4 z-[400] panel px-3 py-1.5 flex items-center gap-2 pointer-events-none">
          <span
            className="inline-block w-2 h-2 rounded-full"
            style={{ background: verdictColorHex(result.verdict) }}
          />
          <span className="text-[10px] font-medium text-primary">{verdictLabel(result.verdict)}</span>
          <span className="text-[10px] text-muted font-mono" data-numeric>{distanceText}</span>
        </div>
      )}
    </div>
  )
}
