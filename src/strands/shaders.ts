/**
 * The strands' two shaders.
 *
 * Every fibre is a strip of quads, and where each vertex goes is worked out
 * here, on the GPU, from how far along its fibre it is (`aS`, 0 at the heart
 * to 1 at the headline) and a handful of numbers about the page. Nothing is
 * computed per vertex in JavaScript.
 *
 * A fibre's path has two parts, blended where they meet:
 *
 *   the orbit    the first third: it leaves the figure's heart and winds
 *                round the figure on a tilted ellipse, which turns slowly by
 *                itself and faster as the page scrolls;
 *   the descent  the rest: it leaves the figure downward in wide sweeps, as
 *                part of a ribbon of fibres that twist round each other. Only
 *                its first stretch is seen: the strands are cut off along a
 *                line under the figure (see the fragment shader), at the
 *                owner's word. They used to run on down the page.
 *
 * Positions are in page pixels (the descent is part of the page and scrolls
 * with it); the scroll offset is taken off at the end.
 */

export const VERT = /* glsl */ `#version 300 es
precision highp float;

layout(location = 0) in float aS;      // 0..1 along the fibre
layout(location = 1) in float aSide;   // -1 or 1: which edge of the strip
layout(location = 2) in vec3 aFibre;   // ribbon index, place across the ribbon (-1..1), seed (0..1)

uniform vec2 uView;     // viewport, CSS px
uniform float uScroll;  // page scroll, px
uniform float uTime;    // seconds
uniform float uFlow;    // seconds, running faster while the page scrolls
uniform vec2 uHeart;    // the figure's heart, page px
uniform float uSize;    // the figure's height, px
uniform float uStartY;  // page y where the descent begins
uniform vec2 uEnd;      // where every fibre ends, page px
uniform vec2 uGold;     // page y where the colour starts and finishes turning
uniform float uHead;    // how far along the fibres have been drawn, 0..1
uniform float uSpin;    // extra turn of the orbits, from scroll
uniform float uOpen;    // 0..1: the orbits widen as the hero leaves
uniform float uWidth;   // half width of a strip, CSS px
uniform float uGain;    // overall brightness: lower on narrow screens, where the strands crowd the words
uniform vec4 uFigure;   // the figure's box: left, top (page px), width, height

out float vAcross;
out float vBright;
out vec3 vColour;
out vec2 vFigure;
out float vBehind;
out float vY;           // CSS px down the screen

const float SO = 0.34;
const float TAU = 6.2831853;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

// Where the fibre is at s, in page px. z comes back as how far toward the viewer (-1..1) an orbiting point is.
vec3 path(float s) {
  float r = aFibre.x;
  float j = aFibre.y;
  float seed = aFibre.z;
  float dir = mod(r, 2.0) < 0.5 ? 1.0 : -1.0;

  // The orbit: rings round the figure, all leaning much the same way, each a little wider than the last
  float u = s / SO;
  float tilt = -0.34 + r * 0.1 + (hash(r + 3.0) - 0.5) * 0.16;
  float squash = 0.15 + 0.2 * hash(r + 7.0);
  float turns = 1.2 + 0.35 * hash(r + 11.0);
  float theta = hash(r + 1.0) * TAU + u * turns * TAU * dir + (uTime * 0.09 + uSpin) * dir;
  float reach = uSize * (0.19 + 0.045 * r) * (0.1 + 0.9 * smoothstep(0.0, 0.55, u)) * (1.0 + 0.5 * uOpen) * (1.0 + 0.052 * sin(uTime * 0.73));
  reach += j * uSize * 0.03 * (0.35 + 0.65 * sin(theta * 1.3 + seed * TAU));
  vec2 local = vec2(cos(theta) * reach, sin(theta) * reach * squash);
  float ct = cos(tilt), st = sin(tilt);
  vec2 orbit = uHeart + vec2(local.x * ct - local.y * st, local.x * st + local.y * ct) + vec2(0.0, uSize * (0.02 + 0.05 * hash(r + 5.0)) * u);

  // The descent
  float t = (s - SO) / (1.0 - SO);
  float y = mix(uStartY, uEnd.y, t);
  float yn = y / uView.y;
  float gather = smoothstep(1.0, 0.74, t);
  float amp = 0.22 + 0.2 * hash(r + 17.0);
  float freq = 0.85 + 0.5 * hash(r + 23.0);
  float slide = uScroll / uView.y * 0.3 * dir;
  float away = smoothstep(-0.02, 0.16, t);
  float sweep = 0.5 + dir * amp * sin(yn * freq + hash(r + 29.0) * TAU + slide) + 0.1 * sin(yn * 2.3 + r * 1.9 + uTime * 0.13);
  float breadth = (0.008 + 0.03 * (0.5 + 0.5 * sin(yn * 1.7 + r * 2.1))) * (0.15 + 0.85 * gather);
  float twist = sin(yn * 3.1 * (0.55 + 0.6 * seed) + seed * TAU + uTime * 0.22);
  float x = mix(uEnd.x, mix(uHeart.x + uSize * (0.16 * (r - 2.0) + 0.08), uView.x * sweep, away), gather) + uView.x * breadth * (j * 0.55 + twist * 0.6);
  vec2 descent = vec2(x, y);

  float w = 1.0 - smoothstep(SO * 0.72, SO * 1.12, s);
  return vec3(mix(descent, orbit, w), mix(0.0, sin(theta), w));
}

void main() {
  float seed = aFibre.z;
  float j = aFibre.y;
  vec3 here = path(aS);
  vec3 ahead = path(aS + 0.0015);
  vec2 along = ahead.xy - here.xy;
  vec2 normal = normalize(vec2(-along.y, along.x) + 1e-5);

  float t = (aS - SO) / (1.0 - SO);
  float inOrbit = 1.0 - smoothstep(SO * 0.72, SO * 1.12, aS);

  // How far each fibre has been drawn: they do not all arrive together
  float perS = max(1.0, (uEnd.y - uStartY) / (1.0 - SO));
  float head = uHead - seed * 0.014 - abs(j) * 0.004;
  float drawn = 1.0 - smoothstep(head - 30.0 / perS, head, aS);
  float tip = exp(-pow((head - aS) * perS / 70.0, 2.0)) * step(aS, head) * (1.0 - smoothstep(0.985, 1.0, uHead));

  // Light running down the fibre
  float pulse = pow(0.5 + 0.5 * sin(aS * 95.0 - uFlow * (0.7 + 0.8 * seed) - seed * 40.0), 14.0);

  float bright = 0.18 + 0.44 * hash(seed * 91.0);
  bright *= mix(1.0, 0.42 + 0.58 * (0.5 + 0.5 * here.z), inOrbit);      // the far side of an orbit is dimmer
  bright *= mix(0.72, 1.0, max(inOrbit * 0.8, smoothstep(0.86, 1.0, t)));       // quieter behind the page's words
  bright *= smoothstep(0.0, 0.035, aS);
  bright *= 1.0 + 1.6 * pulse + 2.4 * tip;
  vBright = bright * drawn * uGain;

  // Violet above, candle gold below
  float gold = smoothstep(uGold.x, uGold.y, here.y);
  float tint = hash(seed * 57.0);
  vec3 violet = mix(vec3(0.24, 0.3, 0.95), vec3(0.56, 0.6, 1.0), tint);
  violet = mix(violet, vec3(0.78, 0.5, 1.0), step(0.82, tint));           // a few strands lean pink, as in the picture
  violet = mix(violet, vec3(0.42, 0.78, 1.0), step(tint, 0.1));           // and a few toward cyan
  vec3 warm = mix(vec3(0.74, 0.6, 0.4), vec3(1.0, 0.93, 0.76), tint);
  vColour = mix(violet, warm, gold);

  float width = uWidth * (1.0 + 0.9 * tip + 0.35 * pulse);
  vec2 page = here.xy + normal * aSide * width;
  vec2 screen = vec2(page.x, page.y - uScroll);
  vAcross = aSide;
  vFigure = (page - uFigure.xy) / uFigure.zw;
  // Behind the figure on the far half of an orbit
  vBehind = inOrbit * smoothstep(0.25, -0.15, here.z);
  vY = screen.y;
  gl_Position = vec4(screen.x / uView.x * 2.0 - 1.0, 1.0 - screen.y / uView.y * 2.0, 0.0, 1.0);
}
`

