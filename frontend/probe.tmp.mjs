import { chromium } from '@playwright/test'
import fs from 'node:fs'

const OUT_DIR = process.argv[2] || '.'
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
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text().slice(0, 300))
})
page.on('pageerror', (e) => console.log('[page error]', e.message))
page.on('requestfailed', (r) => {
  if (/elevation-tiles|openstreetmap/.test(r.url())) console.log('[req failed]', r.url(), r.failure()?.errorText)
})
page.on('response', (r) => {
  if (/elevation-tiles-prod/.test(r.url())) console.log('[dem]', r.status(), r.url().slice(0, 90))
})
await page.route('**/api/v1/sites', (r) => r.fulfill({ json: MOCK_SITES }))
await page.route('**/api/v1/gliders', (r) => r.fulfill({ json: MOCK_GLIDERS }))
await page.route('**/api/v1/predict', (r) => r.fulfill({ json: prediction }))
await page.route('**/api/v1/auth/register', (r) => r.fulfill({ status: 201, json: { token: 't', user: { id: 1 } } }))
await page.goto('http://localhost:5173/')
await page.getByRole('button', { name: /I understand/i }).click()
await page.getByRole('link', { name: /Get Started — Register/i }).click()
await page.getByLabel(/Pilot Full Name/i).fill('Aarav Pilot')
await page.getByLabel(/Email Address/i).fill('pilot@example.com')
await page.getByLabel(/Password/i).fill('securePass123')
await page.getByRole('button', { name: /Create Account/i }).click()
await page.getByRole('button', { name: /Calculate Verdict & View 3D Trajectory/i }).click()
await page.getByLabel('3D glide trajectory map').waitFor({ state: 'visible' })
await page.waitForTimeout(12000)

const res = await page.evaluate(() => {
  const m = window.__pgMap
  const bounds = [[76.9219, 32.0506], [76.9611, 31.9843]]
  const out = {}
  for (const [name, opts] of Object.entries({
    none: {},
    pad: { padding: { left: 400, right: 480, top: 122, bottom: 260 } },
    padHalf: { padding: { left: 200, right: 240, top: 61, bottom: 130 } },
    padMax: { padding: { left: 400, right: 480, top: 122, bottom: 260 }, maxZoom: 14 },
  })) {
    try { out[name] = m.cameraForBounds(bounds, opts) } catch (e) { out[name] = String(e) }
  }
  out.current = { center: m.getCenter().toArray(), zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing() }
  out.customLayer = !!m.getLayer('glide-3d-trajectory')
  out.terrainElevation = {
    launch: m.queryTerrainElevation([76.9219, 32.0506], { exaggerated: true }),
    landing: m.queryTerrainElevation([76.9611, 31.9843], { exaggerated: true }),
    mid: m.queryTerrainElevation([76.9415, 32.01745], { exaggerated: true }),
    center: m.queryTerrainElevation(m.getCenter(), { exaggerated: true }),
  }
  out.terrainInfo = {
    terrain: m.getTerrain(),
    demLoaded: m.isSourceLoaded('terrarium'),
    demSource: !!m.getSource('terrarium'),
    allTilesLoaded: m.areTilesLoaded(),
    canvasCtxLost: m.getCanvas().getContext('webgl2')?.isContextLost?.() ?? null,
  }
  out.canvasRect = m.getCanvas().getBoundingClientRect().toJSON()
  out.container = [m.getContainer().clientWidth, m.getContainer().clientHeight]
  // ground projection of endpoints (no altitude)
  out.proj = {
    launch: m.project([76.9219, 32.0506]),
    landing: m.project([76.9611, 31.9843]),
    mid: m.project([76.9415, 32.01745]),
  }
  const s = window.__pgScreen
  if (s && s.length) {
    const xs = s.map((p) => p[0])
    const ys = s.map((p) => p[1])
    out.screen = {
      n: s.length,
      x: [Math.min(...xs), Math.max(...xs)],
      y: [Math.min(...ys), Math.max(...ys)],
      launch: s[0],
      landing: s[s.length - 1],
      mid: s[Math.floor(s.length / 2)],
      sample: s.filter((_, i) => i % Math.ceil(s.length / 12) === 0),
    }
  }
  return out
})
console.log(JSON.stringify(res, null, 2))
await browser.close()
