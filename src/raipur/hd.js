// The richer picture for computers: light that bounces from sunlit streets and walls, and a lens that focuses.
// Bounced light: the street is looked at from the sun in a small picture (what the sun sees is what it lights). Every spot in it is a tiny lamp.
// Their light is gathered into a box of 64 x 16 x 64 cells of 2 m around the player, one storey per frame, and every material reads that box.
import * as THREE from 'three'; import { Pass } from 'postprocessing';
import { TOUCH } from '../device.js';
export const HD = !TOUCH && !/[?&]plain\b/.test(globalThis.location?.search || '');
const N = 64, NY = 16, C = 2, W = N*C, H = NY*C, RS = 192, VP = 48, HALF = 70;
export const HU = { tGI: { value: null }, uGI: { value: 0 }, uGB: { value: new THREE.Vector3() }, uGF: { value: new THREE.Vector3() } };
export const GI = `precision highp sampler3D; uniform sampler3D tGI; uniform float uGI; uniform vec3 uGB,uGF;
 float giSky=1.;
 vec3 bounced(vec3 w,vec3 n){ vec3 p=w+n*1.5; vec3 q=(p-uGB)/vec3(${W}.,${H}.,${W}.); vec3 ed=min(q,1.-q); float k=smoothstep(.0,.09,min(ed.x,ed.z))*smoothstep(0.,.12,1.-q.y); vec3 far=uGF*(.62-.38*n.y)*exp(-max(w.y,0.)*.03); if(k<=0.) return far;
  float y=clamp(q.y,${(.5/NY).toFixed(5)},${(1-.5/NY).toFixed(5)})*.5; vec4 a=textureLod(tGI,vec3(q.xz,y),0.); if(a.a<.02) return far*(1.-k); vec4 d4=textureLod(tGI,vec3(q.xz,y+.5),0.)/a.a; vec3 d=d4.xyz; giSky=mix(1.,clamp(d4.a*mix(2.1,1.08,abs(n.y)),0.,1.),k); vec3 f=a.rgb/a.a; float l=dot(f,vec3(.2126,.7152,.0722)); float m=length(d); vec3 dn=m>1e-5?d/m:vec3(0.,-1.,0.); float s=clamp(m/max(l,1e-5),0.,1.);
  return mix(far,f*mix(.25,clamp(dot(n,dn)*.82+.18,0.,1.),s),k); }`;
export const GI_AT = `#if defined( RE_IndirectDiffuse )\n if(uGI>.001) irradiance+=uGI*bounced((uCamW*vec4(-vViewPosition,1.)).xyz,inverseTransformDirection(geometryNormal,viewMatrix));\n#endif\n#if defined( USE_ENVMAP ) && defined( RE_IndirectDiffuse )\n { float gs=mix(1.,mix(.30,1.,giSky),min(uGI,1.)); iblIrradiance*=gs; }\n#endif\n#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )\n radiance*=mix(1.,mix(mix(1.,.35,smoothstep(.15,.6,material.roughness)),1.,giSky),min(uGI,1.));\n#endif\n`;

