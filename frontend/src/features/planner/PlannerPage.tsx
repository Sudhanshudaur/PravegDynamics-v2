import { Suspense, lazy, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Sun, Moon, WifiOff, ChevronUp, ChevronDown, ShieldCheck, Box, Map as MapIcon, SlidersHorizontal } from 'lucide-react'
import { useUiStore } from '../../store/uiStore'
import { useVerdictStore } from '../../store/verdictStore'
import { useReferenceData } from '../../hooks/useReferenceData'
import { usePredict } from '../../hooks/usePredict'
import { PlannerSidebar } from './PlannerSidebar'

// Code-split map and chart bundles to keep initial route under 300 KB gzipped
const MapView = lazy(() =>
  import('../map/MapView').then((m) => ({ default: m.MapView }))
)
const Map3DView = lazy(() =>
  import('../map/Map3DView').then((m) => ({ default: m.Map3DView }))
)
const TerrainProfilePanel = lazy(() =>
  import('../profile/TerrainProfilePanel').then((m) => ({ default: m.TerrainProfilePanel }))
)
const SensitivityPanel = lazy(() =>
  import('../sensitivity/SensitivityPanel').then((m) => ({ default: m.SensitivityPanel }))
)

type MobileSnap = 'peek' | 'half' | 'full'

