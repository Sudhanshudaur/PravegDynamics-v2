import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

/**
 * Privacy notice page — aligned with India's Digital Personal Data Protection Act, 2023.
 */
export function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-canvas p-6 md:p-12">
      <div className="max-w-2xl mx-auto panel p-8 space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-primary transition-base"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to planner
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-primary">Privacy Notice</h1>
          <p className="text-xs text-muted mt-1">
            Aligned with India&apos;s Digital Personal Data Protection Act, 2023 (DPDPA)
          </p>
        </div>

        <section className="space-y-2 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-primary">1. Purpose Limitation &amp; Data Minimisation</h2>
          <p>
            PravegDynamics processes only the coordinates and glider parameters you enter to compute
            a glide-reach estimate. Precise user coordinates are never written to server INFO logs.
          </p>
        </section>

        <section className="space-y-2 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-primary">2. Opt-In Location Tracking &amp; Anonymisation</h2>
          <p>
            In Phase 2, GPS track sharing for wind estimation is strictly opt-in. Tracks are
            anonymised before being aggregated into local wind estimates (no user identifier is
            retained in the aggregate), and raw track points are deleted after 30 days.
          </p>
        </section>

        <section className="space-y-2 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-primary">3. Local Storage &amp; Offline Cache</h2>
          <p>
            Your disclaimer acknowledgement, theme preference, selected glider, and the last 20
            predictions are stored locally in your browser (localStorage and IndexedDB) so the
            planner remains usable offline.
          </p>
        </section>

        <section className="space-y-2 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-primary">4. Your Rights (Consent, Export &amp; Deletion)</h2>
          <p>
            You may withdraw consent, export your saved flight plans, or request deletion of your
            account and tracks at any time.
          </p>
        </section>
      </div>
    </div>
  )
}
