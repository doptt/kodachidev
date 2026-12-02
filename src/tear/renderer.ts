import { FRAG, VERT } from './shaders'
import { RANGE, bakeShape, branches, spine } from './shape'

/** Samples along the tear in the strip its shape is read from: about one a pixel on a laptop screen. */
const SHAPE_SAMPLES = 4096

/** Everything the picture depends on, set by the driver each frame. Lengths are CSS px. */
export type TearFrameInput = {
  width: number
  height: number
  time: number
  spark: number
  reach: number
  open: number
  zoom: number
  roll: number
  flood: number
  lines: number
}

export type TearRenderer = {
  /** True once the shader has compiled and the scene can draw. */
  readonly ready: boolean
  /** True if the shader failed: the scene can never draw. */
  readonly failed: boolean
  resize(width: number, height: number, dpr: number): void
  draw(frame: TearFrameInput): void
  clear(): void
  dispose(): void
}

const UNIFORMS = [
  'uView',
  'uPx',
  'uTime',
  'uSpark',
  'uReach',
  'uOpen',
  'uZoom',
  'uRoll',
  'uFlood',
  'uLines',
  'uShape',
  'uRange',
  'uBranch',
  'uBranchLen',
  'uTips',
] as const

/**
 * Draws the tear on a transparent canvas of its own, laid in the pinned
 * stage. Returns null where there is no WebGL2. The shader is compiled in the
 * background where the browser can (asking whether it has finished is free;
 * asking whether it worked before then would stall the page until it had), so
 * `ready` is false for the first moments.
 */
export function createTear(canvas: HTMLCanvasElement): TearRenderer | null {
  // The same graphics card as every other canvas on the page asks for: on a laptop with two, a canvas that asks
  // for the other makes the browser switch cards, which drops every WebGL context on the page
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })
  if (!gl || gl.isContextLost()) return null

  const vs = gl.createShader(gl.VERTEX_SHADER)!
  const fs = gl.createShader(gl.FRAGMENT_SHADER)!
  const program = gl.createProgram()!
  gl.shaderSource(vs, VERT)
  gl.shaderSource(fs, FRAG)
  gl.compileShader(vs)
  gl.compileShader(fs)
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  const parallel = gl.getExtension('KHR_parallel_shader_compile')

  const vao = gl.createVertexArray()
  // The tear's shape, worked out once (shape.ts). Half floats: filtered in every WebGL2, and an upload needs no extension.
  const strip = bakeShape(Math.min(SHAPE_SAMPLES, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number))
  const shape = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, shape)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, strip.width, strip.height, 0, gl.RGBA, gl.FLOAT, strip.data)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  // The fractures depend on the screen's proportions: worked out again when those change
  const branchAt = new Float32Array(24)
  const branchLen = new Float32Array(6)
  let branchesFor = -1
  let loc: Record<string, WebGLUniformLocation | null> | null = null
  let failed = false
  let px = 1

  /** Looks at the program once the driver has finished with it. */
  const settle = () => {
    if (loc || failed) return
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      failed = true
      if (!gl.isContextLost()) console.warn('tear: shader did not link', gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs))
      return
    }
    loc = {}
    for (const name of UNIFORMS) loc[name] = gl.getUniformLocation(program, name)
  }

  return {
    get ready() {
      settle()
      return !!loc
    },
    get failed() {
      settle()
      return failed
    },
    resize(width, height, dpr) {
      px = dpr
      const w = Math.max(1, Math.round(width * dpr))
      const h = Math.max(1, Math.round(height * dpr))
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
    },
    draw(f) {
      settle()
      if (!loc || gl.isContextLost()) return
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.disable(gl.DEPTH_TEST)
      gl.disable(gl.BLEND)
      gl.useProgram(program)
      gl.uniform2f(loc.uView, f.width, f.height)
      gl.uniform1f(loc.uPx, canvas.height / Math.max(1, f.height) || px)
      gl.uniform1f(loc.uTime, f.time)
      gl.uniform1f(loc.uSpark, f.spark)
      gl.uniform1f(loc.uReach, f.reach)
      const ax = (0.5 * f.width) / Math.max(1, f.height)
      if (ax !== branchesFor) {
        branchesFor = ax
        branches(ax).forEach((b, i) => {
          branchAt.set([b.x, b.y, b.dx, b.dy], i * 4)
          branchLen[i] = b.length
        })
      }
      gl.uniform4fv(loc.uBranch, branchAt)
      gl.uniform1fv(loc.uBranchLen, branchLen)
      const tip = f.reach * (ax * 1.25 + 0.05)
      gl.uniform4f(loc.uTips, -tip, spine(-tip), tip, spine(tip))
      gl.uniform1f(loc.uRange, RANGE)
      gl.uniform1f(loc.uOpen, f.open)
      gl.uniform1f(loc.uZoom, f.zoom)
      gl.uniform1f(loc.uRoll, f.roll)
      gl.uniform1f(loc.uFlood, f.flood)
      gl.uniform1f(loc.uLines, f.lines)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, shape)
      gl.uniform1i(loc.uShape, 0)
      gl.bindVertexArray(vao)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindVertexArray(null)
    },
    clear() {
      if (gl.isContextLost()) return
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    },
    dispose() {
      gl.deleteTexture(shape)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      // Give the context back at once: a page may hold only so many, and the black hole and the moon are still to come
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
