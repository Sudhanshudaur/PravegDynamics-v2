import { create } from 'zustand'
import type { PredictResponse } from '../api/types'

type VerdictStatus = 'idle' | 'loading' | 'success' | 'error'

interface VerdictState {
  status: VerdictStatus
  result: PredictResponse | null
  error: string | null
  lastFetchedAt: Date | null

  setLoading: () => void
  setResult: (result: PredictResponse) => void
  setError: (msg: string) => void
  reset: () => void
}

export const useVerdictStore = create<VerdictState>()((set) => ({
  status: 'idle',
  result: null,
  error: null,
  lastFetchedAt: null,

  setLoading: () => set({ status: 'loading', error: null }),
  setResult: (result) =>
    set({ status: 'success', result, lastFetchedAt: new Date() }),
  setError: (msg) => set({ status: 'error', error: msg }),
  reset: () => set({ status: 'idle', result: null, error: null }),
}))
