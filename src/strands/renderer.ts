import { createFigureGrains, type FigureGrains } from './figure'
import { FRAG, VERT } from './shaders'

/** Ribbons, and fibres in each. Thirty-odd hairlines in all. */
const RIBBONS = 5
const FIBRES = 6
/** Samples along one fibre. The first part (the orbit, a third of the fibre's length) curves hardest. */
const SAMPLES = 720
/** Half width of a fibre's strip in CSS px: almost all of it is the soft halo round a hairline. */
const WIDTH = 8
/** White where the figure's body is (assets-src/scripts/hero-mask.py). */
const BODY = '/hero/body.png'

/** Everything the picture depends on, set by the driver each frame. Lengths are CSS px, positions page px. */
export type StrandsFrame = {
  width: number
  height: number
  scroll: number
  time: number
  flow: number
  figureX: number
  figureY: number
  figureW: number
  figureH: number
  heartX: number
  heartY: number
  size: number
  startY: number
  endX: number
  endY: number
  goldFrom: number
  goldTo: number
  head: number
  spin: number
  open: number
  /** The figure's grains: how visible they are, and the scale of its breathing. */
  figureAlpha: number
  breath: number
}

export type StrandsRenderer = {
  /** The figure, as grains the pointer can push about (figure.ts). Null if its shader failed. */
  readonly figure: FigureGrains | null
  resize(width: number, height: number, dpr: number): void
  draw(frame: StrandsFrame): void
  clear(): void
  dispose(): void
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  return shader
}

/**
 * Draws the strands on a transparent canvas laid over the page's background.
 * Returns null where WebGL2 is missing or the program does not link: the hero
 * then has only the figure's picture, which carries strands of its own.
 */
export function createStrands(canvas: HTMLCanvasElement): StrandsRenderer | null {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: false, stencil: false, powerPreference: 'high-performance' })
  // The same graphics card as the site's other canvases ask for: on a laptop with two, a canvas that asks for the
  // other one makes the browser switch cards, which stalls the page and drops every WebGL context on it
  // A context that is lost right now cannot build anything: the driver waits for it to come back and tries again
  if (!gl || gl.isContextLost()) return null

  const program = gl.createProgram()!
  const vs = compile(gl, gl.VERTEX_SHADER, VERT)
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG)
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  // The program is small; asking for its status here costs a few milliseconds, once, behind the preloader
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('strands: shader did not link', gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs))
    return null
  }

  const figure = createFigureGrains(gl, { coarse: window.matchMedia('(pointer: coarse)').matches })

  // One strip per fibre, joined into a single draw by repeating the end vertices (degenerate triangles)
  const fibres = RIBBONS * FIBRES
  const perFibre = SAMPLES * 2 + 2
  const data = new Float32Array(fibres * perFibre * 5)
  let o = 0
  const put = (s: number, side: number, r: number, j: number, seed: number) => {
    data[o++] = s
    data[o++] = side
    data[o++] = r
    data[o++] = j
    data[o++] = seed
  }
  for (let r = 0; r < RIBBONS; r++) {
    for (let f = 0; f < FIBRES; f++) {
      const j = (f / (FIBRES - 1)) * 2 - 1
      // A fixed scatter, so the picture is the same on every visit
      const seed = (Math.sin((r * 7 + f) * 12.9898 + 4.1) * 43758.5453) % 1
      const sd = Math.abs(seed)
      put(0, -1, r, j, sd)
      for (let i = 0; i < SAMPLES; i++) {
        // More samples early on, where the orbit turns tightly
        const k = i / (SAMPLES - 1)
        const s = k < 0.45 ? (k / 0.45) * 0.36 : 0.36 + ((k - 0.45) / 0.55) * 0.64
        put(s, -1, r, j, sd)
        put(s, 1, r, j, sd)
      }
      put(1, 1, r, j, sd)
    }
  }

  const vao = gl.createVertexArray()
  const buffer = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
  const stride = 5 * 4
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 1, gl.FLOAT, false, stride, 0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 1, gl.FLOAT, false, stride, 4)
  gl.enableVertexAttribArray(2)
  gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 8)
  gl.bindVertexArray(null)

  const u = (name: string) => gl.getUniformLocation(program, name)
  const loc = {
    view: u('uView'),
    scroll: u('uScroll'),
    time: u('uTime'),
    flow: u('uFlow'),
    heart: u('uHeart'),
    size: u('uSize'),
    startY: u('uStartY'),
    end: u('uEnd'),
    gold: u('uGold'),
    head: u('uHead'),
    spin: u('uSpin'),
    open: u('uOpen'),
    width: u('uWidth'),
    figure: u('uFigure'),
    gain: u('uGain'),
    body: u('uBody'),
  }

  // The figure's body (a small mask). Until it has loaded nothing is hidden.
  const body = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, body)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
  const image = new Image()
  image.onload = () => {
    if (gl.isContextLost()) return
    gl.bindTexture(gl.TEXTURE_2D, body)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }
  image.src = BODY

  // The browser can take the context away (a GPU reset, a window moved to a screen on another graphics card) and
  // hand it back later: everything made on it is gone by then, so the driver (Strands.tsx) listens for both and
  // builds a new renderer on the same canvas
  return {
    figure,
    resize(width, height, dpr) {
      const w = Math.max(1, Math.round(width * dpr))
      const h = Math.max(1, Math.round(height * dpr))
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
    },
    draw(f) {
      if (gl.isContextLost()) return
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      // The figure first, then the strands over it
      figure?.draw({ width: f.width, height: f.height, scroll: f.scroll, figureX: f.figureX, figureY: f.figureY, figureW: f.figureW, figureH: f.figureH, breath: f.breath, alpha: f.figureAlpha })
      gl.useProgram(program)
      gl.uniform2f(loc.view, f.width, f.height)
      gl.uniform1f(loc.scroll, f.scroll)
      gl.uniform1f(loc.time, f.time)
      gl.uniform1f(loc.flow, f.flow)
      gl.uniform2f(loc.heart, f.heartX, f.heartY)
      gl.uniform1f(loc.size, f.size)
      gl.uniform1f(loc.startY, f.startY)
      gl.uniform2f(loc.end, f.endX, f.endY)
      gl.uniform2f(loc.gold, f.goldFrom, f.goldTo)
      gl.uniform1f(loc.head, f.head)
      gl.uniform1f(loc.spin, f.spin)
      gl.uniform1f(loc.open, f.open)
      gl.uniform1f(loc.width, WIDTH)
      gl.uniform1f(loc.gain, Math.min(1, Math.max(0.5, f.width / 1100)))
      gl.uniform4f(loc.figure, f.figureX, f.figureY, f.figureW, f.figureH)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, body)
      gl.uniform1i(loc.body, 0)
      gl.bindVertexArray(vao)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, fibres * perFibre)
      gl.bindVertexArray(null)
    },
    clear() {
      if (gl.isContextLost()) return
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    },
    dispose() {
      // On a lost context the deletes do nothing, which is what is wanted
      figure?.dispose()
      image.onload = null
      gl.deleteTexture(body)
      gl.deleteBuffer(buffer)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    },
  }
}
