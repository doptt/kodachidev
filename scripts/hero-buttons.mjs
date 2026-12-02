// The hero's buttons under the pointer: moves a real mouse toward, over and away from them, prints the pull, takes stills.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('screenshots/hero-buttons', { recursive: true })
// The installed Chrome in a real window: the automated one stalls for seconds at a time with this page
const browser = await chromium.launch({ channel: 'chrome', headless: false })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 200)) })
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)))
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(5000)

const box = (sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }, sel)
const pull = (sel) => page.evaluate((s) => document.querySelector(s).style.transform || 'none', sel)
const clip = { x: 40, y: 560, width: 520, height: 180 }
const glide = async (x, y) => { await page.mouse.move(x, y, { steps: 12 }); await page.waitForTimeout(450) }

const a = await box('.hero-cta')
const b = await box('.hero-cta-quiet')
console.log('at rest', a, b)
await page.screenshot({ path: 'screenshots/hero-buttons/0-rest.png', clip })

// Just outside the zone, then inside it under the button, then over its corners, then away
await glide(a.x + a.w / 2, a.y + a.h + 70)
console.log('70px below        ', await pull('.hero-cta'))
await glide(a.x + a.w / 2, a.y + a.h + 30)
console.log('30px below        ', await pull('.hero-cta'))
await page.screenshot({ path: 'screenshots/hero-buttons/1-near.png', clip })
await glide(a.x + 12, a.y + 10)
console.log('top-left corner   ', await pull('.hero-cta'))
await page.screenshot({ path: 'screenshots/hero-buttons/2-top-left.png', clip })
await glide(a.x + a.w - 12, a.y + a.h - 10)
console.log('bottom-right      ', await pull('.hero-cta'), '| quiet:', await pull('.hero-cta-quiet'))
await page.screenshot({ path: 'screenshots/hero-buttons/3-bottom-right.png', clip })
// Mid-sweep: come onto the button and take the still while the band of light is crossing
await glide(a.x - 120, a.y - 120)
await page.mouse.move(a.x + a.w / 2, a.y + a.h / 2, { steps: 4 })
await page.waitForTimeout(170)
await page.screenshot({ path: 'screenshots/hero-buttons/4-sweep.png', clip })
await glide(b.x + b.w - 14, b.y + 8)
console.log('quiet, top-right  ', await pull('.hero-cta-quiet'), '| primary:', await pull('.hero-cta'))
await page.screenshot({ path: 'screenshots/hero-buttons/5-quiet.png', clip })
await glide(900, 300)
await page.waitForTimeout(600)
console.log('away              ', await pull('.hero-cta'), '|', await pull('.hero-cta-quiet'))
// A scroll under a still pointer lets go as well
await glide(a.x + a.w / 2, a.y + a.h / 2)
console.log('over centre       ', await pull('.hero-cta'))
await page.mouse.wheel(0, 500)
await page.waitForTimeout(1200)
console.log('after scrolling   ', await pull('.hero-cta'))
await browser.close()
