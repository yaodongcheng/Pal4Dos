import * as T from 'three'
import {character,platform} from 'assets'
import {all} from 'library'
import {placement,travel,arrows,hitTimes,moonFlight,moonContact} from './stunts.mjs'
import {binding,frameAt} from './pal4-frame.mjs'
import {shotAt} from 'direction'
import {formation,spellShot} from './magic.mjs'

async function castMagic(root,stunt,actor,c,layers){
 const layout=formation(stunt),hits=hitTimes(stunt,c,layers)
 // Keep subterranean parts of erupting rocks and downward beams behind
 // the battle floor without covering the atlas background.
 const floorMask=new T.Mesh(new T.PlaneGeometry(3000,3000),new T.MeshBasicMaterial({colorWrite:false}))
 floorMask.rotation.x=-Math.PI/2;floorMask.position.y=-.4;floorMask.renderOrder=-10
 root.add(floorMask)
 const poses=await Promise.all([...layout.team,...layout.foes].map(async({id,pos,ally},i)=>{
  const primary=id===stunt.caster
  const a=all.get('actors/'+id),idle=a.clips.find(v=>v.name==='Z01')||a.clips[0]
  const model=primary?actor:await character(root,idle)
  const wrapper=new T.Group();root.add(wrapper);wrapper.add(model.rig)
  const size=ally?77:({405:27,408:36,401:29,501:22,422:22,427:45,455:39,453:75,
   435:60,497:119,B19:81,416:23,458:13,474:69,429:44,462:30,480:52})[id]||58
  model.rig.position.multiplyScalar(size/model.height)
  model.rig.scale.multiplyScalar(size/model.height)
  wrapper.position.fromArray(pos)
  wrapper.rotation.y=ally?Math.PI:0
  const floor=platform(root);floor.scale.setScalar(ally?.41:.35);floor.position.fromArray(pos)
  const hit=!ally&&(stunt.receiver==='area'||layout.receivers.includes(pos))
  const revive=stunt.id===5002&&id===stunt.receiver
  const vanish=stunt.id===5023&&id===stunt.receiver
  const mats=new Set()
  if(vanish)model.body.traverse(o=>{if(o.material)mats.add(o.material)})
  return (t,reference)=>{
   wrapper.visible=floor.visible=!(reference&&stunt.id===5017&&ally&&t>=stunt.release)
   if(primary&&t<c.duration)model.pose(t)
   else model.pose((t+(primary?-c.duration:i*.19))%idle.duration,idle.name)
   if(hit){
    const dt=t-Math.max(...hits.filter(h=>h<=t))
    const recoil=dt<.28?Math.sin(Math.PI*dt/.28):0
    wrapper.position.z=pos[2]-recoil*6;wrapper.rotation.x=-.12*recoil
   }
   if(revive){
    const f=T.MathUtils.smoothstep(t,hits[0]-.22,hits[0]+.29)
    wrapper.rotation.z=(1-f)*Math.PI/2
    wrapper.position.y=(1-f)*9
    wrapper.position.x=pos[0]-35*(1-f)
   }
   if(vanish)for(const mat of mats){
    mat.transparent=true;mat.opacity=1-.87*T.MathUtils.smoothstep(t,hits[0]-.6,hits[0]+.74)
   }
  }
 }))
 const tick=(t,reference)=>{for(const pose of poses)pose(t,reference)}
 tick(0)
 return {...layout,stunt,actor,hits,tick}
}

