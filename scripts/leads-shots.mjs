// Stills of the hero's pinned transition. Scrolls the real page in small steps, as a wheel would, and waits at each stop.
// node scripts/leads-shots.mjs <outprefix> [width] [height] <scrollY…>     (REAL=chrome uses the installed Chrome, headed)
import { chromium } from 'playwright'
const [, , out, w = '1440', h = '900', ...stops] = process.argv
const real = process.env.REAL === 'chrome'
const browser = await chromium.launch(real ? { channel: 'chrome', headless: false } : { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DPR ?? 1), hasTouch: +w < 600 })
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[console]', m.text().slice(0, 300)) })
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 400)))
await page.goto(process.env.HERO_URL ?? 'http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(5000)
for (const stop of stops) {
  const target = +stop
  for (let i = 0; i < 600; i++) {
    const y = await page.evaluate(() => scrollY)
    const d = target - y
    if (Math.abs(d) < 4 || (process.env.PASSING && Math.abs(d) < +process.env.PASSING)) break
    await page.evaluate((to) => window.scrollTo(0, to), y + Math.sign(d) * Math.min(Math.abs(d), +(process.env.STEP ?? 60)))
    await page.waitForTimeout(16)
  }
  // SWEEP=x1,y1,x2,y2: the pointer is drawn across the screen between those places first (what it stirs leaves trails)
  if (process.env.SWEEP) {
    const [x1, y1, x2, y2] = process.env.SWEEP.split(',').map(Number)
    await page.mouse.move(x1, y1)
    for (let i = 1; i <= 24; i++) {
      await page.mouse.move(x1 + ((x2 - x1) * i) / 24, y1 + ((y2 - y1) * i) / 24)
      await page.waitForTimeout(16)
    }
  }
  // AFTER=150,600,1200: stills that many ms after arriving, for what goes on in time by itself (the headline's burst)
  if (process.env.AFTER) {
    const t0 = Date.now()
    for (const ms of process.env.AFTER.split(',').map(Number)) {
      await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)))
      await page.screenshot({ path: `${out}-${w}-${stop}-a${ms}.png`, timeout: 12000 }).catch(() => console.log('FAILED', ms))
    }
    console.log(`${out}-${w}-${stop}-a…`)
    continue
  }
  await page.waitForTimeout(+(process.env.SETTLE ?? 2600))
  const name = `${out}-${w}-${stop}.png`
  let done = false
  for (let attempt = 0; attempt < 4 && !done; attempt++) {
    try {
      await page.screenshot({ path: name, timeout: 12000 })
      done = true
    } catch {
      await page.waitForTimeout(800)
    }
  }
  console.log(done ? name : `FAILED ${name}`, await page.evaluate(() => Math.round(scrollY)))
}
await browser.close()
