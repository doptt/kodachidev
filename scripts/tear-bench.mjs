// What the tear's shader costs by itself, per frame, on this machine's GPU (installed Chrome, dev server).
//   node scripts/tear-bench.mjs [width] [height]
import { chromium } from 'playwright'
const [, , w = '1440', h = '900'] = process.argv
const browser = await chromium.launch({ channel: 'chrome', headless: false })
const page = await browser.newPage({ viewport: { width: +w, height: +h } })
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 300)) })
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(3000)
const out = await page.evaluate(async ([W, H]) => {
  const { createTear } = await import('/src/tear/renderer.ts')
  const canvas = document.createElement('canvas')
  const r = createTear(canvas)
  r.resize(W, H, 1)
  while (!r.ready) await new Promise((res) => setTimeout(res, 50))
  const gl = canvas.getContext('webgl2')
  const px = new Uint8Array(4)
  const base = { width: W, height: H, time: 1, spark: 1, reach: 1, open: 1, zoom: 1, roll: 0, flood: 0, lines: 0 }
  const cases = { 'the tear at rest': {}, 'the way in (zoom 6)': { zoom: 6, lines: 0.6, flood: 0.2, roll: 0.05 } }
  const res = {}
  for (const [name, over] of Object.entries(cases)) {
    const f = { ...base, ...over }
    for (let i = 0; i < 5; i++) r.draw(f)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    const n = 40
    const t0 = performance.now()
    for (let i = 0; i < n; i++) r.draw({ ...f, time: 1 + i * 0.016 })
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    res[name] = ((performance.now() - t0) / n).toFixed(2) + ' ms'
  }
  const dbg = gl.getExtension('WEBGL_debug_renderer_info')
  res.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?'
  res.size = `${canvas.width}x${canvas.height}`
  return res
}, [+w, +h])
console.log(out)
await browser.close()
