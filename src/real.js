// realism layer: soft contact-hardening shadows, screen-space reflections, live car reflections, light scattering through skin and leaves, volumetric light
import * as THREE from 'three'; import { Pass } from 'postprocessing';
const IGN = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }';
export const RU = { tPrev: { value: null }, uPVP: { value: new THREE.Matrix4() }, uSSR: { value: 0 }, tProbe: { value: null }, uProbe: { value: 0 }, uShN: { value: 12 }, uCar: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uCarB: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } };
// soft dark patch where a car body blocks the sky from the road
export const UNDER = `uniform vec4 uCar[8]; uniform vec4 uCarB[8]; float under(vec3 w){ float a=1.; for(int i=0;i<8;i++){ vec4 b=uCarB[i]; vec2 d=w.xz-uCar[i].xy; if(b.x<=0.||dot(d,d)>30.) continue; vec2 q=abs(vec2(dot(d,vec2(uCar[i].w,-uCar[i].z)),dot(d,uCar[i].zw)))-b.xy; float e=length(max(q,0.))+min(max(q.x,q.y),0.); a*=1.-.90*smoothstep(.55,-.42,e)*smoothstep(1.1,.2,abs(w.y-b.z)); } return a; }`;
export const UNDER_AT = `reflectedLight.indirectDiffuse*=UA; reflectedLight.indirectSpecular*=UA; reflectedLight.directDiffuse*=mix(1.,UA,.35);\n`;

// ---- shadows: find the blockers first, then widen the filter with their distance (sharp at the contact, soft further away)
{ const C = THREE.ShaderChunk, T = C.shadowmap_pars_fragment, a = T.lastIndexOf('float getShadow( sampler2D shadowMap'), b = T.indexOf('}', T.indexOf('return mix( 1.0, shadow, shadowIntensity );', a))+1; if (a < 0 || b < a) throw new Error('shadow hook not found');
  C.shadowmap_pars_fragment = T.slice(0, a) + `
  uniform float uShN;
  float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) { vec3 c=shadowCoord.xyz/shadowCoord.w; if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.) return 1.; return step(c.z+shadowBias,textureLod(shadowMap,c.xy,0.).r); }
  #if NUM_DIR_LIGHT_SHADOWS == 3
  float shTap(int i,vec2 u){ return i==0?textureLod(directionalShadowMap[0],u,0.).r:i==1?textureLod(directionalShadowMap[1],u,0.).r:textureLod(directionalShadowMap[2],u,0.).r; }
  // one sun, one lookup: pick the cascade (dithered at the seams), then filter
  float sunRaw(float depth,vec2 e0,vec2 e1){ float nz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float k=1.+nz*.12; int i=depth*k<e0.y?0:depth*k<e1.y?1:2; vec4 sc=i==0?vDirectionalShadowCoord[0]:i==1?vDirectionalShadowCoord[1]:vDirectionalShadowCoord[2]; vec3 pr=i==0?vec3(directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,directionalLightShadows[0].shadowMapSize.x):i==1?vec3(directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,directionalLightShadows[1].shadowMapSize.x):vec3(directionalLightShadows[2].shadowBias,directionalLightShadows[2].shadowRadius,directionalLightShadows[2].shadowMapSize.x);
    vec3 c=sc.xyz/sc.w; if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.) return 1.;
    float tx=1./pr.z; vec3 c0=vDirectionalShadowCoord[0].xyz; vec3 dx=dFdx(c0), dy=dFdy(c0); float det=dx.x*dy.y-dx.y*dy.x; vec2 pl=abs(det)>1e-14?vec2(dy.y*dx.z-dx.y*dy.z,dx.x*dy.z-dy.x*dx.z)/det:vec2(0.); pl=clamp(pl*(pr.y>0.?directionalLightShadows[0].shadowRadius/pr.y:1.),-1.2,1.2);
    float ph=6.2831853*nz; float R=max(pr.y*.028,tx*2.5); float z=c.z+pr.x;
    float bs=0.,bn=0.; for(int q=0;q<8;q++){ float r=sqrt(float(q)/7.5),t=float(q)*2.3999632+ph; /* the first look is at the very point, or a thin body gets holes of light in its shadow */ vec2 o=vec2(cos(t),sin(t))*r*R; float d=shTap(i,c.xy+o); if(d<z+min(0.,dot(o,pl))-tx*.02){ bs+=d; bn+=1.; } }
    if(bn<.5) return 1.; if(bn>7.5) return 0.; float w=clamp((c.z-bs/bn)*pr.y,tx*1.3,R*.92); /* never wider than the search, or the rim breaks into dots */ float N=max(uShN,6.),s=0.;
    for(int q=0;q<20;q++){ if(float(q)>=N) break; float r=sqrt((float(q)+.5)/N),t=float(q)*2.3999632+ph; vec2 o=vec2(cos(t),sin(t))*r*w; s+=step(z+min(0.,dot(o,pl)),shTap(i,c.xy+o)); }
    return s/N; }
  // four neighbours share their lookups: a quarter of the grain at no cost
  float sunShadow(float depth,vec2 e0,vec2 e1){ float s=sunRaw(depth,e0,e1); vec2 q=mod(floor(gl_FragCoord.xy),2.)-.5; s-=dFdx(s)*q.x; s-=dFdy(s)*q.y; return clamp(s,0.,1.); }
  #endif
  ` + T.slice(b); }

