import * as THREE from 'three';
import { SIZE, N, CELL, HALF } from './shared/layout.js';
import { U, NOISE } from './gfx.js';
export class Ground { // height queries (shared by physics, placement, grass)
  constructor(buf, w) { const u = new Uint16Array(buf), h = this.h = new Float32Array(N * N), k = (w.hi - w.lo) / 65535; for (let i = 0; i < h.length; i++) h[i] = w.lo + u[i] * k; }
  at(x, z) { let u = (x + HALF) / CELL, v = (z + HALF) / CELL; u = u < 0 ? 0 : u > N - 1.001 ? N - 1.001 : u; v = v < 0 ? 0 : v > N - 1.001 ? N - 1.001 : v; const i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * N + i, h = this.h; return f + g < 1 ? h[o] + (h[o+1] - h[o]) * f + (h[o+N] - h[o]) * g : h[o+N+1] + (h[o+N] - h[o+N+1]) * (1 - f) + (h[o+1] - h[o+N+1]) * (1 - g); }
  normal(x, z, o) { return o.set(this.at(x - 1, z) - this.at(x + 1, z), 2, this.at(x, z - 1) - this.at(x, z + 1)).normalize(); }
}
const img = async u => createImageBitmap(await (await fetch(u)).blob());
export async function texArray(names, suffix, size, srgb, r) {
  const L = await Promise.all(names.map(n => img(`tex/${n}_${suffix}.webp`))), c = new OffscreenCanvas(size, size), x = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(size * size * 4 * names.length);
  L.forEach((b, i) => { x.drawImage(b, 0, 0, size, size); d.set(x.getImageData(0, 0, size, size).data, i * size * size * 4); b.close(); });
  const t = new THREE.DataArrayTexture(d, size, size, names.length); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export const tex2 = async (u, srgb, an = 8) => { const t = await new THREE.TextureLoader().loadAsync(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

// colour variation shared by terrain and grass blades so they blend into each other
export const TINT = `vec3 grassTint(vec2 p){ float a=fb(p*.004+3.), b=fb(p*.021), c=vn(p*.14); vec3 g=mix(vec3(.085,.150,.032),vec3(.185,.205,.062),smoothstep(.35,.72,a*.6+b*.4)); g=mix(g,vec3(.07,.125,.03),smoothstep(.55,.8,b)*.6); return g*(.8+.4*c); }`;

export async function buildTerrain(G, ground, maskBuf, M) {
  const hT = new THREE.DataTexture(ground.h, N, N, THREE.RedFormat, THREE.FloatType); hT.minFilter = hT.magFilter = THREE.NearestFilter; hT.needsUpdate = true;
  const nd = new Uint8Array(N * N * 4), h = ground.h; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i, l = h[i ? o-1 : o], r = h[i < N-1 ? o+1 : o], u = h[j ? o-N : o], d = h[j < N-1 ? o+N : o]; let x = (l-r)/(2*CELL), z = (u-d)/(2*CELL); const k = 1/Math.sqrt(x*x+1+z*z); nd[o*4] = (x*k*.5+.5)*255; nd[o*4+1] = (z*k*.5+.5)*255; nd[o*4+2] = k*255; nd[o*4+3] = 255; }
  const nT = new THREE.DataTexture(nd, N, N, THREE.RGBAFormat); nT.minFilter = THREE.LinearMipmapLinearFilter; nT.magFilter = THREE.LinearFilter; nT.generateMipmaps = true; nT.anisotropy = 4; nT.needsUpdate = true;
  const mT = new THREE.DataTexture(new Uint8Array(maskBuf), M, M, THREE.RGBAFormat); mT.minFilter = mT.magFilter = THREE.LinearFilter; mT.needsUpdate = true;
  Object.assign(U, { tH: { value: hT }, tN: { value: nT }, tMask: { value: mT } });
  const L = ['leafy_grass', 'aerial_grass_rock', 'aerial_rocks_02', 'forest_ground_04', 'coast_sand_01', 'dirt_aerial_02'];
  const [ca, na] = await Promise.all([texArray(L, 'c', 1024, true, G.renderer), texArray(L, 'n', 1024, false, G.renderer)]);
  // one grid patch, instanced per quadtree node
  const Q = 64, pos = [], idx = []; const V = (i, j, s) => pos.push(i / Q, s, j / Q);
  for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) V(i, j, 0); for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j*(Q+1)+i, b = a+1, c = a+Q+1, d = c+1; idx.push(a, c, b, b, c, d); }
  const edge = (f, flip) => { const s = pos.length / 3; for (let i = 0; i <= Q; i++) { const [x, z] = f(i); V(x, z, 0); V(x, z, 1); } for (let i = 0; i < Q; i++) { const a = s + i*2, q = [a, a+1, a+2, a+2, a+1, a+3]; if (flip) q.reverse(); idx.push(...q); } };
  edge(i => [i, 0], true); edge(i => [i, Q], false); edge(i => [0, i], false); edge(i => [Q, i], true);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const MAX = 400, tile = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); tile.setUsage(THREE.DynamicDrawUsage); g.setAttribute('tile', tile);
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.defines = { ...m.defines };
  G.mat(m, s => { s.uniforms.cA = { value: ca }; s.uniforms.nA = { value: na };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 tile; uniform highp sampler2D tH; varying vec3 vW;`)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal=vec3(0.,1.,0.);`).replace('#include <begin_vertex>', `vec2 wp=tile.xy+position.xz*tile.z; ivec2 tx=ivec2(clamp((wp+${HALF}.)/${CELL.toFixed(1)}+.5,vec2(0.),vec2(${N - 1}.))); float hh=texelFetch(tH,tx,0).r; vec3 transformed=vec3(wp.x,hh-position.y*tile.z*.05,wp.y); vW=transformed;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D tN,tMask; uniform mediump sampler2DArray cA,nA; uniform float uWet; ${NOISE} ${TINT}
      vec3 gN; float gR; void layer(inout vec3 c,inout vec3 n,float w,float id,float sc,vec3 tint){ if(w<.02) return; vec2 u=vW.xz/sc; vec3 a=texture(cA,vec3(u,id)).rgb; vec3 b=texture(cA,vec3(u.yx*.233+.37,id)).rgb; vec3 k=mix(a,b,.42)*tint; vec3 q=texture(nA,vec3(u,id)).rgb; c+=k*w; n+=vec3(q.rg*2.-1.,q.b)*w; }
      void rock(inout vec3 c,inout vec3 n,float w,vec3 wn,vec3 tint,float D){ if(w<.02) return; vec3 b=pow(abs(wn),vec3(5.)); b/=b.x+b.y+b.z; vec3 k=vec3(0.),q=vec3(0.); float far=smoothstep(60.,500.,D);
        if(b.x>.03){ vec2 u=vW.zy/11.; k+=b.x*mix(texture(cA,vec3(u,2.)).rgb,texture(cA,vec3(u*.23,2.)).rgb,.35+.4*far); q+=b.x*texture(nA,vec3(u,2.)).rgb; } if(b.z>.03){ vec2 u=vW.xy/11.; k+=b.z*mix(texture(cA,vec3(u,2.)).rgb,texture(cA,vec3(u*.23,2.)).rgb,.35+.4*far); q+=b.z*texture(nA,vec3(u,2.)).rgb; } if(b.y>.03){ vec2 u=vW.xz/11.; k+=b.y*mix(texture(cA,vec3(u,2.)).rgb,texture(cA,vec3(u*.23,2.)).rgb,.35+.4*far); q+=b.y*texture(nA,vec3(u,2.)).rgb; }
        float st=vn(vec2(vW.y*.16+fb(vW.xz*.02)*3.,3.)); float l=dot(k,vec3(.33)); k=mix(vec3(l)*vec3(1.05,1.,.93),k,.55)*(.72+.5*st); c+=k*tint*w; n+=vec3(q.rg*2.-1.,q.b)*w; }`)
      .replace('#include <map_fragment>', `vec2 guv=(vW.xz+${HALF}.)/${SIZE}.; vec2 nuv=(vW.xz+${HALF}.)/${CELL.toFixed(1)}/${N}.+.5/${N}.; vec4 nt=texture2D(tN,nuv); vec3 wn=normalize(vec3(nt.r*2.-1.,nt.b,nt.g*2.-1.)); vec4 mk=texture2D(tMask,guv); float sl=1.-wn.y; float nz=fb(vW.xz*.05), nf=vn(vW.xz*.6);
        float wSand=smoothstep(3.6,2.2,vW.y+nz*1.4-.5); float wRock=smoothstep(.16,.30,sl+(nz-.5)*.16); wRock=max(wRock,smoothstep(250.,330.,vW.y+nz*60.)*.85); float wDirt=max(smoothstep(.35,.95,mk.r+(nf-.5)*.4),mk.g*.75*smoothstep(.3,.6,nz)); wDirt=max(wDirt,smoothstep(.09,.17,sl+(nz-.5)*.1)*.6);
        float w4=wSand, w2=wRock*(1.-w4), w3=wDirt*(1.-w4)*(1.-w2), rest=(1.-w4)*(1.-w2)*(1.-w3), w1=rest*smoothstep(.45,.6,fb(vW.xz*.013+9.)), w0=rest-w1;
        vec3 gt=grassTint(vW.xz)*3.2; vec3 col=vec3(0.), nn=vec3(0.); layer(col,nn,w0,0.,2.6,gt*1.25); layer(col,nn,w1,1.,9.,gt*2.3); rock(col,nn,w2,wn,vec3(1.45),length(vFogV)); layer(col,nn,w3,3.,3.4,vec3(1.15,1.05,.92)); layer(col,nn,w4,4.,3.2,vec3(1.75,1.62,1.38));
        col*=mix(vec3(1.),vec3(.55,.6,.5),mk.g*.6); float wet=smoothstep(1.3,.2,vW.y)*w4; float lw=max(wet,uWet*.55); col*=mix(1.,.55,lw); diffuseColor.rgb=col; gR=mix(clamp(nn.z,.55,1.),.28,wet*.9+uWet*.25);
        float nk=1.0/(1.+length(vFogV)*.012); vec3 dn=vec3(nn.x,0.,-nn.y)*nk*1.1; gN=normalize(wn+dn);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=gR;`).replace('#include <normal_fragment_maps>', `normal=normalize((viewMatrix*vec4(gN,0.)).xyz);`);
  }, 'terrain');
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; G.scene.add(mesh);
  // min/max per 128 m cell for culling
  const CN = 32, mm = new Float32Array(CN * CN * 2); for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { let a = 1e9, b = -1e9; for (let y = 0; y <= 64; y += 4) for (let x = 0; x <= 64; x += 4) { const v = h[(j*64+y)*N + i*64+x]; a = Math.min(a, v); b = Math.max(b, v); } mm[(j*CN+i)*2] = a - 6; mm[(j*CN+i)*2+1] = b + 6; }
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), bx = new THREE.Box3();
  return { mesh, update(cam) { pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); let n = 0; const e = cam.position, A = tile.array;
    const rec = (x, z, s) => { const c0 = Math.round((x+HALF)/128), c1 = Math.round((z+HALF)/128), k = s/128; let a = 1e9, b = -1e9; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const o = ((c1+j)*CN+c0+i)*2; if (mm[o] < a) a = mm[o]; if (mm[o+1] > b) b = mm[o+1]; } bx.min.set(x, a, z); bx.max.set(x+s, b, z+s); if (!fr.intersectsBox(bx)) return; const d = Math.sqrt(bx.distanceToPoint(e)**2); if (s > 128 && d < s * 1.15) { const q = s/2; rec(x, z, q); rec(x+q, z, q); rec(x, z+q, q); rec(x+q, z+q, q); } else if (n < MAX) { A[n*3] = x; A[n*3+1] = z; A[n*3+2] = s; n++; } };
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) rec(-HALF+i*1024, -HALF+j*1024, 1024); g.instanceCount = n; tile.needsUpdate = true; } };
}