export function PlannerPage() {
  const { theme, toggleTheme, offlineSince, setOffline } = useUiStore()
  const { result } = useVerdictStore()
  const { sites, gliders, loading: refLoading, error: refError } = useReferenceData()

  const [reloadToken, setReloadToken] = useState(0)
  const [chartTab, setChartTab] = useState<'profile' | 'sensitivity'>('profile')
  const [mapMode, setMapMode] = useState<'3d' | '2d'>('3d')
  const [mobileSnap, setMobileSnap] = useState<MobileSnap>('half')

  usePredict(reloadToken)

  // Listen to browser online/offline events
  useEffect(() => {
    const onOffline = () => setOffline(new Date())
    const onOnline = () => setOffline(null)
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    if (!navigator.onLine) onOffline()
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [setOffline])

  const offlineTimeStr = offlineSince
    ? offlineSince.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null

  const mobileHeightClass =
    mobileSnap === 'peek' ? 'h-24' : mobileSnap === 'half' ? 'h-[52dvh]' : 'h-[86dvh]'

  return (
    <div className="relative w-full h-dvh overflow-hidden bg-canvas">
      {/* Full-screen interactive map (3D or 2D) */}
      <div className="absolute inset-0">
        <Suspense
          fallback={
            <div className="w-full h-full flex items-center justify-center bg-canvas text-muted text-sm">
              Loading map…
            </div>
          }
        >
          {mapMode === '3d' ? <Map3DView result={result} /> : <MapView result={result} />}
        </Suspense>
      </div>

      {/* Floating top bar */}
      <header className="absolute top-4 left-4 right-4 z-[500] flex items-center justify-between pointer-events-none">
        <Link to="/" className="panel px-4 py-2 flex items-center gap-3 pointer-events-auto hover:border-[var(--border-hover)] transition-base">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold font-mono"
            style={{ background: 'var(--navy)', color: 'var(--pale)' }}
          >
            PD
          </div>
          <div>
            <h1 className="text-sm font-bold text-primary leading-none">PravegDynamics</h1>
            <p className="text-[10px] text-muted mt-0.5">Glide Decision Support</p>
          </div>
        </Link>

        {/* Offline banner */}
        {offlineTimeStr && (
          <div
            role="status"
            className="panel px-3.5 py-1.5 flex items-center gap-2 text-xs pointer-events-auto"
            style={{ color: 'var(--v-tight)', borderColor: 'rgba(224,165,38,0.4)' }}
          >
            <WifiOff size={14} aria-hidden="true" />
            <span>Showing cached forecast from {offlineTimeStr}</span>
          </div>
        )}

        {/* 2D / 3D switch + Setup + Theme toggle + privacy */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="panel p-1 flex items-center gap-1" role="group" aria-label="Map view mode">
            <button
              type="button"
              onClick={() => setMapMode('3d')}
              className={`px-2.5 py-1 rounded-pill text-xs font-medium flex items-center gap-1 transition-base ${
                mapMode === '3d' ? 'bg-[var(--navy)] text-[var(--pale)]' : 'text-muted hover:text-primary'
              }`}
            >
              <Box size={13} />
              <span>3D</span>
            </button>
            <button
              type="button"
              onClick={() => setMapMode('2d')}
              className={`px-2.5 py-1 rounded-pill text-xs font-medium flex items-center gap-1 transition-base ${
                mapMode === '2d' ? 'bg-[var(--navy)] text-[var(--pale)]' : 'text-muted hover:text-primary'
              }`}
            >
              <MapIcon size={13} />
              <span>2D</span>
            </button>
          </div>
          <Link
            to="/setup"
            className="panel px-3 py-2 text-xs font-medium text-muted hover:text-primary flex items-center gap-1.5 transition-base"
            aria-label="Flight setup"
            title="Flight setup"
          >
            <SlidersHorizontal size={14} />
            <span className="hidden sm:inline">Setup</span>
          </Link>
          <Link
            to="/privacy"
            className="panel p-2 text-muted hover:text-primary transition-base"
            aria-label="Privacy notice"
            title="Privacy notice"
          >
            <ShieldCheck size={16} />
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            className="panel p-2 text-primary hover:border-[var(--border-hover)] transition-base"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      {/* Desktop floating left sidebar (360px) */}
      <aside
        aria-label="Glide planner controls"
        className="hidden md:block absolute top-20 left-4 bottom-4 w-[360px] z-[500] overflow-y-auto pr-1 sidebar-scroll"
      >
        {refLoading && sites.length === 0 ? (
          <div className="panel p-4 space-y-3">
            <div className="skeleton h-8 w-full" />
            <div className="skeleton h-20 w-full" />
            <div className="skeleton h-20 w-full" />
          </div>
        ) : refError ? (
          <div className="panel p-4 text-xs text-[var(--v-no)]">{refError}</div>
        ) : (
          <PlannerSidebar
            sites={sites}
            gliders={gliders}
            onRetry={() => setReloadToken((n) => n + 1)}
          />
        )}
      </aside>

      {/* Desktop bottom-right floating chart panel */}
      <section
        aria-label="Terrain profile and wind sensitivity"
        className="hidden md:block absolute bottom-4 right-4 w-[440px] z-[500] panel p-4"
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setChartTab('profile')}
              className={`px-3 py-1 rounded-pill text-xs font-medium transition-base ${
                chartTab === 'profile'
                  ? 'bg-[var(--navy)] text-[var(--pale)]'
                  : 'text-muted hover:text-primary'
              }`}
            >
              Terrain Profile
            </button>
            <button
              type="button"
              onClick={() => setChartTab('sensitivity')}
              className={`px-3 py-1 rounded-pill text-xs font-medium transition-base ${
                chartTab === 'sensitivity'
                  ? 'bg-[var(--navy)] text-[var(--pale)]'
                  : 'text-muted hover:text-primary'
              }`}
            >
              Wind Sensitivity
            </button>
          </div>
          <span className="text-[10px] text-muted">Copernicus DSM (incl. canopy)</span>
        </div>

        <Suspense fallback={<div className="skeleton h-44 w-full" />}>
          {chartTab === 'profile' ? (
            <TerrainProfilePanel path={result?.path ?? null} />
          ) : (
            <SensitivityPanel />
          )}
        </Suspense>
      </section>

      {/* Mobile draggable bottom sheet (peek, half, full) */}
      <motion.section
        aria-label="Mobile flight planner"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-[500] panel rounded-b-none flex flex-col transition-all duration-300 ${mobileHeightClass}`}
      >
        <div className="flex items-center justify-between px-4 py-2 border-b border-panel shrink-0">
          <button
            type="button"
            onClick={() =>
              setMobileSnap((s) => (s === 'peek' ? 'half' : s === 'half' ? 'full' : 'peek'))
            }
            className="mx-auto flex items-center gap-1.5 text-xs text-muted py-1"
            aria-label="Toggle planner sheet height"
          >
            <span className="w-8 h-1 rounded-full bg-white/30 inline-block mr-1" />
            {mobileSnap === 'full' ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
            <span>{mobileSnap === 'peek' ? 'Expand' : mobileSnap === 'half' ? 'Full' : 'Collapse'}</span>
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-4">
          <PlannerSidebar
            sites={sites}
            gliders={gliders}
            onRetry={() => setReloadToken((n) => n + 1)}
          />
          <div className="panel p-3">
            <h3 className="text-xs font-semibold text-muted mb-2">Terrain Profile</h3>
            <Suspense fallback={<div className="skeleton h-40 w-full" />}>
              <TerrainProfilePanel path={result?.path ?? null} />
            </Suspense>
          </div>
        </div>
      </motion.section>
    </div>
  )
}
