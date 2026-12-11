import { useState } from 'react'
import { MapPin, Sliders, Wind, BookmarkPlus, Check } from 'lucide-react'
import type { GliderPreset, Site } from '../../api/types'
import { api } from '../../api/client'
import { usePlannerStore } from '../../store/plannerStore'
import { useVerdictStore } from '../../store/verdictStore'
import { VerdictCard } from '../verdict/VerdictCard'

interface PlannerSidebarProps {
  sites: Site[]
  gliders: GliderPreset[]
  onRetry: () => void
}

export function PlannerSidebar({ sites, gliders, onRetry }: PlannerSidebarProps) {
  const {
    selectedSite,
    setSelectedSite,
    launchLat,
    launchLon,
    launchAltM,
    landingLat,
    landingLon,
    landingAltM,
    h0M,
    setH0,
    selectedGlider,
    customTrimKmh,
    customSinkMs,
    useCustomGlider,
    setSelectedGlider,
    setCustomGlider,
    setUseCustomGlider,
    includePath,
    setIncludePath,
  } = usePlannerStore()

  const { status, result, error } = useVerdictStore()
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [note, setNote] = useState('')

  const handleSelectSite = (site: Site | null) => {
    setSelectedSite(site)
  }

  const polarError =
    useCustomGlider && (customTrimKmh <= 0 || customSinkMs <= 0)
      ? 'Trim speed and sink rate must both be positive.'
      : null

  const handleSaveFlight = async () => {
    if (!result) return
    setSaving(true)
    try {
      const landingAlt = landingAltM
      const trim = useCustomGlider ? customTrimKmh : (selectedGlider?.trimKmh ?? 36)
      const sink = useCustomGlider ? customSinkMs : (selectedGlider?.sinkMs ?? 1.11)
      await api.saveFlight({
        siteId: selectedSite?.id ?? null,
        launchLat,
        launchLon,
        launchAltM,
        landingLat,
        landingLon,
        landingAltM: landingAlt,
        h0M: launchAltM - landingAlt,
        gliderName: useCustomGlider ? 'Custom' : (selectedGlider?.name ?? 'EN-B'),
        trimKmh: trim,
        sinkMs: sink,
        windEastMs: result.wind.eastMs,
        windNorthMs: result.wind.northMs,
        windSource: result.wind.source,
        verdict: result.verdict,
        ratio: result.ratio,
        minClearanceM: result.clearance.minM,
        note: note.trim() || null,
      })
      setToast('Flight plan saved.')
      setNote('')
      window.setTimeout(() => setToast(null), 3000)
    } catch {
      setToast('Could not save flight (offline or server unavailable).')
      window.setTimeout(() => setToast(null), 3500)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Verdict at the top for immediate visibility */}
      <VerdictCard status={status} result={result} error={error} onRetry={onRetry} />

      {/* Site picker */}
      <section className="panel p-4 space-y-2.5" aria-label="Flying site">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <MapPin size={13} aria-hidden="true" />
            Site
          </h2>
          <button
            type="button"
            onClick={() => handleSelectSite(null)}
            className={`text-xs px-2.5 py-0.5 rounded-pill border transition-base ${
              selectedSite === null
                ? 'border-[var(--cobalt)] text-[var(--pale)] bg-[var(--navy)]/60'
                : 'border-panel text-muted hover:text-primary'
            }`}
          >
            Custom points
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {sites.map((site) => {
            const active = selectedSite?.id === site.id
            return (
              <button
                key={site.id}
                type="button"
                onClick={() => handleSelectSite(site)}
                className={`w-full text-left p-2.5 rounded-xl border transition-base ${
                  active
                    ? 'border-[var(--cobalt)] bg-[var(--navy)]/40'
                    : 'border-panel hover:border-[var(--border-hover)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-primary">{site.name}</span>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-pill bg-white/5 text-muted">
                    {Math.round(site.launchAltM)} m
                  </span>
                </div>
                {site.region && (
                  <p className="text-[11px] text-muted mt-0.5">
                    {site.region}, {site.country}
                  </p>
                )}
              </button>
            )
          })}
        </div>

        {/* Coordinate readouts */}
        <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] font-mono text-muted">
          <div className="rounded-lg p-2 border border-panel">
            <div className="text-[10px] uppercase text-dim">Launch</div>
            <div className="text-primary">
              {launchLat.toFixed(4)}, {launchLon.toFixed(4)}
            </div>
          </div>
          <div className="rounded-lg p-2 border border-panel">
            <div className="text-[10px] uppercase text-dim">Landing</div>
            <div className="text-primary">
              {landingLat.toFixed(4)}, {landingLon.toFixed(4)}
            </div>
          </div>
        </div>
      </section>

      {/* Launch height above landing */}
      <section className="panel p-4 space-y-2.5" aria-label="Launch altitude">
        <div className="flex items-center justify-between">
          <label htmlFor="h0-slider" className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Sliders size={13} aria-hidden="true" />
            Height above landing
          </label>
          <div className="flex items-center gap-1">
            <input
              id="h0-number"
              type="number"
              min={100}
              max={2000}
              step={10}
              value={h0M}
              onChange={(e) => {
                const v = Number(e.target.value)
                if (!Number.isNaN(v)) setH0(Math.max(100, Math.min(2000, v)))
              }}
              aria-label="Height above landing in metres"
              className="w-20 px-2 py-1 text-right font-mono text-xs rounded-lg bg-black/20 border border-panel text-primary"
            />
            <span className="text-xs text-muted font-mono">m</span>
          </div>
        </div>

        <input
          id="h0-slider"
          type="range"
          min={100}
          max={2000}
          step={10}
          value={h0M}
          onChange={(e) => setH0(Number(e.target.value))}
          className="w-full accent-[var(--cobalt)]"
        />
        <div className="flex justify-between text-[10px] font-mono text-muted">
          <span>100 m</span>
          <span>1000 m</span>
          <span>2000 m</span>
        </div>
      </section>

      {/* Glider picker */}
      <section className="panel p-4 space-y-2.5" aria-label="Glider polar">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Wind size={13} aria-hidden="true" />
            Glider Polar
          </h2>
          <button
            type="button"
            onClick={() => setUseCustomGlider(!useCustomGlider)}
            className={`text-xs px-2.5 py-0.5 rounded-pill border transition-base ${
              useCustomGlider
                ? 'border-[var(--cobalt)] text-[var(--pale)] bg-[var(--navy)]/60'
                : 'border-panel text-muted hover:text-primary'
            }`}
          >
            Custom polar
          </button>
        </div>

        {!useCustomGlider ? (
          <div className="grid grid-cols-3 gap-1.5">
            {gliders.map((g) => {
              const active = selectedGlider?.id === g.id
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGlider(g)}
                  className={`p-2 rounded-xl border text-left transition-base ${
                    active
                      ? 'border-[var(--cobalt)] bg-[var(--navy)]/40'
                      : 'border-panel hover:border-[var(--border-hover)]'
                  }`}
                >
                  <div className="text-xs font-semibold text-primary">
                    {g.category.replace('_', '-')}
                  </div>
                  <div className="font-mono text-[10px] text-muted mt-0.5">
                    {g.trimKmh} km/h
                  </div>
                  <div className="font-mono text-[10px] text-muted">
                    -{g.sinkMs} m/s
                  </div>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="custom-trim" className="block text-[11px] text-muted mb-1">
                Trim (km/h)
              </label>
              <input
                id="custom-trim"
                type="number"
                step={0.5}
                value={customTrimKmh}
                onChange={(e) => setCustomGlider(Number(e.target.value), customSinkMs)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-black/20 border border-panel font-mono text-xs text-primary"
              />
            </div>
            <div>
              <label htmlFor="custom-sink" className="block text-[11px] text-muted mb-1">
                Sink (m/s)
              </label>
              <input
                id="custom-sink"
                type="number"
                step={0.01}
                value={customSinkMs}
                onChange={(e) => setCustomGlider(customTrimKmh, Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-black/20 border border-panel font-mono text-xs text-primary"
              />
            </div>
            {polarError && (
              <p className="col-span-2 text-xs" style={{ color: 'var(--v-no)' }}>
                {polarError}
              </p>
            )}
          </div>
        )}

        <p className="text-[10px] text-muted leading-snug">
          Verify polar values against your manufacturer&apos;s certification sheet.
        </p>

        {/* Include path toggle */}
        <label className="flex items-center justify-between pt-1 cursor-pointer">
          <span className="text-xs text-primary">Simulate glide path</span>
          <input
            type="checkbox"
            checked={includePath}
            onChange={(e) => setIncludePath(e.target.checked)}
            className="rounded border-panel text-[var(--cobalt)] focus:ring-[var(--cobalt)]"
          />
        </label>
      </section>

      {/* Save flight */}
      {result && (
        <section className="panel p-4 space-y-2" aria-label="Save flight plan">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional flight note..."
            aria-label="Flight plan note"
            className="w-full px-3 py-1.5 rounded-lg bg-black/20 border border-panel text-xs text-primary placeholder:text-muted"
          />
          <button
            type="button"
            onClick={handleSaveFlight}
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-pill text-xs font-semibold transition-base"
            style={{ background: 'var(--navy)', color: 'var(--pale)' }}
          >
            <BookmarkPlus size={14} aria-hidden="true" />
            {saving ? 'Saving…' : 'Save flight snapshot'}
          </button>
          {toast && (
            <div
              role="status"
              className="flex items-center gap-1.5 text-xs text-[var(--v-margin)] pt-1"
            >
              <Check size={13} aria-hidden="true" />
              <span>{toast}</span>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
