// Stills of the tear in space, the white section it opens on, and the way back to black.
//   node scripts/tear-shots.mjs [width] [height] [s,s,s...] [prefix]
// `s` is screens scrolled past the point where the tear's stage pins (see src/tear/timeline.ts): negative while it
// is still coming up, 0 as it pins, 3 as it clears onto the white page's sky; 3.95 is the words. Stills land in screenshots/tear/.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const [, , w = '1440', h = '900', list = '-0.15,0.3,1,1.9,2.4,2.7,2.85,3.02,3.45,3.95,4.75,5.05,5.6', prefix = ''] = process.argv
mkdirSync('screenshots/tear', { recursive: true })
// The installed Chrome in a real window: the automated one stalls for seconds at a time with this page
const browser = await chromium.launch({ channel: 'chrome', headless: false })
const page = await browser.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 600 })
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 400)) })
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 400)))
await page.goto(process.env.URL ?? 'http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(4500)
const top = await page.evaluate(() => document.querySelector('[data-tear]').getBoundingClientRect().top + scrollY)
const vh = await page.evaluate(() => document.querySelector('[data-tear-stage]').clientHeight)
for (const s of list.split(',').map(Number)) {
  const target = Math.round(top + s * vh)
  // By steps, as a wheel would, so everything that follows the scroll follows it
  for (let i = 0; i < 600; i++) {
    const y = await page.evaluate(() => scrollY)
    const d = target - y
    if (Math.abs(d) < 2) break
    await page.evaluate((to) => scrollTo(0, to), y + Math.sign(d) * Math.min(Math.abs(d), 70))
    await page.waitForTimeout(16)
  }
  await page.waitForTimeout(700)
  const name = `screenshots/tear/${prefix}${w}-${s < 0 ? 'm' : ''}${Math.abs(s).toFixed(2)}.png`
  await page.screenshot({ path: name })
  console.log(name)
}
await browser.close()
