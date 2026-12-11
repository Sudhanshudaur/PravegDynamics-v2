import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type Theme = 'dark' | 'light'

interface UiState {
  theme: Theme
  toggleTheme: () => void
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  profilePanelOpen: boolean
  setProfilePanelOpen: (open: boolean) => void
  offlineSince: Date | null
  setOffline: (since: Date | null) => void
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: 'dark',
      toggleTheme: () =>
        set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      sidebarOpen: true,
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      profilePanelOpen: true,
      setProfilePanelOpen: (open) => set({ profilePanelOpen: open }),
      offlineSince: null,
      setOffline: (since) => set({ offlineSince: since }),
    }),
    {
      name: 'praveg:ui',
      partialize: (s) => ({ theme: s.theme }),
    }
  )
)
