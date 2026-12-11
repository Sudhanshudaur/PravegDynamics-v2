import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Compass,
  Mountain,
  Box,
  ArrowRight,
  LogIn,
  UserPlus,
  Sun,
  Moon,
  AlertTriangle,
  Wind,
} from 'lucide-react'
import { useUiStore } from '../../store/uiStore'
import { useAuthStore } from '../../store/authStore'

const MANDATORY_DISCLAIMER =
  'Decision support only. Not a safety guarantee. Thermals, gusts and local conditions are not modelled. Pilot judgement and official weather briefings take priority.'

export function LandingPage() {
  const { theme, toggleTheme } = useUiStore()
  const { user } = useAuthStore()

  return (
    <div className="relative min-h-dvh bg-canvas text-primary overflow-hidden flex flex-col">
      {/* Atmospheric background glow & topographic SVG */}
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(20,130,165,0.28), transparent 45%), radial-gradient(circle at 80% 70%, rgba(47,179,138,0.18), transparent 50%)',
        }}
        aria-hidden="true"
      />
      <svg
        className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-72 opacity-20"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          fill="none"
          stroke="#1482A5"
          strokeWidth="1.5"
          d="M0,256L120,213.3C240,171,480,85,720,101.3C960,117,1200,235,1320,277.3L1440,320"
        />
        <path
          fill="none"
          stroke="#2FB38A"
          strokeWidth="1.5"
          strokeDasharray="6 6"
          d="M0,192L160,176C320,160,640,128,960,165.3C1280,203,1360,245,1440,266"
        />
      </svg>

      {/* Top navigation */}
      <header className="relative z-10 max-w-6xl w-full mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-sm shadow-panel"
            style={{ background: 'var(--navy)', color: 'var(--pale)' }}
          >
            PD
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-primary block leading-none">
              PravegDynamics
            </span>
            <span className="text-[11px] text-muted">Paragliding Glide Decision Support</span>
          </div>
        </div>

        <nav className="flex items-center gap-2.5" aria-label="Main navigation">
          {user ? (
            <Link
              to="/setup"
              className="px-4 py-2 rounded-pill text-xs font-semibold flex items-center gap-1.5 transition-base"
              style={{ background: 'var(--navy)', color: 'var(--pale)' }}
            >
              <span>Flight Setup ({user.fullName.split(' ')[0]})</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="panel px-4 py-2 rounded-pill text-xs font-medium text-primary hover:border-[var(--border-hover)] flex items-center gap-1.5 transition-base"
              >
                <LogIn size={14} aria-hidden="true" />
                <span>Sign In</span>
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 rounded-pill text-xs font-semibold flex items-center gap-1.5 transition-base"
                style={{ background: 'var(--navy)', color: 'var(--pale)' }}
              >
                <UserPlus size={14} aria-hidden="true" />
                <span>Register</span>
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            className="panel p-2 rounded-full text-primary hover:border-[var(--border-hover)] transition-base"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </nav>
      </header>

      {/* Hero section */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-6 py-10 md:py-16 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill panel text-xs text-pale">
              <Wind size={14} style={{ color: 'var(--cobalt)' }} aria-hidden="true" />
              <span>Wind-drifted reach • Terrain clearance • 3D trajectory</span>
            </div>

            <h1 className="text-4xl md:text-5xl font-bold tracking-tight leading-[1.1] text-primary">
              Plan your mountain glide with{' '}
              <span style={{ color: 'var(--cobalt)' }}>3D terrain clarity.</span>
            </h1>

            <p className="text-base text-muted leading-relaxed max-w-xl">
              Enter your launch and landing coordinates, select your glider polar, and inspect
              whether the landing field sits inside your wind-drifted envelope — complete with
              ridge clearance checks and an interactive 3D glide trajectory on the map.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={user ? '/setup' : '/register'}
                className="px-6 py-3.5 rounded-pill text-sm font-semibold flex items-center gap-2 shadow-panel transition-base"
                style={{ background: 'var(--cobalt)', color: '#0B1B26' }}
              >
                <span>{user ? 'Open Flight Setup' : 'Get Started — Register'}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                to="/planner"
                className="panel px-6 py-3.5 rounded-pill text-sm font-medium text-primary hover:border-[var(--border-hover)] transition-base"
              >
                Open 3D Map Planner
              </Link>
            </div>
          </motion.div>

          {/* Right column: 3 instrument preview cards */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 space-y-4"
          >
            <div className="panel p-5 flex items-start gap-4">
              <div className="p-2.5 rounded-xl bg-[var(--v-margin)]/15 text-[var(--v-margin)]">
                <Compass size={20} aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-primary">
                  Step A — Wind-Drifted Reach Circle
                </h2>
                <p className="text-xs text-muted mt-1 leading-relaxed">
                  Applies a 0.8 planning margin to your still-air glide envelope shifted by wind
                  at altitude, classifying flights as reachable with margin, tight, or not reachable.
                </p>
              </div>
            </div>

            <div className="panel p-5 flex items-start gap-4">
              <div className="p-2.5 rounded-xl bg-[var(--v-tight)]/15 text-[var(--v-tight)]">
                <Mountain size={20} aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-primary">
                  Step B — Straight-Line Terrain Clearance
                </h2>
                <p className="text-xs text-muted mt-1 leading-relaxed">
                  Samples 100 points against pre-cropped Copernicus DEM tiles to verify at least
                  50 m vertical clearance over ridges between launch and landing.
                </p>
              </div>
            </div>

            <div className="panel p-5 flex items-start gap-4">
              <div className="p-2.5 rounded-xl bg-[var(--cobalt)]/20 text-[var(--cobalt)]">
                <Box size={20} aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-primary">
                  3D Glide Trajectory on Map
                </h2>
                <p className="text-xs text-muted mt-1 leading-relaxed">
                  Inspect your simulated 3D flight path floating above 3D terrain relief, orbit
                  around ridges, and replay the glide in real time.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Mandatory disclaimer footer */}
      <footer className="relative z-10 max-w-6xl w-full mx-auto px-6 pb-6">
        <div
          className="panel px-4 py-3 flex items-start gap-2.5 text-xs"
          style={{ borderColor: 'rgba(224,165,38,0.3)', color: 'var(--v-tight)' }}
        >
          <AlertTriangle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            {MANDATORY_DISCLAIMER}{' '}
            <Link to="/privacy" className="underline text-muted hover:text-primary ml-1">
              Privacy Notice
            </Link>
          </p>
        </div>
      </footer>
    </div>
  )
}
