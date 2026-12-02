// Stills of the sentence after the hero as the scroll brings it in: node scripts/statement-shots.mjs [width] [height]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const [, , w = '1440', h = '900'] = process.argv
mkdirSync('screenshots/statement', { recursive: true })
// The installed Chrome in a real window: the automated one stalls for seconds at a time with this page
const browser = await chromium.launch({ channel: 'chrome', headless: false })
const page = await browser.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 600 })
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 200)) })
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)))
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(4500)
const top = await page.evaluate(() => document.querySelector('[data-bg-scene="build"]').getBoundingClientRect().top + scrollY)
// In screens past the section's top reaching the top of the window
for (const at of [-0.6, -0.3, 0, 0.3, 0.6, 0.9, 1.15, 1.5]) {
  const target = Math.round(top + at * +h)
  for (let y = await page.evaluate(() => scrollY); y < target; y += 40) {
    await page.evaluate((v) => scrollTo(0, v), y)
    await page.waitForTimeout(16)
  }
  await page.evaluate((v) => scrollTo(0, v), target)
  await page.waitForTimeout(700)
  await page.screenshot({ path: `screenshots/statement/${w}-${String(at).replace('-', 'm')}.png` })
}
await browser.close()
