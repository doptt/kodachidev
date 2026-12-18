/**
 * The hero's figure as grains of light the pointer can push about.
 *
 * The picture of the figure (public/hero/figure-1x.webp: cut from the owner's
 * reference, bettercharref.png, by assets-src/scripts/hero-figure.py; the rows
 * under the box are empty) is read once, and
 * every pixel of it that carries light becomes a grain: a point with that
 * pixel's colour and a home at that pixel's place. Left alone, the grains sit
 * at home and the points add up to the picture again. A moving pointer
 * carries the grains near it along and throws them a little aside, and a spring brings each one
 * home at its own pace, slowly at first and quickly at the last, so the
 * figure is stirred like sand and settles back.
 * When the page opens the grains start scattered and gather into the figure.
 *
 * The stars round the figure are a picture of their own (stars-1x.webp, cut out
 * of the same reference by the same script) and grains like the rest, but they
 * are laid on the page without the figure's breathing: the owner asked for the
 * stars to hold still while everything else swells and settles.
 *
 * The motion is worked out in JavaScript (a quarter of a million grains on a
 * desktop, a quarter of that on touch screens) and only while something is
 * out of place: a settled figure costs one draw call and nothing else.
 */

/** The picture the grains are read from, and its size. */
const SOURCE = '/hero/figure-1x.webp'
/** The reference's stars, the same size, lying exactly over it. They do not breathe. */
const STARS = '/hero/stars-1x.webp'
/**
 * The character's outline alone, the same size: white where a pixel's light is one of the body's own lines (not the
 * comet lines round it, the light under the hand or any glow). The second body is the figure seen through this.
 */
const OUTLINE = '/hero/outline-1x.png'
export const FIGURE_W = 942
export const FIGURE_H = 1200
/**
 * How much of the picture's height is the figure's box on the page (the hero's [data-strands-figure], whose
 * proportions are 942 by 863): the reference, down to the hips. The rows under that are the legs, which hang out
 * below the box, past the foot of the hero and a little way into what follows it. The owner asked for exactly
 * that: the character where and as large as it was, and the legs added underneath.
 */
export const BOX_H = 863
/**
 * Pixels fainter than this (alpha, 0..255) are left out. It was 20 for the first character, whose haze would have made
 * far too many grains lower down. The second character stands on clean black: at 20 the faint outer reach of its glow
 * ended in a step that showed as an edge round it, and at 6 it has fewer grains than the first had (about 218,000).
 * The stars are small and faint, and have a floor of their own.
 */
const FLOOR = 6
const STAR_FLOOR = 8
/**
 * How the grains move. The pointer does not hold them off: standing still it does nothing. Moving, it carries the
 * grains within REACH along with it (DRAG) and throws them a little outward (SCATTER_PUSH), more the faster it goes.
 */
const REACH = 96
const DRAG = 6.2
const SCATTER_PUSH = 1750
/** The pointer speed (picture pixels a second) at which its push is at full strength. */
const FULL_SPEED = 1000
/**
 * The way home is slow, then quick. Far from home a grain is on a weak spring in thin air, so it drifts and wanders
 * (SPRING_FAR, AIR_FAR, WANDER) and the figure takes its time coming together. Within NEAR pixels of home the spring
 * and the air both stiffen sharply (SPRING_NEAR, AIR_NEAR), so the last stretch, where a figure of nearly-home grains
 * would look pixelated, is over in a moment.
 */
const SPRING_FAR = [1.6, 4.2] as const
const SPRING_NEAR = 150
const AIR_FAR = 1.5
const AIR_NEAR = 20
const NEAR = 9
const WANDER = 46
/** How far from home the grains start when the page opens. */
const SCATTER = 190
/** Room round the picture, in its pixels, for grains that have been pushed past its edge. */
const MARGIN = 72
/** For how long a grain that has been stirred goes on leaving a trail, s; and for how long after the last has landed the trails are given to fade. */
const TRAIL = 0.2
const LINGER = 1.3
/** How far to one side the figure's second body stands, as a share of the texture's width: about a twentieth of its head's width, as in the owner's clip. */
const TWIN = 0.0087
/** How bright the second body is beside the first. */
const TWIN_LIGHT = 0.62

