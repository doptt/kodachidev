/**
 * The tear's two shaders: one full-screen pass that draws the rip in space
 * and the way into it.
 *
 *   the tear   a ragged rip across the screen, with light behind it. Its
 *              shape is two edges either side of a jagged spine, read from a
 *              strip of numbers worked out once (shape.ts); everything else
 *              (the hot lip, the glow, the shafts of light, the hairline
 *              fractures running off into the dark, the dust being drawn in)
 *              is worked out from how far a pixel is from those edges.
 *   the white  the camera goes into the tear, its light takes the whole
 *              screen and burns out to plain white: the white of the section
 *              of the page that follows (sections/Rift.tsx).
 *
 * Light is added up as one number per pixel and turned into colour at the end
 * by one curve, which runs from black through the site's tan and gold to the
 * cream of the "about me" letters: so the dim reaches of the glow are tan and
 * the lip is gold, with no palette to keep in step by hand.
 *
 * Lengths are in screen heights ("world" units) unless they say px; px are CSS
 * pixels. y runs up.
 */

/** The hashes and the two noises along a line. */
const COMMON = /* glsl */ `
float hash1(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
float hash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// Noise along a line, -1..1. jag has corners (a torn edge); soft does not (a slow wander).
float jag(float x) {
  float i = floor(x);
  return mix(hash1(i), hash1(i + 1.0), x - i) * 2.0 - 1.0;
}
float soft(float x) {
  float i = floor(x);
  float f = x - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash1(i), hash1(i + 1.0), f) * 2.0 - 1.0;
}
`

export const VERT = /* glsl */ `#version 300 es
precision highp float;
void main() {
  vec2 v = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(v * 2.0 - 1.0, 0.0, 1.0);
}
`

