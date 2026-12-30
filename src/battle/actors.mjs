import * as T from 'three'
import {GLTFLoader} from './three/examples/jsm/loaders/GLTFLoader.js'
import {clone} from './three/examples/jsm/utils/SkeletonUtils.js'
import {mergeGeometries} from './three/examples/jsm/utils/BufferGeometryUtils.js'
import {createPoseWriter,samplePose,mixPose,createLimbIK} from '@astra/engine/animation'
import {floor} from './battle.mjs'
const equipment={'101':{LH:'WT05'},'103':{LH:'WL01',RH:'WL01'},'105':{RH:'WT11'},'106':{LH:'WM01'},B19:{RH:'WT11'},B20:{RH:'WT05'},B21:{RH:'WT05'}}
const V=T.Vector3
// The supplied preview has all visible primitives in one skin and identity mesh nodes.
function compact(root){
 root.updateMatrixWorld(true)
 const meshes=[],groups=new Map()
 root.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o)})
 const skeleton=meshes[0].skeleton
 for(const m of meshes){
  if(!m.matrixWorld.equals(new T.Matrix4())||m.skeleton!==skeleton)throw Error('骨架或网格空间不一致')
  if(!groups.has(m.material))groups.set(m.material,[])
  groups.get(m.material).push(m.geometry)
  m.removeFromParent()
 }
 for(const [mat,parts] of groups){
  const geo=parts.length===1?parts[0]:mergeGeometries(parts)
  if(!geo)throw Error('角色绘制组不兼容')
  const obj=new T.SkinnedMesh(geo,mat)
  obj.bind(skeleton,new T.Matrix4());obj.frustumCulled=false;obj.castShadow=true;obj.receiveShadow=true
  root.add(obj)
 }
 return skeleton
}
export async function library(progress){
 const loader=new GLTFLoader(),textures=new T.TextureLoader()
 const asset=name=>window.localBattle?.[name]??('./'+name)
 const {events,weapons}=await (await fetch(asset('battle-data.json'))).json()
 const rigs={},gear={},materials=new Map()
 let count=0
 await Promise.all(Object.keys(events).map(async key=>{
  const gltf=await loader.loadAsync(asset(key+'.glb'))
  const skeleton=compact(gltf.scene)
  gltf.scene.traverse(o=>{
   if(!o.isSkinnedMesh)return
   const m=o.material
   if(m.map)m.map.anisotropy=4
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
   m.roughness=enhanced?.76:raw.roughness;m.metalness=enhanced?.035:raw.metalness
   m.color.copy(raw.color);m.emissive.copy(raw.emissive)
   if(enhanced){
    m.color.multiplyScalar(1.08)
    m.emissive.setRGB(.038,.033,.029);m.emissiveMap=m.map
   }else m.emissiveMap=null
   m.needsUpdate=true
  }
 }
 finish(true)
 function instantiate(key){
  const asset=rigs[key],root=clone(asset.scene)
  let skin
  root.traverse(o=>{if(o.isSkinnedMesh){skin??=o.skeleton;o.skeleton=skin;o.frustumCulled=false}})
  const bones=skin.bones,links=[],weapons=[]
  const byName=new Map(bones.map(b=>[b.name,b]))
  for(const [hand,model] of Object.entries(equipment[key]||{})){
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
  skin.update=()=>{
   // Three expects world-baked matrices, Astra outputs model-space matrices.
   for(let i=0;i<n;i++)tmp.fromArray(out,i*16).premultiply(root.matrixWorld).toArray(skin.boneMatrices,i*16)
   if(skin.boneTexture)skin.boneTexture.needsUpdate=true
  }
  function write(actor){
   if(actor&&feet.length){
    writer.write(out,0,pose)
    const yaw=actor.group.rotation.y,p=actor.group.position
    const c=Math.cos(yaw)*actor.scale,s=Math.sin(yaw)*actor.scale
    for(const {i,solve} of feet){
     const [x,y,z]=writer.matrices[i].slice(12,15)
     const h=floor(p.x+c*x+s*z,p.z+c*z-s*x)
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
  return {asset,root,pose,write,weapons,byName,bones}
 }
 return {instantiate,finish}
}

export class Actor{
 constructor(lib,unit,scene){
  this.unit=unit;this.lib=lib
  this.group=new T.Group();scene.add(this.group)
  this.main=lib.instantiate(unit.model)
  this.group.add(this.main.root)
  this.scale=unit.model==='B15'?.018:.025
  this.group.scale.setScalar(this.scale)
  this.height=unit.model==='B15'?2.9:unit.model==='103'||unit.model==='106'?1.76:2.05
  this.play('Z01',true)
  this.elapsed=unit.id*.17;this.place(unit);this.advance(0)
 }
 place(p,yaw=this.unit.yaw){
  this.group.position.set(p.x,floor(p.x,p.z),p.z)
  this.group.rotation.y=yaw
 }
 play(name,loop=false,speed=1,onMark=null){
  const special=this.unit.model==='101'&&name==='T01'
  if(special&&!this.alt){this.alt=this.lib.instantiate('101T01');this.group.add(this.alt.root)}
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
  if(this.freeze)return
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
 joint(name){
  const b=this.rig.byName.get(name)
  return b?b.getWorldPosition(new V()):this.group.position.clone().add(new V(0,1.2,0))
 }
 portrait(renderer){
  const old=this.group.rotation.y
  this.group.rotation.y=0;this.play('C01',true);this.advance(.14)
  const scene=new T.Scene(),parent=this.group.parent
  scene.add(this.group)
  const light=new T.DirectionalLight(0xffe6ca,2.7);light.position.set(2,4,4)
  scene.add(new T.HemisphereLight(0xffffff,0xc0b097,2.25),light)
  const head=this.rig.bones.find(b=>/head$/i.test(b.name))
  const center=head?.getWorldPosition(new V())??this.group.position.clone().add(new V(0,this.height*.81,0))
  center.y+=this.unit.model==='101'?.015:.065
  const r=this.unit.model==='B15'?.51:.301,cam=new T.OrthographicCamera(-r,r,r,-r,.02,8)
  cam.position.copy(center).add(new V(.38,.17,3));cam.lookAt(center)
  renderer.render(scene,cam)
  const url=renderer.domElement.toDataURL()
  parent.add(this.group);this.group.rotation.y=old
  this.play('Z01',true);this.advance(this.unit.id*.13)
  return url
 }
}
