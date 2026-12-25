// street light at night: a small picture of the whole city says how much lamp light reaches each spot
import { CITY as C } from './layout.js';
export const LAMPTEX = { value: null }, LPAD = 0;
export const LAMP = `uniform sampler2D tLamp; vec3 cityLamp(vec3 w){ if(w.y>16.) return vec3(0.); vec2 u=(w.xz-vec2(${C.x0}.,${C.z0}.))/vec2(${C.x1-C.x0}.,${C.z1-C.z0}.); if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return vec3(0.); float s=textureLod(tLamp,u,0.).r*2.7; float up=smoothstep(12.5,6.,w.y); return vec3(1.,.68,.38)*s*up; }`;
