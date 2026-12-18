// Scrolls the real page with the wheel (so the strands follow as they would for a visitor) and takes stills.
import { chromium } from 'playwright'
const [, , out, w = '1440', h = '900', ...stops] = process.argv
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: +w < 600 })
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[console]', m.text().slice(0, 200)) })
await page.goto(process.env.HERO_URL ?? 'http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(4500)
for (const stop of stops) {
  let target
  if (stop.startsWith('sel:')) {
    const [sel, frac = '0'] = stop.slice(4).split('@')
    target = await page.evaluate(([s, f]) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top + scrollY + r.height * f - innerHeight * 0.5 }, [sel, +frac])
  } else target = +stop
  for (let i = 0; i < 400; i++) {
    const y = await page.evaluate(() => scrollY)
    const d = target - y
    if (Math.abs(d) < 4) break
    await page.evaluate((to) => window.scrollTo(0, to), y + Math.sign(d) * Math.min(Math.abs(d), 90))
    await page.waitForTimeout(16)
  }
  await page.waitForTimeout(900)
  const name = `${out}-${w}-${stop.replace(/[^a-z0-9]+/gi, '_')}.png`
  await page.screenshot({ path: name })
  console.log(name, await page.evaluate(() => Math.round(scrollY)))
}
await browser.close()