// the cascades are one and the same sun, so light each pixel once instead of three times
export const oneSun = () => { const C = THREE.ShaderChunk, T = C.lights_fragment_begin, a = T.indexOf('#if defined( USE_SHADOWMAP ) && defined( CSM_FADE )'), b = T.indexOf('#elif defined (USE_SHADOWMAP)', a); if (a < 0 || b < 0) throw new Error('sun hook not found');
  C.lights_fragment_begin = T.slice(0, a) + `#if defined( USE_SHADOWMAP ) && defined( CSM_FADE ) && NUM_DIR_LIGHT_SHADOWS == 3
    getDirectionalLightInfo( directionalLights[ 0 ], directLight );
    if ( receiveShadow && linearDepth < 1. && dot( geometryNormal, directLight.direction ) > -.6 ) directLight.color *= mix( sunShadow( linearDepth, CSM_cascades[ 0 ], CSM_cascades[ 1 ] ), 1., smoothstep( .82, 1., linearDepth ) );
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  ` + T.slice(b); };

// ---- reflections of what was on screen a frame ago (wet roads, glass)
export const SSR = `uniform sampler2D tPrev; uniform mat4 uPVP; uniform float uSSR; ${IGN}
 vec4 ssr(vec3 vp,vec3 rv,float mx,float ro){ vec3 o=(uCamW*vec4(vp,1.)).xyz, d=mat3(uCamW)*rv; float j=ign(gl_FragCoord.xy); float t0=0.; vec2 uv=vec2(0.); bool hit=false; float t=0.;
  for(int i=0;i<20;i++){ float k=(float(i)+.35+j*.9)/20.; t=.12+mx*k*k; vec4 c=uPVP*vec4(o+d*t,1.); if(c.w<.1) return vec4(0.); uv=c.xy/c.w*.5+.5; if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) return vec4(0.); float z=textureLod(tPrev,uv,0.).a; if(c.w>z&&c.w-z<.35+(t-t0)*1.6){ hit=true; break; } t0=t; }
  if(!hit) return vec4(0.); float a=t0,b=t; for(int i=0;i<4;i++){ float m=(a+b)*.5; vec4 c=uPVP*vec4(o+d*m,1.); vec2 q=c.xy/c.w*.5+.5; if(c.w>textureLod(tPrev,q,0.).a) b=m; else a=m; uv=q; }
  vec2 e=smoothstep(vec2(0.),vec2(.10,.06),uv)*smoothstep(vec2(1.),vec2(.90,.94),uv); return vec4(min(textureLod(tPrev,uv,ro*5.*min(t*.12,1.)).rgb,vec3(24.)),e.x*e.y*smoothstep(1.,.7,t/mx)); }`;
export const SSR_AT = (mx, cond) => `#include <lights_fragment_maps>\n#ifdef USE_ENVMAP\n if(uSSR>.5&&material.roughness<.42&&(${cond})){ vec3 rv=reflect(-geometryViewDir,geometryNormal); vec4 h=ssr(vFogV,rv,${mx},material.roughness); radiance=mix(radiance,h.rgb,h.a*smoothstep(.42,.25,material.roughness)); }\n#endif\n`;

// ---- the driven car reflects the real street around it
export const PROBE = 'uniform samplerCube tProbe; uniform float uProbe;';
export const PROBE_AT = `#ifdef USE_ENVMAP\n if(uProbe>0.){ vec3 rw=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix); radiance=mix(radiance,min(textureLod(tProbe,rw,sqrt(material.roughness)*6.).rgb,vec3(30.)),uProbe*step(uCab,.5)); 
 #ifdef USE_CLEARCOAT\n rw=inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix); clearcoatRadiance=mix(clearcoatRadiance,min(textureLod(tProbe,rw,0.).rgb,vec3(30.)),uProbe*step(uCab,.5));\n #endif\n }\n#endif\n`;

