// Scrolls to "about me", draws a few strokes over the big letters with the mouse, and takes a still.
//   node scripts/about-mouse.mjs <url> <out.png>
import { chromium } from 'playwright'
const [, , url, out] = process.argv
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(3500)
const y = await page.evaluate(() => { const r = document.querySelector('#about-title .bigtext').getBoundingClientRect(); return r.top + scrollY - innerHeight * 0.3 })
for (let at = 0; at < y; at += 100) { await page.evaluate((to) => scrollTo(0, to), at); await page.waitForTimeout(16) }
await page.evaluate((to) => scrollTo(0, to), y)
await page.waitForTimeout(2500)
const b = await page.evaluate(() => { const r = document.querySelector('#about-title .bigtext').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } })
// The stroke heals in half a second, so the still is taken while the mouse is still moving
const stroke = (async () => {
  for (let i = 0; i <= 160; i++) {
    const k = i / 160
    await page.mouse.move(b.x + 60 + k * b.w * 0.6, b.y + b.h * (0.55 + 0.25 * Math.sin(k * 14)))
    await page.waitForTimeout(10)
  }
})()
await page.waitForTimeout(900)
await page.screenshot({ path: out })
console.log('ink on:', await page.evaluate(() => document.querySelector('.bigtext-ink')?.classList.contains('is-on')))
await stroke
await page.waitForTimeout(900)
console.log('ink on after healing:', await page.evaluate(() => document.querySelector('.bigtext-ink')?.classList.contains('is-on')))
await browser.close()
