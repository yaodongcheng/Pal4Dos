import {has} from './affinities.mjs'
import * as T from 'three'
import {GLTFLoader} from './three/examples/jsm/loaders/GLTFLoader.js'
import {clone} from './three/examples/jsm/utils/SkeletonUtils.js'
import {mergeGeometries} from './three/examples/jsm/utils/BufferGeometryUtils.js'
import {createPoseWriter,samplePose,mixPose,createLimbIK} from '@astra/engine/animation'

const equipment={'101':{LH:'WT05'},'103':{LH:'WL01',RH:'WL01'},'105':{RH:'WT11'},'106':{LH:'WM01'},B19:{RH:'WT11'},B20:{RH:'WT05'},B21:{RH:'WT05'}}
const V=T.Vector3
// Astra always plays absolute ANM channels. Remove their identity helper
// parents before indexing bones, retaining the original HAnim parent chain.
function prepareAnm(gltf){
 const helpers=[]
 gltf.scene.traverse(o=>{if(o.userData.pal4AnmRest===true)helpers.push(o)})
 if(!helpers.length)return
 for(const helper of helpers){
  if(helper.children.length!==1||!helper.children[0].isBone)throw Error('错误的静止骨骼节点 '+helper.name)
  for(const clip of gltf.animations){
   const prefix=helper.name+'.'
   const tracks=clip.tracks.filter(t=>t.name.startsWith(prefix))
   if(tracks.length!==3)throw Error('缺少静止骨骼复位轨道 '+helper.name)
   clip.tracks=clip.tracks.filter(t=>!t.name.startsWith(prefix))
  }
  helper.parent.add(helper.children[0])
  helper.removeFromParent()
 }
}
// Some PAL NPCs share HAnim joints across meshes with different inverse
// binds. Never merge draw groups across those DFF skin tables.
function compact(root){
 root.updateMatrixWorld(true)
 const meshes=[],groups=new Map()
 root.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o)})
 const skeleton=meshes[0].skeleton
 for(const m of meshes){
  const bones=m.skeleton.bones
  if(!m.matrixWorld.equals(new T.Matrix4())||bones.length!==skeleton.bones.length||
     bones.some((bone,i)=>bone!==skeleton.bones[i]))throw Error('骨架或网格空间不一致')
  if(!groups.has(m.skeleton))groups.set(m.skeleton,new Map())
  const materials=groups.get(m.skeleton)
  // A DFF can mix textured and untextured primitives on the same skin
  // and material. Keep their original vertex layouts in separate draws.
  if(!materials.has(m.material))materials.set(m.material,new Map())
  const layouts=materials.get(m.material),g=m.geometry
  const layout=JSON.stringify([!!g.index,...Object.keys(g.attributes).sort().map(k=>{
   const a=g.attributes[k]
   return [k,a.itemSize,a.normalized,a.array.constructor.name]
  })])
  if(!layouts.has(layout))layouts.set(layout,[])
  layouts.get(layout).push(g)
  m.removeFromParent()
 }
 for(const [skin,materials] of groups)for(const [mat,layouts] of materials)for(const parts of layouts.values()){
  const geo=parts.length===1?parts[0]:mergeGeometries(parts)
  if(!geo)throw Error('角色绘制组不兼容')
  const obj=new T.SkinnedMesh(geo,mat)
  obj.userData.pal4Skin=skin.uuid
  obj.bind(skin,new T.Matrix4());obj.frustumCulled=false;obj.castShadow=true;obj.receiveShadow=true
  root.add(obj)
 }
 return skeleton
}
export async function library(progress,dataFile='battle-data.json'){
 const loader=new GLTFLoader(),textures=new T.TextureLoader()
 const asset=name=>window.localBattle?.[name]??('./'+name)
 const {events,weapons,portraits}=await (await fetch(asset(dataFile))).json()
 const sheets=new Map()
 for(const {sheet} of Object.values(portraits)){
  if(sheets.has(sheet))continue
  const image=new Image()
  image.src=asset(sheet)
  sheets.set(sheet,image)
 }
 await Promise.all([...sheets.values()].map(image=>image.decode()))
 // Draw sprite regions once. Reuse the resulting URLs at every HUD size.
 function sprite(sheet,[x,y,w,h]){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  canvas.getContext('2d').drawImage(sheets.get(sheet),x,y,w,h,0,0,w,h)
  return canvas.toDataURL()
 }
 const heads={},illustrations={}
 for(const [model,p] of Object.entries(portraits)){
  heads[model]=sprite(p.sheet,p.head)
  illustrations[model]=sprite(p.sheet,p.full)
 }
 const rigs={},gear={},materials=new Map()
 let count=0
 await Promise.all(Object.keys(events).map(async key=>{
  const gltf=await loader.loadAsync(asset(key+'.glb'))
  prepareAnm(gltf)
  const skeleton=compact(gltf.scene)
  gltf.scene.traverse(o=>{
   if(!o.isSkinnedMesh)return
   const m=o.material
   if(m.map)m.map.anisotropy=8
   materials.set(m,{roughness:m.roughness,metalness:m.metalness,emissive:m.emissive.clone(),color:m.color.clone()})
  })
  const tracks=new Map(gltf.animations.map(a=>[a.name,a]))
  const slots=new Map(skeleton.bones.map((b,j)=>[b.name,j]))
  const cache=new Map()
  // Convert each nonuniform channel at its own key times, then sample a uniform table.
  function bake(name){
   if(cache.has(name))return cache.get(name)
   const clip=tracks.get(name),stride=slots.size*7
   const frames=Math.ceil(clip.duration*60)+1,data=new Float32Array(stride*frames)
   if(slots.size!==skeleton.bones.length||clip.tracks.length!==slots.size*2)throw Error('动作轨道不完整 '+key+name)
   for(const track of clip.tracks){
    const [node,prop]=track.name.split('.'),j=slots.get(node)
    if(j==null||!['quaternion','position'].includes(prop))throw Error('未知轨道 '+track.name)
    const ip=track.createInterpolant(),offset=j*7+(prop==='position'?0:3)
    for(let f=0;f<frames;f++)data.set(ip.evaluate(clip.duration*f/(frames-1)),f*stride+offset)
   }
   const result={name,frames,data,duration:clip.duration,...events[key][name]};cache.set(name,result)
   return result
  }
  rigs[key]={key,scene:gltf.scene,bake,tracks}
  progress(++count,Object.keys(events).length)
 }))
 await Promise.all(Object.entries(weapons).map(async([key,draws])=>{
  const map=await textures.loadAsync(asset(key+'.png'))
  map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:.35,roughness:.33,metalness:.32})
  const group=gear[key]=new T.Group()
  for(const draw of draws){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(draw.xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(draw.uv,2))
   g.setIndex(draw.indices);g.computeVertexNormals()
   const mesh=new T.Mesh(g,mat);mesh.castShadow=true;group.add(mesh)
  }
 }))
 function finish(enhanced){
  for(const [m,raw] of materials){
   m.roughness=enhanced?.96:raw.roughness;m.metalness=enhanced?0:raw.metalness
   m.color.copy(raw.color);m.emissive.copy(raw.emissive)
   if(enhanced){
    // The original painted diffuse includes facial and fabric shading.
    // Keep some unshadowed colour, especially on the unlit side of hair cards.
    m.color.multiplyScalar(.87)
    m.emissive.setRGB(.43,.395,.37);m.emissiveMap=m.map
    m.alphaToCoverage=m.alphaTest>0
   }else{m.emissiveMap=null;m.alphaToCoverage=false}
   m.needsUpdate=true
  }
 }
 finish(true)
 function instantiate(key,kit){
  const asset=rigs[key],root=clone(asset.scene)
  const skins=new Map()
  root.traverse(o=>{
   if(!o.isSkinnedMesh)return
   const id=o.userData.pal4Skin
   if(!skins.has(id))skins.set(id,o.skeleton)
   o.skeleton=skins.get(id);o.frustumCulled=false
  })
  const skin=skins.values().next().value
  const bones=skin.bones,links=[],weapons=[]
  const byName=new Map(bones.map(b=>[b.name,b]))
  for(const [hand,model] of Object.entries(kit===undefined?equipment[key]||{}:kit)){
   const anchor=byName.get('hook_'+hand+'Weapon')
   if(!anchor)throw Error('缺少武器挂点 '+key+hand)
   const prop=gear[model].clone()
   root.add(prop);prop.matrixAutoUpdate=false;weapons.push(prop);links.push(bones.indexOf(anchor))
  }
  const n=bones.length
  const parents=bones.map(b=>bones.indexOf(b.parent))
  const writer=createPoseWriter(parents,skin.boneInverses.flatMap(m=>m.elements),links)
  const feet=bones.flatMap((b,i)=>/Foot$/.test(b.name)&&/Calf$/.test(b.parent.name)?
   [{i,solve:createLimbIK(parents,i)}]:[])
  const pose=new Float32Array(7*n),out=new Float32Array(writer.stride)
  const tmp=new T.Matrix4()
  for(const target of skins.values())target.update=()=>{
   // Three expects world-baked matrices, Astra outputs model-space matrices.
   for(let i=0;i<n;i++){
    if(target===skin)tmp.fromArray(out,i*16)
    else tmp.fromArray(writer.matrices[i]).multiply(target.boneInverses[i])
    tmp.premultiply(root.matrixWorld).toArray(target.boneMatrices,i*16)
   }
   if(target.boneTexture)target.boneTexture.needsUpdate=true
  }
  function write(actor){
   if(actor&&feet.length){
    writer.write(out,0,pose)
    const yaw=actor.group.rotation.y,p=actor.group.position
    const c=Math.cos(yaw)*actor.scale,s=Math.sin(yaw)*actor.scale
    for(const {i,solve} of feet){
     const [x,y,z]=writer.matrices[i].slice(12,15)
     const h=actor.unit.floor(p.x+c*x+s*z,p.z+c*z-s*x)
     // Correct only the grade, preserving the authored swing and ankle orientation.
     const delta=T.MathUtils.clamp((h-p.y)/actor.scale,-5,5)
     const knee=writer.matrices[parents[i]].slice(12,15)
     if(Math.abs(delta)>.05)solve(pose,[x,y+delta,z],knee,{weight:.8})
    }
   }
   writer.write(out,0,pose)
   for(let i=0;i<n;i++){
    bones[i].position.fromArray(pose,i*7);bones[i].quaternion.fromArray(pose,i*7+3)
   }
   weapons.forEach((w,i)=>{w.matrix.fromArray(out,(n+i)*16);w.matrixWorldNeedsUpdate=true})
  }
  return {asset,root,pose,write,weapons,byName,bones,ankles:feet.map(({i})=>bones[i])}
 }
 return {instantiate,finish,heads,illustrations,prop:key=>gear[key].clone()}
}