export const FRAG = /* glsl */ `#version 300 es
precision highp float;

uniform vec2 uView;       // the stage, CSS px
uniform float uPx;        // canvas pixels per CSS px
uniform float uTime;      // seconds

// The tear (timeline.ts)
uniform float uSpark;
uniform float uReach;
uniform float uOpen;
uniform float uZoom;
uniform float uRoll;
uniform float uFlood;
uniform float uLines;     // 0..1: streaks of speed on the way in

// The tear's shape (shape.ts)
uniform sampler2D uShape; // three rows of four numbers along the tear: see bakeShape
uniform float uRange;     // the strip covers x from -uRange to uRange
uniform vec4 uBranch[6];  // the fractures: where each leaves the spine (xy) and which way it runs (zw, a unit vector)
uniform float uBranchLen[6];
uniform vec4 uTips;       // the two ends of the running crack: x, y of the left one, x, y of the right

out vec4 colour;

${COMMON}

// The cream of the "about me" letters (#fff8ea): the hottest the tear's own light gets
const vec3 CREAM = vec3(1.0, 0.973, 0.918);
// How soon each channel saturates: red first, blue last, so dim light is tan and bright light is cream
const vec3 TINT = vec3(1.0, 0.84, 0.55);
// Half the height of the tear at its widest, fully open
const float GAP = 0.066;
// The camera's travel on the way in, 0..1 (uZoom runs from 1 to this, evenly in log)
const float LOG_ZOOM_MAX = 4.1588831;

// One row of the strip at x
vec4 shape(float x, float row) {
  return texture(uShape, vec2(x / (2.0 * uRange) + 0.5, (row + 0.5) / 3.0));
}

// The tear is widest in the middle and thinner toward its ends, which are past the edges of the screen
float span(float x, float ax) {
  float e = x / (ax * 1.22 + 0.04);
  return pow(max(0.0, 1.0 - e * e), 0.7);
}

// Streaks of light flying out from the middle of the screen
float speedLines(vec2 p) {
  float r = length(p);
  float a = atan(p.y, p.x) * (240.0 / 6.2831853);
  float cell = floor(a);
  float h = hash1(cell + 40.0);
  float across = abs(a - cell - 0.5);
  float along = fract(log(r + 0.015) * 0.85 - uTime * (0.7 + 0.9 * h) + h * 9.0);
  float streak = smoothstep(0.0, 0.08, along) * pow(1.0 - along, 2.5);
  float line = (1.0 - smoothstep(0.03 + 0.2 * h, 0.46, across)) * step(0.62, h);
  return line * streak * smoothstep(0.02, 0.3, r);
}

// Dust being drawn into the tear: motes that start out in the dark and fall toward the lip, faster as they near it
float motes(float x, float dOut, float side, float pxw) {
  float e = 0.0;
  for (int k = 0; k < 2; k++) {
    float n = 13.0 + float(k) * 9.0;
    float a = x * n + side * 31.7 + float(k) * 7.9;
    float i = floor(a);
    float h = hash1(i * 1.13 + float(k) * 3.0);
    float h2 = hash1(i * 2.71 + 1.0);
    float h3 = hash1(i * 0.77 + 8.0);
    float ph = fract(h + uTime * (0.04 + 0.07 * h2));
    float d = (0.05 + 0.3 * h3) * pow(1.0 - ph, 1.8);
    float cx = i + 0.5 + 0.28 * sin(h2 * 6.2831853 + ph * 4.0);
    vec2 dv = vec2((a - cx) / n, dOut - d) * pxw;
    float size = 0.6 + 0.8 * h3;
    e += exp(-dot(dv, dv) / (size * size)) * smoothstep(0.0, 0.1, ph) * (0.5 + 2.2 * ph * ph);
  }
  return e;
}

// The light of the tear at a point of the screen (p: screen heights from the middle, y up)
float tear(vec2 p, float ax) {
  float cr = cos(uRoll);
  float sr = sin(uRoll);
  vec2 q = vec2(p.x * cr - p.y * sr, p.x * sr + p.y * cr) / uZoom;
  float pxw = uView.y * uZoom;
  float x = q.x;
  float y = q.y;
  float t = uTime;

  // The spine, the width, and how far each edge stands off the spine, here along the tear
  vec4 line = shape(x, 0.0);
  float tip = uTips.z;
  float c = line.r;
  float behind = 1.0 - smoothstep(tip - 0.3, tip, abs(x));
  float g = GAP * uOpen * span(x, ax) * line.g * behind * (1.0 + 0.045 * sin(t * 0.9 + x * 3.0));
  float rush = log(uZoom) / LOG_ZOOM_MAX;
  float up = c + g * line.b;
  float lo = c - g * line.a;

  // Distance to the nearer edge, corrected for how steeply that edge runs here. Positive inside the tear.
  float dx = max(abs(dFdx(x)), 1e-7);
  float su = dFdx(up) / dx;
  float sl = dFdx(lo) / dx;
  float sc = dFdx(c) / dx;
  float du = (up - y) * inversesqrt(1.0 + su * su);
  float dl = (y - lo) * inversesqrt(1.0 + sl * sl);
  float sIn = min(du, dl);
  float d = max(0.0, -sIn);
  float side = y > c ? 1.0 : -1.0;

  float flicker = 0.9 + 0.07 * sin(t * 1.3) + 0.05 * soft(t * 3.7);
  float lum = sqrt(clamp(g / GAP, 0.0, 1.5));

  // Outside: a hot lip, then the glow falling away in three reaches
  float e = lum * (1.15 * exp(-d * pxw / 1.2) + 0.3 * exp(-d / 0.007) + 0.17 * exp(-d / 0.035) + 0.08 * exp(-d / 0.16)) * flicker;

  // The torn edge has thickness: a lip of the dark turned up into the light, ragged along its far side
  vec4 lips = shape(x, 1.0);
  vec4 tones = shape(x, 2.0);
  float fw = g * (side > 0.0 ? lips.r : lips.g) + 0.0012;
  float lip = (1.0 - smoothstep(fw - 1.0 / pxw, fw + 1.0 / pxw, d)) * step(1e-7, d);
  e += lum * lip * 0.2 * (1.0 - 0.6 * d / fw) * (side > 0.0 ? tones.r : tones.g);
  // And the dark is pulled taut toward it: fine bright creases standing off the lip
  e += lum * 0.13 * (side > 0.0 ? lips.b : lips.a) * exp(-d / 0.014);

  // Shafts of light through the gap, fanning out from a source behind it
  float x0 = x / (1.0 + d * 1.6);
  float r1 = 0.5 + 0.5 * soft(x0 * 7.0 + side * 17.0 + t * 0.05);
  float r2 = 0.5 + 0.5 * soft(x0 * 19.0 - t * 0.09 + side * 5.0);
  float r3 = 0.5 + 0.5 * soft(x0 * 47.0 + t * 0.13 + side * 9.0);
  float shaft = pow(r1, 2.5) * (0.3 + 0.7 * r2) * (0.75 + 0.25 * r3);
  float lum0 = sqrt(clamp(uOpen * span(x0, ax) * shape(x0, 0.0).g * behind, 0.0, 1.5));
  e += lum0 * shaft * 0.62 * exp(-d / 0.3) * smoothstep(0.0, 0.015, d) * flicker;

  // The hairline that runs ahead of the opening, and stays as the spine of light inside it
  float dc = abs(y - c) * inversesqrt(1.0 + sc * sc) * pxw;
  float lined = 1.0 - smoothstep(tip - 0.02, tip, abs(x));
  e += lined * uSpark * (1.5 * exp(-dc / 0.9) + 0.45 * exp(-dc / 5.0) + 0.12 * exp(-dc / 26.0)) * (0.8 + 0.2 * flicker);

  // The two ends of the crack while it is still running
  float running = uSpark * (1.0 - smoothstep(0.9, 1.0, uReach)) * smoothstep(0.0, 0.04, uReach);
  float tl = length(q - uTips.xy);
  float tr = length(q - uTips.zw);
  e += running * (1.6 * exp(-tl * pxw / 2.0) + 0.5 * exp(-tl / 0.014) + 1.6 * exp(-tr * pxw / 2.0) + 0.5 * exp(-tr / 0.014));

  // Fractures leaving the tear for the dark
  float grow = smoothstep(0.05, 0.75, uOpen);
  float cracks = 0.0;
  for (int i = 0; i < 6; i++) {
    vec4 b = uBranch[i];
    float len = uBranchLen[i] * grow;
    vec2 r = q - b.xy;
    vec2 dir = b.zw;
    float a = dot(r, dir);
    if (a > 0.0 && a < len && abs(b.x) < tip) {
      float k = float(i);
      float off = (0.011 * jag(a * 38.0 + k * 13.0) + 0.0045 * jag(a * 97.0 + k * 7.0)) * smoothstep(0.0, 0.03, a);
      float dist = abs(dot(r, vec2(-dir.y, dir.x)) - off) * pxw;
      float taper = 1.0 - a / len;
      cracks += (1.0 * exp(-dist / (0.45 + 0.6 * taper)) + 0.07 * exp(-dist / 5.0)) * taper;
    }
  }
  e += cracks * flicker;

  // Dust
  e += motes(x, max(0.0, side > 0.0 ? y - up : lo - y), side, pxw) * lum * 0.9;

  // The gathering point: where the strands meet, and where it first gives
  float sp = uSpark * (1.0 - 0.8 * smoothstep(0.0, 0.5, uOpen));
  float rr = length(q);
  float pulse = 0.85 + 0.15 * sin(t * 5.3);
  e += sp * pulse * (2.6 * exp(-rr * pxw / 2.4) + 0.8 * exp(-rr / 0.012) + 0.26 * exp(-rr / 0.06)
    + 0.6 * exp(-abs(q.x) * pxw / 1.3) * exp(-abs(q.y) / 0.045)
    + 0.9 * exp(-abs(q.y) * pxw / 1.3) * exp(-abs(q.x) / (0.07 + 0.2 * uReach)) * (1.0 - uReach));

  // Inside: the light itself, deepest gold at the lips and the letters' cream in the middle, streaming a little
  if (sIn > -1.5 / pxw) {
    float depth = clamp(sIn / max(g, 1e-5), 0.0, 1.0);
    float stream = soft((y - c) / max(g, 1e-5) * 2.6 + soft(x * 5.0 - t * 0.35) * 2.2 + t * 0.2);
    float inside = mix(2.5, 7.0, pow(smoothstep(0.0, 1.0, depth), 1.3)) * (1.0 + 0.1 * stream) * (0.94 + 0.06 * flicker);
    // As the camera closes the edge goes soft: this near, the light swamps it
    float w = 0.7 + 40.0 * rush * rush;
    e = mix(e, inside, smoothstep(-w, w, sIn * pxw));
  }
  // And the nearer it is, the more of the light gets in the eye
  return e * (1.0 + 1.6 * rush * rush);
}

void main() {
  vec2 P = vec2(gl_FragCoord.x, uView.y * uPx - gl_FragCoord.y) / uPx;
  vec2 p = vec2(P.x - 0.5 * uView.x, 0.5 * uView.y - P.y) / uView.y;
  float ax = 0.5 * uView.x / uView.y;

  float lines = uLines > 0.001 ? uLines * speedLines(p) : 0.0;
  float e = tear(p, ax) + lines * 0.12 * (1.0 - uFlood);

  // The white: the light swamps everything, the dark included, and as it does it loses its gold. By the end it is
  // plain white, exactly, so the white page that comes up from under the stage cannot be told from it.
  float f = uFlood;
  float pale = smoothstep(0.0, 0.7, f);
  e += 4.0 * f * f / (1.03 - f);
  vec3 rgb = mix(CREAM, vec3(1.0), pale) * (1.0 - exp(-max(e, 0.0) * mix(TINT, vec3(1.0), pale)));
  rgb = mix(rgb, vec3(1.0), smoothstep(0.55, 1.0, f));

  // A little noise, finer than the display's steps, so the wide dim glow does not band
  rgb += (hash2(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * (1.6 / 255.0) * step(0.004, rgb.r) * (1.0 - f);
  rgb = clamp(rgb, 0.0, 1.0);
  // The light's own opacity: nothing where it is dark, solid well before it is bright
  float alpha = clamp(max(rgb.r, max(rgb.g, rgb.b)) * 1.7, 0.0, 1.0);
  colour = vec4(min(rgb, vec3(alpha)), alpha);
}
`
