import { TOUCH } from './device.js';
import * as THREE from 'three';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import { FXAAEffect, EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, Effect, EffectAttribute, BlendFunction } from 'postprocessing';
import { N8AOPostPass } from 'n8ao'; import { LAMP } from './shared/lamp.js'; import { RU, SSR, SSR_AT, PROBE, PROBE_AT, SSS, AirPass, oneSun } from './real.js'; import { HD, HU, GI, GI_AT, Lens } from './raipur/hd.js';

// uniforms shared by every material in the world
export const U = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uFogA: { value: new THREE.Color() }, uFogB: { value: new THREE.Color() },
  uFogK: { value: new THREE.Vector4(.00022, .006, 40, 0) }, uCamW: { value: new THREE.Matrix4() }, uNight: { value: 0 }, uWet: { value: 0 }, uWind: { value: 1 }, uEye: { value: new THREE.Vector3() }, uSky: { value: 1 }, uCab: { value: 0 }, tMir: { value: null }, uMirM: { value: new THREE.Matrix4() }, uMirK: { value: 0 }, uMC: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uMN: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  ...RU, ...(HD ? HU : {}),
};
// partly covered MSAA samples can extrapolate into NaN/Inf, which bloom would smear over the whole frame
const SAFE = '\n{ float sq=gl_FragColor.r+gl_FragColor.g+gl_FragColor.b; if(!(sq>=0.&&sq<400.)) gl_FragColor.rgb=sq>=400.?vec3(60.):vec3(0.); gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,120.); }\n';
const C = THREE.ShaderChunk; C.dithering_fragment += SAFE;
C.fog_pars_vertex = `#ifdef USE_FOG\n varying vec3 vFogV;\n#endif`;
C.fog_vertex = `#ifdef USE_FOG\n vFogV = mvPosition.xyz;\n#endif`;
const FOGU = { uFogA: 'vec3', uFogB: 'vec3', uSunDir: 'vec3', uEye: 'vec3', uFogK: 'vec4', uCamW: 'mat4' };
const fogPars = have => `#ifdef USE_FOG\n varying vec3 vFogV; uniform vec3 fogColor; uniform float fogDensity; ${Object.entries(FOGU).filter(([k]) => !have.has(k)).map(([k, t]) => `uniform ${t} ${k};`).join(' ')}
 vec4 airFog(vec3 v){ float d=length(v); vec3 w=mat3(uCamW)*(v/d); float hy=uFogK.y; float y0=max(uEye.y,0.); float t=w.y*d*hy; float od=uFogK.x*d*exp(-y0*hy)*(abs(t)<1e-3?1.:(1.-exp(-t))/t); float f=1.-exp(-od*(1.+.0*d)); float s=pow(max(dot(w,uSunDir),0.),6.); return vec4(mix(uFogA,uFogB,s),clamp(f,0.,1.)); }\n#endif`;
C.fog_pars_fragment = fogPars(new Set());
C.fog_fragment = `#ifdef USE_FOG\n { vec4 _f=airFog(vFogV); gl_FragColor.rgb=mix(gl_FragColor.rgb,_f.rgb,_f.a); }\n#endif`;

export const NOISE = `
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,v=0.; for(int i=0;i<4;i++){ v+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return v/.9375; }`;

