/**
 * One program draws every gallery plane. Planes are laid out in CSS pixels (y down, from the top of
 * the viewport), then shaped by their screen height: flat through the middle, and curled, rolled,
 * magnified or stretched towards the top and bottom of the screen (`edges.ts` has the same maths and
 * the list of styles, in this order). The canvas can be taller than the viewport (touch screens draw past both edges),
 * so the bend is worked out in viewport pixels and only then placed on the canvas. GLSL ES 1.0 so the
 * same source runs on a WebGL 1 fallback context.
 */
export const GALLERY_VERTEX = /* glsl */ `
attribute vec3 position;
attribute vec2 uv;

uniform vec2 uViewport;
/* Canvas height, and where its top edge sits in the viewport. */
uniform vec2 uCanvas;
uniform vec4 uRect;
uniform float uBend;
uniform float uEdge;

varying vec2 vUv;
/* How far out a point is, for fading: 0 in the middle, 1 at the edge of the screen. */
varying float vOut;

/* From a height (0 = middle, 1 = top edge): how wide things are there, where it is drawn, how far out. */
vec3 bendEdge(float ny) {
  float a = abs(ny);
  float c = min(a, 1.8);
  if (uBend < 0.0005) return vec3(1.0, ny, a);
  if (uEdge < 0.5) {
    float s = 2.5 / (2.5 + uBend * c * c);
    return vec3(s, ny * s, c * s);
  }
  if (uEdge < 1.5) {
    if (a <= 0.45) return vec3(1.0, ny, a);
    float radius = 0.62 / sqrt(uBend / 0.22);
    float angle = min((a - 0.45) / radius, 1.5707963);
    float s = 2.5 / (2.5 + radius * (1.0 - cos(angle)));
    return vec3(s, sign(ny) * (0.45 + radius * sin(angle)) * s, 0.92 + (angle - 0.8) * 0.43);
  }
  if (uEdge < 2.5) {
    float s = 2.5 / (2.5 - min(1.3 * uBend * c * c, 0.9));
    return vec3(s, ny * s, a);
  }
  if (uEdge < 3.5) {
    float pull = 1.5 * uBend * c * c;
    return vec3(1.0 - min(0.3 * pull, 0.4), ny * (1.0 + pull), a);
  }
  return vec3(1.0, ny, a);
}

void main() {
  vec2 halfViewport = uViewport * 0.5;
  vec2 px = uRect.xy + position.xy * vec2(uRect.z, -uRect.w);
  vec2 centered = vec2(px.x - halfViewport.x, halfViewport.y - px.y);
  vec3 bent = bendEdge(centered.y / halfViewport.y);
  float y = halfViewport.y - bent.y * halfViewport.y - uCanvas.y;
  /* The w makes the picture narrow evenly within a strip; without it straight lines come out wavy. */
  float w = 1.0 / bent.x;
  gl_Position = vec4(vec2(centered.x * bent.x / halfViewport.x, 1.0 - 2.0 * y / uCanvas.x) * w, 0.0, w);
  vUv = uv;
  vOut = bent.z;
}
`;

export const GALLERY_FRAGMENT = /* glsl */ `
precision highp float;

uniform sampler2D tMap;
uniform sampler2D tTone;
uniform vec2 uPlane;
uniform float uDpr;
uniform vec2 uMedia;
uniform float uSpread;
uniform float uLoaded;
uniform float uAlpha;
uniform float uRadius;
uniform float uEdgeFade;

varying vec2 vUv;
varying float vOut;

vec2 coverUv(vec2 uv) {
  float planeRatio = uPlane.x / max(uPlane.y, 1.0);
  float mediaRatio = uMedia.x / max(uMedia.y, 1.0);
  vec2 scale = planeRatio > mediaRatio
    ? vec2(1.0, mediaRatio / planeRatio)
    : vec2(planeRatio / mediaRatio, 1.0);
  return (uv - 0.5) * scale + 0.5;
}

/* Leans towards the larger copy when a still is drawn a little smaller than it is: blending in the
   half-size one, as the plain lookup does, washes out small text. */
const float SHARPEN = -0.5;

vec3 media(vec2 uv) {
  if (uSpread <= 0.0) return texture2D(tMap, uv, SHARPEN).rgb;
  vec2 d = vec2(uSpread, uSpread * uPlane.x / max(uPlane.y, 1.0));
  return 0.25 * (
    texture2D(tMap, uv + d).rgb
    + texture2D(tMap, uv - d).rgb
    + texture2D(tMap, uv + vec2(d.x, -d.y)).rgb
    + texture2D(tMap, uv + vec2(-d.x, d.y)).rgb
  );
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  /* Textures are stored top row first, as pictures come: turning them over on upload costs time. */
  vec2 uv = coverUv(vec2(vUv.x, 1.0 - vUv.y));
  vec3 color = media(uv);

  /* Dissolve from the 4x4 tone to the real still in coarse cells, so nothing pops in. */
  if (uLoaded < 1.0) {
    vec3 tone = texture2D(tTone, uv).rgb;
    float noise = hash(floor(vUv * vec2(24.0, 24.0 * uPlane.y / max(uPlane.x, 1.0))));
    float reveal = smoothstep(noise - 0.2, noise + 0.2, uLoaded * 1.4 - 0.2);
    color = mix(tone, color, reveal);
  }

  vec2 local = (vUv - 0.5) * uPlane;
  vec2 q = abs(local) - uPlane * 0.5 + uRadius;
  float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
  float coverage = clamp(0.5 - dist * uDpr, 0.0, 1.0);

  float edge = 1.0 - uEdgeFade * smoothstep(0.92, 1.22, vOut);
  float alpha = coverage * uAlpha * edge;
  gl_FragColor = vec4(color * alpha, alpha);
}
`;
