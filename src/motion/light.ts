/**
 * Whether what is under the navigation bar is white.
 *
 * Almost all of the page is dark, and the bar, the scroll rail and the cursor
 * are drawn in pale colours for it. One stretch is white (the tear's flash and
 * the section that follows it, sections/Rift.tsx), and there they have to turn
 * black. Each thing that can put white under the bar says so here under its
 * own name; while any of them does, <html> carries `data-light`, and the CSS
 * does the rest (styles/index.css, "On white").
 */
const sources = new Set<string>()

export function setLight(source: string, on: boolean) {
  if (on === sources.has(source)) return
  if (on) sources.add(source)
  else sources.delete(source)
  document.documentElement.toggleAttribute('data-light', sources.size > 0)
}
