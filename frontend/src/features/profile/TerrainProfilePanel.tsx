import { useMemo } from 'react'
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import type { PathPoint } from '../../api/types'

interface TerrainProfilePanelProps {
  path: PathPoint[] | null
}

function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * 111_320
  const dLon = (lon2 - lon1) * 111_320 * Math.cos((lat1 * Math.PI) / 180)
  return Math.hypot(dLat, dLon)
}

export function TerrainProfilePanel({ path }: TerrainProfilePanelProps) {
  const data = useMemo(() => {
    if (!path || path.length === 0) return []
    const origin = path[0]
    let cumDist = 0
    return path.map((pt, i) => {
      if (i > 0) {
        cumDist += haversineM(path[i - 1].lat, path[i - 1].lon, pt.lat, pt.lon)
      }
      const distKm = Number((cumDist / 1000).toFixed(2))
      const heightM = Math.round(pt.heightM)
      const groundM = Math.round(pt.groundM)
      const clearanceBandM = Math.round(pt.heightM - 50)
      const clearanceM = Math.round(pt.heightM - pt.groundM)
      // Reference origin to avoid unused warning
      void origin
      return { distKm, heightM, groundM, clearanceBandM, clearanceM }
    })
  }, [path])

  if (data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-muted">
        Enable &ldquo;Simulate glide path&rdquo; for a reachable flight to view the terrain profile.
      </div>
    )
  }

  return (
    <div className="h-48 w-full" aria-label="Terrain elevation and glide height profile">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="rgba(180,211,226,0.1)" strokeDasharray="3 3" />
          <XAxis
            dataKey="distKm"
            tick={{ fill: '#8FA9B6', fontSize: 10 }}
            unit=" km"
          />
          <YAxis
            tick={{ fill: '#8FA9B6', fontSize: 10 }}
            domain={['auto', 'auto']}
            unit=" m"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(11, 27, 38, 0.92)',
              border: '1px solid rgba(180,211,226,0.2)',
              borderRadius: '12px',
              fontSize: '11px',
              color: '#E8F1F5',
            }}
            formatter={(value: number, name: string) => [`${value} m`, name]}
            labelFormatter={(label) => `Distance: ${label} km`}
          />
          <Area
            type="monotone"
            dataKey="groundM"
            name="Terrain"
            fill="rgba(35,80,120,0.45)"
            stroke="#8FA9B6"
            strokeWidth={1.5}
          />
          <Line
            type="monotone"
            dataKey="clearanceBandM"
            name="50m clearance band"
            stroke="#E0A526"
            strokeDasharray="4 4"
            dot={false}
            strokeWidth={1.5}
          />
          <Line
            type="monotone"
            dataKey="heightM"
            name="Glider height"
            stroke="#2FB38A"
            dot={false}
            strokeWidth={2.5}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
