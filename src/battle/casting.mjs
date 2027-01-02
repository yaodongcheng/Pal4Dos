import * as T from 'three'
import {finishImpact} from './impact.mjs'
import {effectLayer} from './fx.mjs'
import {dispose,bytes,geometry,image} from './assets.mjs'
import {clock,travel,arrows} from './stunts.mjs'
import {SkillAudio} from './sound.mjs'

const json=async key=>(await fetch(window.localBattle?.[key]||'./'+key)).json()
const V=T.Vector3

// A small, hand-bound light for the tactical hold. The receiver's original
// EFT stays dormant until release. Point sizes stay in PAL world units.
function focusLight(charge,colour,scale){
 const count=22,geometry=new T.BufferGeometry()
 const positions=new T.BufferAttribute(new Float32Array(3*count),3)
 geometry.setAttribute('position',positions)
 geometry.setAttribute('seed',new T.Float32BufferAttribute(Array.from({length:count},(_,i)=>i),1))
 const uniforms={tint:{value:new T.Color(colour)},strength:{value:0},pixels:{value:0}}
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
  vertexShader:`attribute float seed;uniform float pixels;varying float core;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    core=1.-step(.5,seed);
    gl_PointSize=max(2.,mix(2.+mod(seed,3.),51.,core)*pixels*projectionMatrix[1][1]/max(.01,-p.z));
   }`,
  fragmentShader:`uniform float strength;uniform vec3 tint;varying float core;
   void main(){
    vec2 uv=2.*gl_PointCoord-1.;
    float d=length(uv);
    float light=mix(exp(-4.*d*d),exp(-4.5*d)+.6*exp(-70.*d*d),core);
    vec3 rgb=mix(tint,vec3(1.,.93,.74),.55*exp(-14.*d));
    gl_FragColor=vec4(rgb,strength*light*(1.-smoothstep(.7,1.,d)));
    #include <colorspace_fragment>
   }`
 })
 const points=new T.Points(geometry,material)
 points.frustumCulled=false;points.renderOrder=4;charge.add(points)
 return (t,light)=>{
  uniforms.strength.value=light*(.92+.08*Math.sin(t*5))
  uniforms.pixels.value=scale*innerHeight*devicePixelRatio*.5
  for(let i=1;i<count;i++){
   const phase=(t*.84+i*.618)%1,angle=i*2.4+t*2.8
   const r=(1-phase)*(13+5*Math.sin(i))+.5
   positions.setXYZ(i,r*Math.cos(angle),r*Math.sin(i*1.9+t*2.1),r*Math.sin(angle))
  }
  positions.needsUpdate=true
 }
}

