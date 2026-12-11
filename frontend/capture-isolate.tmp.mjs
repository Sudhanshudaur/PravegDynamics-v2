import { chromium } from '@playwright/test'
import fs from 'node:fs'

const OUT_DIR = process.argv[2] || '.'
const BASE = 'http://localhost:5173'
const prediction = JSON.parse(fs.readFileSync(`${OUT_DIR}/prediction.json`, 'utf8'))

const MOCK_SITES = [
  {
    id: 1, name: 'Billing – Bir (Example)', launchLat: 32.0506, launchLon: 76.9219,
    launchAltM: 3370, landingLat: 31.9843, landingLon: 76.9611, landingAltM: 1370,
    country: 'India', region: 'Himachal Pradesh',
  },
]
const MOCK_GLIDERS = [
  { id: 1, name: 'EN-B Progression', category: 'EN_B', trimKmh: 36.0, sinkMs: 1.11 },
]

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, serviceWorkers: 'block' })
const page = await context.newPage()
page.on('pageerror', (e) => console.log('[page error]', e.message))

await page.route('**/api/v1/sites', (r) => r.fulfill({ json: MOCK_SITES }))
await page.route('**/api/v1/gliders', (r) => r.fulfill({ json: MOCK_GLIDERS }))
await page.route('**/api/v1/predict', (r) => r.fulfill({ json: prediction }))
await page.route('**/api/v1/auth/register', (r) =>
  r.fulfill({ status: 201, json: { token: 't', user: { id: 1, email: 'pilot@example.com', fullName: 'Aarav Pilot' } } })
)

await page.goto(BASE + '/')
await page.getByRole('button', { name: /I understand/i }).click()
await page.getByRole('link', { name: /Get Started — Register/i }).click()
await page.getByLabel(/Pilot Full Name/i).fill('Aarav Pilot')
await page.getByLabel(/Email Address/i).fill('pilot@example.com')
await page.getByLabel(/Password/i).fill('securePass123')
await page.getByRole('button', { name: /Create Account/i }).click()
await page.getByRole('button', { name: /Calculate Verdict & View 3D Trajectory/i }).click()
await page.getByLabel('3D glide trajectory map').waitFor({ state: 'visible' })
await page.waitForTimeout(10000)

const info = await page.evaluate(() => {
  const m = window.__pgMap
  if (!m) return { error: 'no map' }
  const layers = m.getStyle()?.layers?.map((l) => l.id) ?? []
  return {
    layers,
    center: m.getCenter().toArray(),
    zoom: m.getZoom(),
    pitch: m.getPitch(),
    bearing: m.getBearing(),
    canvas: [m.getCanvas().width, m.getCanvas().height],
    terrain: m.getTerrain()?.source ?? null,
  }
})
console.log('map info', JSON.stringify(info))

await page.evaluate(() => {
  const m = window.__pgMap
  for (const id of ['osm-tiles', 'terrain-hillshade']) {
    if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', 'none')
  }
  if (m.getLayer('background')) m.setPaintProperty('background', 'background-color', 'rgba(0,0,0,0)')
  try { m.setSky({}) } catch {}
  m.triggerRepaint()
})
await page.waitForTimeout(1500)

const mapEl = page.locator('.maplibregl-map').first()
await mapEl.screenshot({ path: `${OUT_DIR}/isolated.png` })

// Also full page with terrain hidden but overlays visible.
await page.screenshot({ path: `${OUT_DIR}/isolated-page.png` })

await browser.close()
console.log('done')