export class Actor{
 constructor(lib,unit,scene,visual=unit.model,kit=unit.equipment){
  this.unit=unit;this.lib=lib
  this.group=new T.Group();scene.add(this.group)
  this.main=lib.instantiate(visual,kit)
  this.group.add(this.main.root)
  this.scale=unit.model==='B15'?.018:.025
  this.group.scale.setScalar(this.scale)
  this.height=unit.model==='B15'?2.9:unit.model==='103'||unit.model==='106'?1.76:2.05
  const idle=['Z01','C01','J01'].find(k=>this.main.asset.tracks.has(k))||this.main.asset.tracks.keys().next().value
  this.play(idle,true)
  this.elapsed=unit.id*.17;this.place(unit);this.advance(0)
 }
 place(p,yaw=this.unit.yaw){
  this.group.position.set(p.x,this.unit.floor(p.x,p.z),p.z)
  this.group.rotation.y=yaw
 }
 play(name,loop=false,speed=1,onMark=null){
  const special=this.unit.model==='101'&&/^T0[12346]$/.test(name)
  if(special&&this.alt?.asset.key!=='101'+name){
   if(this.alt)this.group.remove(this.alt.root)
   this.alt=this.lib.instantiate('101'+name);this.group.add(this.alt.root)
  }
  const rig=special?this.alt:this.main
  this.prev=rig===this.rig?rig.pose.slice():null
  this.main.root.visible=!special;if(this.alt)this.alt.root.visible=special
  this.rig=rig
  if(!rig.asset.tracks.has(name))name=rig.asset.tracks.has('C02')&&name==='C03'?'C02':'Z01'
  this.clip=rig.asset.bake(name);this.elapsed=0;this.speed=speed;this.loop=loop;this.onMark=onMark
  this.nextMark=0;this.freeze=false
  for(const w of rig.weapons)w.visible=true
  this.advance(0)
  return this.clip.duration/speed
 }
 advance(dt){
  if(this.freeze||dt>0&&has(this.unit,'frozen'))return
  const {rig,clip}=this
  this.elapsed+=dt*this.speed
  const time=this.loop?this.elapsed%clip.duration:Math.min(this.elapsed,clip.duration)
  if(this.lastTime>time)this.nextMark=0
  this.lastTime=time
  samplePose(rig.pose,clip.data,clip.frames,time/clip.duration*(clip.frames-1))
  if(this.prev&&this.elapsed<.13)mixPose(rig.pose,this.prev,rig.pose,this.elapsed/.13)
  rig.write(this.loop&&this.clip.name!=='C01'&&!this.unit.enemy?this:null)
  while(this.nextMark<clip.marks.length&&clip.marks[this.nextMark].t<=time){
   const mark=clip.marks[this.nextMark++]
   if(mark.tag==='wphide'||mark.tag==='wpshow')rig.weapons.forEach(w=>w.visible=mark.tag==='wpshow')
   this.onMark?.(mark)
  }
  if(!this.loop&&time===clip.duration)this.freeze=true
 }
 // Some attack clips displace both feet relative to the navigation origin.
 footprint(point){
  const [a,b]=this.rig.ankles
  if(!a||!b){point.copy(this.group.position);return .56}
  a.getWorldPosition(point)
  const p=b.getWorldPosition(this.otherFoot??=new V())
  const radius=Math.hypot(point.x-p.x,point.z-p.z)*.5+.32
  point.lerp(p,.5)
  return Math.max(.54,radius)
 }
 joint(name){
  const b=this.rig.byName.get(name)
  return b?b.getWorldPosition(new V()):this.group.position.clone().add(new V(0,1.2,0))
 }
 equipmentPreview(renderer,portrait=false){
  const old=this.group.rotation.y
  this.group.rotation.y=0;this.play('C01',true);this.advance(.14)
  const scene=new T.Scene(),parent=this.group.parent
  scene.add(this.group)
  const light=new T.DirectionalLight(0xffe6ca,2.7);light.position.set(2,4,4)
  scene.add(new T.HemisphereLight(0xffffff,0xc0b097,2.25),light)
  const center=this.group.position.clone().add(new V(0,this.height*.46,0))
  if(portrait)center.y+=.69
  const r=portrait?.45:1.22,cam=new T.OrthographicCamera(-r,r,r,-r,.02,8)
  cam.position.copy(center).add(new V(.38,.17,3));cam.lookAt(center)
  renderer.render(scene,cam)
  const url=renderer.domElement.toDataURL()
  parent.add(this.group);this.group.rotation.y=old
  this.play('Z01',true);this.advance(this.unit.id*.13)
  return url
 }
}