export const FRAG = /* glsl */ `#version 300 es
precision highp float;

in float vAcross;
in float vBright;
in vec3 vColour;
in vec2 vFigure;
in float vBehind;
in float vY;
uniform sampler2D uBody;
uniform vec3 uFloor;    // the foot of the stage (CSS px down the screen), the height of the fade above it, and how much of it applies
uniform vec3 uVeil;     // a band of shade down the screen: its top and its height (CSS px), and how dark it is at its darkest
uniform float uShow;    // how much of the strands there is, 0..1: they go out as the figure leaves for the crowd
out vec4 colour;

void main() {
  float a = vAcross * vAcross;
  // A hairline core, nearly white, inside a wide soft halo of the strand's own colour
  float core = exp(-a * 110.0);
  float halo = exp(-a * 5.5) * (1.0 - a);
  // Where the strands stop: a line the owner drew across the figure just under the rings, at its waist, falling a
  // little to the right (2026-12-11; in the figure's box: 0,0 its top left, 1,1 its bottom right). Past it they are
  // gone, over a short fade: the stripes that used to hang down under the figure are not wanted.
  const vec2 CUT_A = vec2(0.0, 0.638);
  const vec2 CUT_B = vec2(1.0, 0.68);
  vec2 along = normalize(CUT_B - CUT_A);
  float past = dot(vFigure - CUT_A, vec2(-along.y, along.x));
  float kept = (1.0 - smoothstep(-0.06, 0.01, past)) * uShow;
  // Among the crowd they end where the crowd does: faded out above the foot of the stage (see crowd.ts)
  kept *= mix(1.0, smoothstep(uFloor.x, uFloor.x - uFloor.y, vY), uFloor.z);
  // On a phone the hero's words lie over the figure, which is darkened under them (the page's .hero-shade, done here
  // so that the headline, which is drawn on this canvas while it melts, is not darkened with it)
  float veilT = (vY - uVeil.x) / uVeil.y;
  kept *= 1.0 - uVeil.z * clamp(veilT / 0.36, 0.0, 1.0) * clamp((1.0 - veilT) / 0.3, 0.0, 1.0);
  // The figure's body hides what passes behind it
  float body = texture(uBody, vFigure).r * step(0.0, vFigure.x) * step(vFigure.x, 1.0) * step(0.0, vFigure.y) * step(vFigure.y, 1.0);
  vec3 rgb = (vColour * halo * 0.2 + mix(vColour, vec3(1.0), 0.62) * core) * vBright * (1.0 - body * vBehind) * kept;
  // The light's own opacity is its brightest channel, which keeps the colour a valid premultiplied one. It used to be
  // written with alpha 0 (pure added light), which most screens show, but a colour brighter than its alpha is not
  // defined: on a screen whose colours the browser converts (HDR, a wide-gamut panel) such pixels come out as nothing.
  colour = vec4(rgb, min(1.0, max(rgb.r, max(rgb.g, rgb.b))));
}
`