const VS = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export class Bounce {
  constructor(g, U) { this.g = g; this.U = U; const hf = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, v = x => ({ value: x });
    this.rs = new THREE.WebGLRenderTarget(RS, RS, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.rs.depthTexture = new THREE.DepthTexture(RS, RS, THREE.UnsignedIntType);
    this.vp = new THREE.WebGLRenderTarget(VP, VP, { ...hf, type: THREE.FloatType, count: 3 }); this.ht = new THREE.WebGLRenderTarget(128, 128, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.gt = new THREE.WebGLRenderTarget(N, N, { ...hf, count: 2 }); const box = () => { const t = new THREE.WebGL3DRenderTarget(N, N, NY*2, { type: THREE.HalfFloatType, depthBuffer: false }); t.texture.minFilter = t.texture.magFilter = THREE.LinearFilter; return t; }; this.a = box(); this.b = box();
    this.sun = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 1, 1500); this.top = new THREE.OrthographicCamera(-W/2, W/2, W/2, -W/2, 1, 400); this.top.up.set(0, 0, -1); this.top.layers.set(5);
    this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q); this.cm = new THREE.Camera();
    const m = (f, u, mrt) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS.replace('varying', 'out'), fragmentShader: `precision highp float; in vec2 vU; ${mrt} ${f}`, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
    this.hm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float y; void main(){ vec4 w=modelMatrix*vec4(position,1.); y=w.y; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying float y; void main(){ gl_FragColor=vec4(y,0.,0.,1.); }' });
    // spots lit by the sun: colour, place, direction
    this.mV = m(`uniform sampler2D tC,tD; uniform mat4 iV; vec3 at(ivec2 p){ float d=texelFetch(tD,clamp(p,ivec2(0),ivec2(${RS-1})),0).r; vec4 w=iV*vec4((vec2(p)+.5)/${RS}.*2.-1.,d*2.-1.,1.); return w.xyz/w.w; }
      void main(){ ivec2 p=ivec2(gl_FragCoord.xy)*4; ivec2 c=p+ivec2(1,2); float d=texelFetch(tD,c,0).r; vec3 P=at(c), dx=at(c+ivec2(1,0))-P, d2=P-at(c-ivec2(1,0)), dy=at(c+ivec2(0,1))-P, e2=P-at(c-ivec2(0,1)); if(dot(d2,d2)<dot(dx,dx)) dx=d2; if(dot(e2,e2)<dot(dy,dy)) dy=e2; vec3 n=normalize(cross(dx,dy)); vec3 s=vec3(0.); for(int y=0;y<4;y++) for(int x=0;x<4;x++) s+=min(texelFetch(tC,p+ivec2(x,y),0).rgb,vec3(12.)); o0=vec4(s/16.,d<.9999?1.:0.); o1=vec4(P,1.); o2=vec4(n,1.); }`,
      { tC: v(this.rs.texture), tD: v(this.rs.depthTexture), iV: v(new THREE.Matrix4()) }, 'layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;');
    this.mG = m(`uniform sampler2D t0,t1,t2,tH; uniform vec3 org,sun; uniform float ly; float hgt(vec2 w){ vec2 u=(w-org.xz)/${W}.; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return -9.; return textureLod(tH,vec2(u.x,1.-u.y),0.).r; }
      void main(){ vec3 p=org+vec3(gl_FragCoord.x,ly+.5,gl_FragCoord.y)*${C}.; if(hgt(p.xz)>p.y+.4){ o0=o1=vec4(0.); return; } vec3 f=vec3(0.),d=vec3(0.); const float A=${(2*HALF/VP).toFixed(4)}*${(2*HALF/VP).toFixed(4)};
        for(int j=0;j<${VP};j++) for(int i=0;i<${VP};i++){ ivec2 c=ivec2(i,j); vec4 L=texelFetch(t0,c,0); if(L.a<.5) continue; vec3 P=texelFetch(t1,c,0).xyz; vec3 v=p-P; float r2=dot(v,v); if(r2>3600.) continue; vec3 n=texelFetch(t2,c,0).xyz; float r=sqrt(r2+1e-4); vec3 w=v/r; float cs=dot(n,w); if(cs<=.01) continue; float ns=max(dot(n,sun),.14);
          if(r>5.){ bool oc=false; for(int k=1;k<5;k++){ vec3 s=mix(P+n*.8,p,.08+float(k)*.17); if(hgt(s.xz)>s.y+.5){ oc=true; break; } } if(oc) continue; }
          vec3 e=L.rgb*(A/ns*cs/(r2+A/ns*.45)); f+=e; d-=w*dot(e,vec3(.2126,.7152,.0722)); }
        float sk=0.; for(int a=0;a<12;a++){ float t=(float(a)+.5)*.5235988; vec2 dr=vec2(cos(t),sin(t)); float m=0.; for(int k=1;k<8;k++){ float l=1.2*float(k)*(1.+.42*float(k)); m=max(m,(hgt(p.xz+dr*l)-p.y)/l); } sk+=1.-m/sqrt(1.+m*m); } sk/=12.;
        o0=vec4(f,1.); o1=vec4(d,sk); }`, { t0: v(this.vp.textures[0]), t1: v(this.vp.textures[1]), t2: v(this.vp.textures[2]), tH: v(this.ht.texture), org: v(new THREE.Vector3()), sun: v(new THREE.Vector3()), ly: v(0) }, 'layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;');
    this.mC = m('uniform sampler2D t; void main(){ o0=texelFetch(t,ivec2(gl_FragCoord.xy),0); }', { t: v(null) }, 'layout(location=0) out vec4 o0;');
    this.step = -1; this.at = new THREE.Vector3(1e9); this.t = 0; this.mk2 = 0; this.c = new THREE.Vector3(); this.org = new THREE.Vector3(); this.power = 2; }
  tag() { if (this.tagged) return; this.tagged = 1; for (const c of this.g.W.city.list || []) c.md?.layers.enable(5); }
  blit(r, m, t, l) { this.q.material = m; r.setRenderTarget(t, l); r.render(this.sc, this.cm); }
  // one small piece of the work per frame
  update(dt) { const { g, U } = this, G = g.G, r = G.renderer; if (!this.on) { HU.uGI.value = 0; return; } this.tag(); this.t += dt; HU.uGI.value += ((this.ready ? this.power : 0)-HU.uGI.value)*Math.min(1, dt*3);
    { const s = U.uSunCol.value, k = Math.max(U.uSunDir.value.y, 0)*.055; HU.uGF.value.set(s.r*k, s.g*k*.95, s.b*k*.85); }
    if (this.step < 0) { if (this.top1) { this.top1 = 0; const o = r.getRenderTarget(), ac = r.autoClear; r.autoClear = true; this.shootTop(r); r.setRenderTarget(o); r.autoClear = ac; this.step = 0; return; } const f = g.focus, v = g.player.car?.sim, q = v && v.sp > 4 ? Math.min(26, v.sp*1.7) : 0; this.c.set(f.x+(q ? v.fx*q : 0), 0, f.z+(q ? v.fz*q : 0)); const moved = Math.hypot(this.c.x-this.at.x, this.c.z-this.at.z) > (q ? 30 : 16) || Math.max(Math.abs(f.x-this.at.x), Math.abs(f.z-this.at.z)) > 42; if (!moved && this.t < (this.mk2 > 0 ? 3 : 20) && this.mk === g.moodK) return; this.mk2 = this.mk === g.moodK ? this.mk2-1 : 3; const o = r.getRenderTarget(), ac = r.autoClear; r.autoClear = true; this.shoot(r); r.setRenderTarget(o); r.autoClear = ac; this.top1 = 1; this.t = 0; return; }
    const o = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; const y = this.step >> 2, part = this.step & 3; this.step++; this.mG.uniforms.ly.value = y; this.gt.scissorTest = true; this.gt.scissor.set(0, part*N/4, N, N/4); this.blit(r, this.mG, this.gt); if (part < 3) { r.setRenderTarget(o); r.autoClear = ac; return; } this.mC.uniforms.t.value = this.gt.textures[0]; this.blit(r, this.mC, this.b, y); this.mC.uniforms.t.value = this.gt.textures[1]; this.blit(r, this.mC, this.b, y+NY); r.setRenderTarget(o); r.autoClear = ac;
    if (this.step >= NY*4) { [this.a, this.b] = [this.b, this.a]; HU.tGI.value = this.a.texture; HU.uGB.value.copy(this.org); this.step = -1; this.ready = 1; } }
  shoot(r) { const { g, U } = this, G = g.G, f = this.c, sn = C*4, cx = Math.round(f.x/sn)*sn, cz = Math.round(f.z/sn)*sn, S = G.scene; this.mk = g.moodK; this.at.copy(f); this.org.set(cx-W/2, 0, cz-W/2); const d = U.uSunDir.value, c = this.sun; c.position.set(cx+d.x*700, 6+d.y*700, cz+d.z*700); c.lookAt(cx, 6, cz); c.updateMatrixWorld(); this.top.position.set(cx, 200, cz); this.top.lookAt(cx, 0, cz); this.top.updateMatrixWorld();
    const sh = G.csm.lights.map(l => l.shadow.needsUpdate); G.csm.lights.forEach(l => { l.shadow.autoUpdate = false; l.shadow.needsUpdate = false; }); const keep = ['uSSR', 'uProbe', 'uMirK', 'uShN'].map(k => U[k].value), cw = U.uCamW.value.clone(), ey = U.uEye.value.clone(), fk = U.uFogK.value.x, sky = G.sky.visible;
    U.uSSR.value = U.uProbe.value = U.uMirK.value = 0; U.uShN.value = 6; U.uFogK.value.x = 0; U.uCamW.value.copy(c.matrixWorld); G.sky.visible = false; const hid = this.small().filter(q => q.visible); hid.forEach(q => { q.visible = false; }); const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(this.rs); r.render(S, c);
    r.setClearColor(cc, ca); hid.forEach(q => { q.visible = true; });
    ['uSSR', 'uProbe', 'uMirK', 'uShN'].forEach((k, i) => { U[k].value = keep[i]; }); U.uFogK.value.x = fk; U.uCamW.value.copy(cw); U.uEye.value.copy(ey); G.sky.visible = sky; G.csm.lights.forEach((l, i) => { l.shadow.needsUpdate = sh[i]; });
    this.mV.uniforms.iV.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).invert(); this.blit(r, this.mV, this.vp); this.mG.uniforms.org.value.copy(this.org); this.mG.uniforms.sun.value.copy(d); }
  shootTop(r) { const G = this.g.G, S = G.scene, ov = S.overrideMaterial, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), sh = G.csm.lights.map(l => l.shadow.needsUpdate); G.csm.lights.forEach(l => { l.shadow.autoUpdate = false; l.shadow.needsUpdate = false; }); S.overrideMaterial = this.hm; r.setClearColor(new THREE.Color(-9, 0, 0), 1); r.setRenderTarget(this.ht); r.render(S, this.top); S.overrideMaterial = ov; r.setClearColor(cc, ca); G.csm.lights.forEach((l, i) => { l.shadow.needsUpdate = sh[i]; }); }
  // people, cars, grass and wires do not colour the light: left out of the sun's picture
  small() { const o = [...(this.g.W.grass?.meshes || [])]; this.g.G.scene.traverseVisible(q => { if (q.isInstancedMesh || q.isSkinnedMesh || q.isLine || q.isPoints || q.isSprite || q.isLineSegments) o.push(q); }); return o; }
}

