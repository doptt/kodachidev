// Moves the mouse over the bio under "about me" and reports whether words near the pointer scramble again.
import { chromium } from 'playwright'
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(3000)
const y = await page.evaluate(() => { const r = document.querySelector('#about .scramble').getBoundingClientRect(); return r.top + scrollY - innerHeight * 0.4 })
for (let at = 0; at < y; at += 120) { await page.evaluate((to) => scrollTo(0, to), at); await page.waitForTimeout(16) }
await page.evaluate((to) => scrollTo(0, to), y)
await page.waitForTimeout(6000)
const box = await page.evaluate(() => { const r = document.querySelector('#about .scramble').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } })
const top = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? `${e.tagName}.${e.className}` : null }, [box.x + 60, box.y + 12])
console.log('element under the pointer:', top)
let seen = 0
for (let i = 0; i < 40; i++) {
  await page.mouse.move(box.x + 20 + i * 12, box.y + 14 + (i % 3) * 4)
  await page.waitForTimeout(30)
  seen = Math.max(seen, await page.evaluate(() => [...document.querySelectorAll('#about .scramble')[0].querySelectorAll('.scramble-todo')].filter((e) => e.textContent).length))
}
console.log('words scrambling under the pointer (max at once):', seen)
await browser.close()
