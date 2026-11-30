// Does the strands canvas draw after a reload part-way down the page, and after scrolling back to the top?
import { chromium } from 'playwright'
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('console', (m) => { if (m.type() !== 'log' && m.type() !== 'debug' && m.type() !== 'info') console.log('[console]', m.type(), m.text().slice(0, 160)) })
let shot = 0
const lit = async () => { const path = `screenshots/hero/reload-${shot++}.png`; await page.screenshot({ path }); return path }
const go = async (to) => { for (let i = 0; i < 300; i++) { const y = await page.evaluate(() => scrollY); if (Math.abs(to - y) < 4) break; await page.evaluate((v) => scrollTo(0, v), y + Math.sign(to - y) * Math.min(Math.abs(to - y), 120)); await page.waitForTimeout(16) } await page.waitForTimeout(1200) }
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' }); await page.waitForTimeout(4000)
console.log('fresh, top:', await lit())
for (const [name, y] of [['about', 6100], ['black hole', 9000]]) {
  await go(y); await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(4000)
  console.log(`reloaded at ${name} (scrollY ${await page.evaluate(() => Math.round(scrollY))}):`, await lit())
  await go(0); console.log('  back at top:', await lit())
  await go(1500); console.log('  at build:', await lit())
}
await browser.close()