// ---- rounded edges. The faces of a box are drawn in by a few centimetres and narrow strips join them; the strips use the corners of the faces,
// so the light turns smoothly round the edge and no extra corner points are needed
const EDGE = []; { for (let a = 0; a < 3; a++) { const b = (a+1)%3, c = (a+2)%3; for (const i of [0, 1]) for (const j of [0, 1]) { const p = [0,0,0], q = [0,0,0]; p[b] = q[b] = i; p[c] = q[c] = j; q[a] = 1; const n = v => v[0]+v[1]*2+v[2]*4; EDGE.push([n(p), n(q), b, c]); } } }
// at(corner 0..7, face axis 0..2) gives the point number or -1 when that face is left out; tri(a,b,c) turns itself the right way round
export function strips(at, tri) { for (const [p, q, b, c] of EDGE) { const A = at(p, b), B = at(q, b), D = at(p, c), E = at(q, c); if (A < 0 || D < 0) continue; tri(A, B, E); tri(A, E, D); } for (let k = 0; k < 8; k++) { const x = at(k, 0), y = at(k, 1), z = at(k, 2); if (x >= 0 && y >= 0 && z >= 0) tri(x, y, z); } }
export const lip = (...d) => { const m = Math.min(...d); return m < .12 ? 0 : Math.min(.028, m*.16); };
export function softBox(w, h, d, ...rest) { const g = new THREE.BoxGeometry(w, h, d, ...rest), c = HD && !rest.length ? lip(w, h, d) : 0; if (!c) return g; const P = g.attributes.position, N = g.attributes.normal, map = {}, ix = [...g.index.array]; for (let i = 0; i < 24; i++) { const p = [P.getX(i), P.getY(i), P.getZ(i)], n = [N.getX(i), N.getY(i), N.getZ(i)], a = n.findIndex(v => Math.abs(v) > .5); map[(p[0] > 0)+(p[1] > 0)*2+(p[2] > 0)*4+a*8] = i; const q = p.map((v, k) => k === a ? v : v-Math.sign(v)*c); P.setXYZ(i, ...q); }
  const v = i => new THREE.Vector3().fromBufferAttribute(P, i), e = new THREE.Vector3(), f = new THREE.Vector3(); strips((k, a) => map[k+a*8], (a, b, c2) => { const A = v(a); e.subVectors(v(b), A); f.subVectors(v(c2), A); e.cross(f); f.fromBufferAttribute(N, a).add(new THREE.Vector3().fromBufferAttribute(N, c2)); e.dot(f) > 0 ? ix.push(a, b, c2) : ix.push(a, c2, b); }); g.setIndex(ix); g.clearGroups(); return g; }
