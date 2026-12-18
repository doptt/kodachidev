// What each part of the hero's canvas costs a frame, with the page held still at a few places in the pinned scroll.
// node scripts/leads-cost.mjs [width] [height]   (REAL=chrome for the installed Chrome, which is the one to trust)
import { chromium } from 'playwright'
const [, , w = '1440', h = '900'] = process.argv
const real = process.env.REAL === 'chrome'
const browser = await chromium.launch(real ? { channel: 'chrome', headless: false } : { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 })
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 600)))
await page.goto(process.env.HERO_URL ?? 'http://localhost:5173/', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(6000)
console.log(await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const e = c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown renderer' }))
const ms = () => page.evaluate(() => new Promise((done) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 1500) requestAnimationFrame(tick); else done(+((performance.now() - t0) / n).toFixed(1)) }; requestAnimationFrame(tick) }))
const runway = await page.evaluate(() => document.querySelector('#top').offsetHeight - innerHeight)
for (const p of [0, 0.1, 0.3, 0.6, 0.95]) {
  await page.evaluate((to) => window.scrollTo(0, to), Math.round(runway * p))
  await page.waitForTimeout(2500)
  const row = { p, all: await ms() }
  for (const part of ['crowd', 'figure', 'strands']) {
    await page.evaluate((k) => { window.__heroDraw[k] = false }, part)
    await page.waitForTimeout(200)
    row['no ' + part] = await ms()
    await page.evaluate((k) => { window.__heroDraw[k] = true }, part)
  }
  await page.evaluate(() => { for (const k in window.__heroDraw) window.__heroDraw[k] = false })
  await page.waitForTimeout(200)
  row.none = await ms()
  await page.evaluate(() => { for (const k in window.__heroDraw) window.__heroDraw[k] = true })
  console.log(JSON.stringify(row))
}
await browser.close()
