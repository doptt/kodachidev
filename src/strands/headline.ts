/**
 * The hero's headline, drawn on the canvas for as long as it is melting or
 * its letters are in the air.
 *
 * At rest the headline is the page's own text. When the scroll begins the
 * canvas takes it over: the letters are read off the page (each one's place,
 * its type, its colours), drawn once into a texture, and from then on every
 * letter is a square of that texture which this shader melts, and which can
 * leave its line and drift off by itself (the driver moves them: stepDrift
 * in leads.ts).
 *
 * The melt is the one the owner chose, which was an SVG filter on the text:
 * each column of a letter pushed down by a different amount (noise that
 * varies across and hardly at all down), and two tinted copies of the result
 * smeared downward and laid under it, pink and then blue. The recipe and its
 * numbers are that filter's. It is done here because the filter could not
 * follow a letter across the screen: as one filter over the whole stage it
 * cost seventy milliseconds a frame on a laptop's own graphics, and as a
 * filter for each letter more. Here a letter costs a few hundred pixels of
 * shader, and its light runs straight down the screen however the letter has
 * turned.
 */

/** Room round a letter in the texture, CSS px: its glow reaches this far. */
const PAD = 28
/** The colours of `text-silver` (styles/index.css), top to bottom of a letter's box. */
const SILVER: readonly [number, string][] = [
  [0, '#ffffff'],
  [0.38, '#eef0ff'],
  [0.78, '#b3b8e6'],
  [1, '#9198cc'],
]

const VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;   // 0..1 across the square
uniform vec2 uView;     // viewport, CSS px
uniform vec4 uRect;     // the square on the screen: left, top, right, bottom, CSS px
out vec2 vAt;           // CSS px on the screen
void main() {
  vAt = mix(uRect.xy, uRect.zw, aCorner);
  gl_Position = vec4(vAt.x / uView.x * 2.0 - 1.0, 1.0 - vAt.y / uView.y * 2.0, 0.0, 1.0);
}
`

const FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vAt;
uniform sampler2D uAtlas;
uniform vec4 uCell;     // the letter's cell in the texture: u, v, width, height
uniform vec2 uCentre;   // the middle of the letter on the screen now, CSS px
uniform vec2 uHalf;     // half its cell's size on the page, CSS px
uniform vec4 uPose;     // cos and sin of its turn, one over its scale, its opacity
uniform vec2 uField;    // where its middle counts as being in the noise, CSS px
uniform float uEm;      // the headline's type size, CSS px
uniform float uMelt;    // 0 crisp .. 1 melted right down
uniform float uSmear;   // which level of the texture the smears are read from (so their taps join up)
uniform vec3 uTint;     // white for the silver letters; the full stop's colour of the moment for it
out vec4 colour;

vec2 lattice(vec2 i, float channel) {
  float a = fract(sin(dot(i, vec2(127.1, 311.7)) + channel * 74.7) * 43758.5453) * 6.2831853;
  return vec2(cos(a), sin(a));
}
float perlin(vec2 p, float channel) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = dot(lattice(i, channel), f);
  float b = dot(lattice(i + vec2(1.0, 0.0), channel), f - vec2(1.0, 0.0));
  float c = dot(lattice(i + vec2(0.0, 1.0), channel), f - vec2(0.0, 1.0));
  float d = dot(lattice(i + vec2(1.0, 1.0), channel), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
// The filter's noise: two octaves, wide across and almost constant down, so whole columns of a letter move together
float field(vec2 p, float channel) {
  vec2 q = p * vec2(0.011, 0.0012);
  return perlin(q, channel) + 0.5 * perlin(q * 2.0 + 17.0, channel);
}

// The letter as it is in the texture, at a place on the screen (premultiplied; nothing outside its cell)
vec4 letter(vec2 at, float level) {
  vec2 d = at - uCentre;
  vec2 q = vec2(d.x * uPose.x + d.y * uPose.y, d.y * uPose.x - d.x * uPose.y) * uPose.z;
  vec2 uv = q / (uHalf * 2.0) + 0.5;
  vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return textureLod(uAtlas, uCell.xy + uv * uCell.zw, level) * inside.x * inside.y;
}

void main() {
  float m = uMelt;
  // Each point looks for its colour a little way off, by the noise: across by one channel, down by another
  vec2 n = uField + (vAt - uCentre);
  vec2 w = vAt + 0.375 * uEm * m * vec2(field(n, 3.0), field(n, 1.0));

  // The letters themselves, softened by a hair
  float s = 0.03 * uEm * m;
  vec4 core = letter(w, 0.0) * 0.4 + (letter(w + vec2(s, 0.0), 0.0) + letter(w - vec2(s, 0.0), 0.0) + letter(w + vec2(0.0, s), 0.0) + letter(w - vec2(0.0, s), 0.0)) * 0.15;
  core.rgb *= uTint;

  // Their light running down: the same letters smeared down the screen, pink close under them and blue further.
  // Every pixel takes its samples a different hair up or down, so what is seen is a run of light and not a pile of copies.
  float shift = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  float pink = 0.0, blue = 0.0, pinkSum = 0.0, blueSum = 0.0;
  for (int i = 0; i < 8; i++) {
    float k = (float(i) + shift - 3.5) / 1.75;         // -2..2 standard deviations
    float g = exp(-0.5 * k * k);
    float side = mod(float(i), 3.0) - 1.0;
    pink += g * letter(w + vec2(side * 0.03, -(0.2 + k * 0.2)) * uEm * m, uSmear).a;
    pinkSum += g;
  }
  for (int i = 0; i < 13; i++) {
    float k = (float(i) + shift - 6.0) / 3.0;
    float g = exp(-0.5 * k * k);
    float side = mod(float(i), 3.0) - 1.0;
    blue += g * letter(w + vec2(side * 0.06, -(0.5 + k * 0.42)) * uEm * m, uSmear + 0.5).a;
    blueSum += g;
  }
  vec4 pinkLight = vec4(1.0, 0.52, 0.86, 1.0) * (0.9 * pink / pinkSum);
  vec4 blueLight = vec4(0.26, 0.42, 1.0, 1.0) * (0.85 * blue / blueSum);

  // Blue at the bottom, pink over it, the letters over both
  vec4 lit = core + pinkLight * (1.0 - core.a);
  lit += blueLight * (1.0 - lit.a);
  colour = lit * uPose.w;
}
`