// places where the houses get rounded edges too
export const FINE = [[-775, 130, 190]]; export const fine = (x, z) => HD && FINE.some(f => Math.hypot(x-f[0], z-f[1]) < f[2]);

// ---- walls seen from close by: flaked paint with plaster and brick under it, hairline cracks, rust under the grilles
export const AGE = `float wH=0.; void aged(inout vec3 c,vec2 p,float H,float sd,float ty,float nr,vec3 bk){ float ag=fract(sd*7.7)*(ty==3.||ty==4.?.55:1.);
  float e=fb(p*2.6+sd*17.), z=fb(p*.42+sd*61.), g=vn(p*19.+sd*5.); float h=z*.60+e*.42+g*.05+smoothstep(2.2,0.,p.y)*.10+smoothstep(H-.9,H,p.y)*.06, th=mix(.76,.625,ag);
  float f=smoothstep(th,th+.010,h), d=smoothstep(th+.055,th+.07,h), rim=smoothstep(th-.022,th,h)*(1.-f);
  vec3 pl=mix(vec3(.46,.42,.36),vec3(.33,.285,.24),vn(p*1.1+7.))*(.80+.35*vn(p*33.)); pl=mix(pl,bk*.9,d*step(.45,fract(sd*3.9)));
  c=mix(c*(1.-.05*g),pl,f*.94); c*=1.+.12*rim*nr; c*=1.-.40*nr*smoothstep(th+.022,th+.004,h)*f; wH=-(f*.009+d*.012)*nr;
  if(nr>.01){ float kz=smoothstep(.56,.70,fb(p*.21+sd*43.)); if(kz>0.){ float k=abs(fb(p*.9+vec2(e*.3)+sd*29.)-.5); float ck=smoothstep(.0050,.0008,k)*kz*nr*smoothstep(.35,.6,vn(p*1.3+sd*3.)); c*=1.-.55*ck; wH-=ck*.004; } }
  float mu=smoothstep(.95,.10,p.y+.5*(e-.5)+.25*g); c=mix(c,vec3(.25,.185,.125)*(.8+.4*g),mu*.42*nr+mu*.2);
  c*=1.+nr*.10*(vn(p*46.)-.5); }`;
