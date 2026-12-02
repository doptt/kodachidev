// Frame times while the wheel carries the page through the tear, in the installed Chrome.
//   node scripts/tear-frames.mjs [width] [height]      URL= to point at the preview build
import { chromium } from 'playwright'
const [, , w = '1440', h = '900'] = process.argv
const browser = await chromium.launch({ channel: 'chrome', headless: false })
const page = await browser.newPage({ viewport: { width: +w, height: +h } })
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)))
await page.goto(process.env.URL ?? 'http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(5000)
if (process.env.CSS) await page.addStyleTag({ content: process.env.CSS })
const top = await page.evaluate(() => document.querySelector('[data-tear]').getBoundingClientRect().top + scrollY)
await page.evaluate((y) => scrollTo(0, y), top - +h * 1.2)
await page.waitForTimeout(1500)
await page.evaluate(() => {
  window.__frames = []
  let last = performance.now()
  const tick = (now) => {
    window.__frames.push([now - last, (scrollY - (document.querySelector('[data-tear]').getBoundingClientRect().top + scrollY)) / innerHeight])
    last = now
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})
await page.mouse.move(+w / 2, +h / 2)
// About seven screens of wheel, a notch every 45 ms
for (let i = 0; i < Math.ceil((+h * 7) / 100); i++) {
  await page.mouse.wheel(0, 100)
  await page.waitForTimeout(45)
}
await page.waitForTimeout(1500)
const frames = await page.evaluate(() => window.__frames)
const phases = [['approach', -2, 0], ['crack and tear', 0, 1.9], ['the way in', 1.9, 3], ['white', 3, 3.3], ['the cards', 3.3, 4.6], ['back to black', 4.6, 5.6], ['after', 5.6, 9]]
for (const [name, a, b] of phases) {
  const t = frames.filter(([, s]) => s >= a && s < b).map(([d]) => d).sort((x, y) => x - y)
  if (!t.length) continue
  const at = (q) => t[Math.min(t.length - 1, Math.floor(q * t.length))].toFixed(1)
  console.log(name.padEnd(20), `frames ${String(t.length).padStart(4)}  median ${at(0.5)}  p95 ${at(0.95)}  worst ${t[t.length - 1].toFixed(1)}  over 20ms ${t.filter((d) => d > 20).length}`)
}
console.log(await page.evaluate(() => { const c = document.querySelector('[data-tear-stage] canvas'); const gl = document.createElement('canvas').getContext('webgl2'); const dbg = gl.getExtension('WEBGL_debug_renderer_info'); return { canvas: c ? `${c.width}x${c.height}` : null, gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null, dpr: devicePixelRatio } }))
await browser.close()
