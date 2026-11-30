// From a saved trace: the longest gaps between animation frames, and what the GPU process was doing in them.
import fs from 'node:fs'
const { traceEvents } = JSON.parse(fs.readFileSync('screenshots/trace.json', 'utf8'))
const names = new Map()
for (const e of traceEvents) if (e.ph === 'M' && (e.name === 'thread_name' || e.name === 'process_name')) names.set(e.name === 'process_name' ? `${e.pid}` : `${e.pid}:${e.tid}`, e.args.name)
const raf = traceEvents.filter((e) => e.name === 'FireAnimationFrame').map((e) => e.ts).sort((a, b) => a - b)
const t0 = raf[0]
const gaps = raf.slice(1).map((t, i) => ({ from: raf[i], to: t, ms: (t - raf[i]) / 1000 })).sort((a, b) => b.ms - a.ms).slice(0, 4)
console.log('frames:', raf.length, 'over', ((raf.at(-1) - t0) / 1e6).toFixed(1), 's')
for (const g of gaps) {
  console.log(`gap of ${g.ms.toFixed(0)} ms at ${((g.from - t0) / 1e6).toFixed(1)} s`)
  const inside = traceEvents.filter((e) => e.ph === 'X' && e.ts >= g.from - 50000 && e.ts <= g.to && e.dur > 40000).sort((a, b) => b.dur - a.dur).slice(0, 6)
  for (const e of inside) console.log(`     ${(e.dur / 1000).toFixed(0).padStart(6)} ms  ${names.get(`${e.pid}`) ?? ''} / ${names.get(`${e.pid}:${e.tid}`) ?? '?'}  ${e.name} ${e.args?.data?.functionName ?? ''}`)
}
// What ran after the last animation frame (when frames stop before the trace does, this is the stall)
const lastT = raf.at(-1)
let end = 0; for (const e of traceEvents) if (e.ts) end = Math.max(end, e.ts + (e.dur ?? 0))
console.log(`\nno frame for the last ${((end - lastT) / 1e6).toFixed(1)} s of the trace; in that time:`)
const after = traceEvents.filter((e) => e.ph === 'X' && e.ts + e.dur >= lastT - 200000 && e.dur > 20000).sort((a, b) => b.dur - a.dur).slice(0, 14)
for (const e of after) console.log(`     ${(e.dur / 1000).toFixed(0).padStart(6)} ms  at ${((e.ts - t0) / 1e6).toFixed(2)} s  ${names.get(`${e.pid}`) ?? ''} / ${names.get(`${e.pid}:${e.tid}`) ?? '?'}  ${e.name} ${e.args?.data?.functionName ?? ''}`)
const tally = new Map()
for (const e of traceEvents) if (e.ts > lastT && e.ph !== 'M') { const k = `${names.get(`${e.pid}`) ?? ''} / ${names.get(`${e.pid}:${e.tid}`) ?? '?'}  ${e.name}`; tally.set(k, (tally.get(k) ?? 0) + 1) }
console.log([...tally].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `     ${String(n).padStart(6)}  ${k}`).join('\n'))
