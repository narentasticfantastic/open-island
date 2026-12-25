import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
for(const f of process.argv.slice(2)){const d=await io.read(f);const r=d.getRoot();console.log('\n=====',f.split('/').pop(),'nodes',r.listNodes().length,'meshes',r.listMeshes().length,'mats',r.listMaterials().length,'tex',r.listTextures().map(t=>t.getSize()?.join('x')).join(' '),'anims',r.listAnimations().map(a=>a.getName()).join(','));
const w=(n,l)=>{const m=n.getMesh();let t=0;if(m)for(const p of m.listPrimitives())t+=(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3;if(l<4)console.log(' '.repeat(l*2)+n.getName(),m?`[${t|0} ${m.listPrimitives().map(p=>p.getMaterial()?.getName()).join('|')}]`:'',n.getTranslation().map(v=>+v.toFixed(2)).join(','));n.listChildren().forEach(c=>w(c,l+1))};
r.listScenes()[0].listChildren().forEach(n=>w(n,0));}
