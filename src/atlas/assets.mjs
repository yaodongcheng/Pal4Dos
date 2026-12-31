import * as T from 'three'
import {GLTFLoader} from 'gltf'
window.atlasData=(s,data)=>{s.done(data);s.remove()}
export const load=src=>window.battleAssets?window.battleAssets(src):new Promise((resolve,reject)=>{
 const script=document.createElement('script')
 script.done=resolve;script.src=src
 script.onerror=()=>{script.remove();reject(Error('无法读取 '+src))}
 document.head.append(script)
})
export const bytes=b=>Uint8Array.fromBase64?Uint8Array.fromBase64(b):Uint8Array.from(atob(b),ch=>ch.charCodeAt(0))
export const attribute=(b,n)=>new T.BufferAttribute(new Float32Array(bytes(b).buffer),n)
export function geometry(pos,uv,idx){
 const g=new T.BufferGeometry()
 g.setAttribute('position',attribute(pos,3))
 g.setAttribute('uv',attribute(uv,2))
 g.setIndex(new T.BufferAttribute(new Uint32Array(bytes(idx).buffer),1))
 return g
}
export async function image(url,linear=false){
 const img=new Image()
 img.src=url
 await img.decode()
 const tex=new T.Texture(img)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.flipY=false
 tex.colorSpace=linear?T.NoColorSpace:T.SRGBColorSpace
 tex.needsUpdate=true
 return tex
}
export function dispose(root){
 const resources=new Set()
 root.traverse(o=>{
  if(o.geometry)resources.add(o.geometry)
  if(o.skeleton)resources.add(o.skeleton)
  for(const m of [o.material].flat().filter(Boolean)){
   resources.add(m)
   for(const v of Object.values(m))if(v?.isTexture)resources.add(v)
   for(const v of Object.values(m.uniforms||{}))if(v.value?.isTexture)resources.add(v.value)
  }
 })
 for(const r of resources)r.dispose()
 root.clear()
}
export function platform(root){
 const ground=new T.Group()
 root.add(ground)
 const shadow=document.createElement('canvas');shadow.width=shadow.height=128
 const ctx=shadow.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'#000c');g.addColorStop(1,'#0000')
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 const mesh=new T.Mesh(new T.PlaneGeometry(130,96),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false}))
 mesh.rotation.x=-Math.PI/2;ground.add(mesh)
 for(const [r,w] of [[64,.25],[67,.55],[87,.16]]){
  const ring=new T.Mesh(new T.RingGeometry(r,r+w,128),new T.MeshBasicMaterial({color:0x99caba,transparent:true,opacity:.34,side:T.DoubleSide,depthWrite:false}))
  ring.rotation.x=-Math.PI/2;ground.add(ring)
 }
 return ground
}
export async function character(root,c){
 const model=await new GLTFLoader().parseAsync(bytes(await load('actors/'+c.asset+'.js')).buffer,'')
 const body=model.scene,mixer=new T.AnimationMixer(body)
 const clip=model.animations.find(x=>x.name===c.name)
 if(!clip)throw Error('GLB 缺少动作 '+c.name)
 let action=mixer.clipAction(clip).setLoop(T.LoopOnce,1).play()
 action.clampWhenFinished=true
 body.traverse(n=>{if(n.isMesh)n.frustumCulled=false})
 const pose=(t,name=clip.name)=>{
  if(action.getClip().name!==name){
   const next=model.animations.find(a=>a.name===name)
   if(next){
    action.stop()
    action=mixer.clipAction(next).reset().setLoop(T.LoopOnce,1).play()
    action.clampWhenFinished=true
   }
  }
  action.paused=false
  mixer.setTime(Math.max(0,Math.min(t,action.getClip().duration-.0001)))
  body.updateMatrixWorld(true)
 }
 pose(0)
 const box=new T.Box3().setFromObject(body,true),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
 const scale=135/Math.max(size.y,size.x*.6,size.z*.45,.001)
 const rig=new T.Group();rig.add(body);root.add(rig)
 rig.scale.setScalar(scale);rig.position.set(-center.x,-box.min.y,-center.z).multiplyScalar(scale)
 const textures=new Map()
 body.traverse(n=>{if(n.material?.map)textures.set(n.material.map.uuid,n.material.map.image)})
 return {pose,body,rig,clip,textures:[...textures.values()],width:size.x*scale,height:size.y*scale}
}
export async function world(root,w,layout){
 const [groups,urls,pop]=await Promise.all([load('worlds/'+w.id+'.js'),load('worlds/'+w.id+'-tex.js'),layout?load(layout.asset):null])
 const textures=await Promise.all(urls.map(u=>image(u,true)))
 const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)
 white.needsUpdate=true
 const [r,g,b,boost]=w.light||[1,1,1,0]
 const enabled={value:true},materials=[]
 for(const [ti,li,tint,p,u,v,col,idx] of groups){
  const geo=geometry(p,u,idx)
  geo.setAttribute('uv1',attribute(v,2))
  geo.setAttribute('tintV',new T.BufferAttribute(bytes(col),4,true))
  const mat=new T.ShaderMaterial({
   uniforms:{tex:{value:textures[ti]||white},lm:{value:textures[li]||white},enabled,
    factor:{value:new T.Vector3(r,g,b).multiplyScalar(1+boost)},base:{value:new T.Vector4(...tint).multiplyScalar(1/255)}},
   vertexShader:`attribute vec2 uv1; attribute vec4 tintV; varying vec2 u,v; varying vec4 colorV;
    void main(){u=uv;v=uv1;colorV=tintV;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform sampler2D tex,lm;uniform vec3 factor;uniform vec4 base;uniform bool enabled;
    varying vec2 u,v;varying vec4 colorV;
    void main(){vec4 s=texture2D(tex,u)*base*colorV;if(s.a<0.1) discard;
    if(enabled)s.rgb*=texture2D(lm,v).rgb*factor;gl_FragColor=vec4(s.rgb,1.);}`
  })
  materials.push(mat);root.add(new T.Mesh(geo,mat))
 }
 const bounds=new T.Box3().setFromObject(root)
 const pins=new T.Group();root.add(pins);pins.visible=false
 if(pop){
  for(const [rows,color,idx] of [[pop.npcs,0xffbf59,2],[pop.points,0x55fae2,3]]){
   if(!rows.length)continue
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(rows.flatMap(r=>r[idx]),3))
   pins.add(new T.Points(geo,new T.PointsMaterial({color,size:7,sizeAttenuation:false,depthTest:false,transparent:true})))
  }
 }
 return {bounds,pins,materials,enabled,pop}
}
