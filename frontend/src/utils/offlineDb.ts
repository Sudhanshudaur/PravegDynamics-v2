import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { GliderPreset, PredictResponse, Site } from '../api/types'

interface CachedPrediction {
  key: string
  timestamp: number
  response: PredictResponse
}

interface PravegDB extends DBSchema {
  sites: {
    key: number
    value: Site
  }
  gliders: {
    key: number
    value: GliderPreset
  }
  predictions: {
    key: string
    value: CachedPrediction
    indexes: { 'by-timestamp': number }
  }
}

const DB_NAME = 'praveg-offline-db'
const DB_VERSION = 1
const MAX_PREDICTIONS = 20

let dbPromise: Promise<IDBPDatabase<PravegDB>> | null = null

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<PravegDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('sites')) {
          db.createObjectStore('sites', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('gliders')) {
          db.createObjectStore('gliders', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('predictions')) {
          const store = db.createObjectStore('predictions', { keyPath: 'key' })
          store.createIndex('by-timestamp', 'timestamp')
        }
      },
    })
  }
  return dbPromise
}

export async function cacheSites(sites: Site[]): Promise<void> {
  try {
    const db = await getDb()
    const tx = db.transaction('sites', 'readwrite')
    await tx.store.clear()
    for (const s of sites) await tx.store.put(s)
    await tx.done
  } catch {
    // IndexedDB may be unavailable in private browsing or test jsdom
  }
}

export async function getCachedSites(): Promise<Site[]> {
  try {
    const db = await getDb()
    return await db.getAll('sites')
  } catch {
    return []
  }
}

export async function cacheGliders(gliders: GliderPreset[]): Promise<void> {
  try {
    const db = await getDb()
    const tx = db.transaction('gliders', 'readwrite')
    await tx.store.clear()
    for (const g of gliders) await tx.store.put(g)
    await tx.done
  } catch {
    // Ignore storage errors
  }
}

export async function getCachedGliders(): Promise<GliderPreset[]> {
  try {
    const db = await getDb()
    return await db.getAll('gliders')
  } catch {
    return []
  }
}

export async function cachePrediction(key: string, response: PredictResponse): Promise<void> {
  try {
    const db = await getDb()
    await db.put('predictions', { key, timestamp: Date.now(), response })
    // Trim to last MAX_PREDICTIONS entries
    const all = await db.getAllFromIndex('predictions', 'by-timestamp')
    if (all.length > MAX_PREDICTIONS) {
      const excess = all.slice(0, all.length - MAX_PREDICTIONS)
      const tx = db.transaction('predictions', 'readwrite')
      for (const item of excess) await tx.store.delete(item.key)
      await tx.done
    }
  } catch {
    // Ignore storage errors
  }
}

export async function getCachedPrediction(key: string): Promise<CachedPrediction | undefined> {
  try {
    const db = await getDb()
    const exact = await db.get('predictions', key)
    if (exact) return exact
    const all = await db.getAllFromIndex('predictions', 'by-timestamp')
    return all.length > 0 ? all[all.length - 1] : undefined
  } catch {
    return undefined
  }
}
