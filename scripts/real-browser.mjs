// Opens the site in an installed browser (a real window, default flags), scrolls with the wheel, and reports.
//   node scripts/real-browser.mjs chrome|msedge
import { chromium } from 'playwright'
const channel = process.argv[2] ?? 'chrome'
const browser = await chromium.launch({ channel, headless: false })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 300)) })
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)))
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(4500)
console.log(await page.evaluate(() => {
  const c = document.querySelector('canvas[data-strands]')
  const gl = document.createElement('canvas').getContext('webgl2')
  const dbg = gl?.getExtension('WEBGL_debug_renderer_info')
  return {
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    strandsCanvas: c ? `${c.width}x${c.height}` : null,
    webgl2: !!gl,
    gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
    dpr: devicePixelRatio,
  }
}))
await page.screenshot({ path: `screenshots/hero/real-${channel}-0.png` })
await page.mouse.move(700, 500)
for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(60) }
await page.waitForTimeout(1200)
await page.screenshot({ path: `screenshots/hero/real-${channel}-1.png` })
await browser.close()