export const AGE_N = `if(abs(dFdx(wH))+abs(dFdy(wH))>1e-6){ vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),R1=cross(sy,normal),R2=cross(normal,sx); float dt=dot(sx,R1); normal=normalize(max(abs(dt),1e-9)*normal-sign(dt)*(dFdx(wH)*R1+dFdy(wH)*R2)); }`;

// ---- paint of cars that are really driven through Raipur: dust low down and on flat tops, wiped marks, fine scratches
export const DUSTY = `float dSm=0.; float dusty(vec3 o,vec3 n,float k){ float a=fb(o.zy*vec2(2.1,3.2)+k*9.), b=fb(vec2(o.z*9.+o.x*4.,o.y*1.3)+k*5.); float lo=smoothstep(.95,.18,o.y+.35*(a-.5)); float d=lo*(.30+.75*a)+smoothstep(.55,.95,n.y)*(.10+.34*a)+smoothstep(.50,.85,b)*.18*(1.-step(.8,n.y)); float w=fb(o.xz*vec2(2.7,1.3)+o.y*2.+k*3.); dSm=smoothstep(.46,.74,w); d*=mix(1.,.45,smoothstep(.55,.62,w)*step(.55,o.y)); return clamp(d*k,0.,.92); }`;
export const DUST_C = 'vec3(.235,.185,.130)';

