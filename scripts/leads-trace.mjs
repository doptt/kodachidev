// Scrolls the hero's pinned stretch at a steady pace and reports how long the frames took, by stretch of scroll.
// node scripts/leads-trace.mjs [width] [height] [px a frame]
import { chromium } from 'playwright'
const [, , w = '1440', h = '900', step = '14'] = process.argv
const real = process.env.REAL === 'chrome'
const browser = await chromium.launch(real ? { channel: 'chrome', headless: false } : { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 })
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 600)))
await page.goto(process.env.HERO_URL ?? 'http://localhost:5173/', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(6000)
const rows = await page.evaluate(({ step }) => new Promise((done) => {
  const end = document.querySelector('#top').offsetHeight - innerHeight
  const bucket = 300
  const out = []
  let last = performance.now()
  let y = 0
  const tick = (now) => {
    const dt = now - last
    last = now
    const b = Math.floor(y / bucket)
    out[b] ??= { from: b * bucket, n: 0, sum: 0, max: 0 }
    out[b].n++
    out[b].sum += dt
    out[b].max = Math.max(out[b].max, dt)
    y += step
    window.scrollTo(0, y)
    if (y < end + 300) requestAnimationFrame(tick)
    else done(out.map((r) => ({ from: r.from, avg: +(r.sum / r.n).toFixed(1), max: +r.max.toFixed(0) })))
  }
  requestAnimationFrame(tick)
}), { step: +step })
for (const r of rows) console.log(String(r.from).padStart(5), 'avg', String(r.avg).padStart(6), 'ms  max', String(r.max).padStart(4), 'ms')
await browser.close()
