import { chromium } from '@playwright/test'
import fs from 'node:fs'

const OUT_DIR = process.argv[2] || '.'
const BASE = 'http://localhost:5174'
const prediction = JSON.parse(fs.readFileSync(`${OUT_DIR}/prediction.json`, 'utf8'))
const MOCK_SITES = [{
  id: 1, name: 'Billing – Bir (Example)', launchLat: 32.0506, launchLon: 76.9219,
  launchAltM: 3370, landingLat: 31.9843, landingLon: 76.9611, landingAltM: 1370,
  country: 'India', region: 'Himachal Pradesh',
}]
const MOCK_GLIDERS = [{ id: 1, name: 'EN-B Progression', category: 'EN_B', trimKmh: 36.0, sinkMs: 1.11 }]

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, serviceWorkers: 'block' })
const page = await context.newPage()
await page.addInitScript(() => window.localStorage.setItem('pg-debug-3d', '1'))
page.on('console', (m) => {
  if (['error'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 240))
})
page.on('pageerror', (e) => console.log('[page error]', e.message))

await page.route('**/api/v1/sites', (r) => r.fulfill({ json: MOCK_SITES }))
await page.route('**/api/v1/gliders', (r) => r.fulfill({ json: MOCK_GLIDERS }))
await page.route('**/api/v1/predict', (r) => r.fulfill({ json: prediction }))
await page.route('**/api/v1/auth/register', (r) =>
  r.fulfill({ status: 201, json: { token: 't', user: { id: 1, email: 'pilot@example.com', fullName: 'Aarav Pilot' } } })
)

await page.goto(BASE + '/?debug3d=1')
await page.getByRole('button', { name: /I understand/i }).click()
await page.getByRole('link', { name: /Get Started — Register/i }).click()
await page.getByLabel(/Pilot Full Name/i).fill('Aarav Pilot')
await page.getByLabel(/Email Address/i).fill('pilot@example.com')
await page.getByLabel(/Password/i).fill('securePass123')
await page.getByRole('button', { name: /Create Account/i }).click()
await page.getByRole('button', { name: /Calculate Verdict & View 3D Trajectory/i }).click()
await page.getByLabel('3D glide trajectory map').waitFor({ state: 'visible' })
await page.waitForTimeout(16000)

const info = await page.evaluate(() => {
  const m = window.__pgMap
  const s = window.__pgScreen
  const xs = s ? s.map((p) => p[0]) : []
  const ys = s ? s.map((p) => p[1]) : []
  return {
    camera: { center: m.getCenter().toArray(), zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing() },
    layers: m.getStyle().layers.map((l) => l.id + ':' + l.type),
    custom: !!m.getLayer('glide-3d-trajectory'),
    terrain: m.getTerrain(),
    demLoaded: m.isSourceLoaded('terrarium'),
    heights: {
      launch: m.queryTerrainElevation([76.9219, 32.0506], { exaggerated: true }),
      landing: m.queryTerrainElevation([76.9611, 31.9843], { exaggerated: true }),
      mid: m.queryTerrainElevation([76.9415, 32.01745], { exaggerated: true }),
    },
    screen: s ? { n: s.length, x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys)], first: s[0], last: s[s.length - 1] } : null,
    debug: window.__pgDebug,
  }
})
console.log(JSON.stringify(info, null, 2))

await page.evaluate(() => {
  const m = window.__pgMap
  for (const id of ['osm-tiles', 'terrain-hillshade']) {
    if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', 'none')
  }
  try { m.setSky({}) } catch {}
  m.triggerRepaint()
})
await page.addStyleTag({
  content: `header, aside[aria-label="Glide planner controls"], section[aria-label="Terrain profile and wind sensitivity"], section[aria-label="Mobile flight planner"], .absolute.top-20.right-16 { display: none !important; }`,
})
await page.waitForTimeout(1500)
await page.locator('.maplibregl-map').first().screenshot({ path: `${OUT_DIR}/prod-isolated.png` })

await browser.close()
console.log('done')