// ---- the lens: what the picture is about is sharp, what is far behind or right in front of the camera goes soft, bright lamps become small discs
export class Lens extends Pass {
  constructor(G) { super('Lens'); this.G = G; this.needsDepthTexture = true; this.amt = 0; this.focus = 8; this.auto = 0; const v = x => ({ value: x }), V = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }', Z = 'float lin(float d){ return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }'; this.dep = v(null); this.nf = v(new THREE.Vector2()); this.inb = v(null);
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }; this.f0 = new THREE.WebGLRenderTarget(1, 1, o); this.f1 = new THREE.WebGLRenderTarget(1, 1, o); const m = (f, u) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
    // the distance in the middle of the picture, followed as slowly as an eye does
    this.mF = m(`varying vec2 vU; uniform sampler2D tD,tO; uniform vec2 nf; uniform float k; ${Z} void main(){ float s=0.,w=0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ float z=min(lin(texture2D(tD,vec2(.5)+vec2(x,y)*vec2(.012,.02)).r),400.); float q=1./z; s+=q; w+=1.; } float f=w/s, o=texture2D(tO,vec2(.5)).r; gl_FragColor=vec4(o>0.?exp(mix(log(o),log(f),k)):f); }`, { tD: this.dep, tO: v(null), nf: this.nf, k: v(.1) });
    this.mL = m(`varying vec2 vU; uniform sampler2D tC,tD,tF; uniform vec2 nf,px; uniform float amt,fo,au,mx,nn; ${Z}
      float coc(float z,float f){ float c=amt*(z-f)/(z*f); return c>0.?min(max(c-.35,0.),mx):max(min(c*1.2+.45,0.),-mx*1.4); }
      void main(){ vec4 c=texture2D(tC,vU); float f=mix(fo,texture2D(tF,vec2(.5)).r,au); float z=lin(texture2D(tD,vU).r); float cc=coc(z,f), R=abs(cc); 
        float near=0.; for(int i=0;i<6;i++){ float t=float(i)*1.0472; near=max(near,-coc(lin(texture2D(tD,vU+vec2(cos(t),sin(t))*px*mx*.8).r),f)); } R=max(R,near*.85); if(R<.6){ gl_FragColor=c; return; }
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853; vec3 s=min(c.rgb,vec3(20.)); float w=1., N=nn;
        for(float i=0.;i<28.;i++){ if(i>=N) break; float r=sqrt((i+.5)/N)*R, t=i*2.3999632+j; vec2 u=vU+vec2(cos(t),sin(t))*r*px; float sz=lin(texture2D(tD,u).r), sc=coc(sz,f); float a=abs(sc); if(sz>z) a=min(a,R*1.2); float k=smoothstep(r-1.2,r+.4,a); vec3 q=min(texture2D(tC,u).rgb,vec3(20.)); k*=1.+.12*dot(q,vec3(.33)); s+=q*k; w+=k; }
        gl_FragColor=vec4(mix(c.rgb,s/w,smoothstep(.6,1.5,R)),c.a); }`, { tC: this.inb, tD: this.dep, tF: v(null), nf: this.nf, px: v(new THREE.Vector2()), amt: v(0), fo: v(8), au: v(0), mx: v(9), nn: v(12) }); }
  setDepthTexture(t) { this.dep.value = t; }
  setSize(w, h) { this.h = h; this.mL.uniforms.px.value.set(1/w, 1/h); }
  draw(r, m, t) { this.fullscreenMaterial = m; r.setRenderTarget(t); r.render(this.scene, this.camera); }
  render(r, a, b) { const c = this.G.camera, u = this.mL.uniforms; this.nf.value.set(c.near, c.far); this.inb.value = a.texture; this.mF.uniforms.tO.value = this.f0.texture; this.mF.uniforms.k.value = this.cut ? 1 : .09; this.cut = 0; if (this.auto > 0) { this.draw(r, this.mF, this.f1); [this.f0, this.f1] = [this.f1, this.f0]; } const s = this.h/1080*Math.tan(.42)/Math.tan(c.fov*Math.PI/360); u.tF.value = this.f0.texture; u.amt.value = this.amt*s; u.mx.value = Math.max(3, this.max*this.h/1080); u.fo.value = this.focus; u.au.value = this.auto; u.nn.value = this.max > 5 ? 28 : 11; this.draw(r, this.mL, this.renderToScreen ? null : b); }
  // play: soft far background, a little more on foot; talking: a portrait; photo: the lens looks at the middle of the picture
  update(g, dt) { const P = g.player, on = this.on && +(g.opt.dof ?? 1), tl = !!g.talk?.on, photo = g.photo; let a = 0, f = this.focus; if (on) { if (photo) a = 70; else if (g.free) a = this.demo || 0; else if (g.state === 'menu' || !g.started) a = 16; else if (g.state === 'play') a = tl ? 20 : P.car ? 3.5 : 4.5; } const mode = photo || g.free ? 1 : 0; if (!mode) { const p = g.started ? (P.car ? P.car.pos : P.pos) : g.start?.pos; if (p) f = Math.max(2.2, g.G.camera.position.distanceTo(p)); if (g.cam?.mode === 2 && P.car) f = 30; } this.auto = mode; this.max = mode ? 14 : tl ? 7 : 3; const k = Math.min(1, dt*5); if (!mode && (this.was || Math.abs(f-this.focus) > 12)) this.focus = f; this.was = mode; this.focus += (f-this.focus)*k; this.amt += (a-this.amt)*(g.free ? 1 : k); this.enabled = this.amt > .5; }
}
