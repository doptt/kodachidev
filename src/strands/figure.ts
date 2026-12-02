/**
 * The hero's figure as grains of light the pointer can push about.
 *
 * The picture of the figure (public/hero/figure-1x.webp) is read once, and
 * every pixel of it that carries light becomes a grain: a point with that
 * pixel's colour and a home at that pixel's place. Left alone, the grains sit
 * at home and the points add up to the picture again. A moving pointer
 * carries the grains near it along and throws them a little aside, and a spring brings each one
 * home at its own pace, slowly at first and quickly at the last, so the
 * figure is stirred like sand and settles back.
 * When the page opens the grains start scattered and gather into the figure.
 *
 * The motion is worked out in JavaScript (a quarter of a million grains on a
 * desktop, a quarter of that on touch screens) and only while something is
 * out of place: a settled figure costs one draw call and nothing else.
 */

/** The picture the grains are read from, and its size. */
const SOURCE = '/hero/figure-1x.webp'
export const FIGURE_W = 942
export const FIGURE_H = 863
/** Pixels fainter than this (alpha, 0..255) are left out. */
const FLOOR = 20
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

const LAY_VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;   // 0..1 across the texture
uniform vec2 uView;
uniform float uScroll;
uniform vec4 uFigure;   // the picture's box: left, top (page px), width, height
uniform vec2 uSize;
uniform float uBreath;  // scale about the chest
out vec2 vUv;
void main() {
  // The texture's corner, as a place in the picture (0..1, running past it into the margin)
  vec2 p = (aCorner * uSize - ${MARGIN}.0) / vec2(${FIGURE_W}.0, ${FIGURE_H}.0);
  p = vec2(0.51, 0.62) + (p - vec2(0.51, 0.62)) * uBreath;
  vec2 page = uFigure.xy + p * uFigure.zw;
  gl_Position = vec4(page.x / uView.x * 2.0 - 1.0, 1.0 - (page.y - uScroll) / uView.y * 2.0, 0.0, 1.0);
  vUv = aCorner;
}
`

const LAY_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uGrains;
uniform float uAlpha;
out vec4 colour;
void main() {
  // Opacity is the brightest channel, so the colour is a valid premultiplied one (see the strands' shader for why not 0)
  // The streaks that trail from the figure stop where the strands do: along the line the owner drew under it
  // (the same line as in strands/shaders.ts, in the figure's box), over a short fade
  vec2 along = normalize(vec2(0.64, 0.16));
  float past = dot(vUv - vec2(0.03, 0.81), vec2(-along.y, along.x));
  vec3 rgb = texture(uGrains, vUv).rgb * uAlpha * (1.0 - smoothstep(-0.05, 0.012, past));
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
  if (!grains || !lay) {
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
  let offsetBuffer: WebGLBuffer | null = null
  const buffers: WebGLBuffer[] = []
  let ready = false
  let gathering = false
  let awake = true
  let clock = 0
  let disposed = false

  const image = new Image()
  image.decoding = 'async'
  image.onload = () => {
    if (disposed) return
    const canvas = document.createElement('canvas')
    canvas.width = FIGURE_W
    canvas.height = FIGURE_H
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.drawImage(image, 0, 0, FIGURE_W, FIGURE_H)
    const px = ctx.getImageData(0, 0, FIGURE_W, FIGURE_H).data

    const homes: number[] = []
    const colours: number[] = []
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
        if (a / n < FLOOR) continue
        homes.push(x + cell / 2, y + cell / 2)
        colours.push(Math.round(r / n), Math.round(g / n), Math.round(b / n), 255)
      }
    }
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
  image.src = SOURCE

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
      gl.bindBuffer(gl.ARRAY_BUFFER, offsetBuffer)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, offset)
    },
    draw(f) {
      if (!ready || f.alpha <= 0.003) return
      // The grains into their texture, but only when one has moved since it was last drawn
      if (!fresh) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target)
        gl.viewport(0, 0, texW, texH)
        gl.clearColor(0, 0, 0, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.useProgram(grains)
        gl.uniform2f(loc.grainSize, FIGURE_W + MARGIN * 2, FIGURE_H + MARGIN * 2)
        gl.uniform1f(loc.grainCell, cell)
        gl.bindVertexArray(vao)
        gl.drawArrays(gl.POINTS, 0, count)
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
        fresh = true
      }
      gl.useProgram(lay)
      gl.uniform2f(loc.view, f.width, f.height)
      gl.uniform1f(loc.scroll, f.scroll)
      gl.uniform4f(loc.figure, f.figureX, f.figureY, f.figureW, f.figureH)
      gl.uniform2f(loc.size, FIGURE_W + MARGIN * 2, FIGURE_H + MARGIN * 2)
      gl.uniform1f(loc.breath, f.breath)
      gl.uniform1f(loc.alpha, f.alpha)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.uniform1i(loc.texture, 0)
      gl.bindVertexArray(square)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      gl.bindVertexArray(null)
    },
    dispose() {
      disposed = true
      image.onload = null
      for (const b of buffers) gl.deleteBuffer(b)
      if (vao) gl.deleteVertexArray(vao)
      gl.deleteBuffer(corners)
      gl.deleteVertexArray(square)
      gl.deleteFramebuffer(target)
      gl.deleteTexture(texture)
      for (const thing of made) thing instanceof WebGLProgram ? gl.deleteProgram(thing) : gl.deleteShader(thing)
    },
  }
}