// ---- light passing through: thin leaves and grass glow against the sun, skin scatters red past the shadow line
const HEAD = n => `\nvoid RE_Direct_${n}(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){ RE_Direct_Physical(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); float nl=dot(geometryNormal,directLight.direction), vl=max(dot(geometryViewDir,-directLight.direction),0.); vec3 k=directLight.color*material.diffuseContribution*RECIPROCAL_PI;`;
export const SSS = { leaf: `${HEAD('Leaf')} reflectedLight.directDiffuse+=k*vec3(1.1,1.,.32)*(max(-nl,0.)*.5+pow(vl,5.)*1.1+.09); }\n#undef RE_Direct\n#define RE_Direct RE_Direct_Leaf\n`,
  skin: `${HEAD('Skin')} vec3 w=vec3(.46,.17,.08); vec3 wr=clamp((nl+w)/((1.+w)*(1.+w)),0.,1.); reflectedLight.directDiffuse+=k*(max(wr-max(nl,0.),0.)*1.15+vec3(1.,.24,.10)*pow(vl,3.)*max(-nl,0.)*.55); }\n#undef RE_Direct\n#define RE_Direct RE_Direct_Skin\n` };

// ---- procedural surfaces: every pattern returns colour, a bump normal and roughness, and fades out before it can flicker
export const SURF = `
 vec2 gradN(vec2 p){ float e=.35; float a=vn(p); return vec2(vn(p+vec2(e,0.))-a,vn(p+vec2(0.,e))-a)/e; }
 float cell2(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=h22(i+g); float d=length(g+o-f); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return b-a; }
 // running-bond brick: xy=bump, z=mortar amount, w=per-brick random
 vec4 brick(vec2 p,vec2 sz,float jt,float fw){ vec2 q=p/sz; float row=floor(q.y); q.x+=.5*mod(row,2.); vec2 id=vec2(floor(q.x),row), f=(fract(q)-.5)*sz; vec2 d=sz*.5-jt-abs(f)+(vn(p*31.)-.5)*.005; float m=1.-smoothstep(-fw,.004+fw,min(d.x,d.y)); vec2 bv=vec2(smoothstep(.012+fw,0.,d.x)*sign(f.x),smoothstep(.012+fw,0.,d.y)*sign(f.y))*(1.-m*.5); return vec4(bv,m,h12(id+.5)); }
 // tarmac: stones, hairline cracks sealed with tar, patches and oil
 void tarmac(vec2 p,float D,inout vec3 al,inout vec2 n,inout float r){ float k=smoothstep(46.,8.,D), k2=smoothstep(120.,25.,D); vec2 w=p+vec2(vn(p*.9),vn(p*.9+7.))*1.1; float cr=0.; float cz=smoothstep(.60,.70,vn(p*.07+3.)); if(cz*k2>.01) cr=smoothstep(.016+fwidth(p.x),.003,cell2(w*.33))*cz*k2; al*=1.-.5*cr; r=mix(r,.55,cr*.7); if(k>0.) n+=gradN(p*46.)*.22*k+gradN(p*9.)*.05*k; float fo=fb(p*.42+11.); float oil=smoothstep(.62,.86,fo); al*=1.-.28*oil; r-=.14*oil; float dust=1.-fo; al=mix(al,al*vec3(1.12,1.06,.95)+.008,dust*.55); r+=.08*(dust-.5); }`;

