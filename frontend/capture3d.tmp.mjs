import { chromium } from '@playwright/test'
import fs from 'node:fs'

const OUT_DIR = process.argv[2] || '.'
const BASE = 'http://localhost:5173'

const MOCK_SITES = [
  {
    id: 1,
    name: 'Billing – Bir (Example)',
    launchLat: 32.0506,
    launchLon: 76.9219,
    launchAltM: 2420,
    landingLat: 31.9843,
    landingLon: 76.9611,
    landingAltM: 1370,
    country: 'India',
    region: 'Himachal Pradesh',
  },
]
const MOCK_GLIDERS = [
  { id: 1, name: 'EN-B Progression', category: 'EN_B', trimKmh: 36.0, sinkMs: 1.11 },
]

async function fetchRealPrediction() {
  const res = await fetch('http://127.0.0.1:8080/api/v1/predict', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      launch: { lat: 32.0506, lon: 76.9219, altitudeM: 3370 },
      landing: { lat: 31.9843, lon: 76.9611 },
      glider: { trimKmh: 36.0, sinkMs: 1.11 },
      includePath: true,
    }),
  })
  if (!res.ok) throw new Error(`predict failed ${res.status}: ${await res.text()}`)
  return res.json()
}

const prediction = await fetchRealPrediction()
fs.writeFileSync(`${OUT_DIR}/prediction.json`, JSON.stringify(prediction, null, 2))
console.log(
  `path points=${prediction.path?.length} verdict=${prediction.verdict} last=${JSON.stringify(
    prediction.path?.at(-1)
  )}`
)

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1600, height: 1000 },
  serviceWorkers: 'block',
})
const page = await context.newPage()
page.on('console', (m) => {
  if (m.type() === 'error') console.log('[console error]', m.text())
})
page.on('pageerror', (e) => console.log('[page error]', e.message))

await page.route('**/api/v1/sites', (r) => r.fulfill({ json: MOCK_SITES }))
await page.route('**/api/v1/gliders', (r) => r.fulfill({ json: MOCK_GLIDERS }))
await page.route('**/api/v1/predict', (r) => r.fulfill({ json: prediction }))
await page.route('**/api/v1/auth/register', (r) =>
  r.fulfill({
    status: 201,
    json: {
      token: 'mock-jwt-token',
      user: { id: 1, email: 'pilot@example.com', fullName: 'Aarav Pilot' },
    },
  })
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
await page.waitForTimeout(12000)
await page.screenshot({ path: `${OUT_DIR}/planner-3d.png` })

// Fly the glider for a mid-flight frame.
const fly = page.getByRole('button', { name: /Play 3D glide animation/i })
if (await fly.count()) {
  await fly.click()
  await page.waitForTimeout(6000)
  await page.screenshot({ path: `${OUT_DIR}/planner-3d-flying.png` })
}

// Light theme too.
await page.getByRole('button', { name: /Switch to light theme/i }).click()
await page.waitForTimeout(2500)
await page.screenshot({ path: `${OUT_DIR}/planner-3d-light.png` })

await browser.close()
console.log('done')
