import { useEffect, useState } from 'react'
import { Routes, Route } from 'react-router-dom'
import { DisclaimerModal } from './features/onboarding/DisclaimerModal'
import { LandingPage } from './features/landing/LandingPage'
import { AuthPage } from './features/auth/AuthPage'
import { FlightSetupPage } from './features/setup/FlightSetupPage'
import { PlannerPage } from './features/planner/PlannerPage'
import { PrivacyPage } from './features/privacy/PrivacyPage'
import { useUiStore } from './store/uiStore'

/**
 * Root application component.
 *
 * Disclaimer gate: the disclaimer modal is shown on first launch and must be
 * accepted before the user can access any other screen.
 */
export default function App() {
  const { theme } = useUiStore()
  const [disclaimerAccepted, setDisclaimerAccepted] = useState<boolean>(
    () => localStorage.getItem('praveg:disclaimer:accepted') === 'true'
  )

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.classList.toggle('light', theme === 'light')
  }, [theme])

  const handleAcceptDisclaimer = () => {
    localStorage.setItem('praveg:disclaimer:accepted', 'true')
    setDisclaimerAccepted(true)
  }

  return (
    <>
      {!disclaimerAccepted && (
        <DisclaimerModal onAccept={handleAcceptDisclaimer} />
      )}

      {disclaimerAccepted && (
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/setup" element={<FlightSetupPage />} />
          <Route path="/planner" element={<PlannerPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
        </Routes>
      )}
    </>
  )
}