// ---- light shafts: march through the air, asking the shadow maps where the sun gets in
const FS = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }';
export class AirPass extends Pass {
  constructor(G, U, noise, lamp) { super('Air'); this.G = G; this.U = U; this.needsDepthTexture = true; const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rv = new THREE.WebGLRenderTarget(4, 4, o); this.rp = new THREE.WebGLRenderTarget(4, 4, { ...o, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.on = true; this.steps = 14; const v = x => ({ value: x }); this.dep = v(null); this.inb = v(null); this.iP = v(new THREE.Matrix4()); this.nf = v(new THREE.Vector2()); this.vol = v(new THREE.Vector4(.004, 1, .03, .55));
    const m = (f, u) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }); const Z = 'float lin(float d){ return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }';
    this.mCopy = m(`varying vec2 vU; uniform sampler2D tC,tD; uniform vec2 nf; ${Z} void main(){ float d=texture2D(tD,vU).r; vec3 c=texture2D(tC,vU).rgb; if(!(c.r+c.g+c.b<900.)) c=vec3(0.); gl_FragColor=vec4(clamp(c,0.,40.),d>.99999?60000.:min(lin(d),50000.)); }`, { tC: this.inb, tD: this.dep, nf: this.nf });
    this.mAir = m(`varying vec2 vU; uniform sampler2D tP,s0,s1,s2; uniform mat4 m0,m1,m2,iP,uCamW; uniform vec3 uEye,uSunDir,uSunCol,uFogA; uniform vec4 vol; uniform float uNight,uTime,N; ${IGN} ${noise} ${lamp}
      float sh(vec3 w){ vec3 c=(m0*vec4(w,1.)).xyz; if(all(greaterThan(c.xy,vec2(.01)))&&all(lessThan(c.xy,vec2(.99)))) return step(c.z-.0006,textureLod(s0,c.xy,0.).r); c=(m1*vec4(w,1.)).xyz; if(all(greaterThan(c.xy,vec2(.01)))&&all(lessThan(c.xy,vec2(.99)))) return step(c.z-.0009,textureLod(s1,c.xy,0.).r); c=(m2*vec4(w,1.)).xyz; if(all(greaterThan(c.xy,vec2(0.)))&&all(lessThan(c.xy,vec2(1.)))&&c.z<1.) return step(c.z-.0014,textureLod(s2,c.xy,0.).r); return 1.; }
      void main(){ vec4 q=iP*vec4(vU*2.-1.,.5,1.); vec3 rv=normalize(q.xyz/q.w); vec3 rd=mat3(uCamW)*rv; float D=min(textureLod(tP,vU,0.).a/max(-rv.z,.05),260.); float c=dot(rd,uSunDir); float g=vol.w; float ph=.0796*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)+.03; float j=ign(gl_FragCoord.xy); vec3 L=vec3(0.); float T=1.,pt=0.;
        for(int i=0;i<20;i++){ if(float(i)>=N) break; float k=(float(i)+1.)/N; float t=D*k*k; float dt=t-pt; vec3 w=uEye+rd*(pt+dt*j); pt=t; float hy=exp(-max(w.y-6.,0.)*vol.z); float de=vol.x*hy*(.55+.9*vn(w.xz*.035+vec2(uTime*.25,w.y*.05))); float a=exp(-de*dt); vec3 s=uSunCol*ph*sh(w)*vol.y+uFogA*.05; if(uNight>.5) s+=cityLamp(w)*uNight*.55; L+=T*(1.-a)*s; T*=a; }
        gl_FragColor=vec4(min(L,vec3(30.)),T); }`, { tP: v(this.rp.texture), s0: v(null), s1: v(null), s2: v(null), m0: v(null), m1: v(null), m2: v(null), iP: this.iP, vol: this.vol, N: v(14), uCamW: U.uCamW, uEye: U.uEye, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uFogA: U.uFogA, uNight: U.uNight, uTime: U.uTime });
    this.mMix = m(`varying vec2 vU; uniform sampler2D tC,tD,tV,tP; uniform vec2 nf,px; ${Z} void main(){ vec4 c=texture2D(tC,vU); float d=texture2D(tD,vU).r; float z=d>.99999?60000.:min(lin(d),50000.); vec4 s=vec4(0.); float w=0.; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 u=vU+(vec2(x,y)-.5)*px; float q=textureLod(tP,u,0.).a; float k=1./(.02+abs(q-z)/(z*.06+.2)); s+=textureLod(tV,u,0.)*k; w+=k; } s/=w; gl_FragColor=vec4(c.rgb*s.a+s.rgb,c.a); }`, { tC: this.inb, tD: this.dep, tV: v(this.rv.texture), tP: v(this.rp.texture), nf: this.nf, px: v(new THREE.Vector2()) });
    RU.tPrev.value = this.rp.texture; }
  setDepthTexture(t) { this.dep.value = t; }
  setSize(w, h) { const a = Math.max(4, w >> 1), b = Math.max(4, h >> 1); this.rv.setSize(a, b); this.rp.setSize(a, b); this.mMix.uniforms.px.value.set(1/a, 1/b); }
  draw(r, m, t) { this.fullscreenMaterial = m; r.setRenderTarget(t); r.render(this.scene, this.camera); }
  render(r, a, b) { const G = this.G, c = G.camera, L = G.csm.lights, u = this.mAir.uniforms; this.inb.value = a.texture; this.nf.value.set(c.near, c.far); this.iP.value.copy(c.projectionMatrixInverse); u.N.value = this.steps; L.forEach((l, i) => { u['s'+i].value = l.shadow.map?.depthTexture || null; u['m'+i].value = l.shadow.matrix; });
    this.draw(r, this.mCopy, this.rp); this.draw(r, this.mAir, this.rv); this.draw(r, this.mMix, this.renderToScreen ? null : b); RU.uSSR.value = 1; }
}
