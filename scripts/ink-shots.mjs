// Stills of the pointer's paint on the white page and in the black after it: node scripts/ink-shots.mjs [port]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const [, , port = '5173'] = process.argv
mkdirSync('screenshots/ink', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)))
await page.goto(`http://localhost:${port}/?nogl`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
const at = (sel, f) => page.evaluate(([s, k]) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top + scrollY + r.height * k }, [sel, f])
const stroke = async (name, y) => {
  await page.evaluate((v) => scrollTo(0, v), y)
  await page.waitForTimeout(900)
  await page.mouse.move(200, 300)
  for (let i = 0; i <= 30; i++) {
    await page.mouse.move(200 + i * 30, 300 + Math.sin(i / 4) * 160 + i * 6)
    await page.waitForTimeout(12)
  }
  await page.screenshot({ path: `screenshots/ink/${name}.png` })
  console.log(name, await page.evaluate(() => [...document.querySelectorAll('.ink-paint')].map((e) => e.classList.contains('is-on'))))
}
await stroke('white', await at('[data-rift]', 0.4))
await stroke('edge', (await at('[data-rift]', 1)) - 450)
await stroke('numbers', (await at('#numbers', 0)) - 150)
await browser.close()
