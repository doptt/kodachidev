// Takes the strands' WebGL context away and gives it back. While it is gone the figure's picture should stand in
// (no data-live on its box); once it is back the grains and strands should be drawing again (data-live, and a still).
import { chromium } from 'playwright'
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(process.argv[2] ?? 'http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(4500)
const live = () => page.evaluate(() => document.querySelector('[data-strands-figure]').hasAttribute('data-live'))
const lit = () =>
  page.evaluate(() => {
    const c = document.querySelector('canvas[data-strands]')
    const probe = document.createElement('canvas')
    probe.width = 64
    probe.height = 64
    const ctx = probe.getContext('2d')
    ctx.drawImage(c, 0, 0, 64, 64)
    const d = ctx.getImageData(0, 0, 64, 64).data
    let n = 0
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 12) n++
    return n
  })
console.log('before loss: live', await live())
await page.evaluate(() => {
  const gl = document.querySelector('canvas[data-strands]').getContext('webgl2')
  window.__lose = gl.getExtension('WEBGL_lose_context')
  window.__lose.loseContext()
})
await page.waitForTimeout(800)
console.log('while lost: live', await live(), '(want false: the picture stands in)')
await page.screenshot({ path: 'screenshots/hero/while-lost.png', clip: { x: 600, y: 100, width: 840, height: 800 } })
await page.evaluate(() => window.__lose.restoreContext())
await page.waitForTimeout(2500)
console.log('after restore: live', await live(), '(want true)')
await page.screenshot({ path: 'screenshots/hero/after-loss.png', clip: { x: 600, y: 100, width: 840, height: 800 } })
void lit
await browser.close()
