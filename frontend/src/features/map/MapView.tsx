import { useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, TileLayer, Marker, Circle, Polyline, Popup, ZoomControl, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Play, Square } from 'lucide-react'
import type { PredictResponse, VerdictType } from '../../api/types'
import { usePlannerStore } from '../../store/plannerStore'

interface MapViewProps {
  result: PredictResponse | null
}

function verdictColor(v?: VerdictType): string {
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

function createPinIcon(label: string, color: string) {
  return L.divIcon({
    className: 'praveg-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:999px;background:${color};color:#0B1B26;font-weight:700;font-size:12px;font-family:JetBrains Mono,monospace;border:2px solid #E8F1F5;box-shadow:0 2px 10px rgba(0,0,0,0.45);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

function createWindIcon(toDegrees: number, speedMs: number) {
  const length = Math.min(54, Math.max(22, 18 + speedMs * 3))
  return L.divIcon({
    className: 'praveg-wind-arrow',
    html: `<svg width="64" height="64" viewBox="0 0 64 64" style="transform:rotate(${toDegrees}deg);overflow:visible;">
      <line x1="32" y1="32" x2="32" y2="${32 - length}" stroke="#1482A5" stroke-width="3" stroke-linecap="round"/>
      <polygon points="32,${24 - length} 26,${34 - length} 38,${34 - length}" fill="#B4D3E2"/>
    </svg>`,
    iconSize: [64, 64],
    iconAnchor: [32, 32],
  })
}

function FitBounds({ launchLat, launchLon, landingLat, landingLon }: {
  launchLat: number
  launchLon: number
  landingLat: number
  landingLon: number
}) {
  const map = useMap()
  const lastKey = useRef('')

  useEffect(() => {
    const key = `${launchLat.toFixed(3)},${launchLon.toFixed(3)},${landingLat.toFixed(3)},${landingLon.toFixed(3)}`
    if (lastKey.current === '') {
      lastKey.current = key
      map.fitBounds(
        [
          [launchLat, launchLon],
          [landingLat, landingLon],
        ],
        { padding: [80, 80], maxZoom: 13 }
      )
    }
  }, [map, launchLat, launchLon, landingLat, landingLon])

  return null
}

/**
 * Full-screen interactive Leaflet map with draggable launch/landing markers,
 * wind-drifted reach circle, animated altitude-coloured glide path, and wind arrow.
 */
export function MapView({ result }: MapViewProps) {
  const {
    launchLat,
    launchLon,
    landingLat,
    landingLon,
    setLaunch,
    setLanding,
  } = usePlannerStore()

  const [playing, setPlaying] = useState(false)
  const [playIdx, setPlayIdx] = useState(0)

  const launchIcon = useMemo(() => createPinIcon('L', '#2FB38A'), [])
  const landingIcon = useMemo(() => createPinIcon('T', '#E0A526'), [])
  const gliderDotIcon = useMemo(
    () =>
      L.divIcon({
        className: 'praveg-glider-dot',
        html: '<div style="width:14px;height:14px;border-radius:999px;background:#E8F1F5;border:3px solid #1482A5;box-shadow:0 0 12px rgba(20,130,165,0.9);"></div>',
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      }),
    []
  )

  const windIcon = useMemo(
    () =>
      result
        ? createWindIcon(result.wind.toDegrees, result.wind.speedMs)
        : null,
    [result]
  )

  // Animate glider dot along path
  useEffect(() => {
    if (!playing || !result?.path || result.path.length === 0) return
    const timer = window.setInterval(() => {
      setPlayIdx((prev) => {
        if (!result.path || prev + 1 >= result.path.length) {
          setPlaying(false)
          return 0
        }
        return prev + 1
      })
    }, 45)
    return () => window.clearInterval(timer)
  }, [playing, result?.path])

  // Split path into altitude-coloured segments (cool low -> warm high)
  const pathSegments = useMemo(() => {
    if (!result?.path || result.path.length < 2) return []
    const pts = result.path
    const minH = pts[pts.length - 1].heightM
    const maxH = pts[0].heightM
    const span = Math.max(1, maxH - minH)

    const segs: { positions: [number, number][]; color: string }[] = []
    const step = Math.max(1, Math.floor(pts.length / 24))
    for (let i = 0; i < pts.length - 1; i += step) {
      const end = Math.min(pts.length - 1, i + step)
      const frac = (pts[i].heightM - minH) / span
      const color = frac > 0.66 ? '#2FB38A' : frac > 0.33 ? '#E0A526' : '#1482A5'
      segs.push({
        positions: pts.slice(i, end + 1).map((p) => [p.lat, p.lon]),
        color,
      })
    }
    return segs
  }, [result?.path])

  const circleColor = verdictColor(result?.verdict)
  const activeDot = result?.path && result.path[playIdx] ? result.path[playIdx] : null

  return (
    <div className="relative w-full h-full" aria-label="Glide planner map">
      <MapContainer
        center={[launchLat, launchLon]}
        zoom={12}
        zoomControl={false}
        className="w-full h-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ZoomControl position="topright" />

        <FitBounds
          launchLat={launchLat}
          launchLon={launchLon}
          landingLat={landingLat}
          landingLon={landingLon}
        />

        {/* Wind-drifted reach circle */}
        {result && result.reachCircle.radiusM > 0 && (
          <Circle
            center={[result.reachCircle.centre.lat, result.reachCircle.centre.lon]}
            radius={result.reachCircle.radiusM}
            pathOptions={{
              color: circleColor,
              fillColor: circleColor,
              fillOpacity: 0.12,
              weight: 2,
              dashArray: '6 4',
            }}
          />
        )}

        {/* Straight reference line L -> T */}
        <Polyline
          positions={[
            [launchLat, launchLon],
            [landingLat, landingLon],
          ]}
          pathOptions={{ color: '#8FA9B6', weight: 1.5, dashArray: '4 6', opacity: 0.6 }}
        />

        {/* Altitude-coloured simulated glide path */}
        {pathSegments.map((seg, idx) => (
          <Polyline
            key={idx}
            positions={seg.positions}
            pathOptions={{ color: seg.color, weight: 4, opacity: 0.92, className: 'path-draw' }}
          />
        ))}

        {/* Wind arrow at launch */}
        {windIcon && result && result.wind.speedMs > 0.1 && (
          <Marker position={[launchLat, launchLon]} icon={windIcon} interactive={false} />
        )}

        {/* Animated glider dot */}
        {playing && activeDot && (
          <Marker position={[activeDot.lat, activeDot.lon]} icon={gliderDotIcon} interactive={false} />
        )}

        {/* Draggable Launch marker */}
        <Marker
          position={[launchLat, launchLon]}
          icon={launchIcon}
          draggable
          eventHandlers={{
            dragend: (e) => {
              const pos = e.target.getLatLng()
              setLaunch(pos.lat, pos.lng)
            },
          }}
        >
          <Popup>Launch (drag to move)</Popup>
        </Marker>

        {/* Draggable Landing marker */}
        <Marker
          position={[landingLat, landingLon]}
          icon={landingIcon}
          draggable
          eventHandlers={{
            dragend: (e) => {
              const pos = e.target.getLatLng()
              setLanding(pos.lat, pos.lng)
            },
          }}
        >
          <Popup>Landing field (drag to move)</Popup>
        </Marker>
      </MapContainer>

      {/* Play glide animation button */}
      {result?.path && result.path.length > 1 && (
        <button
          type="button"
          onClick={() => {
            if (playing) {
              setPlaying(false)
            } else {
              setPlayIdx(0)
              setPlaying(true)
            }
          }}
          className="absolute top-20 right-16 z-[400] panel px-3.5 py-2 flex items-center gap-2 text-xs font-medium text-primary hover:border-[var(--border-hover)] transition-base"
          aria-label={playing ? 'Stop glide animation' : 'Play glide path animation'}
        >
          {playing ? <Square size={13} /> : <Play size={13} />}
          <span>{playing ? 'Stop' : 'Play path'}</span>
        </button>
      )}
    </div>
  )
}
