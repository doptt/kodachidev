// Screenshots of the Approach section (the orbit of tools and the traits under it).
//
//   node scripts/approach-shots.mjs [--url http://localhost:5173] [--widths 1440,1024,768,375]
//     [--out screenshots/approach] [--name shot] [--reduced-motion]
//
// For each width: the section as it comes into view, then with a group picked, then with a tool
// under the pointer (wide screens), then the traits under the ring.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  if (i < 0) return fallback
  const next = args[i + 1]
  return next === undefined || next.startsWith('--') ? true : next
}

const url = flag('url', 'http://localhost:5173')
const widths = String(flag('widths', '1440,1024,768,375')).split(',').map(Number)
const out = flag('out', 'screenshots/approach')
const name = flag('name', 'shot')
const reduced = flag('reduced-motion', false) === true

mkdirSync(out, { recursive: true })

// The real GPU: under software rendering the page's 3D scenes stall the capture after a few seconds
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })

for (const width of widths) {
  const phone = width < 768
  const height = phone ? 812 : 900
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: phone ? 2 : 1,
    hasTouch: phone,
    isMobile: phone,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  const page = await context.newPage()
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.log(`[${width}] console.error: ${msg.text()}`)
  })
  page.on('pageerror', (err) => console.log(`[${width}] pageerror: ${err.message}`))
  const shot = async (tag) => {
    const file = path.join(out, `${name}-${width}-${tag}.png`)
    await page.screenshot({ path: file })
    console.log(file)
  }

  await page.goto(url, { waitUntil: 'networkidle' })
  const top = async (selector, offset = 0) =>
    page.evaluate(
      ([s, o]) => {
        const el = document.querySelector(s)
        window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + o, behavior: 'instant' })
      },
      [selector, offset],
    )

  await top('#approach')
  await page.waitForTimeout(3600)
  await shot('1-top')

  // The ring in the middle of the screen
  await top('.orbit', -Math.round(height * 0.2))
  await page.waitForTimeout(1200)
  await shot('2-ring')

  await page.getByRole('button', { name: 'Language', exact: true }).click()
  await page.waitForTimeout(1800)
  await shot('3-language')

  await page.getByRole('button', { name: 'Tooling', exact: true }).click()
  await page.waitForTimeout(1800)
  await shot('4-tooling')

  await page.getByRole('button', { name: 'All', exact: true }).click()
  if (!phone) {
    // The tools are moving: go to where one is rather than wait for it to hold still
    const at = await page.evaluate(() => {
      const r = document.querySelectorAll('.orbit-item .orbit-icon')[4].getBoundingClientRect()
      return { x: r.left + r.width / 2 + 3, y: r.top + r.height / 2 }
    })
    await page.mouse.move(at.x, at.y, { steps: 6 })
    await page.waitForTimeout(900)
    await shot('5-hover')
    await page.mouse.move(10, 10)
  }

  await top('#approach ul.grid', -Math.round(height * 0.55))
  await page.waitForTimeout(1600)
  await shot('6-traits')

  await context.close()
}
await browser.close()
