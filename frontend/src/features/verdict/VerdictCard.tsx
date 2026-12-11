import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ChevronDown,
  ChevronUp,
  Wind,
  Mountain,
  Compass,
  RefreshCw,
} from 'lucide-react'
import type { PredictResponse, VerdictType } from '../../api/types'

interface VerdictCardProps {
  status: 'idle' | 'loading' | 'success' | 'error'
  result: PredictResponse | null
  error: string | null
  onRetry: () => void
}

const MANDATORY_DISCLAIMER =
  'Decision support only. Not a safety guarantee. Thermals, gusts and local conditions are not modelled. Pilot judgement and official weather briefings take priority.'

function verdictMeta(verdict: VerdictType) {
  switch (verdict) {
    case 'REACHABLE_WITH_MARGIN':
      return {
        label: 'reachable with margin',
        badgeClass: 'verdict-badge--margin',
        color: 'var(--v-margin)',
        Icon: CheckCircle2,
      }
    case 'REACHABLE_TIGHT':
      return {
        label: 'tight',
        badgeClass: 'verdict-badge--tight',
        color: 'var(--v-tight)',
        Icon: AlertTriangle,
      }
    case 'NOT_REACHABLE':
      return {
        label: 'not reachable',
        badgeClass: 'verdict-badge--unreachable',
        color: 'var(--v-no)',
        Icon: XCircle,
      }
  }
}

