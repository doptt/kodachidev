// Stirs the figure with the pointer, stops, and takes stills as the grains come home (installed Chrome, real window).
import { chromium } from 'playwright'
const browser = await chromium.launch({ channel: 'chrome', headless: false })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
const clip = { x: 640, y: 80, width: 800, height: 820 }
for (const at of [1.2, 2.4, 4]) { await page.waitForTimeout(at === 1.2 ? 1200 : at === 2.4 ? 1200 : 1600); await page.screenshot({ path: `screenshots/hero/g-open-${at}.png`, clip }) }
await page.waitForTimeout(3000)
for (let i = 0; i <= 70; i++) { await page.mouse.move(800 + i * 6.5, 300 + 150 * Math.sin(i / 8) + i * 2.5); await page.waitForTimeout(12) }
const t0 = Date.now()
await page.screenshot({ path: 'screenshots/hero/g-0.png', clip })
for (const at of [600, 1500, 2600, 4000]) { await page.waitForTimeout(Math.max(0, at - (Date.now() - t0))); await page.screenshot({ path: `screenshots/hero/g-${at}.png`, clip }) }
await browser.close()
