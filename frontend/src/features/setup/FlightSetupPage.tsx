import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  MapPin,
  Wind,
  Sliders,
  Box,
  LogOut,
  AlertTriangle,
} from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { usePlannerStore } from '../../store/plannerStore'
import { useReferenceData } from '../../hooks/useReferenceData'

export function FlightSetupPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const { sites, gliders, loading } = useReferenceData()

  const {
    selectedSite,
    setSelectedSite,
    launchLat,
    launchLon,
    landingLat,
    landingLon,
    h0M,
    setLaunch,
    setLanding,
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

  const [formError, setFormError] = useState<string | null>(null)

  const handleSelectSite = (siteId: number) => {
    const found = sites.find((s) => s.id === siteId) ?? null
    setSelectedSite(found)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (useCustomGlider && (customTrimKmh <= 0 || customSinkMs <= 0)) {
      setFormError('Trim airspeed and sink rate must both be positive.')
      return
    }
    if (h0M < 100 || h0M > 2000) {
      setFormError('Height above landing must be between 100 m and 2000 m.')
      return
    }
    setIncludePath(true)
    navigate('/planner')
  }

  return (
    <div className="min-h-dvh bg-canvas text-primary p-6 md:p-10">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link to="/" className="text-xs text-muted hover:text-primary">
              ← PravegDynamics Home
            </Link>
            <h1 className="text-2xl font-bold text-primary mt-1">
              Pilot Flight Setup
            </h1>
            <p className="text-xs text-muted">
              {user
                ? `Signed in as ${user.fullName} (${user.email})`
                : 'Configure your launch, landing, and glider polar before viewing the 3D trajectory.'}
            </p>
          </div>
          {user && (
            <button
              type="button"
              onClick={() => {
                logout()
                navigate('/')
              }}
              className="panel px-3.5 py-2 rounded-pill text-xs text-muted hover:text-primary flex items-center gap-1.5 transition-base"
            >
              <LogOut size={13} aria-hidden="true" />
              Sign out
            </button>
          )}
        </header>

        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="space-y-5"
        >
          {formError && (
            <div
              role="alert"
              className="panel p-3.5 text-xs flex items-center gap-2"
              style={{ color: 'var(--v-no)', borderColor: 'rgba(229,96,79,0.4)' }}
            >
              <AlertTriangle size={15} aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {/* Section 1: Location */}
          <section className="panel p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                <MapPin size={16} style={{ color: 'var(--cobalt)' }} aria-hidden="true" />
                1. Launch &amp; Landing Location
              </h2>
              <button
                type="button"
                onClick={() => setSelectedSite(null)}
                className={`text-xs px-3 py-1 rounded-pill border transition-base ${
                  selectedSite === null
                    ? 'border-[var(--cobalt)] bg-[var(--navy)]/60 text-pale'
                    : 'border-panel text-muted'
                }`}
              >
                Custom coordinates
              </button>
            </div>

            {loading ? (
              <div className="skeleton h-16 w-full" />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {sites.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectSite(s.id)}
                    className={`p-3.5 rounded-xl border text-left transition-base ${
                      selectedSite?.id === s.id
                        ? 'border-[var(--cobalt)] bg-[var(--navy)]/40'
                        : 'border-panel hover:border-[var(--border-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-primary">{s.name}</span>
                      <span className="font-mono text-xs text-muted">{s.launchAltM} m</span>
                    </div>
                    <p className="text-[11px] text-muted mt-0.5">
                      {s.region}, {s.country}
                    </p>
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <label className="block text-[11px] text-muted mb-1">Launch Lat</label>
                <input
                  type="number"
                  step="0.0001"
                  value={launchLat}
                  onChange={(e) => {
                    setSelectedSite(null)
                    setLaunch(Number(e.target.value), launchLon)
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-black/20 border border-panel font-mono text-xs text-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] text-muted mb-1">Launch Lon</label>
                <input
                  type="number"
                  step="0.0001"
                  value={launchLon}
                  onChange={(e) => {
                    setSelectedSite(null)
                    setLaunch(launchLat, Number(e.target.value))
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-black/20 border border-panel font-mono text-xs text-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] text-muted mb-1">Landing Lat</label>
                <input
                  type="number"
                  step="0.0001"
                  value={landingLat}
                  onChange={(e) => {
                    setSelectedSite(null)
                    setLanding(Number(e.target.value), landingLon)
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-black/20 border border-panel font-mono text-xs text-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] text-muted mb-1">Landing Lon</label>
                <input
                  type="number"
                  step="0.0001"
                  value={landingLon}
                  onChange={(e) => {
                    setSelectedSite(null)
                    setLanding(landingLat, Number(e.target.value))
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-black/20 border border-panel font-mono text-xs text-primary"
                />
              </div>
            </div>
          </section>

          {/* Section 2: Launch Height */}
          <section className="panel p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                <Sliders size={16} style={{ color: 'var(--cobalt)' }} aria-hidden="true" />
                2. Height Above Landing Field (h0)
              </h2>
              <span className="font-mono text-sm font-semibold text-primary">{h0M} m</span>
            </div>
            <input
              type="range"
              min={100}
              max={2000}
              step={10}
              value={h0M}
              onChange={(e) => setH0(Number(e.target.value))}
              className="w-full accent-[var(--cobalt)]"
            />
          </section>

          {/* Section 3: Glider Profile */}
          <section className="panel p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                <Wind size={16} style={{ color: 'var(--cobalt)' }} aria-hidden="true" />
                3. Glider Profile (Polar)
              </h2>
              <button
                type="button"
                onClick={() => setUseCustomGlider(!useCustomGlider)}
                className={`text-xs px-3 py-1 rounded-pill border transition-base ${
                  useCustomGlider
                    ? 'border-[var(--cobalt)] bg-[var(--navy)]/60 text-pale'
                    : 'border-panel text-muted'
                }`}
              >
                Custom polar
              </button>
            </div>

            {!useCustomGlider ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {gliders.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGlider(g)}
                    className={`p-3.5 rounded-xl border text-left transition-base ${
                      selectedGlider?.id === g.id
                        ? 'border-[var(--cobalt)] bg-[var(--navy)]/40'
                        : 'border-panel hover:border-[var(--border-hover)]'
                    }`}
                  >
                    <div className="text-sm font-semibold text-primary">{g.name}</div>
                    <div className="font-mono text-xs text-muted mt-1">
                      Trim {g.trimKmh} km/h • Sink {g.sinkMs} m/s
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-muted mb-1">Trim Airspeed (km/h)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={customTrimKmh}
                    onChange={(e) => setCustomGlider(Number(e.target.value), customSinkMs)}
                    className="w-full px-3 py-2 rounded-lg bg-black/20 border border-panel font-mono text-sm text-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Sink Rate (m/s)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={customSinkMs}
                    onChange={(e) => setCustomGlider(customTrimKmh, Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-black/20 border border-panel font-mono text-sm text-primary"
                  />
                </div>
              </div>
            )}

            <label className="flex items-center justify-between pt-2 cursor-pointer">
              <span className="text-xs text-muted">
                Simulate 3D glide trajectory path
              </span>
              <input
                type="checkbox"
                checked={includePath}
                onChange={(e) => setIncludePath(e.target.checked)}
                className="rounded border-panel text-[var(--cobalt)]"
              />
            </label>
          </section>

          <button
            type="submit"
            className="w-full py-3.5 px-6 rounded-pill text-sm font-semibold flex items-center justify-center gap-2 shadow-panel transition-base"
            style={{ background: 'var(--cobalt)', color: '#0B1B26' }}
          >
            <Box size={16} aria-hidden="true" />
            <span>Calculate Verdict &amp; View 3D Trajectory</span>
          </button>
        </motion.form>
      </div>
    </div>
  )
}
