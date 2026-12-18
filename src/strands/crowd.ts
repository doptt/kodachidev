import type { Lead } from './leads'

/**
 * The crowd round the hero's figure: the leads.
 *
 * Each is a figure of the hero's own build (the long head that narrows to the
 * chin, the short neck, the wide sloping shoulders) and is drawn the way the
 * hero's is: a dark body with light along its outline. Where the hero's light
 * is all colour, theirs is grey, graphite running up to silver, and most of
 * it is the hero's: each is lit along the side that faces the heart, the
 * light running in from the edge and dying away, those nearest take a little
 * of its blue, and those that stand between it and the visitor are dark backs
 * with a lit edge. A faint light of their own from above gives the far ones
 * their crowns and shoulders.
 *
 * Nothing is a picture: a figure is one square, and its outline is worked out
 * in the fragment shader as a distance, which is what lets a row be as far
 * out of focus as its depth asks for, and lets one figure hide the one behind
 * it (they are laid over each other, far to near; the hero's figure and its
 * strands, which are light and hide nothing, are drawn between the rows
 * behind it and the rows in front).
 */

const VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;   // 0..1 across the square
uniform vec2 uView;     // viewport, CSS px
uniform vec2 uCentre;   // the middle of the head, CSS px from the screen's top left
uniform float uUnit;    // CSS px to one head height
out vec2 vP;            // in head heights from the middle of the head, y down
out float vY;           // CSS px down the screen
void main() {
  // Room for the head, the shoulders and the light round them
  vP = mix(vec2(-1.4, -0.9), vec2(1.4, 2.55), aCorner);
  vec2 at = uCentre + vP * uUnit;
  vY = at.y;
  gl_Position = vec4(at.x / uView.x * 2.0 - 1.0, 1.0 - at.y / uView.y * 2.0, 0.0, 1.0);
}
`

const FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
in float vY;
uniform float uUnit;    // CSS px to one head height
uniform float uBlur;    // how out of focus, CSS px
uniform float uSeed;
uniform vec2 uLight;    // which way the heart is from here (unit, y down)
uniform float uNear;    // 0..1: how much of the heart's light reaches this one
uniform float uFront;   // 1 for those who stand between the heart and the visitor
uniform float uShade;   // 0..1: how deep in the dark it stands
uniform float uPop;     // 0 not there .. 1 there (a little past it on the way)
uniform float uLean;    // the head's lean, radians
uniform vec2 uBuild;    // its own build: how wide its shoulders are (about 1), how far down they sit (about 0)
uniform float uTime;
uniform float uPulse;   // the heart's breathing, 0..1
uniform vec3 uFloor;    // where the stage's foot is (CSS px down the screen), and over how far everything fades out above it
uniform float uAlpha;
out vec4 colour;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// The head: a wide crown drawn down to a narrow chin (two circles and what joins them). One unit tall, centred.
float head(vec2 p) {
  const float R1 = 0.385, R2 = 0.1;
  const float H = 1.0 - R1 - R2;
  vec2 q = vec2(abs(p.x), p.y + 0.5 - R1);
  float b = (R1 - R2) / H;
  float a = sqrt(1.0 - b * b);
  float k = dot(q, vec2(-b, a));
  if (k < 0.0) return length(q) - R1;
  if (k > a * H) return length(q - vec2(0.0, H)) - R2;
  return dot(q, vec2(a, b)) - R1;
}

// The neck and the shoulders: a short column; a yoke that falls away from it to the point of each shoulder and is
// round there; and the arms and the body under it, which are gone before they are seen
float bust(vec2 p) {
  float drop = uBuild.y;
  float ax = abs(p.x);
  vec2 n = p - vec2(0.0, clamp(p.y, 0.38, 0.95 + drop));
  float neck = length(n) - 0.098;
  float wide = 0.55 * uBuild.x;
  vec2 s = vec2(max(ax - wide, 0.0), p.y - (1.1 + drop + 0.3 * min(ax, wide)));
  float yoke = length(s) - 0.225;
  vec2 b = vec2(ax - (wide + 0.2 - 0.06 * clamp(p.y - 1.3, 0.0, 1.0)), abs(p.y - (2.1 + drop)) - 0.85);
  float trunk = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.03;
  return smin(neck, smin(yoke, trunk, 0.08), 0.26);
}

float figure(vec2 p) {
  // The head is inclined about its own middle, as the hero's is: the chin swings out to one side of the neck
  vec2 q = p - vec2(0.0, 0.03);
  float c = cos(uLean), s = sin(uLean);
  q = vec2(q.x * c - q.y * s, q.x * s + q.y * c) + vec2(0.0, 0.03);
  return smin(head(q), bust(p), 0.035);
}

void main() {
  // Below where it has faded out, or under the foot of the stage: nothing to draw
  if (vP.y > 2.27 || vY > uFloor.x) discard;
  float d = figure(vP);
  // Well outside it and its light: nothing either
  if (d * uUnit > 0.5 * uUnit + uBlur * 4.0) discard;

  const float E = 0.012;
  vec2 grad = vec2(figure(vP + vec2(E, 0.0)) - d, figure(vP + vec2(0.0, E)) - d) / E;
  float steep = max(length(grad), 1e-3);
  vec2 n = grad / steep;                 // outward
  float px = d / steep * uUnit;          // how far outside the outline, CSS px (inside is negative)

  float soft = max(uBlur, 0.75);
  float body = smoothstep(soft, -soft, px);

  // How it takes the light. A point's direction is the outline's, turned up toward the viewer the deeper inside it
  // is, as a rounded thing's surface is. The heart's light comes along the picture, hardly from in front at all, so
  // it catches the side that faces it and runs out a little way in; those in front have the heart behind them.
  float deep = clamp(-px / (0.3 * uUnit), 0.0, 1.0);
  float z = sqrt(deep * (2.0 - deep));
  vec3 N = normalize(vec3(n * (1.0 - z), z + 0.04));
  vec3 L = normalize(vec3(uLight, mix(0.14, -0.5, uFront)));
  float lit = max(dot(N, L), 0.0);
  float rim = pow(1.0 - z, 3.2);
  float facing = smoothstep(-0.35, 0.9, dot(n, uLight));
  // Their own light, from above and faint: it finds the crown and the tops of the shoulders
  float sky = max(dot(N, vec3(0.0, -0.9, 0.43)), 0.0);

  // What reaches it of the heart's: all of it close by, a third far off; the heart breathes, and the light with it
  float reach = mix(0.32, 1.0, uNear) * (0.9 + 0.2 * uPulse);
  // What light it holds is in its head and shoulders, and is gone by the chest
  float held = smoothstep(1.9, -0.2, vP.y);
  // The light of its outline, run a little way into it
  float inner = exp(min(px, 0.0) / (0.07 * uUnit + uBlur));

  const vec3 GRAPHITE = vec3(0.016, 0.017, 0.026);
  const vec3 SLATE = vec3(0.31, 0.33, 0.41);
  const vec3 SILVER = vec3(0.84, 0.86, 0.94);
  const vec3 HEART = vec3(0.56, 0.6, 1.0);
  float shade = mix(1.0, 0.5, uShade);
  vec3 fill = GRAPHITE * (0.4 + 1.0 * held)
    + SLATE * (0.5 * pow(lit, 1.5) * reach + 0.13 * pow(sky, 2.2) * shade * (1.0 - uFront)) * (0.2 + 0.8 * held)
    + SILVER * inner * (0.05 + 0.3 * facing * reach) * held * mix(1.0, 0.45, uFront);
  // Those nearest the heart take a little of its colour where its light falls
  fill = mix(fill, fill * HEART * 1.35, uNear * 0.62 * (0.3 + 0.7 * facing));
  // Paper, not plastic: a breath of grain in the tones
  fill *= 0.9 + 0.2 * noise(vP * uUnit * 0.55 + uSeed * 40.0);
  fill += (hash(gl_FragCoord.xy + uSeed * 17.0) - 0.5) * 0.01;

  // The line of light round it, which is what the hero's figure is made of: all the way round, brightest where it
  // faces the heart, and uneven along its length as a drawn line is, with here and there a knot of light on it
  float width = max(0.85, uBlur * 0.85);
  float run = noise(vP * 2.7 + uSeed * 23.0);
  float along = 0.5 + 0.75 * run + 1.5 * smoothstep(0.7, 0.95, noise(vP * 6.5 - uSeed * 11.0 + 3.7));
  float lineLit = (0.34 + 0.66 * facing) * (0.45 + 0.55 * reach) * (0.25 + 0.75 * held) * mix(1.0, 0.55, uFront);
  float line = exp(-(px * px) / (width * width)) * (0.92 / (1.0 + uBlur * 0.42)) * along * lineLit;
  // And the light that spills past it
  float spill = px > 0.0 ? exp(-px / (0.075 * uUnit + uBlur * 1.5)) * 0.13 * (0.2 + 0.8 * facing) * reach * held : 0.0;
  vec3 lineTint = mix(SILVER, vec3(0.74, 0.78, 1.0), uNear * 0.7);

  // Dust on the lit side, as on the hero's figure: a few specks, a little unsteady
  vec2 cell = vP * uUnit / 3.4;
  vec2 id = floor(cell);
  float r = hash(id + uSeed * 91.0);
  float speck = step(0.972, r) * smoothstep(0.42, 0.08, length(fract(cell) - 0.5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.5));
  float dust = speck * (0.55 + 0.45 * sin(uTime * (0.6 + 2.4 * r) + r * 40.0)) * body * (0.2 + 0.8 * rim) * facing * reach * held * smoothstep(3.5, 1.2, uBlur) * 0.8;

  // It is gone by the waist, and everything is gone by the foot of the stage
  float fade = (1.0 - smoothstep(1.0, 2.25, vP.y)) * smoothstep(uFloor.x, uFloor.x - uFloor.y, vY);
  // Popping up: there at once, and its light flares as it comes
  float here = smoothstep(0.0, 0.5, uPop);
  float flare = 1.0 + 1.8 * here * (1.0 - clamp(uPop, 0.0, 1.0));
  float k = fade * here * uAlpha;

  vec3 light = (lineTint * line + lineTint * spill + SILVER * dust) * flare;
  vec3 rgb = (fill * flare * body + light) * k;
  // A body hides what is behind it; light alone is as opaque as it is bright (a valid premultiplied colour either way)
  float alpha = max(body * 0.985 * k, min(1.0, max(light.r, max(light.g, light.b)) * k));
  colour = vec4(rgb, alpha);
}
`