type Glyph = {
  /** The middle of its cell on the stage at rest, and half the cell's size, CSS px. */
  cx: number
  cy: number
  hw: number
  hh: number
  /** Its cell in the texture, as fractions of it. */
  u: number
  v: number
  w: number
  h: number
  /** True for the full stop, which takes the colour it has on the page at that moment. */
  tinted: boolean
}

export type HeadlineFrame = {
  /** The viewport, CSS px. */
  width: number
  height: number
  /** Where the top of the stage is on the screen, CSS px. */
  stageTop: number
  /** How melted the letters are, 0..1. */
  melt: number
  /** Each letter in turn, five numbers: how far it is off its place across and down (CSS px), its turn, its scale, its opacity. */
  flights: Float32Array
  /** The full stop's colour on the page now, 0..1 each. */
  tint: readonly [number, number, number]
}

export type Headline = {
  /** True once the letters have been read off the page and drawn into the texture. */
  readonly ready: boolean
  /** The letters as read: where the middle of each stands on the stage, and how wide it is (CSS px). A new list at each reading. */
  readonly letters: readonly { x: number; y: number; w: number }[]
  /**
   * Reads the headline's letters off the page (which must be at rest: nothing of it moving) and draws them into
   * the texture. False if they could not be read yet (the type has not arrived, the headline is not laid out).
   */
  read(title: HTMLElement, stage: HTMLElement, dpr: number): boolean
  draw(frame: HeadlineFrame): void
  dispose(): void
}