// Source positions are PAL actor units. The stage faces -Z, actors face +Z.
export async function createCasting(scene,spot,extra){
 const [bank,plans]=await Promise.all([json('skill-pack.json'),json('skill-plans.json')])
 if(extra){Object.assign(bank,extra[0]);Object.assign(plans,extra[1])}
 const previous=window.battleAssets
 window.battleAssets=async key=>{
  if(!(key in bank)&&previous)return previous(key)
  if(!(key in bank))throw Error('未打包技能资源 '+key)
  return bank[key]
 }
 const audio=new SkillAudio((file,c)=>c.decodeAudioData(bytes(bank['sounds/'+file+'.js']).buffer))
 audio.enabled=true
 // Cache a normalized copy of the two original WT19 rigs for this scene.
 // No live EFT materials or pose buffers are shared with the held animation.
 const blades={}
 for(const [key,id] of [['block',5520],['sword',5522]]){
  const model=plans[id]?.layers.at(-1)?.e.models[0]
  if(!bank[model])continue
  const body=new T.Group()
  for(const [pos,uv,idx,,path] of bank[model]){
   const mat=new T.MeshBasicMaterial({map:await image(bank[path]),side:T.DoubleSide,transparent:true,depthWrite:false})
   body.add(new T.Mesh(geometry(pos,uv,idx),mat))
  }
  const box=new T.Box3().setFromObject(body)
  body.position.copy(box.getCenter(new V())).negate()
  const blade=new T.Group()
  blade.add(body)
  blade.scale.setScalar(1/box.getSize(new V()).y)
  if(key==='block')blade.rotation.x=Math.PI
  blades[key]=blade
 }
 scene.userData.palBlades=blades
 const cue=async id=>{
  const c=audio.ctx,file=plans[id]?.cues.at(-1)?.file
  if(!audio.enabled||c?.state!=='running'||!file)return
  const source=c.createBufferSource(),gain=c.createGain()
  if(!audio.buffers.has(file))audio.buffers.set(file,audio.decode(file,c))
  source.buffer=await audio.buffers.get(file)
  if(!audio.enabled)return
  gain.gain.value=.54
  source.connect(gain).connect(audio.master)
  source.onended=()=>{source.disconnect();gain.disconnect()}
  source.start(0,0,Math.min(.55,source.buffer.duration))
 }
 scene.userData.palChime=id=>cue(id).catch(e=>console.warn('护剑音效',e))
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
  const targets=fx.filter(f=>f.receiver)
  if(!targets.length||session.elapsed>=plan.duration){
   root.removeFromParent();dispose(root)
   return
  }
  for(const child of root.children)child.visible=targets.some(f=>f.anchor===child)&&child.visible
  tails.add({root,targets,caster:a.unit,id:session.id,time:session.elapsed,end:plan.duration})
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
 const lookup=(a,s)=>plans[a.unit.model+'/'+s.id]??plans[s.id]
 function make(a,s,goal,targets,aim,tactical){
  const plan=lookup(a,s),{stunt,layers,hits}=plan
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
  const focus=stunt.magic?focusLight(charge,colour,a.scale):null
  const launch=arrows[s.id]?.[0]?.[1]??stunt.release
  // The atlas has one fixed receiver. In combat a passing arrow has a
  // separate contact clock at each depth, but only one launch and AP cost.
  const impacts=tactical?.impacts
  // A single X02 target layer already holds the nine authored sword branches.
  // Supply locations in both spaces before any actor moves or camera follows.
  if(s.blades&&impacts?.length===s.blades){
   stage.rain=impacts.map(p=>({local:relative(p),world:spot(p,0),delay:p.delay}))
  }
  const crossing=impacts&&s.shape==='pierce'?impacts.map(p=>{
   const progress=T.MathUtils.clamp(relative(p)[2]/center[2],0,1)
   return launch+(arrows[s.id][0][2]-launch)*progress
  }):null
  const release=clock(s.id,Math.min(launch,stunt.release,...hits))
  const limit=step?.18:Math.max(.12,release-.13)
  const socket=a.clip.marks.find(m=>m.bind&&a.rig.byName.has(m.bind)&&/hand/i.test(m.bind))?.bind
  const atk=a.clip.marks.find(m=>m.tag==='ATK')?.t||stunt.release
  const session={held:0,id:s.id,root,actor:a,elapsed:0,phase:aim?'蓄力':'起手',release,limit,aim,ready:false,fx:[],hits:0,crossing,impacts}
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
    const hand=socket??(a.rig.byName.has('hook_ef_rhand')?'hook_ef_rhand':'hook_ef_lhand')
    charge.position.copy(root.worldToLocal(a.joint(hand)))
    glow.intensity=light*(1.45+.22*Math.sin(session.held*5))
    focus?.(time+session.held,light)
   }
   for(const fx of session.fx)fx.tick(t)
  }
  active=session
  // Do not expose uninitialised particle buffers for even one frame.
  const jobs=layers.filter(l=>!aim||!l.target&&l.start<stunt.release).flatMap(l=>{
   const points=l.target&&impacts&&!stage.rain?impacts:[null]
   return points.map(async (p,i)=>{
    const local=p?relative(p):center
    const placement=p?{...stage,center:local,receivers:[local]}:stage
    const fx=finishImpact(await effectLayer(root,l,actor,placement),l,placement,s,spot(p??goal,0))
    fx.receiver=l.target
    if(p&&crossing){
     const tick=fx.tick
     fx.tick=t=>tick(t+hits[0]-crossing[i])
    }
    return fx
   })
  })
  session.loading=Promise.all(jobs).then(fx=>{
    if(active!==session){dispose(root);return}
    session.ready=true;session.fx=fx;session.draw(session.elapsed);scene.add(root)
   })
  return session
 }
 function aim(a,s,rate=1){
  stop()
  if(s?.source&&a.unit.enemy)s={...s,id:s.source}
  if(!s?.id||a.unit.enemy&&!s.source)return
  const plan=lookup(a,s)
  if(!plan||plan.stunt.boss&&plan.stunt.boss!==a.unit.model)return
  a.play(plan.clip,false,0)
  const session=make(a,s,a.unit,[],true)
  session.loading.then(()=>{
   if(active!==session||audio.ctx?.state!=='running')return
   const cues=plan.cues.filter(c=>c.at<session.limit)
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
 function tick(seconds,speed){
  if(active?.aim&&active.ready){
   const dt=seconds*(speed?.(active.actor.unit)??1)
   active.held+=Math.max(0,active.elapsed+dt-active.limit)
   active.draw(Math.min(active.limit,active.elapsed+dt))
  }
  for(const tail of tails){
   tail.time+=seconds*(speed?.(tail.caster)??1)
   if(tail.time>=tail.end){retire(tail);continue}
   for(const fx of tail.targets)fx.tick(clock(tail.id,tail.time,true))
  }
 }
 async function fire(a,s,goal,targets,tween,rate,feedback,apply,tactical){
  if(s.source)s={...s,id:s.source}
  const plan=lookup(a,s)
  if(!plan)throw Error('缺少技能演出 '+a.unit.model+'/'+s.id)
  if(plan.stunt.boss&&plan.stunt.boss!==a.unit.model)throw Error('错误的首领技能 '+s.id)
  const pending=active?.aim&&active.actor===a&&active.id===s.id?active:null
  const start=pending?.elapsed??0
  const yaw=a.group.rotation.y
  stop()
  a.group.rotation.y=yaw
  a.play(plan.clip,false,0)
  const session=make(a,s,goal,targets,false,tactical)
  session.held=pending?.held??0
  // Keep the pose on screen during target texture decoding.
  session.draw(start)
  try{
   await session.loading
   if(active!==session)return
   const cues=plan.cues
   session.draw(start)
   if(audio.ctx?.state==='running'){
    try{await audio.start(cues,start,rate)}catch(err){console.warn('技能音效',err)}
   }
   if(active!==session)return
   const times=(session.crossing?.length?session.crossing:plan.hits).map(h=>clock(s.id,h)).sort((a,b)=>a-b)
   const {stunt}=plan
   const last=Math.max(times.at(-1),clock(s.id,plan.hits.at(-1)))
   const returned=stunt.mode==='dash'?clock(s.id,7.11):stunt.mode==='steal'?1.75:0
   const recovery=plan.layers.some(l=>l.target)?.85:1.35
   const end=Math.max(returned,last+.22,Math.min(plan.duration,last+recovery))
   let nextHit
   await tween(end-start,(f,dt)=>{
    const t=start+f*(end-start)
    session.draw(t)
    session.phase=t<session.release?'蓄力':t<times[0]?'释放':'收势'
    while(session.hits<times.length&&times[session.hits]<=t+.00001){
     if(session.hits===0)nextHit=apply()
     else if(typeof nextHit==='function')nextHit()
     session.hits++
     if(session.crossing){
      const v=targets[session.hits-1]
      if(v)feedback([v],session.hits)
     }else feedback(targets.length?targets:[goal],session.hits)
    }
    if(audio.origin!=null&&Math.abs(audio.position()-t)>.35&&audio.ctx?.state==='running'){
     audio.start(cues,t,rate).catch(()=>audio.stop())
    }
   })
   if(!session.hits)throw Error('未触发命中 '+s.id)
  }finally{if(active===session)recover(session,plan)}
 }
 return {aim,point,tick,fire,stop,clear,setSound(on){audio.enabled=on;if(!on)audio.stop();else unlock()},drives:a=>active?.actor===a,get state(){
  if(!active)return null
  const {id,elapsed,phase,hits,ready,fx,release}=active
  return {id,elapsed,phase,hits,ready,release,aiming:active.aim,actor:active.actor.unit.id,impacts:active.impacts,
   blades:fx.flatMap(f=>(f.blades??[]).filter(o=>o.visible&&f.anchor.visible).map(o=>{
    const {x,y,z}=o.getWorldPosition(new V())
    return {name:o.name,x,y,z}
   }).concat(f.anchor.visible&&f.shower?f.shower.positions():[])),layers:fx.filter(f=>f.anchor.visible).map(f=>f.e.name),voices:audio.voices.size}
 }}
}
