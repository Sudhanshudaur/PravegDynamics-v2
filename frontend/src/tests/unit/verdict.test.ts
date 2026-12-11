import { describe, it, expect } from 'vitest'
import type { VerdictType } from '../../api/types'

// =====================================================================
// Unit tests: verdict badge colour mapping
// =====================================================================

/** Maps a verdict string to the corresponding CSS class suffix. */
function verdictToClass(verdict: VerdictType): string {
  switch (verdict) {
    case 'REACHABLE_WITH_MARGIN': return 'margin'
    case 'REACHABLE_TIGHT':       return 'tight'
    case 'NOT_REACHABLE':         return 'unreachable'
    default:
      // TypeScript exhaustiveness guard
      verdict satisfies never
      return 'info'
  }
}

/** Returns the human-readable label for a verdict. */
function verdictLabel(verdict: VerdictType): string {
  switch (verdict) {
    case 'REACHABLE_WITH_MARGIN': return 'reachable with margin'
    case 'REACHABLE_TIGHT':       return 'tight'
    case 'NOT_REACHABLE':         return 'not reachable'
    default:
      verdict satisfies never
      return 'unknown'
  }
}

describe('verdictToClass', () => {
  it('maps REACHABLE_WITH_MARGIN to margin', () => {
    expect(verdictToClass('REACHABLE_WITH_MARGIN')).toBe('margin')
  })

  it('maps REACHABLE_TIGHT to tight', () => {
    expect(verdictToClass('REACHABLE_TIGHT')).toBe('tight')
  })

  it('maps NOT_REACHABLE to unreachable', () => {
    expect(verdictToClass('NOT_REACHABLE')).toBe('unreachable')
  })
})

describe('verdictLabel', () => {
  it('label for REACHABLE_WITH_MARGIN does not contain "safe" or "guaranteed"', () => {
    const label = verdictLabel('REACHABLE_WITH_MARGIN')
    expect(label).not.toMatch(/safe/i)
    expect(label).not.toMatch(/guaranteed/i)
    expect(label).toMatch(/reachable with margin/i)
  })

  it('label for NOT_REACHABLE does not contain "safe" or "guaranteed"', () => {
    const label = verdictLabel('NOT_REACHABLE')
    expect(label).not.toMatch(/safe/i)
    expect(label).not.toMatch(/guaranteed/i)
  })
})

// =====================================================================
// Unit tests: glider polar validation
// =====================================================================

interface PolarInput { trimKmh: number; sinkMs: number }

function validatePolar(p: PolarInput): string | null {
  if (p.trimKmh <= 0) return 'Trim airspeed must be positive'
  if (p.sinkMs <= 0) return 'Sink rate must be positive'
  if (p.trimKmh > 200) return 'Trim airspeed seems unrealistically high (> 200 km/h)'
  if (p.sinkMs > 10) return 'Sink rate seems unrealistically high (> 10 m/s)'
  return null
}

describe('validatePolar', () => {
  it('accepts a valid EN-B polar', () => {
    expect(validatePolar({ trimKmh: 36, sinkMs: 1.11 })).toBeNull()
  })

  it('rejects negative trim speed', () => {
    expect(validatePolar({ trimKmh: -5, sinkMs: 1.11 })).toMatch(/positive/)
  })

  it('rejects zero sink rate', () => {
    expect(validatePolar({ trimKmh: 36, sinkMs: 0 })).toMatch(/positive/)
  })

  it('rejects negative sink rate', () => {
    expect(validatePolar({ trimKmh: 36, sinkMs: -1 })).toMatch(/positive/)
  })

  it('rejects absurd trim speed', () => {
    expect(validatePolar({ trimKmh: 999, sinkMs: 1.11 })).toMatch(/unrealistically/)
  })
})

// =====================================================================
// Unit tests: unit conversions
// =====================================================================

const kmhToMs = (kmh: number) => kmh / 3.6
const msToKmh = (ms: number) => ms * 3.6
const roundTo = (n: number, dp: number) =>
  Math.round(n * 10 ** dp) / 10 ** dp

describe('unit conversions', () => {
  it('36 km/h = 10 m/s', () => {
    expect(roundTo(kmhToMs(36), 4)).toBe(10)
  })

  it('10 m/s = 36 km/h', () => {
    expect(roundTo(msToKmh(10), 4)).toBe(36)
  })

  it('37 km/h ≈ 10.278 m/s (EN-C trim)', () => {
    expect(roundTo(kmhToMs(37), 2)).toBe(10.28)
  })
})
