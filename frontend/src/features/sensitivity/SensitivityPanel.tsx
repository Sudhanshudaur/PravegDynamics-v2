import { useEffect, useState } from 'react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts'
import { api } from '../../api/client'
import { usePlannerStore } from '../../store/plannerStore'

const WIND_SPEEDS = [-10, -7.5, -5, -2.5, 0, 2.5, 5, 7.5, 10]

interface SensitivityRow {
  windMs: number
  ratio: number
  reachKm: number
}

export function SensitivityPanel() {
  const {
    launchLat,
    launchLon,
    launchAltM,
    landingLat,
    landingLon,
    selectedGlider,
    customTrimKmh,
    customSinkMs,
    useCustomGlider,
  } = usePlannerStore()

  const [rows, setRows] = useState<SensitivityRow[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const trimKmh = useCustomGlider ? customTrimKmh : (selectedGlider?.trimKmh ?? 36)
  const sinkMs = useCustomGlider ? customSinkMs : (selectedGlider?.sinkMs ?? 1.11)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await api.compareWinds(
          {
            launch: { lat: launchLat, lon: launchLon, altitudeM: launchAltM },
            landing: { lat: landingLat, lon: landingLon },
            glider: { trimKmh, sinkMs },
            includePath: false,
            windSpeedsMs: WIND_SPEEDS,
          },
          controller.signal
        )
        if (!active) return
        setRows(
          res.map((p) => ({
            windMs: p.windMs,
            ratio: Number(p.result.ratio.toFixed(2)),
            reachKm: Number((p.result.reachCircle.radiusM / 1000).toFixed(2)),
          }))
        )
      } catch (err) {
        if (!active || controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Unable to compute wind sensitivity.')
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
      controller.abort()
    }
  }, [launchLat, launchLon, launchAltM, landingLat, landingLon, trimKmh, sinkMs])

  if (loading && rows.length === 0) {
    return <div className="skeleton h-44 w-full" />
  }

  if (error) {
    return <p className="text-xs text-muted py-6 text-center">{error}</p>
  }

  return (
    <div className="h-48 w-full" aria-label="Wind sensitivity curve">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="rgba(180,211,226,0.1)" strokeDasharray="3 3" />
          <XAxis
            dataKey="windMs"
            tick={{ fill: '#8FA9B6', fontSize: 10 }}
            unit=" m/s"
          />
          <YAxis
            tick={{ fill: '#8FA9B6', fontSize: 10 }}
            domain={[0, 'auto']}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(11, 27, 38, 0.92)',
              border: '1px solid rgba(180,211,226,0.2)',
              borderRadius: '12px',
              fontSize: '11px',
              color: '#E8F1F5',
            }}
            formatter={(value: number) => [`r = ${value}`, 'Reach ratio']}
            labelFormatter={(label) =>
              Number(label) < 0 ? `Headwind ${Math.abs(Number(label))} m/s` : `Tailwind ${label} m/s`
            }
          />
          <ReferenceLine y={0.85} stroke="#E0A526" strokeDasharray="4 4" />
          <ReferenceLine y={1.0} stroke="#E5604F" strokeDasharray="4 4" />
          <Line
            type="monotone"
            dataKey="ratio"
            name="Reach ratio r"
            stroke="#1482A5"
            strokeWidth={2.5}
            dot={{ r: 3, fill: '#B4D3E2' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
