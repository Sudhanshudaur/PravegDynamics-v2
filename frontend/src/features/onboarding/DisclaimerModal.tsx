import { motion, AnimatePresence } from 'framer-motion'
import { AlertTriangle, ChevronRight } from 'lucide-react'

interface Props {
  onAccept: () => void
}

/**
 * First-launch disclaimer modal.
 *
 * Required by product rule: "First launch shows a one-time acknowledgement
 * screen the user must accept."
 *
 * The disclaimer text is mandated by the product spec and must not be changed
 * without a product review.
 */
export function DisclaimerModal({ onAccept }: Props) {
  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        {/* Animated gradient background */}
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(135deg, #0B1B26 0%, #0d2b40 50%, #0B1B26 100%)',
            backgroundSize: '400% 400%',
            animation: 'gradient-shift 8s ease infinite',
          }}
          aria-hidden="true"
        />

        {/* Modal card */}
        <motion.div
          className="relative z-10 max-w-lg w-full panel p-8"
          role="dialog"
          aria-modal="true"
          aria-labelledby="disclaimer-title"
          aria-describedby="disclaimer-body"
          initial={{ scale: 0.92, opacity: 0, y: 24 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* Logo / wordmark area */}
          <div className="flex items-center gap-3 mb-6">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'var(--navy)' }}
            >
              <span className="text-pale font-bold text-sm font-mono">PD</span>
            </div>
            <div>
              <h1 className="text-lg font-bold text-primary leading-none">PravegDynamics</h1>
              <p className="text-xs text-muted mt-0.5">Paragliding Decision Support</p>
            </div>
          </div>

          {/* Warning strip */}
          <div
            className="flex gap-3 items-start rounded-xl p-4 mb-6"
            style={{
              background: 'rgba(224,165,38,0.1)',
              border: '1px solid rgba(224,165,38,0.3)',
            }}
          >
            <AlertTriangle
              className="shrink-0 mt-0.5"
              size={18}
              style={{ color: 'var(--v-tight)' }}
              aria-hidden="true"
            />
            <p
              id="disclaimer-body"
              className="text-sm leading-relaxed"
              style={{ color: 'var(--v-tight)' }}
            >
              <strong>Decision support only.</strong> Not a safety guarantee. Thermals,
              gusts and local conditions are not modelled. Pilot judgement and official
              weather briefings take priority.
            </p>
          </div>

          {/* Body */}
          <div className="space-y-3 text-sm text-muted leading-relaxed mb-8">
            <p>
              PravegDynamics calculates whether a glide from a mountain launch can reach
              a landing field, based on your glider's polar curve, wind forecast data,
              and terrain elevation.
            </p>
            <p>
              This tool uses simplified physics models. It does{' '}
              <strong className="text-primary">not</strong> account for thermals, sink
              bands, rotor turbulence, changing wind with altitude, or any other dynamic
              atmospheric condition.
            </p>
            <p>
              Always obtain an official weather briefing and exercise your pilot
              judgement. <strong className="text-primary">Never fly beyond your skill or
              your glider's rating.</strong>
            </p>
          </div>

          {/* Accept button */}
          <button
            id="disclaimer-title"
            onClick={onAccept}
            className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-pill font-semibold text-sm transition-base focus-visible:ring-2"
            style={{
              background: 'var(--navy)',
              color: 'var(--pale)',
            }}
            aria-label="I understand and accept the disclaimer — enter PravegDynamics"
          >
            I understand — enter the app
            <ChevronRight size={16} aria-hidden="true" />
          </button>

          {/* Privacy link */}
          <p className="text-center text-xs text-dim mt-4">
            By continuing you agree to our{' '}
            <a
              href="/privacy"
              className="underline hover:text-muted transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              privacy notice
            </a>
            .
          </p>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