export function createHeadline(gl: WebGL2RenderingContext): Headline | null {
  const program = gl.createProgram()!
  const shaders = [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ].map(([type, source]) => {
    const shader = gl.createShader(type as number)!
    gl.shaderSource(shader, source as string)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    return shader
  })
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('headline: shader did not link', gl.getProgramInfoLog(program), ...shaders.map((s) => gl.getShaderInfoLog(s)))
    return null
  }
  const u = (name: string) => gl.getUniformLocation(program, name)
  const loc = {
    view: u('uView'),
    rect: u('uRect'),
    atlas: u('uAtlas'),
    cell: u('uCell'),
    centre: u('uCentre'),
    half: u('uHalf'),
    pose: u('uPose'),
    field: u('uField'),
    em: u('uEm'),
    melt: u('uMelt'),
    smear: u('uSmear'),
    tint: u('uTint'),
  }
  const square = gl.createVertexArray()
  const corners = gl.createBuffer()
  gl.bindVertexArray(square)
  gl.bindBuffer(gl.ARRAY_BUFFER, corners)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  // Used once now, on nothing, while the page is still opening: the graphics card works a shader out the first time it
  // is drawn with, and that must not be the visitor's first turn of the wheel
  gl.useProgram(program)
  gl.uniform2f(loc.view, 1, 1)
  gl.uniform4f(loc.rect, -9, -9, -8, -8)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  gl.bindVertexArray(null)
  const atlas = gl.createTexture()

  let glyphs: Glyph[] = []
  let letters: { x: number; y: number; w: number }[] = []
  let em = 0
  let scale = 1
  let ready = false

  return {
    get ready() {
      return ready
    },
    get letters() {
      return letters
    },
    read(title, stage, dpr) {
      const base = stage.getBoundingClientRect()
      const size = parseFloat(getComputedStyle(title).fontSize)
      if (!size || !base.width) return false
      // Every letter's box on the page, with the type and the colours of the element it is in
      const found: { ch: string; x: number; y: number; w: number; h: number; font: string; tinted: boolean; glow: number }[] = []
      const range = document.createRange()
      const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement
        const text = node.textContent ?? ''
        if (!parent || !text.trim()) continue
        const style = getComputedStyle(parent)
        const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
        const tinted = parent.classList.contains('hero-period')
        for (let i = 0; i < text.length; i++) {
          if (!text[i].trim()) continue
          range.setStart(node, i)
          range.setEnd(node, i + 1)
          const r = range.getBoundingClientRect()
          if (r.width < 0.5 || r.height < 0.5) return false
          found.push({ ch: text[i], x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height, font, tinted, glow: parseFloat(style.fontSize) * 0.3 })
        }
      }
      if (!found.length) return false

      // One cell each, in rows, in a canvas at the screen's own density
      const most = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number)
      let x = 0
      let y = 0
      let row = 0
      let wide = 0
      const cells = found.map((g) => {
        const w = Math.ceil((g.w + PAD * 2) * dpr)
        const h = Math.ceil((g.h + PAD * 2) * dpr)
        if (x + w > most) {
          x = 0
          y += row
          row = 0
        }
        const cell = { x, y, w, h }
        x += w
        row = Math.max(row, h)
        wide = Math.max(wide, x)
        return cell
      })
      const canvas = document.createElement('canvas')
      canvas.width = wide
      canvas.height = y + row
      const ctx = canvas.getContext('2d')
      if (!ctx || canvas.height > most) return false
      ctx.textBaseline = 'alphabetic'
      found.forEach((g, i) => {
        const cell = cells[i]
        ctx.save()
        ctx.beginPath()
        ctx.rect(cell.x, cell.y, cell.w, cell.h)
        ctx.clip()
        ctx.translate(cell.x, cell.y)
        ctx.scale(dpr, dpr)
        ctx.font = g.font
        // The page lays a line out on whole pixels of ascent, as the box read off it was
        const ascent = Math.round(ctx.measureText(g.ch).fontBoundingBoxAscent)
        if (g.tinted) {
          // The full stop: white here, given its colour of the moment when drawn; its glow is the page's text-shadow
          ctx.fillStyle = '#fff'
          ctx.shadowColor = 'rgba(255, 255, 255, 0.6)'
          ctx.shadowBlur = g.glow * dpr
        } else {
          const silver = ctx.createLinearGradient(0, PAD, 0, PAD + g.h)
          for (const [at, tone] of SILVER) silver.addColorStop(at, tone)
          ctx.fillStyle = silver
          // text-silver's glow (a drop shadow of 16px)
          ctx.shadowColor = 'rgba(150, 156, 255, 0.22)'
          ctx.shadowBlur = 16 * dpr
        }
        ctx.fillText(g.ch, PAD, PAD + ascent)
        ctx.restore()
      })

      gl.bindTexture(gl.TEXTURE_2D, atlas)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)

      glyphs = found.map((g, i) => {
        const cell = cells[i]
        return {
          cx: g.x + g.w / 2,
          cy: g.y + g.h / 2,
          hw: cell.w / dpr / 2,
          hh: cell.h / dpr / 2,
          u: cell.x / canvas.width,
          v: cell.y / canvas.height,
          w: cell.w / canvas.width,
          h: cell.h / canvas.height,
          tinted: g.tinted,
        }
      })
      letters = found.map((g) => ({ x: g.x + g.w / 2, y: g.y + g.h / 2, w: g.w }))
      em = size
      scale = dpr
      ready = true
      return true
    },
    draw(f) {
      if (!ready) return
      const m = f.melt
      let begun = false
      for (let i = 0; i < glyphs.length; i++) {
        const g = glyphs[i]
        const dx = f.flights[i * 5]
        const dy = f.flights[i * 5 + 1]
        const turn = f.flights[i * 5 + 2]
        const size = f.flights[i * 5 + 3]
        const opacity = f.flights[i * 5 + 4]
        if (opacity <= 0.002) continue
        const cx = g.cx + dx
        const cy = f.stageTop + g.cy + dy
        // The square that holds it however it is turned, with room for the wavering at the sides and the light below
        const r = Math.hypot(g.hw, g.hh) * size
        const sides = em * 0.5 * m + 2
        const left = cx - r - sides
        const right = cx + r + sides
        const top = cy - r - em * 0.45 * m - 2
        const bottom = cy + r + em * 1.75 * m + 2
        if (right < 0 || left > f.width || bottom < 0 || top > f.height) continue
        if (!begun) {
          begun = true
          gl.useProgram(program)
          gl.bindVertexArray(square)
          // Laid over the scene as the page's text was, not added to it
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
          gl.activeTexture(gl.TEXTURE0)
          gl.bindTexture(gl.TEXTURE_2D, atlas)
          gl.uniform1i(loc.atlas, 0)
          gl.uniform2f(loc.view, f.width, f.height)
          gl.uniform1f(loc.em, em)
          gl.uniform1f(loc.melt, m)
          // The pink smear's taps are this many screen pixels apart; a level of the texture that soft joins them up
          gl.uniform1f(loc.smear, Math.max(0, Math.log2(Math.max(1, ((em * m * 0.8) / 8) * scale)) + 0.35))
        }
        gl.uniform4f(loc.rect, left, top, right, bottom)
        gl.uniform4f(loc.cell, g.u, g.v, g.w, g.h)
        gl.uniform2f(loc.centre, cx, cy)
        gl.uniform2f(loc.half, g.hw, g.hh)
        gl.uniform4f(loc.pose, Math.cos(turn), Math.sin(turn), 1 / size, opacity)
        // Adrift, a letter passes through the noise slowly, so it goes on wavering as it goes
        gl.uniform2f(loc.field, g.cx + dx * 0.3, g.cy + dy * 0.3)
        if (g.tinted) gl.uniform3f(loc.tint, f.tint[0], f.tint[1], f.tint[2])
        else gl.uniform3f(loc.tint, 1, 1, 1)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      if (begun) {
        gl.bindVertexArray(null)
        // Back to light added to light, which is how the figure and its strands are drawn
        gl.blendFunc(gl.ONE, gl.ONE)
      }
    },
    dispose() {
      gl.deleteTexture(atlas)
      gl.deleteBuffer(corners)
      gl.deleteVertexArray(square)
      gl.deleteProgram(program)
      for (const s of shaders) gl.deleteShader(s)
    },
  }
}