/*
 * Drawn in two steps. The grains are first drawn into a texture the size of
 * the picture (plus a margin), one grain to one texel, so at home they land
 * exactly where their pixels were and the texture is the picture again. That
 * texture is then laid on the page like the picture was. Drawing the grains
 * straight to the screen, at whatever size the figure happens to be, lets
 * neighbouring points overlap unevenly and shows as a grid over the figure.
 */
const GRAIN_VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 aHome;
layout(location = 1) in vec2 aOffset;
layout(location = 2) in vec4 aColour;
uniform vec2 uSize;     // the texture's size, in the picture's pixels
uniform float uCell;    // texels' worth of picture a grain covers
out vec3 vColour;
void main() {
  float away = clamp(length(aOffset) / 36.0, 0.0, 1.0);
  vec2 p = (aHome + aOffset + ${MARGIN}.0) / uSize;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  // A grain knocked loose shows a little larger and brighter, or the faint ones would vanish in flight
  gl_PointSize = 1.0 + (0.9 / uCell) * away;
  vColour = aColour.rgb * (1.0 + 0.9 * away);
}
`

const GRAIN_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec3 vColour;
out vec4 colour;
void main() {
  colour = vec4(vColour, 1.0);
}
`

// A whole target in one colour, for fading what is in it
const FADE_VERT = /* glsl */ `#version 300 es
layout(location = 0) in vec2 aCorner;
void main() {
  gl_Position = vec4(aCorner * 2.0 - 1.0, 0.0, 1.0);
}
`
const FADE_FRAG = /* glsl */ `#version 300 es
precision mediump float;
uniform vec4 uColour;
out vec4 colour;
void main() {
  colour = uColour;
}
`

