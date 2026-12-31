import * as T from 'three'
import {effectLayer} from './fx.mjs'
import {dispose,bytes} from './assets.mjs'
import {clock,travel,arrows} from './stunts.mjs'
import {SkillAudio} from './sound.mjs'

const json=async key=>(await fetch(window.localBattle?.[key]||'./'+key)).json()
const V=T.Vector3

// Source positions are PAL actor units. The stage faces -Z, actors face +Z.
export async function createCasting(scene,spot){
 const [bank,plans]=await Promise.all([json('skill-pack.json'),json('skill-plans.json')])
 window.battleAssets=async key=>{
  if(!(key in bank))throw Error('未打包技能资源 '+key)
  return bank[key]
 }
 const audio=new SkillAudio((file,c)=>c.decodeAudioData(bytes(bank['sounds/'+file+'.js']).buffer))
 audio.enabled=true
 const unlock=()=>{if(audio.ctx?.state!=='running')audio.unlock().catch(()=>{})}
 window.addEventListener('pointerdown',unlock,true)
 window.addEventListener('keydown',unlock,true)
 let active=null
 const tails=new Set()
 function retire(tail){
  tail.root.removeFromParent()
  dispose(tail.root)
  tails.delete(tail)
 }
 function clear(){
  stop()
  for(const tail of tails)retire(tail)
 }
 // Target effects are world-anchored. Leave them to decay after the actor
 // regains control, independent of the next animation or targeting direction.
 function recover(session,plan){
  active=null
  const {actor:a,root,fx}=session
  a.place(a.unit)
  if(a.unit.hp)a.play('Z01',true)
  const targets=fx.filter((f,i)=>plan.layers[i].target)
  if(!targets.length||session.elapsed>=plan.duration){
   root.removeFromParent();dispose(root)
   return
  }
  for(const child of root.children)child.visible=targets.some(f=>f.anchor===child)&&child.visible
  tails.add({root,targets,id:session.id,time:session.elapsed,end:plan.duration})
 }
 function stop(){
  audio.stop()
  const old=active
  if(!old)return
  active=null
  old.root.removeFromParent()
  if(old.ready)dispose(old.root)
  old.actor.place(old.actor.unit)
  if(old.actor.unit.hp)old.actor.play('Z01',true)
 }
 function make(a,s,goal,targets,aim){
  const plan=plans[s.id],{stunt,layers,hits}=plan
  const u=a.unit,root=new T.Group(),origin=spot(u,0)
  const yaw=a.group.rotation.y
  root.position.copy(origin);root.scale.setScalar(a.scale);root.rotation.y=yaw-Math.PI
  root.updateMatrixWorld(true)
  const relative=p=>root.worldToLocal(spot(p,0)).toArray()
  const center=relative(goal)
  const spread=['crowd','row','party'].includes(stunt.mode)
  const receivers=spread&&targets.length?targets.map(relative):[center]
  const step=stunt.mode==='dash'||stunt.mode==='steal'
  const forward=t=>aim||!step?0:travel(stunt,t)*(Math.max(0,-center[2]-34)/(stunt.mode==='dash'?112:21))
  const rootAt=t=>root.localToWorld(new V(0,0,forward(t)))
  const clip=a.rig.asset.tracks.get(plan.clip)
  if(!clip)throw Error('缺少动作 '+u.model+plan.clip)
  const actor={body:a.rig.root,rig:a.group,clip,rootAt}
  const stage={actor,center,receivers,stunt,hits}
  const charge=new T.Group()
  root.add(charge)
  const colour=[0x69ccff,0xff8033,0xae87ff,0x69ffc9,0xf1c279,0xf2d593][s.school]
  const glow=new T.PointLight(colour,0,3.3,1.4)
  charge.add(glow)
  if(stunt.magic){
   const mat=new T.MeshBasicMaterial({color:colour,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
   for(let i=0;i<16;i++){
    const bead=new T.Mesh(new T.OctahedronGeometry(.9,1),mat)
    charge.add(bead)
   }
  }
  const launch=arrows[s.id]?.[0]?.[1]??stunt.release
  const release=clock(s.id,Math.min(launch,stunt.release,...hits))
  const limit=step?.18:Math.max(.12,release-.13)
  const atk=a.clip.marks.find(m=>m.tag==='ATK')?.t||stunt.release
  const session={held:0,id:s.id,root,actor:a,elapsed:0,phase:aim?'蓄力':'起手',release,limit,aim,ready:false,fx:[],hits:0}
  session.draw=time=>{
   const t=clock(s.id,time,true)
   session.elapsed=time
   const pose=stunt.magic?(t<stunt.release?t*atk/stunt.release:atk+t-stunt.release):t
   a.group.position.copy(rootAt(t))
   a.freeze=false;a.elapsed=pose;a.advance(0)
   a.group.updateMatrixWorld(true)
   const light=T.MathUtils.smoothstep(time,0,limit)*(1-T.MathUtils.smoothstep(time,release,release+.32))
   charge.visible=light>.001
   if(charge.visible){
    const hand=a.rig.byName.has('hook_ef_rhand')?'hook_ef_rhand':'hook_ef_lhand'
    charge.position.copy(root.worldToLocal(a.joint(hand)))
    glow.intensity=light*(1.45+.22*Math.sin(session.held*5))
    for(let i=1;i<charge.children.length;i++){
     const bead=charge.children[i],angle=i*2.4+(time+session.held)*4,r=5+8*(1-light)+Math.sin(i)*2
     bead.position.set(Math.cos(angle)*r,Math.sin(i*1.7+time*3)*7,Math.sin(angle)*r)
     bead.material.opacity=light*.8
    }
   }
   for(const fx of session.fx)fx.tick(t)
  }
  active=session
  // Do not expose uninitialised particle buffers for even one frame.
  session.loading=Promise.all(layers.filter(l=>!aim||!l.target&&l.start<stunt.release)
   .map(l=>effectLayer(root,l,actor,stage))).then(fx=>{
    if(active!==session){dispose(root);return}
    session.ready=true;session.fx=fx;session.draw(session.elapsed);scene.add(root)
   })
  return session
 }
 function aim(a,s,rate=1){
  stop()
  if(!s?.id||!plans[s.id]||a.unit.enemy)return
  a.play(s.clip,false,0)
  const session=make(a,s,a.unit,[],true)
  session.loading.then(()=>{
   if(active!==session||audio.ctx?.state!=='running')return
   const cues=plans[s.id].cues.filter(c=>c.at<session.limit)
    .map(c=>({...c,end:Math.min(c.end,session.limit)}))
   audio.start(cues,session.elapsed,rate).catch(err=>console.warn('蓄力音效',err))
  }).catch(err=>{if(active===session)stop();console.error(err)})
 }
 function point(p){
  if(!active?.aim)return
  const {actor:a,root}=active,u=a.unit
  if(Math.hypot(p.x-u.x,p.z-u.z)<.05)return
  a.group.rotation.y=Math.atan2(p.x-u.x,p.z-u.z)
  root.rotation.y=a.group.rotation.y-Math.PI
  root.updateMatrixWorld(true)
 }
 function tick(dt){
  if(active?.aim&&active.ready){
   active.held+=Math.max(0,active.elapsed+dt-active.limit)
   active.draw(Math.min(active.limit,active.elapsed+dt))
  }
  for(const tail of tails){
   tail.time+=dt
   if(tail.time>=tail.end){retire(tail);continue}
   for(const fx of tail.targets)fx.tick(clock(tail.id,tail.time,true))
  }
 }
 async function fire(a,s,goal,targets,tween,rate,feedback,apply){
  const plan=plans[s.id]
  if(plan.stunt.boss&&plan.stunt.boss!==a.unit.model)throw Error('错误的首领技能 '+s.id)
  const pending=active?.aim&&active.actor===a&&active.id===s.id?active:null
  const start=pending?.elapsed??0
  const yaw=a.group.rotation.y
  stop()
  a.group.rotation.y=yaw
  a.play(plan.clip,false,0)
  const session=make(a,s,goal,targets,false)
  session.held=pending?.held??0
  // Keep the pose on screen during target texture decoding.
  session.draw(start)
  try{
   await session.loading
   const cues=plan.cues
   session.draw(start)
   if(audio.ctx?.state==='running'){
    try{await audio.start(cues,start,rate)}catch(err){console.warn('技能音效',err)}
   }
   const times=plan.hits.map(h=>clock(s.id,h)).sort((a,b)=>a-b)
   const {stunt}=plan
   const last=times.at(-1)
   const returned=stunt.mode==='dash'?clock(s.id,7.11):stunt.mode==='steal'?1.75:0
   const recovery=plan.layers.some(l=>l.target)?.85:1.35
   const end=Math.max(returned,last+.22,Math.min(plan.duration,last+recovery))
   await tween(end-start,(f,dt)=>{
    const t=start+f*(end-start)
    session.draw(t)
    session.phase=t<session.release?'蓄力':t<times[0]?'释放':'收势'
    while(session.hits<times.length&&times[session.hits]<=t+.00001){
     if(session.hits===0)apply()
     session.hits++
     feedback(targets.length?targets:[goal],session.hits)
    }
    if(audio.origin!=null&&Math.abs(audio.position()-t)>.35&&audio.ctx?.state==='running'){
     audio.start(cues,t,rate).catch(()=>audio.stop())
    }
   })
   if(!session.hits)throw Error('未触发命中 '+s.id)
  }finally{if(active===session)recover(session,plan)}
 }
 return {aim,point,tick,fire,stop,clear,get state(){
  if(!active)return null
  const {id,elapsed,phase,hits,ready,fx,release}=active
  return {id,elapsed,phase,hits,ready,release,layers:fx.filter(f=>f.anchor.visible).map(f=>f.e.name),voices:audio.voices.size}
 }}
}
