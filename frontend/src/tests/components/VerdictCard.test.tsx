import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { DisclaimerModal } from '../../features/onboarding/DisclaimerModal'
import { VerdictCard } from '../../features/verdict/VerdictCard'
import type { PredictResponse } from '../../api/types'

const baseResult: PredictResponse = {
  verdict: 'REACHABLE_WITH_MARGIN',
  reason: 'Reachable with margin.',
  ratio: 0.55,
  marginPct: 45,
  reachCircle: { centre: { lat: 32.05, lon: 76.92 }, radiusM: 7207 },
  glideRatio: 9.01,
  timeToGroundS: 900,
  wind: {
    speedMs: 2.5,
    toDegrees: 90,
    eastMs: 2.5,
    northMs: 0,
    source: 'stub',
    fetchedAt: new Date().toISOString(),
    stale: false,
  },
  clearance: { minM: 320, atDistanceM: 4000 },
  path: null,
  disclaimer:
    'Decision support only. Not a safety guarantee. Thermals, gusts and local conditions are not modelled. Pilot judgement and official weather briefings take priority.',
}

describe('DisclaimerModal', () => {
  it('renders mandatory disclaimer and calls onAccept when clicked', () => {
    const onAccept = vi.fn()
    render(
      <MemoryRouter>
        <DisclaimerModal onAccept={onAccept} />
      </MemoryRouter>
    )
    expect(screen.getByText(/Decision support only\./i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /I understand/i }))
    expect(onAccept).toHaveBeenCalledTimes(1)
  })
})

describe('VerdictCard states', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders REACHABLE_WITH_MARGIN state without forbidden words', () => {
    render(<VerdictCard status="success" result={baseResult} error={null} onRetry={vi.fn()} />)
    expect(screen.getByRole('status')).toHaveTextContent(/reachable with margin/i)
    expect(screen.getByText(/Decision support only\. Not a safety guarantee/i)).toBeInTheDocument()
  })

  it('renders REACHABLE_TIGHT state', () => {
    render(
      <VerdictCard
        status="success"
        result={{ ...baseResult, verdict: 'REACHABLE_TIGHT', ratio: 0.91, reason: 'Reachable, but little margin.' }}
        error={null}
        onRetry={vi.fn()}
      />
    )
    expect(screen.getByRole('status')).toHaveTextContent(/tight/i)
  })

  it('renders NOT_REACHABLE state', () => {
    render(
      <VerdictCard
        status="success"
        result={{ ...baseResult, verdict: 'NOT_REACHABLE', ratio: 1.25, reason: 'Terrain blocks the glide line.' }}
        error={null}
        onRetry={vi.fn()}
      />
    )
    expect(screen.getByRole('status')).toHaveTextContent(/not reachable/i)
  })

  it('renders error state with Retry button', () => {
    const onRetry = vi.fn()
    render(<VerdictCard status="error" result={null} error="Network timeout" onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Network timeout')
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
