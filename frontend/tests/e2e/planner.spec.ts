import { test, expect } from '@playwright/test'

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
  { id: 2, name: 'EN-C Performance', category: 'EN_C', trimKmh: 37.0, sinkMs: 1.03 },
  { id: 3, name: 'CCC Competition', category: 'CCC', trimKmh: 37.0, sinkMs: 0.93 },
]

const MOCK_PREDICT = {
  verdict: 'REACHABLE_WITH_MARGIN',
  reason: 'Reachable with margin.',
  ratio: 0.62,
  marginPct: 38.0,
  reachCircle: { centre: { lat: 32.0506, lon: 76.9219 }, radiusM: 7207 },
  glideRatio: 9.01,
  timeToGroundS: 945,
  wind: {
    speedMs: 0,
    toDegrees: 0,
    eastMs: 0,
    northMs: 0,
    source: 'stub',
    fetchedAt: new Date().toISOString(),
    stale: false,
  },
  clearance: { minM: 280, atDistanceM: 4200 },
  path: [
    { lat: 32.0506, lon: 76.9219, heightM: 2420, groundM: 2400 },
    { lat: 31.9843, lon: 76.9611, heightM: 1520, groundM: 1370 },
  ],
  disclaimer:
    'Decision support only. Not a safety guarantee. Thermals, gusts and local conditions are not modelled. Pilot judgement and official weather briefings take priority.',
}

test.describe('PravegDynamics E2E full flow (Index -> Register -> Setup -> 3D Planner)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/v1/sites', (route) =>
      route.fulfill({ json: MOCK_SITES })
    )
    await page.route('**/api/v1/gliders', (route) =>
      route.fulfill({ json: MOCK_GLIDERS })
    )
    await page.route('**/api/v1/predict', (route) =>
      route.fulfill({ json: MOCK_PREDICT })
    )
    await page.route('**/api/v1/auth/register', (route) =>
      route.fulfill({
        status: 201,
        json: {
          token: 'mock-jwt-token',
          user: { id: 1, email: 'pilot@example.com', fullName: 'Aarav Pilot' },
        },
      })
    )
  })

  test('landing -> register -> flight setup -> 3D planner -> theme & offline', async ({ page, context }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')

    // 1. Disclaimer gate
    await expect(page.getByText(/Decision support only\./i)).toBeVisible()
    await page.getByRole('button', { name: /I understand/i }).click()

    // 2. Landing index page
    await expect(page.getByRole('heading', { name: /Plan your mountain glide/i })).toBeVisible()
    await page.getByRole('link', { name: /Get Started — Register/i }).click()

    // 3. Register page -> submits to /setup
    await expect(page.getByRole('heading', { name: /Create Pilot Account/i })).toBeVisible()
    await page.getByLabel(/Pilot Full Name/i).fill('Aarav Pilot')
    await page.getByLabel(/Email Address/i).fill('pilot@example.com')
    await page.getByLabel(/Password/i).fill('securePass123')
    await page.getByRole('button', { name: /Create Account/i }).click()

    // 4. Flight setup page -> submits to /planner
    await expect(page.getByRole('heading', { name: /Pilot Flight Setup/i })).toBeVisible()
    await page.getByRole('button', { name: /Calculate Verdict & View 3D Trajectory/i }).click()

    // 5. Planner 3D view + verdict
    await expect(page.getByRole('status').first()).toContainText(/reachable with margin/i)
    await expect(page.getByLabel('3D glide trajectory map')).toBeVisible()
    await page.screenshot({ path: '../docs/screenshots/desktop-dark.png' })

    // 6. Toggle dark -> light theme
    await page.getByRole('button', { name: /Switch to light theme/i }).click()
    await expect(page.locator('html')).toHaveClass(/light/)
    await page.screenshot({ path: '../docs/screenshots/desktop-light.png' })

    // 7. Offline mode shows cached banner
    await context.setOffline(true)
    await expect(page.getByText(/Showing cached forecast from/i)).toBeVisible()
  })
})