export function VerdictCard({ status, result, error, onRetry }: VerdictCardProps) {
  const [whyOpen, setWhyOpen] = useState(false)

  if (status === 'error' && !result) {
    return (
      <div className="panel p-4 space-y-3" role="alert">
        <div className="flex items-start gap-2.5 text-sm" style={{ color: 'var(--v-no)' }}>
          <XCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
          <p>{error ?? 'Unable to compute glide verdict.'}</p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill text-xs font-medium border border-panel hover:border-[var(--border-hover)] transition-base"
        >
          <RefreshCw size={13} aria-hidden="true" />
          Retry
        </button>
        <p className="text-[11px] text-muted leading-snug">{MANDATORY_DISCLAIMER}</p>
      </div>
    )
  }

  if (status === 'loading' && !result) {
    return (
      <div className="panel p-4 space-y-3" aria-busy="true" aria-label="Calculating glide verdict">
        <div className="skeleton h-8 w-48" />
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-3 w-full" />
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="skeleton h-12" />
          <div className="skeleton h-12" />
          <div className="skeleton h-12" />
        </div>
      </div>
    )
  }

  if (!result) {
    return (
      <div className="panel p-4 space-y-2">
        <p className="text-sm text-muted">Select a site or drag markers to evaluate glide reach.</p>
        <p className="text-[11px] text-muted leading-snug">{MANDATORY_DISCLAIMER}</p>
      </div>
    )
  }

  const meta = verdictMeta(result.verdict)
  const Icon = meta.Icon
  const clampedRatio = Math.min(1.2, Math.max(0, result.ratio))
  const gaugePct = (clampedRatio / 1.2) * 100
  const tightMarkPct = (0.85 / 1.2) * 100
  const stillAirReachKm = (result.glideRatio * (result.timeToGroundS * (result.glideRatio > 0 ? 1 : 0)))
    ? ((result.reachCircle.radiusM / 0.8) / 1000).toFixed(1)
    : '0.0'

  return (
    <div className="panel p-4 space-y-3 relative" aria-live="polite">
      {status === 'loading' && (
        <div
          className="absolute top-2 right-3 text-[11px] text-muted animate-pulse"
          aria-label="Updating prediction"
        >
          Updating…
        </div>
      )}

      {status === 'error' && error && (
        <div className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-red-500/10 text-[var(--v-no)]">
          <span>{error}</span>
          <button type="button" onClick={onRetry} className="underline shrink-0">
            Retry
          </button>
        </div>
      )}

      {/* Verdict badge */}
      <motion.div
        key={result.verdict}
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="flex items-center justify-between gap-2"
      >
        <span className={`verdict-badge ${meta.badgeClass}`} role="status">
          <Icon size={16} aria-hidden="true" />
          <span className="capitalize">{meta.label}</span>
        </span>
        <span className="font-mono text-xs text-muted">
          r = {result.ratio.toFixed(2)}
        </span>
      </motion.div>

      {/* Screen-reader full summary */}
      <p className="sr-only">
        Verdict: {meta.label}. {result.reason} Ratio {result.ratio.toFixed(2)}.
      </p>

      {/* Reason */}
      <p className="text-sm text-primary leading-snug">{result.reason}</p>

      {/* Horizontal margin gauge */}
      <div className="space-y-1">
        <div className="flex justify-between text-[11px] text-muted font-mono">
          <span>0.0 (centre)</span>
          <span>0.85 tight</span>
          <span>1.0 limit</span>
        </div>
        <div className="relative h-2.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 rounded-full transition-base"
            style={{ width: `${Math.min(100, gaugePct)}%`, background: meta.color }}
          />
          <div
            className="absolute inset-y-0 w-0.5 bg-amber-300/80"
            style={{ left: `${tightMarkPct}%` }}
            title="0.85 heuristic tight threshold"
          />
          <div
            className="absolute inset-y-0 w-0.5 bg-white/60"
            style={{ left: `${(1.0 / 1.2) * 100}%` }}
            title="1.0 reach limit"
          />
        </div>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-3 gap-2 pt-1">
        <div className="rounded-xl p-2 border border-panel">
          <div className="flex items-center gap-1 text-[11px] text-muted">
            <Compass size={12} aria-hidden="true" />
            <span>Reach (0.8)</span>
          </div>
          <div className="font-mono text-sm font-semibold text-primary mt-0.5">
            {(result.reachCircle.radiusM / 1000).toFixed(1)} km
          </div>
          <div className="font-mono text-[10px] text-muted">
            raw {stillAirReachKm} km
          </div>
        </div>

        <div className="rounded-xl p-2 border border-panel">
          <div className="flex items-center gap-1 text-[11px] text-muted">
            <Wind size={12} aria-hidden="true" />
            <span>Wind</span>
          </div>
          <div className="font-mono text-sm font-semibold text-primary mt-0.5">
            {result.wind.speedMs.toFixed(1)} m/s
          </div>
          <div className="font-mono text-[10px] text-muted">
            to {Math.round(result.wind.toDegrees)}°
          </div>
        </div>

        <div className="rounded-xl p-2 border border-panel">
          <div className="flex items-center gap-1 text-[11px] text-muted">
            <Mountain size={12} aria-hidden="true" />
            <span>Clearance</span>
          </div>
          <div className="font-mono text-sm font-semibold text-primary mt-0.5">
            {result.clearance.minM !== null ? `${Math.round(result.clearance.minM)} m` : '—'}
          </div>
          <div className="font-mono text-[10px] text-muted">
            min 50 m
          </div>
        </div>
      </div>

      {/* Expandable "Why this result?" */}
      <div className="border-t border-panel pt-2">
        <button
          type="button"
          onClick={() => setWhyOpen((o) => !o)}
          className="w-full flex items-center justify-between text-xs font-medium text-muted hover:text-primary transition-base"
          aria-expanded={whyOpen}
        >
          <span>Why this result?</span>
          {whyOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {whyOpen && (
          <div className="mt-2 space-y-1.5 text-xs text-muted leading-relaxed">
            <p>
              <strong className="text-primary">Step A (Wind-drifted circle):</strong>{' '}
              With glide ratio {result.glideRatio.toFixed(1)} and {Math.round(result.timeToGroundS)} s
              still-air time, wind shifts the reach centre and the 0.8 planning margin gives
              a {(result.reachCircle.radiusM / 1000).toFixed(2)} km radius (ratio r = {result.ratio.toFixed(2)}).
            </p>
            <p>
              <strong className="text-primary">Step B (Terrain clearance):</strong>{' '}
              Straight-line glide height is checked against the DEM every 1% of distance,
              requiring at least 50 m clearance (minimum observed:{' '}
              {result.clearance.minM !== null ? `${Math.round(result.clearance.minM)} m` : 'not reached'}).
            </p>
          </div>
        )}
      </div>

      {/* Mandatory disclaimer */}
      <p className="text-[11px] text-muted leading-snug border-t border-panel pt-2">
        {result.disclaimer || MANDATORY_DISCLAIMER}
      </p>
    </div>
  )
}
