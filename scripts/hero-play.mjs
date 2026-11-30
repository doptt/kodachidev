// Stills of the hero's two playable effects: the headline melting on scroll, and the figure's grains under the pointer.
import { chromium } from 'playwright'
// The installed Chrome in a real window: the automated one stalls for seconds at a time with this page
const browser = await chromium.launch({ channel: 'chrome', headless: false })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 200)) })
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
await page.screenshot({ path: 'screenshots/hero/p-gather.png' })
await page.waitForTimeout(4500)
await page.screenshot({ path: 'screenshots/hero/p-rest.png' })
// Sweep the pointer through the figure and take the still while it is still moving
const sweep = (async () => { for (let i = 0; i <= 60; i++) { await page.mouse.move(820 + i * 7, 330 + 140 * Math.sin(i / 9) + i * 3); await page.waitForTimeout(12) } })()
await page.waitForTimeout(650)
await page.screenshot({ path: 'screenshots/hero/p-push.png' })
await sweep
await page.mouse.move(200, 800)
await page.waitForTimeout(2500)
await page.screenshot({ path: 'screenshots/hero/p-back.png' })
for (const y of [150, 330, 520]) {
  for (let at = await page.evaluate(() => scrollY); at < y; at += 30) { await page.evaluate((v) => scrollTo(0, v), at); await page.waitForTimeout(16) }
  await page.evaluate((v) => scrollTo(0, v), y)
  await page.waitForTimeout(500)
  await page.screenshot({ path: `screenshots/hero/p-melt-${y}.png` })
}
await browser.close()
