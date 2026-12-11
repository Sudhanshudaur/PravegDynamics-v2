import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, LogIn, UserPlus, AlertCircle } from 'lucide-react'
import { api } from '../../api/client'
import { useAuthStore } from '../../store/authStore'

interface AuthPageProps {
  mode: 'login' | 'register'
}

export function AuthPage({ mode }: AuthPageProps) {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()

  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isRegister = mode === 'register'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const res = isRegister
        ? await api.register({ email, fullName, password })
        : await api.login({ email, password })
      setAuth(res.token, res.user)
      navigate('/setup')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-dvh bg-canvas text-primary flex items-center justify-center p-6 relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          background:
            'radial-gradient(circle at 30% 20%, rgba(20,130,165,0.28), transparent 45%)',
        }}
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md panel p-8 space-y-6"
      >
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-primary transition-base"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to home
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-primary">
            {isRegister ? 'Create Pilot Account' : 'Sign In'}
          </h1>
          <p className="text-xs text-muted mt-1">
            {isRegister
              ? 'Register to enter your launch location, glider polar, and view 3D glide trajectories.'
              : 'Sign in to configure your flight parameters and inspect your 3D trajectory.'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl p-3 text-xs"
            style={{
              background: 'rgba(229,96,79,0.12)',
              border: '1px solid rgba(229,96,79,0.35)',
              color: 'var(--v-no)',
            }}
          >
            <AlertCircle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-muted mb-1">
                Pilot Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/20 border border-panel text-sm text-primary placeholder:text-dim"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-muted mb-1">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="pilot@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/20 border border-panel text-sm text-primary placeholder:text-dim"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-muted mb-1">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/20 border border-panel text-sm text-primary placeholder:text-dim"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-pill text-sm font-semibold transition-base"
            style={{ background: 'var(--cobalt)', color: '#0B1B26' }}
          >
            {isRegister ? <UserPlus size={16} /> : <LogIn size={16} />}
            <span>
              {submitting
                ? 'Please wait…'
                : isRegister
                  ? 'Create Account & Continue'
                  : 'Sign In & Continue'}
            </span>
          </button>
        </form>

        <div className="text-center text-xs text-muted pt-2 border-t border-panel">
          {isRegister ? (
            <>
              Already have an account?{' '}
              <Link to="/login" className="text-pale underline hover:text-primary">
                Sign in
              </Link>
            </>
          ) : (
            <>
              New pilot?{' '}
              <Link to="/register" className="text-pale underline hover:text-primary">
                Create an account
              </Link>
            </>
          )}
        </div>
      </motion.div>
    </div>
  )
}
