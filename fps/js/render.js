// Next-Gen HDR Renderer + Call-of-Duty style post-processing pipeline:
// - Separate MSAA Half-Float World & Viewmodel targets with hardware DepthTextures
// - Real-time Screen-Space Ambient Occlusion (SSAO) with depth-aware bilateral blur (world + micro-weapon cavity AO)
// - Physically-based 13-tap downsample / 9-tap tent upsample HDR Bloom
// - ACES Filmic Tone Mapping + Atmospheric Grade + Contrast-Adaptive Sharpening (CAS) + Subtle Film Grain
import * as THREE from '../vendor/three.module.min.js';
import { setTexQuality } from './tex.js';

const VS = /* glsl */`varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// Depth-reconstructed Vogel-disk Screen-Space Ambient Occlusion
const SSAO_FS = /* glsl */`
uniform sampler2D tDepth;
uniform vec2 uRes;
uniform float uNear, uFar, uTanHalfFov, uAspect, uRadius, uBias, uIntensity;
varying vec2 vUv;

float linDepth(float z) {
  float ndc = z * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / max(uFar + uNear - ndc * (uFar - uNear), 1e-5);
}
vec3 viewPos(vec2 uv, float d) {
  vec2 ndc = uv * 2.0 - 1.0;
  return vec3(ndc.x * uAspect * uTanHalfFov * d, ndc.y * uTanHalfFov * d, -d);
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
void main() {
  float raw = texture2D(tDepth, vUv).x;
  if (raw >= 0.9999) { gl_FragColor = vec4(1.0, 1.0, 0.0, 1.0); return; }
  float d = linDepth(raw);
  vec3 P = viewPos(vUv, d);

  // Reconstruct normal using min-difference depth tap to avoid haloing across object silhouettes
  vec2 texel = 1.0 / uRes;
  float dL = linDepth(texture2D(tDepth, vUv - vec2(texel.x, 0.0)).x);
  float dR = linDepth(texture2D(tDepth, vUv + vec2(texel.x, 0.0)).x);
  float dD = linDepth(texture2D(tDepth, vUv - vec2(0.0, texel.y)).x);
  float dU = linDepth(texture2D(tDepth, vUv + vec2(0.0, texel.y)).x);
  vec3 dx = abs(dR - d) < abs(d - dL) ? (viewPos(vUv + vec2(texel.x, 0.0), dR) - P) : (P - viewPos(vUv - vec2(texel.x, 0.0), dL));
  vec3 dy = abs(dU - d) < abs(d - dD) ? (viewPos(vUv + vec2(0.0, texel.y), dU) - P) : (P - viewPos(vUv - vec2(0.0, texel.y), dD));
  vec3 N = normalize(cross(dx, dy));

  float ang0 = hash12(gl_FragCoord.xy) * 6.2831853;
  float projScale = 0.5 / (uTanHalfFov * max(d, 0.1));
  float radUv = clamp(uRadius * projScale, 0.002, 0.075);
  float occ = 0.0;
  for (int i = 0; i < 12; i++) {
    float fi = (float(i) + 0.5) / 12.0;
    float r = sqrt(fi) * radUv;
    float th = float(i) * 2.3999632 + ang0;
    vec2 suv = vUv + vec2(cos(th) / uAspect, sin(th)) * r;
    float sr = texture2D(tDepth, suv).x;
    if (sr >= 0.9999) continue;
    float sd = linDepth(sr);
    vec3 S = viewPos(suv, sd);
    vec3 V = S - P;
    float dist = length(V);
    if (dist < 1e-4) continue;
    float ndv = max(0.0, dot(N, V / dist) - uBias);
    float rangeCheck = smoothstep(0.0, 1.0, uRadius * 1.4 / max(abs(d - sd), 1e-4));
    float atten = 1.0 / (1.0 + (dist / uRadius) * (dist / uRadius));
    occ += ndv * atten * rangeCheck;
  }
  float ao = clamp(1.0 - (occ / 12.0) * uIntensity, 0.22, 1.0);
  // Pack normalized depth in G for bilateral blur
  gl_FragColor = vec4(ao, clamp(d / uFar, 0.0, 1.0), 0.0, 1.0);
}`;

const AO_BLUR_FS = /* glsl */`
uniform sampler2D tAO; uniform vec2 uStep; varying vec2 vUv;
void main() {
  vec2 c0 = texture2D(tAO, vUv).rg;
  float sum = c0.r * 0.30, wsum = 0.30;
  for (int i = -2; i <= 2; i++) {
    if (i == 0) continue;
    vec2 s = texture2D(tAO, vUv + uStep * float(i)).rg;
    float w = (abs(i) == 1 ? 0.22 : 0.13) * exp(-abs(s.g - c0.g) * 320.0);
    sum += s.r * w; wsum += w;
  }
  gl_FragColor = vec4(sum / wsum, c0.g, 0.0, 1.0);
}`;

// Combine World (with SSAO) + Viewmodel (with micro-cavity AO) into clean HDR buffer before Bloom & CAS
const MERGE_FS = /* glsl */`
uniform sampler2D tWorld, tVM, tAO, tVMDepth;
uniform vec2 uRes;
uniform int uHasVM, uHasAO;
varying vec2 vUv;
void main() {
  vec3 world = texture2D(tWorld, vUv).rgb;
  if (uHasAO == 1) {
    float ao = texture2D(tAO, vUv).r;
    // Preserve bright emissive lights against AO darkening
    float lum = max(world.r, max(world.g, world.b));
    float aoMask = mix(ao, 1.0, clamp((lum - 0.85) * 0.7, 0.0, 0.92));
    world *= aoMask;
  }
  if (uHasVM == 1) {
    vec4 vm = texture2D(tVM, vUv);
    if (vm.a > 0.001) {
      vec3 vmCol = vm.rgb / max(vm.a, 1e-4);
      // Fast 4-tap micro-cavity AO on viewmodel depth so rails, bolt & knuckles have crisp contact shadows
      vec2 tx = 1.8 / uRes;
      float dc = texture2D(tVMDepth, vUv).x;
      float d1 = texture2D(tVMDepth, vUv + vec2(tx.x, 0.0)).x;
      float d2 = texture2D(tVMDepth, vUv - vec2(tx.x, 0.0)).x;
      float d3 = texture2D(tVMDepth, vUv + vec2(0.0, tx.y)).x;
      float d4 = texture2D(tVMDepth, vUv - vec2(0.0, tx.y)).x;
      float avg = (d1 + d2 + d3 + d4) * 0.25;
      float cav = clamp(1.0 - max(0.0, dc - avg) * 180.0, 0.55, 1.0);
      vmCol *= cav;
      world = mix(world, vmCol, clamp(vm.a, 0.0, 1.0));
    }
  }
  gl_FragColor = vec4(world, 1.0);
}`;

const DOWN13 = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold, uKnee; uniform int uPrefilter; varying vec2 vUv;
vec3 T(vec2 o){ return texture2D(tSrc, vUv + o * uTexel).rgb; }
void main(){
  vec3 a=T(vec2(-2.,2.)), b=T(vec2(0.,2.)), c=T(vec2(2.,2.)), d=T(vec2(-2.,0.)), e=T(vec2(0.)), f=T(vec2(2.,0.)),
       g=T(vec2(-2.,-2.)), h=T(vec2(0.,-2.)), i=T(vec2(2.,-2.)), j=T(vec2(-1.,1.)), k=T(vec2(1.,1.)), l=T(vec2(-1.,-1.)), m=T(vec2(1.,-1.));
  vec3 col = e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125;
  if (uPrefilter == 1) {
    col = min(col, vec3(28.0));
    float br = max(col.r, max(col.g, col.b));
    float soft = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
    soft = soft * soft / (4.0 * uKnee + 1e-4);
    col *= max(soft, br - uThreshold) / max(br, 1e-4);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const UPTENT = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uScatter; varying vec2 vUv;
vec3 T(vec2 o){ return texture2D(tSrc, vUv + o * uTexel).rgb; }
void main(){
  vec3 c = T(vec2(-1.,1.)) + 2.*T(vec2(0.,1.)) + T(vec2(1.,1.)) + 2.*T(vec2(-1.,0.)) + 4.*T(vec2(0.)) + 2.*T(vec2(1.,0.))
         + T(vec2(-1.,-1.)) + 2.*T(vec2(0.,-1.)) + T(vec2(1.,-1.));
  gl_FragColor = vec4(c / 16.0 * uScatter, 1.0);
}`;

// Final Pass: Chromatic Micro-Punch + Bloom + ACES Filmic + AMD FidelityFX Contrast-Adaptive Sharpening (CAS) + Grading
const COMPOSITE = /* glsl */`
uniform sampler2D tScene, tBloom; uniform vec2 uRes;
uniform float uBloom, uExposure, uSat, uContrast, uVignette, uGrain, uTime, uAberr, uDamage, uDesat, uFlash, uHeal, uFade, uSharp, uWetLens;
uniform vec3 uTint, uLift, uGain;
varying vec2 vUv;

vec3 aces(vec3 x){
  // Stephen Hill RRT+ODT fit pre-scaled for 0.18 middle-grey parity
  x *= 1.48;
  vec3 a = x * (x + 0.0245786) - 0.000090537;
  vec3 b = x * (0.983729 * x + 0.4329510) + 0.238081;
  return clamp(a / b, 0.0, 1.0);
}
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec2 hash22(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }

vec2 lensRainOffset(vec2 uv, float aspect, float t) {
  vec2 p = vec2(uv.x * aspect, uv.y) * 14.0;
  p.y += t * 0.42;
  vec2 id = floor(p);
  vec2 f = fract(p) - 0.5;
  vec2 h = hash22(id);
  if (h.x < 0.68) return vec2(0.0);
  vec2 c = (h - 0.5) * 0.45;
  c.y += sin(t * (1.2 + h.y * 1.8) + h.x * 6.28) * 0.08;
  vec2 d = f - c;
  d.y *= 0.72;
  float rad = 0.07 + h.y * 0.07;
  float dist = length(d) / rad;
  if (dist >= 1.0) return vec2(0.0);
  float dome = smoothstep(1.0, 0.15, dist);
  return (d / rad) * dome * 0.014;
}

vec3 sampleLDR(vec2 uv) {
  vec3 c = texture2D(tScene, uv).rgb * uExposure * uTint;
  return toSRGB(aces(c));
}

void main(){
  vec2 uv = vUv; vec2 dir = uv - 0.5; float r = length(dir);
  vec2 tx = 1.0 / uRes;

  // Saltline-style peripheral visor rain beads (never distorts central optic / crosshair zone)
  if (uWetLens > 0.01 && r > 0.28) {
    float mask = smoothstep(0.28, 0.68, r) * uWetLens;
    float asp = uRes.x / max(uRes.y, 1.0);
    vec2 ro = lensRainOffset(uv, asp, uTime) + lensRainOffset(uv * 1.7 + 3.1, asp, uTime * 1.25) * 0.6;
    uv = clamp(uv + ro * mask, vec2(0.001), vec2(0.999));
  }

  // Contrast-Adaptive Sharpening (CAS) on 5-tap cross neighborhood
  vec3 e = sampleLDR(uv);
  if (uSharp > 0.01) {
    vec3 n = sampleLDR(uv + vec2(0.0, tx.y));
    vec3 s = sampleLDR(uv - vec2(0.0, tx.y));
    vec3 w = sampleLDR(uv - vec2(tx.x, 0.0));
    vec3 ea = sampleLDR(uv + vec2(tx.x, 0.0));
    vec3 mn = min(e, min(min(n, s), min(w, ea)));
    vec3 mx = max(e, max(max(n, s), max(w, ea)));
    vec3 amp = clamp(min(mn, 1.0 - mx) / max(mx, vec3(1e-4)), 0.0, 1.0);
    vec3 weight = -sqrt(amp) * mix(0.125, 0.2, uSharp);
    e = clamp((e + (n + s + w + ea) * weight) / (1.0 + 4.0 * weight), 0.0, 1.0);
  }

  // Subtle combat/damage chromatic fringe
  float ab = uAberr * 0.0045;
  if (ab > 0.00015) {
    e.r = sampleLDR(uv + dir * ab).r;
    e.b = sampleLDR(uv - dir * ab).b;
  }

  // Add soft HDR bloom in perceptual space
  vec3 bl = texture2D(tBloom, uv).rgb * uBloom * 0.55;
  vec3 col = clamp(e + bl * (1.0 - e * 0.45) + uFlash, 0.0, 1.0);

  col = uGain * (col + uLift * (1.0 - col));
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat * (1.0 - uDesat));
  col = (col - 0.5) * uContrast + 0.5;

  col *= 1.0 - uVignette * smoothstep(0.38, 0.88, r);
  float edge = smoothstep(0.24, 0.74, r);
  col = mix(col, vec3(0.52, 0.02, 0.02), edge * uDamage * 0.85);
  col = mix(col, vec3(0.2, 0.9, 0.5), edge * uHeal * 0.35);

  float gr = (hash(uv * uRes + fract(uTime) * 100.0) - 0.5) * uGrain * 0.65;
  col += gr;
  col *= 1.0 - uFade;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const SKY_VS = /* glsl */`varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }`;
const SKY_FS = /* glsl */`
uniform vec3 uTop, uHorizon, uBottom, uSunDir, uSunColor, uCloudColor, uGlow; uniform float uSunSize, uSunI, uCurve, uCloud, uCloudCov, uStars, uTime, uMoon;
varying vec3 vDir;
vec2 hash2(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return -1.0 + 2.0 * fract(sin(p)*43758.5453123); }
float gnoise(vec2 p){
  vec2 i = floor(p), f = fract(p), u = f*f*f*(f*(f*6.0-15.0)+10.0);
  return 0.5 + 0.5 * mix(mix(dot(hash2(i), f), dot(hash2(i+vec2(1,0)), f-vec2(1,0)), u.x),
                         mix(dot(hash2(i+vec2(0,1)), f-vec2(0,1)), dot(hash2(i+vec2(1,1)), f-vec2(1,1)), u.x), u.y);
}
float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float fbm(vec2 p){ float s = 0., a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 6; i++){ s += a * gnoise(p); p = m * p; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir); float h = d.y;
  vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), uCurve));
  col = mix(col, uBottom, clamp(-h * 3.0, 0.0, 1.0));
  col += uGlow * exp(-abs(h) * 8.5);
  float sd = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSunColor * (pow(sd, uSunSize) * uSunI + pow(sd, 5.0) * 0.28 + pow(sd, 48.0) * 0.55);
  if (h > 0.0) {
    vec2 p = d.xz / (h + 0.14) * 0.85 + vec2(uTime * 0.0035, uTime * 0.0018);
    float c1 = fbm(p * 1.4), c2 = fbm(p * 3.2 + 4.1);
    float c = smoothstep(uCloudCov, uCloudCov + 0.34, c1 * 0.78 + c2 * 0.22) * smoothstep(0.0, 0.16, h);
    float silver = pow(sd, 6.0) * (1.0 - c * 0.6);
    vec3 cc = uCloudColor * (0.58 + 0.85 * pow(sd, 2.5) + silver * 0.8) + uGlow * 0.25;
    col = mix(col, cc, c * uCloud);
    if (uStars > 0.0) {
      vec3 sp = floor(d * 420.0); float s = h31(sp);
      col += smoothstep(0.9982, 1.0, s) * uStars * (1.0 - c * uCloud) * smoothstep(0.08, 0.35, h) * vec3(0.88, 0.94, 1.0) * 4.5;
    }
    if (uMoon > 0.0) { vec3 md = normalize(vec3(-0.4, 0.45, -0.8)); float m = dot(d, md); col += vec3(0.88, 0.93, 1.0) * (smoothstep(0.99945, 0.99965, m) * 3.2 + pow(max(m, 0.0), 220.0) * 0.32) * uMoon; }
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export function makeSkyMaterial(p) {
  const c = (v, d) => new THREE.Color(v ?? d);
  return new THREE.ShaderMaterial({
    vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: c(p.top, 0x2a5a9a) }, uHorizon: { value: c(p.horizon, 0xb8d0e8) }, uBottom: { value: c(p.bottom, 0x404850) },
      uSunDir: { value: new THREE.Vector3(...(p.sunDir || [0.3, 0.5, -0.6])).normalize() }, uSunColor: { value: c(p.sunColor, 0xfff0d0).multiplyScalar(p.sunMul ?? 1) },
      uCloudColor: { value: c(p.cloudColor, 0xffffff) }, uGlow: { value: c(p.glow, 0x000000) },
      uSunSize: { value: p.sunSize ?? 2000 }, uSunI: { value: p.sunI ?? 30 }, uCurve: { value: p.curve ?? 0.6 },
      uCloud: { value: p.cloud ?? 0.6 }, uCloudCov: { value: p.cloudCov ?? 0.5 }, uStars: { value: p.stars ?? 0 }, uTime: { value: 0 }, uMoon: { value: p.moon ?? 0 },
    },
  });
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.autoClear = false;
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.setClearColor(0x000000, 1);
    this.maxAniso = Math.min(16, r.capabilities.getMaxAnisotropy() || 8);
    setTexQuality(1024, this.maxAniso);

    this.camera = new THREE.PerspectiveCamera(75, 1, 0.08, 1200);
    this.vmCamera = new THREE.PerspectiveCamera(56, 1, 0.012, 6);
    this.vmScene = new THREE.Scene();
    this.scene = new THREE.Scene();
    this.halfFloat = true;
    this.quality = 'high';
    this.renderScale = 1;
    this.look = {};
    this.fx = { aberr: 0, damage: 0, desat: 0, flash: 0, heal: 0, fade: 0 };
    this.showVM = false;
    this._initPost();
  }

  _initPost() {
    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(g, null); this.quad.frustumCulled = false; this.postScene.add(this.quad);

    this.matAO = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: SSAO_FS, depthTest: false, depthWrite: false,
      uniforms: { tDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNear: { value: 0.08 }, uFar: { value: 1200 }, uTanHalfFov: { value: 0.76 }, uAspect: { value: 1.77 }, uRadius: { value: 0.85 }, uBias: { value: 0.035 }, uIntensity: { value: 1.45 } },
    });
    this.matAOBlur = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: AO_BLUR_FS, depthTest: false, depthWrite: false,
      uniforms: { tAO: { value: null }, uStep: { value: new THREE.Vector2() } },
    });
    this.matMerge = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: MERGE_FS, depthTest: false, depthWrite: false,
      uniforms: { tWorld: { value: null }, tVM: { value: null }, tAO: { value: null }, tVMDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uHasVM: { value: 0 }, uHasAO: { value: 1 } },
    });
    this.matDown = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: DOWN13, depthTest: false, depthWrite: false,
      uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1.15 }, uKnee: { value: 0.55 }, uPrefilter: { value: 0 } },
    });
    this.matUp = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: UPTENT, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true,
      uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uScatter: { value: 0.78 } },
    });
    this.matComp = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: COMPOSITE, depthTest: false, depthWrite: false,
      uniforms: {
        tScene: { value: null }, tBloom: { value: null }, uRes: { value: new THREE.Vector2() }, uBloom: { value: 0.45 }, uExposure: { value: 1 },
        uSat: { value: 1 }, uContrast: { value: 1.04 }, uVignette: { value: 0.32 }, uGrain: { value: 0.018 }, uTime: { value: 0 }, uAberr: { value: 0 },
        uDamage: { value: 0 }, uDesat: { value: 0 }, uFlash: { value: 0 }, uHeal: { value: 0 }, uFade: { value: 0 }, uSharp: { value: 0.65 }, uWetLens: { value: 0 },
        uTint: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: new THREE.Vector3(0, 0, 0) }, uGain: { value: new THREE.Vector3(1, 1, 1) },
      },
    });
  }

  setQuality(q) {
    this.quality = q;
    const dpr = window.devicePixelRatio || 1;
    const mobile = matchMedia('(pointer: coarse)').matches;
    this.basePR = q === 'low' ? Math.min(dpr, mobile ? 1.15 : 1.25) : q === 'medium' ? Math.min(dpr, mobile ? 1.65 : 1.75) : Math.min(dpr, 2.0);
    this.msaa = q === 'high' ? 4 : q === 'medium' ? 2 : 0;
    this.shadowSize = q === 'high' ? 2048 : q === 'medium' ? (mobile ? 1024 : 2048) : 1024;
    this.useAO = q !== 'low';
    this.bloomLevels = q === 'low' ? 4 : 6;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = q === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderScale = 1;
    this.resize();
  }

  _makeRT(w, h, samples = 0, depth = false, withDepthTex = false) {
    let dt = null;
    if (withDepthTex) {
      dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      dt.format = THREE.DepthFormat;
      dt.minFilter = THREE.NearestFilter;
      dt.magFilter = THREE.NearestFilter;
    }
    return new THREE.WebGLRenderTarget(w, h, {
      type: this.halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: depth || withDepthTex, stencilBuffer: false,
      samples, depthTexture: dt, resolveDepthBuffer: withDepthTex, storeMultisampledDepthBuffer: withDepthTex,
      colorSpace: THREE.LinearSRGBColorSpace,
    });
  }

  resize() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    this.renderer.setPixelRatio(1);
    const pr = this.basePR * this.renderScale;
    const rw = Math.max(2, Math.floor(w * pr)), rh = Math.max(2, Math.floor(h * pr));
    this.rw = rw; this.rh = rh;
    this.renderer.setSize(rw, rh, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.vmCamera.aspect = w / h; this.vmCamera.updateProjectionMatrix();

    if (this.rtScene) {
      this.rtScene.depthTexture?.dispose(); this.rtScene.dispose();
      this.rtVM.depthTexture?.dispose(); this.rtVM.dispose();
      this.rtMerged.dispose();
      this.rtAO.dispose(); this.rtAOTmp.dispose();
      this.mips.forEach((m) => m.dispose());
    }
    this.rtScene = this._makeRT(rw, rh, this.msaa, true, true);
    this.rtVM = this._makeRT(rw, rh, this.msaa, true, true);
    this.rtMerged = this._makeRT(rw, rh, 0, false, false);
    const aw = Math.max(2, Math.floor(rw * 0.65)), ah = Math.max(2, Math.floor(rh * 0.65));
    this.rtAO = new THREE.WebGLRenderTarget(aw, ah, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.rtAOTmp = new THREE.WebGLRenderTarget(aw, ah, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });

    this.mips = [];
    let mw = rw >> 1, mh = rh >> 1;
    for (let i = 0; i < this.bloomLevels; i++) { this.mips.push(this._makeRT(Math.max(2, mw), Math.max(2, mh))); mw >>= 1; mh >>= 1; }
    this.matComp.uniforms.uRes.value.set(rw, rh);
    this.matMerge.uniforms.uRes.value.set(rw, rh);
    this.matAO.uniforms.uRes.value.set(aw, ah);
  }

  setLook(look) {
    this.look = look;
    const u = this.matComp.uniforms;
    u.uBloom.value = (look.bloom ?? 0.55) * 0.72;
    u.uExposure.value = look.exposure ?? 1;
    u.uSat.value = look.saturation ?? 1;
    u.uContrast.value = look.contrast ?? 1.04;
    u.uVignette.value = look.vignette ?? 0.32;
    u.uGrain.value = (look.grain ?? 0.02) * 0.7;
    u.uSharp.value = look.sharp ?? 0.68;
    u.uTint.value.set(...(look.tint || [1, 1, 1]));
    u.uLift.value.set(...(look.lift || [0, 0, 0]));
    u.uGain.value.set(...(look.gain || [1, 1, 1]));
    const th = Math.max(1.05, (look.threshold ?? 1.0) * 1.25);
    this.matDown.uniforms.uThreshold.value = th;
    this.matDown.uniforms.uKnee.value = th * 0.45;
  }

  setSky(params, extraEnv = []) {
    if (this.sky) { this.scene.remove(this.sky); this.sky.material.dispose(); }
    const mat = makeSkyMaterial(params);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), mat);
    this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    this.scene.add(this.sky);
    const envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), makeSkyMaterial({ ...params, cloud: (params.cloud ?? 0.6) * 0.8 }));
    envScene.add(envSky);
    for (const card of extraEnv) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(card.w, card.h), new THREE.MeshBasicMaterial({ color: new THREE.Color(card.color).multiplyScalar(card.i ?? 4), side: THREE.DoubleSide }));
      m.position.set(...card.pos); m.lookAt(0, 0, 0); envScene.add(m);
    }
    const pm = new THREE.PMREMGenerator(this.renderer);
    if (this.envRT) this.envRT.dispose();
    this.envRT = pm.fromScene(envScene, 0.015, 0.1, 100);
    pm.dispose();
    envSky.geometry.dispose(); envSky.material.dispose();
    this.scene.environment = this.envRT.texture;
    this.vmScene.environment = this.envRT.texture;
  }

  setFx(fx) { Object.assign(this.fx, fx); }

  render(time) {
    const r = this.renderer, q = this.quad;
    if (this.sky) { this.sky.position.copy(this.camera.position); this.sky.material.uniforms.uTime.value = time; }

    // 1. World pass (MSAA + DepthTexture)
    r.setRenderTarget(this.rtScene);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, false);
    r.render(this.scene, this.camera);

    // 2. Viewmodel pass (isolated MSAA + DepthTexture, zero wall clipping)
    if (this.showVM) {
      this.vmCamera.position.copy(this.camera.position);
      this.vmCamera.quaternion.copy(this.camera.quaternion);
      this.vmCamera.updateMatrixWorld();
      r.setRenderTarget(this.rtVM);
      r.setClearColor(0x000000, 0);
      r.clear(true, true, false);
      r.render(this.vmScene, this.vmCamera);
    }

    // 3. World SSAO + depth-aware bilateral blur
    if (this.useAO) {
      const aoU = this.matAO.uniforms;
      aoU.tDepth.value = this.rtScene.depthTexture;
      aoU.uNear.value = this.camera.near;
      aoU.uFar.value = this.camera.far;
      aoU.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) * 0.5);
      aoU.uAspect.value = this.camera.aspect;
      q.material = this.matAO;
      r.setRenderTarget(this.rtAO);
      r.render(this.postScene, this.postCam);

      const bU = this.matAOBlur.uniforms;
      q.material = this.matAOBlur;
      bU.tAO.value = this.rtAO.texture;
      bU.uStep.value.set(1 / this.rtAO.width, 0);
      r.setRenderTarget(this.rtAOTmp);
      r.render(this.postScene, this.postCam);

      bU.tAO.value = this.rtAOTmp.texture;
      bU.uStep.value.set(0, 1 / this.rtAO.height);
      r.setRenderTarget(this.rtAO);
      r.render(this.postScene, this.postCam);
    }

    // 4. Merge World*AO + Viewmodel*CavityAO
    const mU = this.matMerge.uniforms;
    mU.tWorld.value = this.rtScene.texture;
    mU.tVM.value = this.rtVM.texture;
    mU.tVMDepth.value = this.rtVM.depthTexture;
    mU.tAO.value = this.rtAO.texture;
    mU.uHasVM.value = this.showVM ? 1 : 0;
    mU.uHasAO.value = this.useAO ? 1 : 0;
    q.material = this.matMerge;
    r.setRenderTarget(this.rtMerged);
    r.render(this.postScene, this.postCam);

    // 5. Physically-based Bloom chain
    const md = this.matDown, mu = this.matUp;
    q.material = md;
    let src = this.rtMerged.texture, sw = this.rw, sh = this.rh;
    for (let i = 0; i < this.mips.length; i++) {
      md.uniforms.tSrc.value = src; md.uniforms.uTexel.value.set(1 / sw, 1 / sh); md.uniforms.uPrefilter.value = i === 0 ? 1 : 0;
      r.setRenderTarget(this.mips[i]); r.render(this.postScene, this.postCam);
      src = this.mips[i].texture; sw = this.mips[i].width; sh = this.mips[i].height;
    }
    q.material = mu;
    for (let i = this.mips.length - 1; i > 0; i--) {
      const s = this.mips[i];
      mu.uniforms.tSrc.value = s.texture; mu.uniforms.uTexel.value.set(1 / s.width, 1 / s.height);
      r.setRenderTarget(this.mips[i - 1]); r.render(this.postScene, this.postCam);
    }

    // 6. ACES Filmic + CAS Sharpening + Final Grade
    const u = this.matComp.uniforms;
    u.tScene.value = this.rtMerged.texture; u.tBloom.value = this.mips[0].texture; u.uTime.value = time;
    u.uAberr.value = this.fx.aberr; u.uDamage.value = this.fx.damage; u.uDesat.value = this.fx.desat; u.uFlash.value = this.fx.flash;
    u.uHeal.value = this.fx.heal; u.uFade.value = this.fx.fade; u.uWetLens.value = this.fx.wetLens ?? 0;
    q.material = this.matComp;
    r.setRenderTarget(null);
    r.render(this.postScene, this.postCam);
  }

  clearScene() {
    const disposeMat = (m) => {
      if (!m || m.userData?.shared) return;
      for (const k in m) { const v = m[k]; if (v && v.isTexture && !v.userData?.shared) v.dispose(); }
      m.dispose();
    };
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(disposeMat);
    });
    this.scene = new THREE.Scene();
    this.sky = null;
  }
}
