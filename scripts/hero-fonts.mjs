// Stills of the hero with its headline set in other typefaces, for choosing one: node scripts/hero-fonts.mjs [2]
// The faces come from Google Fonts at run time (nothing is installed); each still is labelled in its corner.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

// [family, Google Fonts axis spec, weight, size relative to the Outfit headline (null: fitted to a set line width), letter-spacing in em]
const FIRST = [
  ['Outfit', null, 260, 1, -0.028],
  ['Space Grotesk', 'wght@300', 300, 0.96, -0.035],
  ['Sora', 'wght@200', 200, 0.9, -0.04],
  ['Manrope', 'wght@200', 200, 0.96, -0.035],
  ['Urbanist', 'wght@200', 200, 1.02, -0.02],
  ['Jost', 'wght@200', 200, 1.04, -0.02],
  ['Raleway', 'wght@200', 200, 0.98, -0.015],
  ['Josefin Sans', 'wght@200', 200, 1.06, -0.02],
  ['Inter Tight', 'wght@200', 200, 1.02, -0.03],
  ['Bricolage Grotesque', 'opsz,wght@12..96,200', 200, 1.02, -0.03],
  ['Exo 2', 'wght@200', 200, 1, -0.02],
  ['Syne', 'wght@400', 400, 0.94, -0.035],
  ['Unbounded', 'wght@200', 200, 0.72, -0.04],
  ['Michroma', null, 400, 0.66, -0.02],
  ['Poiret One', null, 400, 1.08, -0.005],
  ['Instrument Serif', null, 400, 1.14, -0.02],
  ['Cormorant Garamond', 'wght@300', 300, 1.2, -0.02],
  ['Fraunces', 'opsz,wght@9..144,200', 200, 1.02, -0.03],
  ['Bodoni Moda', 'opsz,wght@6..96,400', 400, 1, -0.02],
  ['Italiana', null, 400, 1.1, -0.005],
  ['Marcellus', null, 400, 0.98, -0.01],
]
// The second round, after the owner liked Raleway, Josefin Sans, Unbounded, Italiana and Marcellus:
// more hairline sans, more wide faces, more fine display serifs. Numbered on from the first round.
const SECOND = [
  ['Montserrat', 'wght@200', 200, null, -0.02],
  ['Poppins', 'wght@200', 200, null, -0.025],
  ['Work Sans', 'wght@200', 200, null, -0.025],
  ['Lexend', 'wght@200', 200, null, -0.03],
  ['Kumbh Sans', 'wght@200', 200, null, -0.02],
  ['Albert Sans', 'wght@200', 200, null, -0.02],
  ['Mulish', 'wght@200', 200, null, -0.02],
  ['League Spartan', 'wght@200', 200, null, -0.02],
  ['Advent Pro', 'wght@200', 200, null, -0.01],
  ['Darker Grotesque', 'wght@300', 300, null, -0.01],
  ['Julius Sans One', null, 400, null, -0.01],
  ['Gruppo', null, 400, null, 0],
  ['Tenor Sans', null, 400, null, -0.015],
  ['Questrial', null, 400, null, -0.02],
  ['Comfortaa', 'wght@300', 300, null, -0.03],
  ['Lexend Exa', 'wght@200', 200, null, -0.04],
  ['Lexend Giga', 'wght@200', 200, null, -0.05],
  ['Encode Sans Expanded', 'wght@200', 200, null, -0.03],
  ['Syncopate', 'wght@400', 400, null, -0.03],
  ['Turret Road', 'wght@200', 200, null, -0.02],
  ['Oxanium', 'wght@200', 200, null, -0.02],
  ['Forum', null, 400, null, -0.01],
  ['Bellefair', null, 400, null, -0.01],
  ['Cinzel', 'wght@400', 400, null, -0.01],
  ['Aboreto', null, 400, null, -0.01],
  ['Belleza', null, 400, null, -0.01],
  ['Gilda Display', null, 400, null, -0.015],
  ['Cormorant Upright', 'wght@300', 300, null, -0.01],
  ['Fahkwang', 'wght@200', 200, null, -0.025],
  ['Antic Didone', null, 400, null, -0.015],
]
const round = process.argv[2] === '2' ? 2 : 1
const FONTS = round === 2 ? SECOND : FIRST
/** The picture's number: the second round counts on from the first. */
const START = round === 2 ? FIRST.length : 0

const out = round === 2 ? 'screenshots/hero-fonts-2' : 'screenshots/hero-fonts'
mkdirSync(out, { recursive: true })
// The installed Chrome in a real window: the automated one stalls for seconds at a time with this page
const browser = await chromium.launch({ channel: 'chrome', headless: false })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(5500)

for (const [i, [name, axes, weight, scale, tracking]] of FONTS.entries()) {
  const family = name
  const number = START + i
  const ok = await page.evaluate(
    async ({ name, family, axes, weight, scale, tracking, number }) => {
      const h1 = document.querySelector('#hero-title')
      {
        const link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}${axes ? ':' + axes : ''}&display=block`
        await new Promise((done) => {
          link.onload = done
          link.onerror = done
          document.head.append(link)
        })
        h1.style.fontFamily = `'${family}', serif`
        h1.style.fontWeight = String(weight)
        h1.style.fontVariationSettings = 'normal'
        h1.style.letterSpacing = `${tracking}em`
      }
      const loaded = await document.fonts.load(`${weight} 80px '${family}'`, 'A different kind of gravity.')
      await document.fonts.ready
      // The size the headline had in Outfit; a face with no size given is fitted so its longer line is a set width
      const base = Math.min(97.6, Math.max(44, 16.8 + innerWidth * 0.0485))
      let size = base * (scale ?? 1)
      if (scale == null) {
        // Each line is its own block; kept from wrapping so the measured width is the line's own
        h1.style.whiteSpace = 'nowrap'
        h1.style.fontSize = '100px'
        const range = document.createRange()
        range.selectNodeContents(h1.children[1])
        const wide = range.getBoundingClientRect().width
        size = Math.min(base * 1.3, Math.max(base * 0.55, (innerWidth * 0.37 * 100) / wide))
      }
      h1.style.fontSize = `${size.toFixed(1)}px`
      let label = document.querySelector('#font-label')
      if (!label) {
        label = document.createElement('div')
        label.id = 'font-label'
        label.style.cssText = 'position:fixed;left:24px;bottom:20px;z-index:9999;font:500 13px/1 ui-monospace,Consolas,monospace;letter-spacing:.06em;color:#cfd3ff;background:rgb(0 0 0/.6);padding:8px 10px;border:1px solid rgb(200 206 255/.25);border-radius:6px'
        document.body.append(label)
      }
      label.textContent = `${String(number).padStart(2, '0')}  ·  ${name}  ·  weight ${weight}`
      return loaded.length > 0
    },
    { name, family, axes, weight, scale, tracking, number },
  )
  await page.waitForTimeout(700)
  const file = `${out}/${String(number).padStart(2, '0')}-${family.toLowerCase().replace(/ /g, '-')}.png`
  await page.screenshot({ path: file })
  console.log(file, ok ? '' : 'FONT DID NOT LOAD')
}
await browser.close()