export function buildWater(G, ground) {
  const geo = new THREE.RingGeometry(1, 9000, 96, 40); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), k = Math.pow(r / 9000, 2.2) * 9000 / r; p.setXYZ(i, x*k, 0, y*k); } } geo.deleteAttribute('normal'); geo.deleteAttribute('uv'); { const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i+2]; ix[i+2] = t; } }
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: true, side: THREE.DoubleSide, uniforms: { ...U, sky: G.skyMat.uniforms.a, skyB: G.skyMat.uniforms.b, mixv: G.skyMat.uniforms.mixv, gain: G.skyMat.uniforms.gain },
    vertexShader: `varying vec3 vW; uniform vec3 uEye; void main(){ vec3 p=position; p.xz+=floor(uEye.xz/4.)*4.; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec3 vW; uniform vec3 uEye,uSunDir,uSunCol,uFogA,uFogB; uniform vec4 uFogK; uniform float uTime,uSky,mixv,uNight; uniform vec2 gain; uniform highp sampler2D tH; uniform sampler2D sky,skyB; ${NOISE}
      vec3 dec(vec3 c){ c=c*c; return c/max(1.004-c,.004); }
      vec3 skyc(vec3 n,float l){ n.y=max(n.y,.01); vec2 uv=vec2(atan(n.z,n.x)/6.2831853+.5,asin(n.y)/3.14159265+.5); vec3 c=dec(textureLod(sky,uv,0.).rgb)*gain.x; if(mixv>0.) c=mix(c,dec(textureLod(skyB,uv,0.).rgb)*gain.y,mixv); return min(c,vec3(4.)); }
      float hAt(vec2 p){ vec2 u=(p+${HALF}.)/${CELL.toFixed(1)}; if(u.x<0.||u.y<0.||u.x>${N - 2}.||u.y>${N - 2}.) return -34.; ivec2 i=ivec2(u); vec2 f=fract(u); return mix(mix(texelFetch(tH,i,0).r,texelFetch(tH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(tH,i+ivec2(0,1),0).r,texelFetch(tH,i+ivec2(1,1),0).r,f.x),f.y); }
      vec3 wave(vec2 p,vec2 d,float L,float a,float s){ float k=6.2832/L, f=k*dot(d,p)-sqrt(9.8*k)*uTime*s; float e=exp(sin(f)-1.); return vec3(d*k*a*e*cos(f),e*a); }
      void main(){ vec3 V=uEye-vW; float D=length(V); V/=D; float dep=max(0.,-hAt(vW.xz)); float sh=smoothstep(0.,6.,dep);
        vec2 p=vW.xz; vec2 warp=vec2(vn(p*.03+uTime*.05),vn(p*.03+9.-uTime*.04))*9.; vec3 w=vec3(0.); float ang=.4; float L=31.,a=.42; for(int i=0;i<9;i++){ vec2 d=vec2(cos(ang),sin(ang)); w+=wave(p+warp,d,L,a,1.); ang+=2.13; L*=.69; a*=.70; } w*=mix(.35,1.,sh);
        float fade=1./(1.+D*.0035); vec2 mic=(vec2(vn(p*2.3+uTime*1.3),vn(p*2.3+17.-uTime*1.1))+vec2(vn(p*5.1-uTime),vn(p*5.1+31.+uTime*1.2))*.6-.8)*.13; vec3 n=normalize(vec3(-(w.xy*.9+mic)*fade,1.).xzy);
        float fr=.02+.98*pow(1.-max(dot(n,V),0.),5.); vec3 R=reflect(-V,n); vec3 rc=skyc(R,0.); float lum=dot(uFogA,vec3(.33));
        vec3 deep=vec3(.012,.055,.075), mid=vec3(.03,.19,.20), shal=vec3(.16,.40,.36); vec3 body=mix(shal,mid,smoothstep(.2,2.6,dep)); body=mix(body,deep,smoothstep(2.,14.,dep)); float sc=max(0.,w.z)*.25; body=(body+sc*vec3(.02,.12,.10))*(uSunCol*max(uSunDir.y,.05)*.16+uFogA*.9);
        vec3 H=normalize(V+uSunDir); float ro=mix(500.,90.,clamp(D/900.,0.,1.)); vec3 sp=uSunCol*pow(max(dot(n,H),0.),ro)*ro*.012*fr*2.5;
        float fo=0.; float sw=dep+sin(uTime*.7+vn(p*.05)*9.)*.35; float ln=fb(p*.55+uTime*.12); fo=smoothstep(1.0,.05,sw)*smoothstep(.35,.62,ln+.25*smoothstep(.6,0.,sw)); float band=abs(fract((dep*.42-uTime*.11)+vn(p*.02)*.8)-.5); fo+=smoothstep(.06,.0,band)*smoothstep(3.2,.5,dep)*smoothstep(.42,.6,ln)*.7; fo+=smoothstep(.62,.95,w.z)*smoothstep(.55,.75,ln)*.35*fade;
        vec3 c=mix(body,rc,clamp(fr,0.,1.))+sp; c=mix(c,(uSunCol*.10*max(uSunDir.y,.1)+uFogA)*.85,clamp(fo,0.,1.)*.85); float al=mix(smoothstep(0.,.9,dep)*.75+.12,1.,smoothstep(.6,3.5,dep)); al=max(al,clamp(fo,0.,1.)); al=max(al,fr); al*=smoothstep(0.,.08,dep);
        vec3 vd=-V; float hy=uFogK.y; float t=vd.y*D*hy; float od=uFogK.x*D*exp(-max(uEye.y,0.)*hy)*(abs(t)<1e-3?1.:(1.-exp(-t))/t); float f=1.-exp(-od); f=max(f,smoothstep(4500.,8500.,D)); c=mix(c,mix(uFogA,uFogB,pow(max(dot(vd,uSunDir),0.),6.)),f); gl_FragColor=vec4(c,al); }` });
  m.uniforms.tH = U.tH; const w = new THREE.Mesh(geo, m); w.frustumCulled = false; w.renderOrder = 1; G.scene.add(w); return w;
}
