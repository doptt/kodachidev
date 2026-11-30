// Frame times on the hero: at rest, and while the pointer sweeps through the figure.
import { chromium } from 'playwright'
const browser = process.env.REAL ? await chromium.launch({ channel: process.env.REAL, headless: false }) : await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 300)) })
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)))
if (process.argv[3] === 'noblackhole') await page.route(/blackhole\/(BlackHoleScene|renderer)/, (r) => r.abort())
await page.goto((process.env.BASE ?? 'http://localhost:5173/') + (process.argv[2] ?? ''), { waitUntil: 'domcontentloaded' })
const sample = (ms) => page.evaluate((ms) => new Promise((done) => {
  const t = []; let last = performance.now(); const end = last + ms
  const tick = (now) => { t.push(now - last); last = now; now < end ? requestAnimationFrame(tick) : done({ frames: t.length, mean: +(t.reduce((a, b) => a + b, 0) / t.length).toFixed(1), worst: +Math.max(...t).toFixed(1) }) }
  requestAnimationFrame(tick)
}), ms)
console.log('opening (grains gathering):', await sample(3000))
console.log('at rest:', await sample(2000))
console.log('at rest, later:', await sample(4000))
const sweep = (async () => { for (let i = 0; i <= 150; i++) { await page.mouse.move(820 + (i % 60) * 7, 330 + 140 * Math.sin(i / 9) + (i % 60) * 3); await page.waitForTimeout(12) } })()
console.log('pointer in the figure:', await sample(1800))
await sweep
await browser.close()