export class Gfx {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(62, 1, .12, 9000); this.scene.fog = new THREE.FogExp2(0xffffff, .001);
    this.csm = new CSM({ maxFar: 420, cascades: 3, mode: 'custom', customSplitsCallback: (n, near, far, t) => t.push(22 / far, 100 / far, 1), parent: this.scene, shadowMapSize: 2048, lightDirection: new THREE.Vector3(-1, -1, -1), camera: this.camera, lightIntensity: 1, lightNear: 1, lightFar: 1400, lightMargin: 500, shadowBias: -.00008 });
    oneSun(); this.csm.fade = true; [.018, .05, .16].forEach((b, i) => { const l = this.csm.lights[i]; l.shadow.normalBias = b; });
    this.scale = 1; this.quality = 'high'; this.skies = {}; this.env = {}; this.cur = null;
    this.buildSky(); this.buildPost(); addEventListener('resize', () => this.resize()); this.resize();
  }
  // every lit material passes through here: cascaded shadows + shared uniforms + optional patches
  mat(m, patch, key = '') {
    this.csm.setupMaterial(m); const base = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { base.call(m, s, r); for (const k in U) s.uniforms[k] = U[k]; if (patch) patch(s, r); m.userData.sh = s; const fx = m.userData.fx || ''; let f = s.fragmentShader; const add = (a, b) => { f = f.replace(a, b); };
      if (fx.includes('ssr')) { if (!/uniform mat4 uCamW/.test(f)) add('#include <common>', '#include <common>\nuniform mat4 uCamW;'); add('#include <lights_pars_begin>', '#include <lights_pars_begin>\n#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif\n'+SSR); add('#include <lights_fragment_maps>', SSR_AT(m.userData.ssr || '42.', m.userData.ssrIf || 'true')); }
      if (fx.includes('probe')) { add('#include <common>', '#include <common>\n'+PROBE+(/uniform[^;]*uCab/.test(f) ? '' : ' uniform float uCab;')); add('#include <lights_fragment_end>', PROBE_AT+'#include <lights_fragment_end>'); }
      if (HD && !fx.includes('nogi')) { if (!/uniform mat4 uCamW/.test(f)) add('#include <common>', '#include <common>\nuniform mat4 uCamW;'); add('#include <lights_pars_begin>', '#include <lights_pars_begin>\n'+GI); add('#include <lights_fragment_end>', GI_AT+'#include <lights_fragment_end>'); }
      for (const k in SSS) if (fx.includes(k)) add('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>'+SSS[k]); s.fragmentShader = f;
      const have = new Set(); for (const q of s.fragmentShader.matchAll(/uniform\s+(?:highp |mediump )?\w+\s+([^;(){}]+);/g)) for (const n of q[1].split(',')) have.add(n.trim()); s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', fx.includes('ssr') ? fogPars(have).replace('varying vec3 vFogV;', '') : fogPars(have)); };
    m.customProgramCacheKey = () => key + (m.userData.fx || '') + (m.userData.ssrIf || '') + (patch ? patch.toString().length : 0); return m;
  }
  raw(m) { for (const k in U) m.uniforms[k] = U[k]; if (!m.userData.safe) { m.userData.safe = 1; const f = m.fragmentShader, i = f.lastIndexOf('}'); m.fragmentShader = f.slice(0, i)+SAFE+f.slice(i); } return m; }
  buildSky() {
    const m = this.skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: { ...U, a: { value: null }, b: { value: null }, mixv: { value: 0 }, rot: { value: new THREE.Vector2() }, gain: { value: new THREE.Vector2(1, 1) }, sunVis: { value: 1 } },
      vertexShader: `varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `varying vec3 d; uniform sampler2D a,b; uniform float mixv,sunVis; uniform vec2 rot,gain; uniform vec3 uSunDir,uSunCol,uFogA,uFogB; uniform vec4 uFogK;
      vec3 dec(vec3 c){ c=c*c; return c/max(1.004-c,.004); }
      vec3 smp(sampler2D t,vec3 n,float r){ float u=atan(n.z,n.x)/6.2831853+.5+r; vec2 uv=vec2(u,asin(clamp(n.y,-1.,1.))/3.14159265+.5); return dec(textureLod(t,uv,0.).rgb); }
      void main(){ vec3 n=normalize(d); vec3 q=normalize(vec3(n.x,max(n.y,.004),n.z)); vec3 c=smp(a,q,rot.x)*gain.x; if(mixv>0.) c=mix(c,smp(b,q,rot.y)*gain.y,mixv);
        float s=dot(n,uSunDir); c+=uSunCol*sunVis*(smoothstep(.99990,.99996,s)*6.+pow(max(s,0.),900.)*.35);
        float hz=exp(-max(n.y,0.)*14.)*uFogK.w; c=mix(c,mix(uFogA,uFogB,pow(max(s,0.),6.)),clamp(hz,0.,1.)); gl_FragColor=vec4(c,1.); }` });
    const s = this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); s.frustumCulled = false; s.renderOrder = 10; this.scene.add(s);
  }
  // only the sky in use is loaded at the start, the others when they are asked for
  need(mood) { const k = P[mood].sky; return this.skies[k] ? null : (this.skq ||= {})[k] ||= this.loadSky(k).finally(() => { delete this.skq[k]; }); }
  async loadSky(k) {
    const [img, env, info] = await Promise.all([new THREE.TextureLoader().loadAsync(`sky/${k}.webp`), fetch(`sky/${k}.env`).then(r => r.arrayBuffer()), fetch(`sky/${k}.json`).then(r => r.json())]);
    img.wrapS = THREE.RepeatWrapping; img.generateMipmaps = false; img.minFilter = THREE.LinearFilter; img.colorSpace = THREE.NoColorSpace; this.renderer.initTexture(img);
    const t = new THREE.DataTexture(new Uint16Array(env), 512, 256, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.flipY = true; t.needsUpdate = true;
    const pm = this.pmrem ||= new THREE.PMREMGenerator(this.renderer); const rt = pm.fromEquirectangular(t); t.dispose(); this.skies[k] = { img, env: rt.texture, info };
  }
  buildPost() {
    const c = this.composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    c.addPass(new RenderPass(this.scene, this.camera));
    const ao = this.ao = new N8AOPostPass(this.scene, this.camera, 2, 2); ao.configuration.aoRadius = 2.2; ao.configuration.distanceFalloff = 1.2; ao.configuration.intensity = 2.6; ao.configuration.halfRes = true; ao.configuration.depthAwareUpsampling = true; ao.configuration.gammaCorrection = false; ao.setQualityMode('Performance'); ao.configuration.transparencyAware = false; ao.autoDetectTransparency = false; c.addPass(ao); this.air = new AirPass(this, U, NOISE, LAMP); c.addPass(this.air); if (HD) { this.lens = new Lens(this); this.lens.enabled = false; c.addPass(this.lens); }
    class Blur extends Effect { constructor() { super('MotionBlur', `uniform float amt; uniform mat4 cIV,cPV; uniform float nearD;
      void mainImage(const in vec4 c,const in vec2 uv,const in float depth,out vec4 o){ if(amt<.0005){ o=c; return; } float z=-getViewZ(depth); float k=smoothstep(nearD,nearD*1.9,z); vec4 w=cIV*vec4(uv*2.-1.,depth*2.-1.,1.); vec4 p=cPV*vec4(w.xyz/w.w,1.); vec2 v=(uv-(p.xy/max(p.w,.01)*.5+.5))*k*amt; float l=length(v*vec2(aspect,1.)); if(l<.0008||p.w<.05){ o=c; return; } v*=min(l,.07)/l; float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 a=vec3(0.); float s=0.; for(int i=0;i<9;i++){ vec2 q=uv+v*((float(i)+j)/9.-.5); float zz=-getViewZ(readDepth(q)); float ww=smoothstep(nearD*.9,nearD*1.4,zz)+.001; a+=min(texture2D(inputBuffer,q).rgb,vec3(30.))*ww; s+=ww; } o=vec4(a/s,c.a); }`, { attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION, uniforms: new Map([['amt', new THREE.Uniform(0)], ['cIV', new THREE.Uniform(new THREE.Matrix4())], ['cPV', new THREE.Uniform(new THREE.Matrix4())], ['nearD', new THREE.Uniform(9)], ['ctr', new THREE.Uniform(new THREE.Vector2(.5, .5))]]) }); } }
    class Grade extends Effect { constructor() { super('Grade', `uniform float sat,con,vig,grain,flash; uniform vec3 tint;
      void mainImage(const in vec4 c,const in vec2 uv,out vec4 o){ vec3 x=c.rgb*tint; float l=dot(x,vec3(.2126,.7152,.0722)); x=max(mix(vec3(l),x,sat),0.); x=mix(x,x*x*(3.-2.*x),con); vec2 q=uv-.5; x*=1.-vig*smoothstep(.25,.95,dot(q,q)*2.2); x+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5)-.5)*grain*(.35+2.*sqrt(max(l,0.))); x=max(mix(x,vec3(1.),flash),0.); o=vec4(x,c.a); }`, { uniforms: new Map([['sat', new THREE.Uniform(1.1)], ['con', new THREE.Uniform(.25)], ['vig', new THREE.Uniform(.32)], ['grain', new THREE.Uniform(.007)], ['flash', new THREE.Uniform(0)], ['tint', new THREE.Uniform(new THREE.Vector3(1, 1, 1))]]) }); } }
    class Expo extends Effect { constructor() { super('Expo', `uniform float e; void mainImage(const in vec4 c,const in vec2 uv,out vec4 o){ o=vec4(clamp(c.rgb,0.,90.)*e,c.a); }`, { uniforms: new Map([['e', new THREE.Uniform(1)]]) }); } }
    this.blur = new Blur(); this.grade = new Grade(); this.expo = new Expo(); this.bloom = new BloomEffect({ mipmapBlur: true, intensity: .55, luminanceThreshold: 1.15, luminanceSmoothing: .5, radius: .72 });
    
    this.final = new EffectPass(this.camera, this.blur, this.expo, this.bloom, new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), this.grade); c.addPass(this.final); this.aa = new EffectPass(this.camera, new FXAAEffect()); c.addPass(this.aa); this.smooth(false);
  }
  // edge smoothing for the light version; whichever pass comes last draws to the screen
  smooth(on) { this.aa.enabled = on; this.aa.renderToScreen = on; this.final.renderToScreen = !on; }
  setQuality(q) {
    this.quality = q; const o = { low: [TOUCH ? 3 : 1, 1024, 0, 0, TOUCH ? 130 : 200], medium: [TOUCH ? 3 : 1.15, 2048, 2, 1, 300], high: [TOUCH ? 3 : 1.5, 2048, 2, 1, 420], ultra: [2, 4096, 4, 1, 600] }[q]; this.maxPR = o[0]; this.composer.multisampling = o[2]; this.composer.outputBuffer.dispose(); this.composer.outputBuffer.samples = 0; this.ao.enabled = !!o[3]; this.ao.configuration.halfRes = q !== 'ultra';
    this.csm.maxFar = o[4]; this.csm.shadowMapSize = o[1]; for (const l of this.csm.lights) { l.shadow.mapSize.set(o[1], o[1]); l.shadow.map?.dispose(); l.shadow.map = null; } this.csm.updateFrustums(); this.cut = 1; this.scale = 1; this.slow = 1; this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); const mp = (TOUCH ? { low: .8, medium: 1.05, high: 1.5, ultra: 2 } : { low: 1.0, medium: 1.5, high: 2.1, ultra: 3.6 })[this.quality] || 2; const pr = Math.min(devicePixelRatio, this.maxPR || 1.4, Math.sqrt(mp*1e6/(w*h))) * this.scale; this.renderer.setPixelRatio(pr); this.composer.setSize(w, h); this.csm.updateFrustums(); }
  setSun(dir, col, inten) { this.csm.lightDirection.copy(dir).negate(); for (const l of this.csm.lights) { l.color.copy(col); l.intensity = inten; } }
  render(dt) { const cam = this.camera; cam.updateMatrixWorld(); const VP = this.VP ||= new THREE.Matrix4(), bu = this.blur.uniforms; VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); bu.get('cIV').value.copy(VP).invert(); bu.get('cPV').value.copy(U.uPVP.value); { const S = this.csm, tn = this.soft || .02; for (const l of S.lights) { const q = l.shadow.camera; l.shadow.radius = (q.far-q.near)*tn/(q.right-q.left); } } U.uCamW.value.copy(cam.matrixWorld); U.uEye.value.copy(cam.position); this.csm.update(); { const f = this.fr = (this.fr || 0)+1; this.csm.lights.forEach((l, i) => { l.shadow.autoUpdate = false; l.shadow.needsUpdate = i === 0 || (i === 1 ? f%(2*(this.slow || 1)) === 0 : f%(4*(this.slow || 1)) === 1) || f < 6 || !!this.cut; }); this.cut = 0; } this.renderer.info.reset(); this.composer.render(dt); U.uPVP.value.copy(VP); }
}

// ---------- time of day + weather (HD: the sun is less glaring because its light also comes back from the street, and the air shows its beams)
const P = { // sun dir comes from each sky; these are the light rigs
  day:      { sky: 'day', sunI: 10.5, sun: [1, .92, .79], expo: .56, env: 1.15, vol: [.0022, .55, .02, .5], soft: .016, fogA: [.50, .60, .76], fogB: [1.05, .98, .88], fog: .00020, hz: .55, night: 0, minY: 0, sunVis: 1, tint: [1, 1, 1], sat: 1.04 },
  sunset:   { sky: 'sunset', sunI: 14, sun: [1, .60, .27], expo: .68, env: 1.3, fogA: [.66, .52, .47], fogB: [2.6, 1.40, .62], fog: .00030, hz: .40, night: 0, az: Math.PI-.17, el: .285, sunVis: .5, skyGain: 1.35, tint: [1.02, 1, .96], sat: 1.10, vol: [.0050, .75, .022, .60], soft: .026 },
  night:    { sky: 'night', sunI: .55, sun: [.62, .74, 1], expo: .62, env: .16, fogA: [.030, .042, .066], fogB: [.075, .09, .12], fog: .00028, hz: .5, night: 1, minY: .3, sunVis: 0, tint: [.98, 1, 1.05], sat: 1.05, skyGain: .16, vol: [.010, .6, .05, .5], soft: .02, wet: .42 },
  rain:     { sky: 'overcast', sunI: .9, sun: [.85, .92, 1], expo: .74, env: .85, fogA: [.42, .46, .50], fogB: [.50, .53, .56], fog: .00085, hz: .9, night: .25, minY: .5, sunVis: 0, tint: [.98, 1, 1.02], sat: .98, wet: 1, vol: [.004, .3, .015, .4], soft: .05 },
};
if (HD) { Object.assign(P.sunset, { sunI: 11.5, vol: [.0029, .74, .030, .58] }); Object.assign(P.day, { sunI: 10.8, vol: [.0014, .6, .022, .52] }); Object.assign(P.night, { vol: [.0042, .7, .075, .5] }); }
export const MOODS = Object.keys(P);
export class Mood {
  constructor(g) { this.g = g; this.k = null; this.t = 1; this.cur = {}; this.sunDir = new THREE.Vector3(); }
  read(k) { const p = P[k], s = this.g.skies[p.sky].info.sun, d = new THREE.Vector3(...s); d.y = Math.max(d.y, p.minY || 0); let rot = 0; if (p.az !== undefined) { const f0 = Math.atan2(s[2], s[0]); d.set(Math.sin(p.az)*Math.cos(p.el), Math.sin(p.el), Math.cos(p.az)*Math.cos(p.el)); rot = f0-Math.atan2(d.z, d.x); } d.normalize(); return { ...p, dir: d, rot, wet: p.wet || 0, skyGain: p.skyGain || 1 }; }
  set(k, instant) { if (this.k === k) return; this.from = this.k ? { ...this.cur, dir: this.sunDir.clone() } : null; if (!(this.t < .5 && this.fk)) this.fk = this.k; this.k = k; this.to = this.read(k); this.t = instant || !this.from ? 1 : 0; this.swapped = false; this.apply(this.t); }
  update(dt) { if (this.t < 1) { this.t = Math.min(1, this.t + dt / 5); this.apply(this.t); } const w = U.uWet; w.value += ((this.to.wet) - w.value) * Math.min(1, dt * .25); }
  apply(t) {
    const g = this.g, a = this.from || this.to, b = this.to, s = t * t * (3 - 2 * t), L = (x, y) => x + (y - x) * s, c = this.cur, A = (x, y) => x.map((v, i) => L(v, y[i]));
    for (const k of ['sunI', 'expo', 'env', 'fog', 'hz', 'night', 'sunVis', 'sat', 'skyGain', 'soft']) c[k] = L(a[k], b[k]); for (const k of ['sun', 'fogA', 'fogB', 'tint', 'vol']) c[k] = A(a[k], b[k]); c.wet = b.wet; c.rot = b.rot;
    // dip the key light while the sun jumps across the sky
    const dip = this.from ? Math.abs(s - .5) * 2 : 1; const dir = s < .5 && this.from ? a.dir : b.dir; this.sunDir.copy(dir); U.uSunDir.value.copy(dir); const col = new THREE.Color(...c.sun); U.uSunCol.value.copy(col).multiplyScalar(c.sunI); g.setSun(dir, col, c.sunI * dip);
    U.uFogA.value.setRGB(...c.fogA); U.uFogB.value.setRGB(...c.fogB); U.uFogK.value.set(c.fog, .0045, 0, c.hz); U.uNight.value = c.night; U.uSky.value = c.env; g.expo.uniforms.get('e').value = c.expo; g.grade.uniforms.get('tint').value.set(...c.tint); g.grade.uniforms.get('sat').value = c.sat;
    const m = g.skyMat.uniforms, sk = g.skies; m.a.value = sk[P[this.fk || this.k].sky].img; m.b.value = sk[P[this.k].sky].img; m.mixv.value = this.from ? s : 0; m.gain.value.set(a.skyGain, b.skyGain); m.rot.value.set(a.rot/(Math.PI*2), b.rot/(Math.PI*2)); m.sunVis.value = c.sunVis; g.air.vol.value.set(...c.vol); g.soft = c.soft; g.scene.environmentRotation.set(0, (s < .5 && this.from ? a : b).rot, 0); if (!this.from) { m.a.value = m.b.value; m.rot.value.x = m.rot.value.y; }
    const e = sk[P[s < .5 && this.fk ? this.fk : this.k].sky].env; if (g.scene.environment !== e) g.scene.environment = e; g.scene.environmentIntensity = c.env * (P[this.k].sky === 'night' && s >= .5 ? .55 : 1);
  }
}