const LAY_VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;   // 0..1 across the texture
uniform vec2 uView;
uniform float uScroll;
uniform vec4 uFigure;   // the figure's box: left, top (page px), width, height
uniform vec2 uSize;
uniform float uBreath;  // scale about the chest
out vec2 vUv;
out vec2 vBox;          // the same place in the figure's box, 0..1 across it and down it
out float vY;           // CSS px down the screen
void main() {
  // The texture's corner, as a place in the figure's box (0..1 across it and down it; the legs are past 1, below it,
  // and the margin runs past it on every side)
  vec2 p = (aCorner * uSize - ${MARGIN}.0) / vec2(${FIGURE_W}.0, ${BOX_H}.0);
  vBox = p;
  p = vec2(0.51, 0.62) + (p - vec2(0.51, 0.62)) * uBreath;
  vec2 page = uFigure.xy + p * uFigure.zw;
  gl_Position = vec4(page.x / uView.x * 2.0 - 1.0, 1.0 - (page.y - uScroll) / uView.y * 2.0, 0.0, 1.0);
  vUv = aCorner;
  vY = page.y - uScroll;
}
`

const LAY_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vBox;
in float vY;
uniform sampler2D uGrains;
uniform float uAlpha;
uniform vec3 uFloor;    // the foot of the stage (CSS px down the screen), the height of the fade above it, and how much of it applies
uniform vec3 uHeart;    // the glow at the heart: how strong (0 for none), and the box's height over its width; and how far the picture's edges are feathered
uniform vec3 uVeil;     // a band of shade down the screen: its top and its height (CSS px), and how dark it is at its darkest
uniform vec4 uTwin;     // the second body: how far aside it stands (a share of the texture's width); how much of it there is, 0..1; how much of the dust is cleared away, 0..1; 1 for the stars
uniform sampler2D uOutline;  // the character's outline (OUTLINE), in the picture's own coordinates
uniform vec2 uSize;
out vec4 colour;

void main() {
  // Opacity is the brightest channel, so the colour is a valid premultiplied one (see the strands' shader for why not 0).
  // (The first character's streaks stopped along a line the owner drew under it, first here and then in its
  // picture. The second character, 2026-12-13, has nothing trailing under it and no such line: its picture ends
  // in a fade at the waist, assets-src/scripts/hero-figure.py.)
  // Among the crowd the figure ends where the crowd does: faded out above the foot of the stage (see crowd.ts)
  float kept = mix(1.0, smoothstep(uFloor.x, uFloor.x - uFloor.y, vY), uFloor.z);
  // In the hero the picture runs off the screen's edge. Once it leaves that edge its own edges would show, where
  // the light in it is cut off square: it is let fade toward them instead
  // (the reference stops at 0.96 of the way across the box, so that is where the right edge is)
  float edges = smoothstep(0.0, 0.16, vBox.x) * smoothstep(0.96, 0.78, vBox.x) * smoothstep(0.0, 0.07, vBox.y);
  kept *= mix(1.0, edges, uHeart.z);
  // On a phone the hero's words lie over the figure, which is darkened under them (the page's .hero-shade, done here
  // so that the headline, which is drawn on this canvas while it melts, is not darkened with it)
  float veilT = (vY - uVeil.x) / uVeil.y;
  kept *= 1.0 - uVeil.z * clamp(veilT / 0.36, 0.0, 1.0) * clamp((1.0 - veilT) / 0.3, 0.0, 1.0);
  // The figure has a second body, after a clip the owner made of the page seen double: the character's outline a
  // little to one side of itself, fainter. Only the outline: the whole picture laid twice doubled the comet lines,
  // the light under the hand and every glow, and read as blur (the owner, 2026-12-13: "the second body should be
  // more of just the character's outline to give it a trippy effect"). The figure itself is the reference as it is.
  // Both hold still (a slight swim that was tried on them was not wanted)
  vec3 first = texture(uGrains, vUv).rgb;
  vec2 aside = vUv - vec2(uTwin.x, 0.0);
  float line = texture(uOutline, (aside * uSize - ${MARGIN}.0) / vec2(${FIGURE_W}.0, ${FIGURE_H}.0)).r;
  vec3 second = texture(uGrains, aside).rgb * line;
  // Among the leads there is one body only (the owner: no second body there, and no trails)
  vec3 lit = first + second * ${TWIN_LIGHT} * uTwin.y;
  // Among the leads most of the purple dust round the figure is cleared away (the owner: it does not fit there):
  // what is faint goes and the lines of light stay; the stars round it are turned well down
  float bright = max(lit.r, max(lit.g, lit.b));
  lit *= mix(1.0, mix(smoothstep(0.06, 0.4, bright), 0.25, uTwin.w), uTwin.z);
  vec3 rgb = lit * uAlpha * kept;
  // The glow at its heart (the page's own, .hero-heart, which cannot follow the figure across the screen)
  float t = length((vBox - vec2(0.51, 0.5)) * vec2(1.0, uHeart.y)) / 0.17;
  vec3 glow = t < 0.45 ? mix(vec3(0.667, 0.69, 1.0) * 0.5, vec3(0.431, 0.463, 1.0) * 0.16, t / 0.45) : vec3(0.431, 0.463, 1.0) * 0.16 * clamp(1.0 - (t - 0.45) / 0.27, 0.0, 1.0);
  rgb += glow * uHeart.x * uAlpha * kept;
  colour = vec4(rgb, min(1.0, max(rgb.r, max(rgb.g, rgb.b))));
}
`

export type FigurePointer = {
  /** Where the pointer is, in the picture's pixels, and how fast it is moving (pixels a second). */
  x: number
  y: number
  vx: number
  vy: number
  /** False when there is no pointer to speak of (it left the window, or has not moved yet). */
  active: boolean
}