// Independent poses keep dragging the paper doll from rotating the combat unit.
export function wardrobe(lib){
 let renderer,model
 const scene=new T.Scene(),cache=new Map()
 const light=new T.DirectionalLight(0xffe6d3,2.05)
 light.position.set(-2,3,3)
 scene.add(light,new T.HemisphereLight(0xfff9f2,0xc4d1ed,1.7))
 const camera=new T.OrthographicCamera(-1.22,1.22,1.22,-1.22,.02,8)
 return (host,button,unit)=>{
  if(!renderer){
   renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
   renderer.setSize(640,640,false)
  }
  if(model)model.group.visible=false
  if(!cache.has(unit.model)){
   const a=new Actor(lib,unit,scene)
   a.group.position.set(0,0,0);a.group.rotation.y=0
   a.play('C01',true);a.advance(.22)
   cache.set(unit.model,a)
  }
  model=cache.get(unit.model)
  model.group.visible=true
  host.prepend(renderer.domElement)
  const draw=()=>{
   const h=model.height*.46
   camera.position.set(.38,h+.17,3);camera.lookAt(0,h,0)
   renderer.render(scene,camera)
   host.dataset.yaw=model.group.rotation.y.toFixed(3)
  }
  draw()
  let start=null,dragged=false
  button.style.touchAction='none';button.style.cursor='ew-resize'
  button.onpointerdown=e=>{
   if(e.button!==0)return
   button.setPointerCapture(e.pointerId)
   start={x:e.clientX,yaw:model.group.rotation.y};dragged=false
  }
  button.onpointermove=e=>{
   if(!start)return
   const dx=e.clientX-start.x
   if(!dragged&&Math.abs(dx)<4)return
   dragged=true
   model.group.rotation.y=start.yaw+dx*3.14/Math.max(55,button.getBoundingClientRect().width)
   draw()
  }
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=()=>{start=null}
  button.onclick=e=>{if(dragged&&e.detail){e.stopPropagation();e.preventDefault()}dragged=false}
 }
}
