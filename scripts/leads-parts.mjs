// Stills of one scroll position with parts of the hero's canvas switched off, to tell which part draws what.
// node scripts/leads-parts.mjs <outprefix> [scrollY]      (the dev server only: it uses window.__heroDraw)
import { chromium } from 'playwright'
const [, , out, stop = '0'] = process.argv
const browser = await chromium.launch({ channel: 'chrome', headless: false })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(5000)
for (let y = 0; y < +stop; y += 60) { await page.evaluate((to) => window.scrollTo(0, to), y); await page.waitForTimeout(16) }
await page.evaluate((to) => window.scrollTo(0, to), +stop)
await page.waitForTimeout(2500)
await page.screenshot({ path: `${out}-all.png` })
for (const off of ['figure', 'strands', 'crowd']) {
  await page.evaluate((k) => { window.__heroDraw[k] = false }, off)
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${out}-no-${off}.png` })
  await page.evaluate((k) => { window.__heroDraw[k] = true }, off)
}
await browser.close()