export type FigureDraw = {
  width: number
  height: number
  scroll: number
  figureX: number
  figureY: number
  figureW: number
  figureH: number
  breath: number
  alpha: number
  /** The foot of the stage on the screen (CSS px), the height of the fade above it, and how much of that fade applies (0..1). */
  floorY: number
  floorSpan: number
  floorOn: number
  /** How bright the glow at the heart is, 0..1 (it breathes). */
  heart: number
  /** The band of shade under the hero's words on a phone: its top and height on the screen (CSS px) and its darkness, 0..1. */
  veilY: number
  veilSpan: number
  veil: number
  /** How far the picture's own edges are feathered, 0..1: not at all in the hero, where they are off the screen. */
  edges: number
  /** Seconds, for the fading of the trails the stirred grains leave. */
  time: number
  /** How much of the dust round the figure is cleared away, 0..1 (among the leads). */
  dust: number
  /** How much of the second body there is, 0..1: all of it in the hero, none among the leads. Stirred grains leave trails only where it is whole. */
  twin: number
}

export type FigureGrains = {
  /** True once the picture has been read and the grains exist. */
  readonly ready: boolean
  /** Lets the scattered grains start gathering (called when the preloader lifts). */
  gather(): void
  step(dt: number, pointer: FigurePointer): void
  draw(f: FigureDraw): void
  dispose(): void
}