export async function cast(root,stunt,actor,c,layers){
 if(stunt.magic)return castMagic(root,stunt,actor,c,layers)
 const layout=placement(stunt)
 const guests=[]
 const ground=platform(root)
 ground.scale.setScalar(.64)
 actor.rig.scale.setScalar(1)
 actor.rig.position.set(0,0,travel(stunt,0))
 // ANM root translation is authored in game units. Face the opposing rank.
 if(layout.enemy)actor.rig.rotation.y=Math.PI
 actor.rig.updateMatrixWorld(true)
 // Extra party members supply framing landmarks only. They must never
 // duplicate a single-target effect or receive an enemy recoil cue.
 const allies={5505:['103'],5509:['106','101'],5513:['101','103'],5514:['103','101'],
  5515:['105','101'],5516:['105','103'],5520:['103','106'],5522:['103','101']}[stunt.id]
 const seats=allies&&!layout.party?allies.map((_,i)=>[(i?1:-1)*74,0,-6]):layout.targets.filter(p=>p.some(Boolean))
 const opponent={5501:'426',5503:'B01',5504:'B13',5507:'429',5508:'459',
  5511:'432',5512:'435',5517:'432',5518:'480',5519:'477',5521:'402',5523:'507',5524:'435'}[stunt.id]
 const hits=hitTimes(stunt,c,layers)
 const castSeats=seats.map((pos,i)=>({pos,id:allies?.[i]||layout.opponents?.[i]||opponent||'408'}))
 for(const member of layout.companions||[])castSeats.push({...member,companion:true})
 await Promise.all(castSeats.map(async({pos,id,companion},i)=>{
  const a=all.get('actors/'+id),idle=a.clips.find(v=>v.name==='Z01')||a.clips[0]
  const guest=await character(root,idle)
  const wrapper=new T.Group();root.add(wrapper);wrapper.add(guest.rig)
  const size=companion?77:layout.opponents?72:allies?72:stunt.id===5504?135:stunt.id===5503?93:seats.length>3||stunt.mode==='steal'||stunt.id===5524?52:72
  guest.rig.position.multiplyScalar(size/guest.height)
  guest.rig.scale.multiplyScalar(size/guest.height)
  wrapper.position.fromArray(pos)
  if(companion)wrapper.rotation.y=Math.PI
  if(stunt.id===5504)wrapper.position.y+=14
  const floor=platform(root);floor.scale.setScalar(.47);floor.position.fromArray(pos)
  guests.push((t,reference)=>{
   const hidden=reference&&((stunt.id===5504&&(t<5.3||t>=8.15))||
    (stunt.id===5506&&!companion&&t>=7.57&&t<7.7)||(stunt.id===5521&&t<2.7)||(stunt.id===5524&&t<5))
   wrapper.visible=floor.visible=!hidden
   guest.pose((t+.17*i)%idle.duration)
   const dt=Math.min(...hits.filter(h=>h<=t).map(h=>t-h))
   const recoil=layout.enemy&&!companion&&dt<.29?Math.sin(Math.PI*dt/.29):0
   wrapper.position.z=pos[2]-recoil*6;wrapper.rotation.x=-.1*recoil
  })
 }))
 const stage={...layout,stunt,actor,hits,
  tick(t,reference=false){
   const z=travel(stunt,t)
   actor.rig.position.z=z;ground.position.z=arrows[stunt.id]?0:z
   if(stunt.id===5504)actor.rig.visible=!(reference&&t>=6.4&&t<8.16)
   if(stunt.id===5506)actor.rig.visible=ground.visible=!(reference&&t>=7.7)
   actor.rig.updateMatrixWorld(true);actor.pose(t)
   for(const pose of guests)pose(t,reference)
  }}
 stage.tick(0)
 return stage
}
// H_TY02.2 switches to JT2 from 1.5 to 2.5. Match the recorded grip,
// head and arrow positions in the 4:3 play area, allowing for narrow panels.
export function referenceView(camera,controls,t,track=5502){
 const id=track.id??track
 if(id!==5502){
  const [yaw,pitch,span,y,z,x,roll]=track.magic?spellShot(track,t):shotAt(id,t)
  const rad=Math.PI/180
  camera.fov=2*Math.atan(Math.tan(18*rad)*Math.max(1,(track.magic?1.55:1.28)/camera.aspect))/rad
  controls.target.set(x,y,z)
  camera.position.setFromSphericalCoords(span/(2*Math.tan(18*rad)),(90-pitch)*rad,yaw*rad).add(controls.target)
  camera.updateProjectionMatrix()
  controls.update()
  if(roll)camera.rotateZ(roll*rad)
  return
 }
 const close=t>=1.5&&t<2.5
 const fov=close?36:38
 camera.fov=360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,1.28/camera.aspect))
 if(close){
  camera.position.set(-83,148,-138)
  controls.target.set(3,58,-4)
 }else{
  camera.position.set(6,142,218)
  controls.target.set(19,59,-28)
 }
 camera.updateProjectionMatrix()
 controls.update()
}
export function framing(camera,controls,stage){
 const {stunt,party,enemy,depth}=stage
 if(stunt.magic||stage.companions){
  camera.fov=34
  controls.target.set(stage.companions?stage.center[0]*.7:0,53,-depth*.55)
  const span=Math.max(315,492/camera.aspect)
  camera.position.copy(new T.Vector3(-.65,.58,1).setLength(span/(2*Math.tan(camera.fov*Math.PI/360)))).add(controls.target)
  return
 }
 const wide=['area','crowd','row'].includes(stunt.mode)
 const width=party?259:wide?374:enemy&&depth>150?292:167
 const span=Math.max(stunt.span,width/Math.max(.42,camera.aspect))
 camera.fov=31
 const y=stunt.id===5504?115:stunt.id===5523?89:stunt.id===5524?85:stunt.id===5514?70:46
 controls.target.set(0,y,enemy?-depth*.52:0)
 const offset=enemy?new T.Vector3(wide?-1.02:-1.62,wide?.58:.36,1):new T.Vector3(.18,.14,1)
 camera.position.copy(offset.setLength(span/(2*Math.tan(camera.fov*Math.PI/360)))).add(controls.target)
}
