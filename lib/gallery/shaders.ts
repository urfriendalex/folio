/**
 * One program draws every gallery plane. Planes are laid out in CSS pixels (y down, from the top of
 * the viewport), then bent away from the viewer by their screen height and projected with a simple
 * perspective divide, so the column curls back at the top and bottom of the screen and stays flat
 * through the middle. GLSL ES 1.0 so the same source runs on a WebGL 1 fallback context.
 */
export const GALLERY_VERTEX = /* glsl */ `
attribute vec3 position;
attribute vec2 uv;

uniform vec2 uViewport;
uniform vec4 uRect;
uniform float uBend;
uniform float uPersp;

varying vec2 vUv;
varying float vScreenY;

void main() {
  vec2 halfViewport = uViewport * 0.5;
  vec2 px = uRect.xy + position.xy * vec2(uRect.z, -uRect.w);
  vec2 centered = vec2(px.x - halfViewport.x, halfViewport.y - px.y);
  float ny = clamp(centered.y / halfViewport.y, -1.8, 1.8);
  float depth = uBend * ny * ny * halfViewport.y;
  float scale = uPersp / (uPersp + depth);
  gl_Position = vec4(centered * scale / halfViewport, 0.0, 1.0);
  vUv = uv;
  vScreenY = ny * scale;
}
`;

export const GALLERY_FRAGMENT = /* glsl */ `
precision highp float;

uniform sampler2D tMap;
uniform sampler2D tTone;
uniform vec2 uPlane;
uniform vec2 uMedia;
uniform float uLoaded;
uniform float uAlpha;
uniform float uZoom;
uniform vec2 uPan;
uniform float uShift;
uniform float uRadius;
uniform float uEdgeFade;

varying vec2 vUv;
varying float vScreenY;

vec2 coverUv(vec2 uv) {
  float planeRatio = uPlane.x / max(uPlane.y, 1.0);
  float mediaRatio = uMedia.x / max(uMedia.y, 1.0);
  vec2 scale = planeRatio > mediaRatio
    ? vec2(1.0, mediaRatio / planeRatio)
    : vec2(planeRatio / mediaRatio, 1.0);
  return (uv - 0.5) * scale + 0.5;
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 uv = coverUv(vUv);
  uv = (uv - 0.5) / uZoom + 0.5 + uPan;

  float shift = uShift * 0.006;
  vec3 real = vec3(
    texture2D(tMap, uv + vec2(0.0, shift)).r,
    texture2D(tMap, uv).g,
    texture2D(tMap, uv - vec2(0.0, shift)).b
  );
  vec3 tone = texture2D(tTone, uv).rgb;

  /* Dissolve from the 4x4 tone to the real still in coarse cells, so nothing pops in. */
  float noise = hash(floor(vUv * vec2(24.0, 24.0 * uPlane.y / max(uPlane.x, 1.0))));
  float reveal = smoothstep(noise - 0.2, noise + 0.2, uLoaded * 1.4 - 0.2);
  vec3 color = mix(tone, real, reveal);

  vec2 local = (vUv - 0.5) * uPlane;
  vec2 q = abs(local) - uPlane * 0.5 + uRadius;
  float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
  float coverage = clamp(0.5 - dist, 0.0, 1.0);

  float edge = 1.0 - uEdgeFade * smoothstep(0.92, 1.22, abs(vScreenY));
  float alpha = coverage * uAlpha * edge;
  gl_FragColor = vec4(color * alpha, alpha);
}
`;
