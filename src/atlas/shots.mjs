import * as T from 'three'
import {arrows,moonFlight,moonContact} from './stunts.mjs'
import {binding,frameAt} from './pal4-frame.mjs'

// The source strips fly 1500 units/s. Retarget their endpoints to the current
// preview formation while keeping the authored release and impact instants.
export function shotPlan(stage,e,objects){
 const id=stage?.stunt.id
 if(!arrows[id]||e.name!=='H_TY0'+(id-5500)+'.1')return
 const strip=objects.find(o=>o.kind==='DynamicStripObject'&&o.a.Label==='tdtd')
 const flare=objects.find(o=>o.kind==='BillBordObject'&&o.tex)
 const wrist=binding(stage.actor,'hook_ef_lhand',stage.stunt)
 if(strip&&flare&&wrist.found&&objects.some(o=>o.a.Label==='ggb3.2'))return {id,strip,flare,wrist}
}
export function missiles(stage,plan,images,root,heads,offset){
 if(!plan)return
 const {id,strip,flare,wrist}=plan
 if(heads.length!==arrows[id].length)throw Error('箭头数量与发射事件不符 '+id)
 root.updateWorldMatrix(true,false)
 const local=root.matrixWorld.clone().invert()
 const color=({5501:0xff812d,5502:0xff692d,5503:0xffeb5b,5504:0xff95ce,5506:0xff5424})[id]
 const mat={transparent:true,depthWrite:false,blending:T.AdditiveBlending}
 const flights=arrows[id].map(([,launch,impact],i)=>{
  const start=new T.Vector3().setFromMatrixPosition(frameAt(heads[i],launch-offset)).applyMatrix4(local)
  const string=new T.Vector3().setFromMatrixPosition(wrist.worldAt(launch)).applyMatrix4(local)
  const glow=new T.Sprite(new T.SpriteMaterial({...mat,map:images[flare.tex],color}))
  const core=new T.Sprite(new T.SpriteMaterial({...mat,map:images[flare.tex]}))
  const tail=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({...mat,map:images[strip.tex],side:T.DoubleSide,color}))
  const shaft=new T.Mesh(new T.CylinderGeometry(.32,.19,1,6),new T.MeshBasicMaterial({...mat,color:0xffeabb}))
  root.add(glow,core,tail,shaft)
  const end=new T.Vector3(...stage.center);end.y=50
  if(id===5501||id===5503)end.z+=5
  if(id===5503)end.y=25
  if(id===5502)end.copy(start).addScaledVector(start.clone().sub(string).normalize(),300)
  if(id===5504){
   const [x,y,z]=moonContact([-28,-19,0,16,26][i],[56,42,25,11,-10][i])
   end.x=x;end.y=y;end.z+=z
  }
  const outgoing=start.clone().sub(string).normalize()
  const approach=new T.Vector3([-23,-6,10,21,32][i],[170,155,139,124,104][i]+48,stage.center[2]+426)
  const point=f=>start.clone().lerp(end,f)
  return t=>{
   const volley=id===5504?moonFlight(t,launch,impact):null
   const active=id===5504?!!volley:t>=launch&&t<impact
   glow.visible=core.visible=tail.visible=shaft.visible=active
   if(!active)return
   const f=Math.max(0,(t-launch)/(impact-launch))
   let tip=point(f)
   let back=f<.35?string.clone().lerp(start,f/.35):point(f-.35)
   if(volley){
    const {age}=volley
    if(volley.outgoing){
     tip=start.clone().addScaledVector(outgoing,1500*age)
     back=string.clone().addScaledVector(outgoing,Math.max(0,1500*age-94))
    }else{
     tip=approach.clone().lerp(end,age/.30)
     back=approach.clone().lerp(end,(age-.115)/.30)
    }
   }
   const delta=tip.clone().sub(back),length=delta.length()
   const size=id===5506?68:id===5504?19:32
   for(const [sprite,factor] of [[glow,1.5],[core,.65]]){
    sprite.position.copy(tip);sprite.scale.setScalar(size*factor)
   }
   shaft.position.copy(tip).lerp(back,.5)
   shaft.scale.y=length;shaft.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize())
   tail.position.copy(shaft.position);tail.quaternion.copy(shaft.quaternion);tail.rotateY(Math.PI/2)
   tail.scale.set(size*.38,length,1)
  }
 })
 return t=>flights.forEach(f=>f(t))
}
// The combo's ATK marks have no standalone target EFT. Reuse its weapon
// flare for a brief contact cue on the demo opponent.
export function contacts(stage,layer,nodes,images,root){
 if(stage?.stunt.id!==5512||layer.bind!=='hook_RHWeapon')return
 const flare=nodes.find(o=>o.kind==='BillBordObject'&&o.a.Label==='ggb4')
 if(!flare)return
 const spark=new T.Sprite(new T.SpriteMaterial({map:images[flare.tex],color:0xffadb8,depthWrite:false,blending:T.AdditiveBlending}))
 root.add(spark)
 return t=>{
  const i=stage.hits.findLastIndex(at=>at<=t)
  const age=t-stage.hits[i]
  spark.visible=i>=0&&age<.17
  if(!spark.visible)return
  spark.position.set(0,34+6*(i%3),stage.center[2]+24)
  spark.scale.set(89,63,1).multiplyScalar(1-age/.17)
  spark.material.opacity=1-age/.17
 }
}
