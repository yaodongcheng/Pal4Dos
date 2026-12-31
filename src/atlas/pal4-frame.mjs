import * as T from 'three'
import {travel} from './stunts.mjs'

// OpenPAL4 core/scene/world.cpp InstanceMatrix applies X, then Y, then Z
// about fixed axes. For column vectors this is Rz * Ry * Rx.
export const order='ZYX'
export const angles=rot=>new T.Euler(...rot,order)
// GeoPlaneObject::MeshData / SetVertexOrientation. Atlas textures use
// flipY=false. The top edge samples row zero, and FlipUV swaps the axes.
// Center=0 anchors the bottom edge before the node's scale and rotation.
export function straightStrip(a){
 const h=a.Strip_Height??80
 const geo=new T.PlaneGeometry(a.Strip_Wdith??80,h)
 if(a.Center===0)geo.translate(0,h/2,0)
 const uv=geo.attributes.uv
 for(let i=0;i<uv.count;i++){
  const u=uv.getX(i),v=1-uv.getY(i)
  if(a.Strip_FlipUV)uv.setXY(i,v,u)
  else uv.setXY(i,u,v)
 }
 return geo
}
// EffectRotateTask::Update uses the full duration for EACH leg, waits
// at both ends and repeats until its parent effect stops.
export function rotationPhase(age,duration,a){
 if(duration<=0||age<=0)return 0
 const reverse=duration+Math.max(0,a.Time_Interval||0)
 const phase=age%(reverse+duration+Math.max(0,a.Time_Interval2||0))
 if(phase<duration)return phase/duration
 return Math.max(0,1-Math.max(0,phase-reverse)/duration)
}
const hookOffset=new T.Matrix4().makeRotationX(Math.PI/2)
// Approximate Decress by phasing out emitter slots over the facet duration.
// Already-born particles finish their lives. Recompute from the local clock
// so arbitrary seeks do not depend on the previous frame.
export function particleAge(time,first,life,retire=Infinity,interval=0){
 if(time<first)return -1
 const period=Math.max(interval,life)
 const birth=first+Math.floor((time-first)/period+1e-9)*period
 return birth>=retire||time-birth>=life?-1:Math.max(0,time-birth)
}
// ParticleVisualObject::InitializeDynamicProperties interprets the three
// size fields differently for each emitter type. Y is vertical in the scene.
export function emissionPoint(type,[x,y,z],u,v,w){
 if(type==='圆球体'){
  const r=.5*x*Math.cbrt(w),h=2*v-1,rho=r*Math.sqrt(1-h*h)
  return [rho*Math.sin(u*2*Math.PI),h*r,rho*Math.cos(u*2*Math.PI)]
 }
 if(type==='圆柱体'){
  const radius=(x+(y-x)*v)*.5
  return [radius*Math.sin(u*2*Math.PI),z*(w-.5),radius*Math.cos(u*2*Math.PI)]
 }
 return [x*(u-.5),z*(w-.5),y*(v-.5)]
}
// Only evaluate the tracks on this hook's ancestry. Sampling an earlier
// particle birth must never move the visible actor or mutate the mixer.
function boneTrack(actor,bone){
 const chain=[]
 for(let n=bone;n&&n!==actor.rig;n=n.parent){
  const tracks={}
  for(const track of actor.clip.tracks){
   const {nodeName,propertyName}=T.PropertyBinding.parseTrackName(track.name)
   if(nodeName===n.name)tracks[propertyName]=track.createInterpolant()
  }
  const pos=n.position.clone(),q=n.quaternion.clone(),scale=n.scale.clone()
  const local=new T.Matrix4()
  chain.unshift(t=>{
   if(tracks.position)pos.fromArray(tracks.position.evaluate(t))
   if(tracks.quaternion)q.fromArray(tracks.quaternion.evaluate(t))
   if(tracks.scale)scale.fromArray(tracks.scale.evaluate(t))
   return local.compose(pos,q,scale)
  })
 }
 return (m,t)=>{
  for(const sample of chain)m.multiply(sample(t))
  return m.multiply(hookOffset)
 }
}
export function binding(actor,name,stunt){
 const key=(name||'hook_ef_pos').toLowerCase()
 const root=key==='hook_ef_pos'||key==='hook_area'
 let bone=null
 if(!root)actor.body.traverse(node=>{
  if(!bone&&node.name.toLowerCase()===key)bone=node
 })
 const source=bone||actor.rig
 let track
 return {bone,found:root||!!bone,worldAt(t){
  actor.rig.updateWorldMatrix(true,false)
  const world=actor.rig.matrixWorld.clone()
  if(actor.rootAt)world.setPosition(actor.rootAt(t))
  else if(stunt){
   const pos=actor.rig.position.clone()
   pos.z=travel(stunt,t)
   world.setPosition(actor.rig.parent.localToWorld(pos))
  }
  if(!bone)return world
  track??=boneTrack(actor,bone)
  return track(world,Math.max(0,Math.min(t,actor.clip.duration-.0001)))
 },apply(group){
  // The effect tree is a sibling of the actor. Express the complete
  // attachment in that parent's space, including signed scale and roll.
  source.updateWorldMatrix(true,false)
  group.parent.updateWorldMatrix(true,false)
  group.matrixAutoUpdate=false
  group.matrix.copy(group.parent.matrixWorld).invert().multiply(source.matrixWorld)
  // CombatAnimationCommandOwner::ApplyBindingRotation, named frames only.
  if(bone)group.matrix.multiply(hookOffset)
  group.matrixWorldNeedsUpdate=true
 }}
}

// Sample a descendant even when it has faded at the moment of release.
// Each nested play resets its children's clock.
export function frameAt(node,t){
 const path=[]
 while(node.userData.sample){path.push(node);node=node.parent}
 node.updateWorldMatrix(true,false)
 const world=node.userData.history?.(t)??node.matrixWorld.clone()
 for(const n of path.reverse()){
  const state=n.userData.sample(t)
  world.multiply(new T.Matrix4().compose(new T.Vector3(...state.pos),new T.Quaternion().setFromEuler(angles(state.rot)),new T.Vector3(...state.scale)))
  t=state.age
 }
 return world
}

// Time into the outer EFT, including any PlayEffect delays on the path.
export function layerTime(node,age){
 for(let n=node;n.userData.sample;n=n.parent)age+=n.userData.zero
 return age
}
