// Picks a doodle up on the white page with the mouse and throws it; reports where it and its neighbours go.
//   node scripts/play-check.mjs
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('screenshots/tear', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: false })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 300)) })
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)))
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(4500)
const top = await page.evaluate(() => document.getElementById('about').getBoundingClientRect().top + scrollY)
for (let y = await page.evaluate(() => scrollY); y < top; y += 120) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(16) }
await page.evaluate((v) => scrollTo(0, v), top)
await page.waitForTimeout(2500)
await page.screenshot({ path: 'screenshots/tear/play-0-rest.png' })
const where = () => page.evaluate(() => [...document.querySelectorAll('.doodle[data-play]')].map((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] }))
const before = await where()
// The ringed planet: the playable piece nearest (425, 140)
const i = before.reduce((best, p, n) => (Math.hypot(p[0] - 425, p[1] - 140) < Math.hypot(before[best][0] - 425, before[best][1] - 140) ? n : best), 0)
const [sx, sy] = before[i]
await page.mouse.move(sx, sy)
await page.mouse.down()
for (let k = 1; k <= 12; k++) { await page.mouse.move(sx + k * 38, sy + k * 22); await page.waitForTimeout(16) }
// Let go while the hand is still moving: a pause first and there is no throw, only a putting down
await page.mouse.up()
await page.waitForTimeout(350)
const soon = await where()
await page.screenshot({ path: 'screenshots/tear/play-2-thrown.png' })
await page.waitForTimeout(9000)
const later = await where()
await page.screenshot({ path: 'screenshots/tear/play-3-settled.png' })
await page.waitForTimeout(1500)
const last = await where()
const moved = (a, b) => a.filter((p, n) => Math.hypot(p[0] - b[n][0], p[1] - b[n][1]) > 3).length
console.log('picked up at', [sx, sy], '| released near', [sx + 456, sy + 264])
console.log('0.35s after the throw it is at', soon[i], '| 9s after at', later[i])
console.log('pieces knocked out of place:', moved(before, later) - 1, 'of', before.length - 1)
console.log('still drifting after 9s (moved more than 3px in the next 1.5s, floating apart):', moved(later, last))
console.log('all inside the section:', later.every((p) => p[0] > -40 && p[0] < 1480))
await browser.close()
