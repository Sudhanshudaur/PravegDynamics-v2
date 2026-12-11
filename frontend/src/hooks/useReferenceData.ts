import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { GliderPreset, Site } from '../api/types'
import { usePlannerStore } from '../store/plannerStore'
import { cacheGliders, cacheSites, getCachedGliders, getCachedSites } from '../utils/offlineDb'

export function useReferenceData() {
  const [sites, setSites] = useState<Site[]>([])
  const [gliders, setGliders] = useState<GliderPreset[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const {
    selectedSite,
    setSelectedSite,
    selectedGlider,
    setSelectedGlider,
  } = usePlannerStore()

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const [fetchedSites, fetchedGliders] = await Promise.all([
          api.getSites(controller.signal),
          api.getGliders(controller.signal),
        ])
        if (!active) return
        setSites(fetchedSites)
        setGliders(fetchedGliders)
        await Promise.all([cacheSites(fetchedSites), cacheGliders(fetchedGliders)])

        if (!selectedSite && fetchedSites.length > 0) {
          const first = fetchedSites[0]
          setSelectedSite(first)
        }
        if (!selectedGlider && fetchedGliders.length > 0) {
          setSelectedGlider(fetchedGliders[0])
        }
      } catch (err) {
        if (!active || controller.signal.aborted) return
        const [cachedS, cachedG] = await Promise.all([getCachedSites(), getCachedGliders()])
        if (cachedS.length > 0 || cachedG.length > 0) {
          setSites(cachedS)
          setGliders(cachedG)
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load sites and gliders.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
      controller.abort()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return { sites, gliders, loading, error }
}