export type CrowdFrame = {
  /** The viewport, CSS px. */
  width: number
  height: number
  time: number
  /** The figure's heart on the screen, CSS px: the crowd is laid out round it. */
  heartX: number
  heartY: number
  /** The figure's size now over its size once settled: the crowd is laid out for the settled figure. */
  zoom: number
  /** How far each lead has popped up (0..1, a little over on the way), in the order of the leads given to `set`. */
  pops: Float32Array
  /** The heart's breathing, 0..1. */
  pulse: number
  /** The pointer's place off the screen's middle, -1..1 each way: the rows shift against it by their depth. */
  driftX: number
  driftY: number
  /** The foot of the stage on the screen, CSS px, and the height over which everything fades out above it. */
  floorY: number
  floorSpan: number
  alpha: number
}

export type Crowd = {
  set(leads: readonly Lead[]): void
  /** Draws the rows behind the figure (`front` false) or the rows in front of it. */
  draw(frame: CrowdFrame, front: boolean): void
  dispose(): void
}

export function createCrowd(gl: WebGL2RenderingContext): Crowd | null {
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
    console.warn('crowd: shader did not link', gl.getProgramInfoLog(program), ...shaders.map((s) => gl.getShaderInfoLog(s)))
    return null
  }
  const u = (name: string) => gl.getUniformLocation(program, name)
  const loc = {
    view: u('uView'),
    centre: u('uCentre'),
    unit: u('uUnit'),
    blur: u('uBlur'),
    seed: u('uSeed'),
    light: u('uLight'),
    near: u('uNear'),
    front: u('uFront'),
    shade: u('uShade'),
    pop: u('uPop'),
    lean: u('uLean'),
    build: u('uBuild'),
    time: u('uTime'),
    pulse: u('uPulse'),
    floor: u('uFloor'),
    alpha: u('uAlpha'),
  }
  const square = gl.createVertexArray()
  const corners = gl.createBuffer()
  gl.bindVertexArray(square)
  gl.bindBuffer(gl.ARRAY_BUFFER, corners)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  // Used once now, on nothing, while the page is still opening: the graphics card works a shader out the first time it
  // is drawn with, and that must not be the moment the first of the crowd pops up
  gl.useProgram(program)
  gl.uniform2f(loc.view, 1, 1)
  gl.uniform2f(loc.centre, -99, -99)
  gl.uniform1f(loc.unit, 1)
  gl.uniform3f(loc.floor, 1e6, 1, 0)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  gl.bindVertexArray(null)

  let leads: readonly Lead[] = []

  return {
    set(next) {
      leads = next
    },
    draw(f, front) {
      if (!leads.length || f.alpha <= 0.003) return
      let begun = false
      for (let i = 0; i < leads.length; i++) {
        const lead = leads[i]
        const pop = f.pops[i] ?? 0
        if (lead.front !== front || pop <= 0.002) continue
        if (!begun) {
          begun = true
          gl.useProgram(program)
          gl.bindVertexArray(square)
          // Laid over what is behind, not added to it: a body hides the one it stands in front of
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
          gl.uniform2f(loc.view, f.width, f.height)
          gl.uniform1f(loc.time, f.time)
          gl.uniform1f(loc.pulse, f.pulse)
          gl.uniform3f(loc.floor, f.floorY, f.floorSpan, 0)
          gl.uniform1f(loc.alpha, f.alpha)
        }
        // It floats: a slow rise and fall of its own, and a shift against the pointer that is larger the nearer it stands
        const bob = Math.sin(f.time * (0.42 + lead.seed * 0.5) + lead.seed * 40) * lead.head * 0.022
        const sway = Math.sin(f.time * (0.27 + lead.seed * 0.3) + lead.seed * 17) * lead.head * 0.012
        const drift = (0.25 + lead.depth * lead.depth * 1.6) * lead.head * 0.11
        // It pops up from the chest: smaller and a little lower until it is there
        const grown = 0.6 + 0.4 * pop
        const x = f.heartX + (lead.x + sway - f.driftX * drift) * f.zoom
        const y = f.heartY + (lead.y + bob - f.driftY * drift * 0.6 + (1 - grown) * lead.head * 0.9) * f.zoom
        const unit = lead.head * f.zoom * grown
        // Wholly off the screen: skip it
        if (x + unit * 1.4 < 0 || x - unit * 1.4 > f.width || y - unit * 0.9 > f.height || y + unit * 2.55 < 0) continue
        const away = Math.hypot(lead.x, lead.y) || 1
        gl.uniform2f(loc.centre, x, y)
        gl.uniform1f(loc.unit, unit)
        gl.uniform1f(loc.blur, lead.blur * f.zoom)
        gl.uniform1f(loc.seed, lead.seed)
        gl.uniform2f(loc.light, -lead.x / away, -lead.y / away)
        gl.uniform1f(loc.near, lead.near)
        gl.uniform1f(loc.front, lead.front ? 1 : 0)
        gl.uniform1f(loc.shade, lead.depth)
        gl.uniform1f(loc.pop, pop)
        gl.uniform1f(loc.lean, lead.lean)
        // No two are built quite alike
        gl.uniform2f(loc.build, 0.9 + ((lead.seed * 7.31) % 1) * 0.22, (((lead.seed * 13.7) % 1) - 0.5) * 0.12)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      if (begun) {
        gl.bindVertexArray(null)
        // Back to light added to light, which is how everything else on this canvas is drawn
        gl.blendFunc(gl.ONE, gl.ONE)
      }
    },
    dispose() {
      gl.deleteBuffer(corners)
      gl.deleteVertexArray(square)
      gl.deleteProgram(program)
      for (const s of shaders) gl.deleteShader(s)
    },
  }
}
