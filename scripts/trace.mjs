// Traces the first seconds of the page and lists the longest slices of work, by thread.
import { chromium } from 'playwright'
import fs from 'node:fs'
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await browser.startTracing(page, { categories: ['devtools.timeline', 'gpu', 'v8', 'toplevel', 'disabled-by-default-devtools.timeline'] })
await page.goto(process.env.BASE ?? 'http://localhost:5173/', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(Number(process.argv[2] ?? 12000))
const buf = await browser.stopTracing()
await browser.close()
const { traceEvents } = JSON.parse(buf.toString())
const names = new Map()
for (const e of traceEvents) if (e.ph === 'M' && e.name === 'thread_name') names.set(`${e.pid}:${e.tid}`, e.args.name)
const long = traceEvents.filter((e) => e.ph === 'X' && e.dur > 300000).sort((a, b) => b.dur - a.dur).slice(0, 25)
for (const e of long) {
  const d = e.args?.data ?? {}
  console.log(`${(e.dur / 1000).toFixed(0).padStart(6)} ms  ${(names.get(`${e.pid}:${e.tid}`) ?? '?').padEnd(22)} ${e.name}  ${d.functionName ?? ''} ${(d.url ?? '').split('/').slice(-2).join('/')}${d.lineNumber ? ':' + d.lineNumber : ''}`)
}
fs.writeFileSync('screenshots/trace.json', buf)