export function createFigureGrains(gl: WebGL2RenderingContext, opts: { coarse: boolean }): FigureGrains | null {
  const made: (WebGLProgram | WebGLShader)[] = []
  const build = (vert: string, frag: string) => {
    const program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      made.push(shader)
    }
    gl.linkProgram(program)
    made.push(program)
    return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
  }
  const grains = build(GRAIN_VERT, GRAIN_FRAG)
  const lay = build(LAY_VERT, LAY_FRAG)
  const fade = build(FADE_VERT, FADE_FRAG)
  if (!grains || !lay || !fade) {
    console.warn('figure grains: shaders did not link')
    return null
  }
  const u = (program: WebGLProgram, name: string) => gl.getUniformLocation(program, name)
  const loc = {
    grainSize: u(grains, 'uSize'),
    grainCell: u(grains, 'uCell'),
    view: u(lay, 'uView'),
    scroll: u(lay, 'uScroll'),
    figure: u(lay, 'uFigure'),
    size: u(lay, 'uSize'),
    breath: u(lay, 'uBreath'),
    alpha: u(lay, 'uAlpha'),
    floor: u(lay, 'uFloor'),
    heart: u(lay, 'uHeart'),
    veil: u(lay, 'uVeil'),
    twin: u(lay, 'uTwin'),
    outline: u(lay, 'uOutline'),
    laySize: u(lay, 'uSize'),
    fade: u(fade, 'uColour'),
    texture: u(lay, 'uGrains'),
  }

  // One grain per pixel on a desktop; one per four on touch screens, drawn twice the size
  const cell = opts.coarse ? 2 : 1
  let count = 0
  let home = new Float32Array(0)
  let offset = new Float32Array(0)
  let velocity = new Float32Array(0)
  let stiffness = new Float32Array(0)
  let vao: WebGLVertexArrayObject | null = null
  // The texture the grains are drawn into, and the square it is laid on the page with
  const texW = Math.round((FIGURE_W + MARGIN * 2) / cell)
  const texH = Math.round((FIGURE_H + MARGIN * 2) / cell)
  // Two of them: the figure, which breathes, and the stars, which do not
  const layer = () => {
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, texW, texH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const target = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { texture, target }
  }
  const body = layer()
  const stars = layer()
  // The outline, one texel of nothing until its picture arrives (no second body meanwhile)
  const outlineTexture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, outlineTexture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const outlineImage = new Image()
  outlineImage.decoding = 'async'
  outlineImage.onload = () => {
    if (disposed) return
    gl.bindTexture(gl.TEXTURE_2D, outlineTexture)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, outlineImage)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL)
  }
  outlineImage.src = OUTLINE
  /** How many of the grains are the figure's; the rest, after them, are the stars. */
  let bodyCount = 0
  const square = gl.createVertexArray()
  const corners = gl.createBuffer()
  gl.bindVertexArray(square)
  gl.bindBuffer(gl.ARRAY_BUFFER, corners)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindVertexArray(null)
  /** True while the texture holds the grains as they are now. */
  let fresh = false
  /** The grains have gathered once: from then on, stirred, they leave trails. `linger`: seconds of trail still to fade. */
  let landed = false
  let linger = 0
  let drawnAt = 0
  let offsetBuffer: WebGLBuffer | null = null
  const buffers: WebGLBuffer[] = []
  let ready = false
  let gathering = false
  let awake = true
  let clock = 0
  let disposed = false

  const homes: number[] = []
  const colours: number[] = []
  /** Reads a picture's lit pixels into the lists of grains. */
  const read = (picture: HTMLImageElement, floor: number) => {
    const canvas = document.createElement('canvas')
    canvas.width = FIGURE_W
    canvas.height = FIGURE_H
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.drawImage(picture, 0, 0, FIGURE_W, FIGURE_H)
    const px = ctx.getImageData(0, 0, FIGURE_W, FIGURE_H).data
    for (let y = 0; y < FIGURE_H; y += cell) {
      for (let x = 0; x < FIGURE_W; x += cell) {
        // The light of the cell: its pixels averaged, colour already multiplied by opacity
        let r = 0
        let g = 0
        let b = 0
        let a = 0
        for (let dy = 0; dy < cell; dy++) {
          for (let dx = 0; dx < cell; dx++) {
            const i = (Math.min(FIGURE_H - 1, y + dy) * FIGURE_W + Math.min(FIGURE_W - 1, x + dx)) * 4
            const alpha = px[i + 3] / 255
            r += px[i] * alpha
            g += px[i + 1] * alpha
            b += px[i + 2] * alpha
            a += px[i + 3]
          }
        }
        const n = cell * cell
        if (a / n < floor) continue
        homes.push(x + cell / 2, y + cell / 2)
        colours.push(Math.round(r / n), Math.round(g / n), Math.round(b / n), 255)
      }
    }
  }

  // Both pictures are waited for (the stars' failing to arrive only means a figure without them)
  const image = new Image()
  const starImage = new Image()
  image.decoding = starImage.decoding = 'async'
  let waiting = 2
  let starsArrived = false
  const arrived = () => {
    if (--waiting > 0 || disposed) return
    read(image, FLOOR)
    bodyCount = homes.length / 2
    if (starsArrived) read(starImage, STAR_FLOOR)
    count = homes.length / 2
    home = new Float32Array(homes)
    offset = new Float32Array(count * 2)
    velocity = new Float32Array(count * 2)
    stiffness = new Float32Array(count)
    // A fixed scatter, so the opening is the same on every visit
    let seed = 0x2f6e2b1
    const random = () => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    for (let i = 0; i < count; i++) {
      stiffness[i] = SPRING_FAR[0] + (SPRING_FAR[1] - SPRING_FAR[0]) * random()
      const angle = random() * Math.PI * 2
      const far = SCATTER * Math.sqrt(random())
      offset[i * 2] = Math.cos(angle) * far
      offset[i * 2 + 1] = Math.sin(angle) * far * 0.7 + SCATTER * 0.25
    }

    vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    const make = (data: ArrayBufferView, usage: number) => {
      const buffer = gl.createBuffer()!
      buffers.push(buffer)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, data, usage)
      return buffer
    }
    make(home, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    offsetBuffer = make(offset, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0)
    make(new Uint8Array(colours), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(2)
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0)
    gl.bindVertexArray(null)
    ready = true
  }
  image.onload = arrived
  starImage.onload = () => {
    starsArrived = true
    arrived()
  }
  starImage.onerror = arrived
  image.src = SOURCE
  starImage.src = STARS

  return {
    get ready() {
      return ready
    },
    gather() {
      if (gathering) return
      gathering = true
      awake = true
    },
    step(dt, pointer) {
      if (!ready || !gathering) return
      const speed = Math.hypot(pointer.vx, pointer.vy)
      const stirring =
        pointer.active &&
        speed > 20 &&
        pointer.x > -REACH &&
        pointer.x < FIGURE_W + REACH &&
        pointer.y > -REACH &&
        pointer.y < FIGURE_H + REACH
      if (!awake && !stirring) return
      clock += dt
      const reach2 = REACH * REACH
      const near2 = NEAR * NEAR
      // The pointer's own speed is capped, so a flick across the figure does not fling grains off the screen
      const cap = speed > 1800 ? 1800 / speed : 1
      const pvx = pointer.vx * cap
      const pvy = pointer.vy * cap
      const force = Math.min(1, speed / FULL_SPEED)
      let moving = false
      for (let i = 0, j = 0; i < count; i++, j += 2) {
        const ox = offset[j]
        const oy = offset[j + 1]
        let vx = velocity[j]
        let vy = velocity[j + 1]
        let ax = 0
        let ay = 0
        let touched = false
        if (stirring) {
          const dx = home[j] + ox - pointer.x
          const dy = home[j + 1] + oy - pointer.y
          const d2 = dx * dx + dy * dy
          if (d2 < reach2) {
            const d = Math.sqrt(d2) + 0.001
            const fall = (1 - d / REACH) ** 2
            ax = (pvx - vx) * DRAG * fall + (dx / d) * SCATTER_PUSH * fall * force
            ay = (pvy - vy) * DRAG * fall + (dy / d) * SCATTER_PUSH * fall * force
            touched = true
          }
        }
        const away2 = ox * ox + oy * oy
        if (!touched && away2 === 0 && vx === 0 && vy === 0) continue
        // 1 at home, falling to nothing a few pixels out: how much of the quick last stretch applies
        const close = 1 / (1 + away2 / near2)
        const spring = stiffness[i] + SPRING_NEAR * close * close
        ax -= ox * spring
        ay -= oy * spring
        // Out in the open the grains wander, each on its own slow circle, so the cloud keeps moving as it drifts back
        const loose = (1 - close) * WANDER
        const phase = stiffness[i] * 9
        ax += Math.sin(clock * 1.3 + phase) * loose
        ay += Math.cos(clock * 1.1 + phase * 1.7) * loose
        const keep = Math.exp(-(AIR_FAR + (AIR_NEAR - AIR_FAR) * close) * dt)
        vx = (vx + ax * dt) * keep
        vy = (vy + ay * dt) * keep
        let nx = ox + vx * dt
        let ny = oy + vy * dt
        // Half a pixel from home and nearly still: it has landed
        if (!touched && nx * nx + ny * ny < 0.25 && vx * vx + vy * vy < 36) {
          nx = ny = vx = vy = 0
        } else moving = true
        offset[j] = nx
        offset[j + 1] = ny
        velocity[j] = vx
        velocity[j + 1] = vy
      }
      awake = moving
      fresh = false
      if (!moving) landed = true
      else if (landed) linger = LINGER
      gl.bindBuffer(gl.ARRAY_BUFFER, offsetBuffer)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, offset)
    },
    draw(f) {
      if (!ready || f.alpha <= 0.003) return
      // The grains into their texture, but only when one has moved since it was last drawn
      const dt = Math.max(0, Math.min(0.05, f.time - drawnAt))
      drawnAt = f.time
      if (!fresh || linger > 0) {
        // Stirred by the pointer, the grains leave tracers: what was in the texture is not wiped but let fade, and the
        // grains are drawn over it wherever they are brighter than what is left, so each trails its own light
        // behind it. Once all have landed and the trails have had time to go, the texture is drawn clean again.
        linger -= dt
        const tracing = linger > 0 && f.twin > 0.999
        gl.viewport(0, 0, texW, texH)
        gl.clearColor(0, 0, 0, 1)
        const keep = Math.exp(-dt / TRAIL)
        for (const [layer, first, n] of [[body, 0, bodyCount], [stars, bodyCount, count - bodyCount]] as const) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, layer.target)
          if (tracing) {
            gl.useProgram(fade)
            gl.bindVertexArray(square)
            // Dimmed by a share, then by a hair more: a share alone never gets the last of it to black
            gl.blendFunc(gl.ZERO, gl.CONSTANT_COLOR)
            gl.blendColor(keep, keep, keep, 1)
            gl.uniform4f(loc.fade, 0, 0, 0, 0)
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
            gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT)
            gl.blendFunc(gl.ONE, gl.ONE)
            gl.uniform4f(loc.fade, 1.5 / 255, 1.5 / 255, 1.5 / 255, 0)
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
            gl.blendEquation(gl.MAX)
          } else gl.clear(gl.COLOR_BUFFER_BIT)
          gl.useProgram(grains)
          gl.uniform2f(loc.grainSize, FIGURE_W + MARGIN * 2, FIGURE_H + MARGIN * 2)
          gl.uniform1f(loc.grainCell, cell)
          gl.bindVertexArray(vao)
          if (n > 0) gl.drawArrays(gl.POINTS, first, n)
          gl.blendEquation(gl.FUNC_ADD)
          gl.blendFunc(gl.ONE, gl.ONE)
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
        fresh = true
      }
      gl.useProgram(lay)
      gl.uniform2f(loc.view, f.width, f.height)
      gl.uniform1f(loc.scroll, f.scroll)
      gl.uniform4f(loc.figure, f.figureX, f.figureY, f.figureW, f.figureH)
      gl.uniform2f(loc.size, FIGURE_W + MARGIN * 2, FIGURE_H + MARGIN * 2)
      gl.uniform1f(loc.alpha, f.alpha)
      gl.uniform3f(loc.floor, f.floorY, f.floorSpan, f.floorOn)
      gl.uniform3f(loc.veil, f.veilY, Math.max(1, f.veilSpan), f.veil)
      gl.uniform2f(loc.laySize, FIGURE_W + MARGIN * 2, FIGURE_H + MARGIN * 2)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, outlineTexture)
      gl.uniform1i(loc.outline, 1)
      gl.activeTexture(gl.TEXTURE0)
      gl.uniform1i(loc.texture, 0)
      gl.bindVertexArray(square)
      // The figure, breathing; then the stars over it, which hold still (the canvas adds light to light)
      gl.uniform1f(loc.breath, f.breath)
      gl.uniform3f(loc.heart, f.heart, f.figureH / f.figureW, f.edges)
      gl.uniform4f(loc.twin, TWIN, f.twin, f.dust, 0)
      gl.bindTexture(gl.TEXTURE_2D, body.texture)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      if (count > bodyCount) {
        gl.uniform1f(loc.breath, 1)
        gl.uniform3f(loc.heart, 0, 1, f.edges)
        gl.uniform4f(loc.twin, TWIN, f.twin, f.dust, 1)
        gl.bindTexture(gl.TEXTURE_2D, stars.texture)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      gl.bindVertexArray(null)
      // Leave the second unit empty, so nothing else drawn on this canvas samples the outline by accident
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, null)
      gl.activeTexture(gl.TEXTURE0)
    },
    dispose() {
      disposed = true
      image.onload = starImage.onload = starImage.onerror = outlineImage.onload = null
      gl.deleteTexture(outlineTexture)
      for (const b of buffers) gl.deleteBuffer(b)
      if (vao) gl.deleteVertexArray(vao)
      gl.deleteBuffer(corners)
      gl.deleteVertexArray(square)
      for (const one of [body, stars]) {
        gl.deleteFramebuffer(one.target)
        gl.deleteTexture(one.texture)
      }
      for (const thing of made) thing instanceof WebGLProgram ? gl.deleteProgram(thing) : gl.deleteShader(thing)
    },
  }
}
