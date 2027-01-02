import {blocking,sceneShot} from './m19.mjs'
import {createCasting} from './casting.mjs'
import * as T from 'three'
import {orbitCamera} from '@astra/engine/core'
import {createAbilities} from '@astra/engine/abilities'
import {Battle,abilities,skills,colors,cell,point,land,dist} from './battle.mjs'
import {campaign} from './chapter.mjs'
import {summit} from './summit.mjs'
import {incense} from './party.mjs'
import {aura,swordResponse} from './aura.mjs'
import {describe,has,states,linkedSummary,restriction,venom} from './affinities.mjs'
import {library,Actor,wardrobe} from './actors.mjs'
import {$,hud,skillText} from './hud.mjs'
import {windows} from './windows.mjs'
import {routeInk,targetInk} from './targeting.mjs'
import {fieldProps} from './field.mjs'

const V=T.Vector3
import numbers from './rules.json' with {type:'json'}
import {Campaign} from './tactics.mjs'
const game=new Battle({system:new Campaign(numbers,{level:55,trial:true}),chapter:true,growth:'qionghua',explore:!new URLSearchParams(location.search).has('battle')}),scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.08,96)
const fieldGroup=new T.Group()
const floor=game.floor
let story,stage,casting,field,openWindow,movingCask=false
const aim=new V(0,.5,0),ray=new T.Raycaster(),mouse=new T.Vector2()
let renderer,actors,world,lib,ui,selected='move',busy=false,enhanced=true,auto=false
let distance=24,azimuth=.18,elevation=.84,drag,clock=0,pace=1,paused=false
let tickAction=null,focusId=-1,hovered=-1,lastMove=null,toastTimer,holdTip=false
const TAU=Math.PI*2
const rings=[],effects=[],floating=[],ahead=new Set(),shadows=[]
const project=v=>{const s=v.clone().project(camera);return {x:(s.x+1)*innerWidth*.5,y:(1-s.y)*innerHeight*.5,z:s.z}}
const spot=(p,h=0)=>new V(p.x,floor(p.x,p.z)+h,p.z)
const routeGuide=routeInk(project,spot)
let ink,atRisk=false,incoming=null,surfaceHits=null
const color=u=>u.enemy?0xff7453:0x76ffd3
const mesh=(geo,c,opacity=1)=>new T.Mesh(geo,new T.MeshBasicMaterial({color:c,transparent:true,opacity,side:T.DoubleSide,depthWrite:false}))
function ring(r,c,w=.038){
 const m=mesh(new T.RingGeometry(r-w,r,64),c,.94);m.rotation.x=-Math.PI/2;scene.add(m);return m
}
const cursor=ring(.38,0xffecad,.055),radius=ring(1,0xffd781,.018)
const pathline=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffec9c,depthTest:false,transparent:true}))
pathline.renderOrder=5;scene.add(pathline)
// A single feathered band replaces stacked solid rings at the rig origin.
function footing(){
 const m=new T.Mesh(new T.PlaneGeometry(2.5,2.5),new T.ShaderMaterial({
  uniforms:{tint:{value:new T.Color()},strength:{value:1}},
  transparent:true,depthWrite:false,
  vertexShader:'varying vec2 v;void main(){v=(uv-.5)*2.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float strength;
   void main(){
    float d=length(v),w=max(.008,fwidth(d)*.6);
    float rim=1.-smoothstep(.007,.018+w,abs(d-1.));
    float glow=exp(-abs(d-.98)*12.);
    float flare=pow(abs(v.x)/max(.001,d),9.);
    gl_FragColor=vec4(tint+flare*.24,strength*(rim*(.28+flare*.38)+glow*.29));
    #include <colorspace_fragment>
   }`
 }))
 m.rotation.x=-Math.PI/2;scene.add(m);return m
}
function flash(message){
 $('toast').textContent=message;clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>$('toast').textContent='',1500)
}
function floatingText(u,text,type){
 const el=document.createElement('div')
 el.className='float '+type;el.textContent=text;$('pop').append(el)
 const y=actors[u.id].height+.4+floating.filter(p=>p.id===u.id).length*.54
 floating.push({el,id:u.id,pos:actors[u.id].group.position.clone().add(new V(0,y,0)),until:performance.now()+1250})
}
function resize(){
 renderer.setPixelRatio(Math.min(1.55,devicePixelRatio));renderer.setSize(innerWidth,innerHeight,false)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
let shot=null,showTags=false,followAttacks=true,entry=null,framed=null
const center=new V()
let radiusNow=24
function locate(x,z){
 shot=null;focusId=-1;resetAim()
 aim.set(x,floor(x,z)+.65,z);distance=Math.min(distance,17);elevation=Math.max(.78,elevation)
 view()
}
function home(){
 shot=null;resetAim()
 const aspect=innerWidth/innerHeight,portrait=aspect<.9
 focusId=-1;aim.set(portrait?1:0,.6,portrait?-.55:0)
 distance=portrait?Math.min(52,Math.max(30,7+15.5/aspect)):Math.max(23,29/aspect)
 azimuth=portrait?Math.PI/2:.18;elevation=portrait?1:game.stage<0?.55:.83
 if(game.stage<0&&!portrait)aim.z=-1.2
 if(game.site&&!portrait){
  elevation=.88;azimuth=game.site.id===1?(game.stage===-2&&!story?.overhead?-2.98:.68):.29
  distance=Math.max(game.stage===-2?14:game.stage===-1?20:17,19/aspect)
  aim.set(game.stage===-1?1.8:0,.85,game.stage===-1?.53:game.stage===-2?-.65:0)
 }
 view()
}
function focus(u,close=false){
 shot=null;resetAim();focusId=u.id;aim.copy(spot(u,.93))
 if(close){distance=5.5;elevation=.25;azimuth=u.yaw+.19}
 else if(distance>19)distance=16
}
// The opening borrows the live party. Only journal replay and the epilogue
// need a separate cast so they cannot rewind an in-progress battle.
function dialogueStage(){
 const cast=new Map(),copies=new Map()
 const shown=[],saved=[]
 let current,who,lead,badges,arrived,map,shotTime=0
 function plant(point){
  if(game.storyMap!==2){
   const h=game.site?.heightAt(point.x,point.z)
   if(h!=null&&Math.abs(h-point.y)<.15)point.y=h
   return
  }
  const [x,y,z]=[(point.x/.025)+835,(point.y-.56)/.025+312,(point.z/.025)+1070]
  point.y=map.position(x,world.peakFloor(x,z,y),z).y
 }
 function beginWalk(a,from,to,yaw,run){
  const duration=Math.max(.28,from.distanceTo(to)/(run?5.75:2.75))
  a.walk={from,to,yaw,duration,time:0}
  a.group.position.copy(from)
  a.group.rotation.y=Math.atan2(to.x-from.x,to.z-from.z)
  a.play(run?'C03':'C02',true,1.12)
 }
 function advanceWalk(a,dt){
  const w=a.walk
  w.time+=dt
  a.group.position.lerpVectors(w.from,w.to,Math.min(1,w.time/w.duration))
  plant(a.group.position)
  a.shade.position.copy(a.group.position);a.shade.position.y+=.065
  if(w.time>=w.duration){
   a.walk=null;a.group.rotation.y=w.yaw
   if(a.queue.length)next(a);else a.play('C01',true)
  }
 }
 function line(tag,model,player,cue,markers,opening,onReady){
  if(!current){
   shot=null;lastMove=null;resetAim()
   cast.clear();framed=null
   if(!opening){
    for(const a of new Set([...actors,...(game.sceneActors?.values()||[])])){
     saved.push([a,a.group.visible,a.shade?.visible]);a.group.visible=false
     if(a.shade)a.shade.visible=false
    }
   }
   game.storyMap=+cue.camera.id[0]
   map=blocking(game.storyMap)
   for(const key of Object.keys(cue.places)){
    const enemy=!['101','103','105'].includes(key)
    let a=opening&&game.sceneActors.get(key)
    if(!a){
     if(!copies.has(key))copies.set(key,new Actor(lib,{model:key,enemy,id:cast.size,x:0,z:0,yaw:0,floor},scene))
     a=copies.get(key)
    }
    a.stageKey=key;a.shade??=contact()
    cast.set(key,a);shown.push(a)
    if(opening)game.sceneActors.set(key,a)
   }
  }
  if(!current||current.camera.id!==cue.camera.id)shotTime=0
  const previous=current
  who=model;lead=player;current=cue;badges=markers
  game.storyCast=shown;game.storyEffects=cue.effects
  ui.render(selected,true)
  for(const a of shown){
   const key=a.stageKey
   const before=a.group.position.clone()
   a.walk=null
   const [x,z,yaw,visible,y]=cue.places[key]
   a.group.visible=visible
   a.group.position.copy(map.position(x,y,z))
   if(key!=='237')plant(a.group.position)
   a.group.rotation.y=yaw*Math.PI/180+map.angle
   a.shade.position.copy(a.group.position);a.shade.position.y+=.065
   a.shade.visible=visible&&key!=='237'
   a.queue=cue.actions.filter(([id])=>key===id)
   const advance=visible&&previous?.places[key]?.[3]&&cue.sequence===previous.sequence+1
   const changed=game.storyMap===2&&key!=='237'&&before.distanceTo(a.group.position)>.12
   // Xuliang has already fallen. Keep his last authored pose through the patrol encounter.
   if(tag==='after'&&key==='485Z'&&!a.queue.length){
    if(a.clip.name!=='J02'){a.play('J02');a.advance(a.clip.duration)}
    for(const w of a.rig.weapons)w.visible=false
    continue
   }
   const walking=advance&&(cue.walk?.[key]||changed)
   const held=cue.holds[key]
   // Preserve an ongoing gesture across lines. Seeking into its middle must
   // restore the held pose without replaying the lead-in.
   if(!walking&&!a.queue.length&&held&&a.clip.name===held&&a.holdAt!=null)continue
   const release=advance&&a.holdAt!=null&&a.elapsed>=a.holdAt
   a.holdAt=null;a.releasing=false
   if(walking){
    beginWalk(a,before,a.group.position.clone(),a.group.rotation.y,cue.runs.includes(key))
   }else if(a.queue.length)next(a)
   else if(held){
    a.queue.push([key,held,true]);next(a)
    if(a.holdAt!=null)a.advance(a.holdAt)
   }else if(release)a.releasing=true
   else if(a.clip.name!=='C01'||!a.loop)a.play('C01',true)
   for(const w of a.rig.weapons)w.visible=false
  }
  arrived=shown.some(a=>a.walk)?onReady:null
  if(!arrived)onReady()
 }
 function next(a){
  const [key,clip,hold]=a.queue.shift()
  a.play(clip,false)
  if(hold&&!a.queue.length&&current.holds[key]===clip){
   const mark=a.clip.marks.find(m=>m.tag.toLowerCase()==='hold')
   if(mark)a.holdAt=Math.min(mark.t,a.clip.duration)
  }
 }
 function tick(dt){
  shotTime+=dt
  for(const a of shown){
   if(a.walk)advanceWalk(a,dt)
   if(a.freeze&&a.queue.length)next(a)
   // Clamp before sampling so a slow frame cannot overshoot the marked pose.
   if(a.holdAt==null)a.advance(dt)
   else if(a.elapsed<a.holdAt)a.advance(Math.min(dt,a.holdAt-a.elapsed))
   if(a.releasing&&a.freeze){a.releasing=false;a.play('C01',true)}
   for(const w of a.rig.weapons)w.visible=false
  }
  if(arrived&&!shown.some(a=>a.walk)){
   const resume=arrived;arrived=null;resume()
  }
 }
 function marks(){
  badges.forEach((b,i)=>{
   const a=cast.get(i?lead:who)
   b.hidden=!story.overhead||!a?.group.visible||(i&&lead===who)
   if(b.hidden)return
   const p=project(a.group.position.clone().add(new V(0,a.height+.12,0)))
   b.style.left=p.x+'px';b.style.top=p.y+'px'
  })
 }
 function end(final){
  for(const a of shown){
   a.holdAt=null;a.releasing=false;a.walk=null
   if(!final)a.group.visible=a.shade.visible=false
  }
  for(const [a,visible,shade] of saved){a.group.visible=visible;if(a.shade)a.shade.visible=shade}
  if(final){if(!framed)view();deploy(final,cast,map)}
  saved.length=shown.length=0;current=arrived=null;delete game.storyEffects;delete game.storyMap;delete game.storyCast
  ui.render(selected,busy||auto)
  view()
 }
 function framing(){
  if(!story.overhead)return sceneShot(current,shotTime,camera.aspect,center)
  const peak=game.storyMap===2
  center.set(peak?-1:0,1.27,peak?0:-.6)
  return [peak?.29:.68,.81,Math.max(peak?24:16,(peak?20:14)/camera.aspect)]
 }
 return {line,end,tick,marks,framing,get elapsed(){return shotTime},inventory:()=>openWindow('i'),get positions(){return Object.fromEntries(shown.filter(a=>a.group.visible).map(a=>[a.stageKey,a.group.position.toArray()]))},get motions(){return shown.filter(a=>a.group.visible).map(a=>[a.stageKey,a.clip.name,a.elapsed])}}
}
function view(){
 if(focusId>=0)aim.copy(actors[focusId].group.position).y+=.93
 center.copy(aim);radiusNow=distance
 const cinematic=game.storyCast&&story?.speaker&&!story.overhead
 let fov=cinematic?52:38,offset=0
 let pitch=elevation,yaw=azimuth
 if(game.storyCast&&story?.speaker){
  ;[yaw,pitch,radiusNow]=stage.framing()
  offset=$('sceneTalk').firstElementChild.offsetHeight*(cinematic?.27:.46)
  framed={center:center.clone(),yaw,pitch,radius:radiusNow,offset,fov}
 }else if(entry){
  const a=entry.from,t=T.MathUtils.smootherstep(entry.time,0,entry.duration)
  const delta=T.MathUtils.euclideanModulo(yaw-a.yaw+Math.PI,TAU)-Math.PI
  center.lerp(a.center,1-t);yaw=a.yaw+delta*t
  pitch=T.MathUtils.lerp(a.pitch,pitch,t);radiusNow=T.MathUtils.lerp(a.radius,radiusNow,t)
  fov=T.MathUtils.lerp(a.fov,fov,t);offset=a.offset*(1-t)
 }
 if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
 if(offset)camera.setViewOffset(innerWidth,innerHeight,0,offset,innerWidth,innerHeight)
 else if(camera.view?.enabled)camera.clearViewOffset()
 if(shot){
  center.lerp(shot.mid,shot.mix)
  radiusNow=T.MathUtils.lerp(distance,shot.distance,shot.mix)
  pitch=T.MathUtils.lerp(elevation,.78,shot.mix)
 }
 // Astra uses Z-up and the south axis here is reversed.
 const {position:[x,north,y]}=orbitCamera({center:[center.x,-center.z,center.y],yaw:yaw-Math.PI/2,
  pitch,radius:radiusNow,aspect:camera.aspect,focal:camera.getFocalLength(),near:camera.near,far:camera.far})
 camera.position.set(x,y,-north);camera.lookAt(center);camera.updateMatrixWorld()
 if(game.site?.id===1){
  const cut=game.storyCast&&!story.overhead?0:entry&&entry.from.fov===52?T.MathUtils.smoothstep(entry.time,0,.38):1
  game.site.portalDepth.value=(radiusNow-1.3)*cut
 }
}
function resetAim(){
 if(!incoming)field?.show(null)
 field?.glow(false);$('fieldNote').hidden=true
 cursor.visible=radius.visible=pathline.visible=false;hovered=-1
 ahead.clear();atRisk=false;routeGuide.hide()
 if(!holdTip)$('tip').innerHTML=''
 ui?.target(null);ui?.cost(0)
}
function renderUI(){
 ui.render(selected,busy||auto)
 resetAim()
}
function select(k){
 if(!k||busy||game.forced||game.actor.enemy||game.result||auto)return
 movingCask=false;$('sceneMenu').hidden=true
 const selectedSkill=game.system.skill(game.actor,skills[k])
 if(selectedSkill.blocked)return flash('本场不可撤离')
 if(game.actor.cooldowns[k])return flash('技能冷却中')
 if(game.actor.used.has(k))return flash('本回合已使用')
 const denied=restriction(game.actor,skills[k])
 if(denied)return flash(denied)
 const missing=incense(game.actor,skills[k])?.missing
 if(missing)return flash('缺少香料 · '+missing)
 if(skills[k].effect==='sword'&&!game.actor.status.sword)return flash('需先施放五灵归宗')
 if(selectedSkill.ap>game.actor.ap)return flash('行动点不足')
 if(skills[k].type==='self'&&!skills[k].id)return perform({key:k,p:game.actor,target:game.actor})
 selected=k;holdTip=false;casting.aim(actors[game.actor.id],skills[k],pace);renderUI()
 $('tip').innerHTML=k==='move'?'':skillText(k,selectedSkill)
}
function inspect(u){
 if(skills[selected].type==='heal'&&!busy&&!auto&&!game.actor.enemy&&!u.enemy)return perform({key:selected,p:u,target:u})
 if(game.explore&&!u.enemy){
  if(!busy&&game.lead(u)){
   select('move')
   const pt=project(spot(u))
   if(pt.x<100||pt.x>innerWidth-110||pt.y<90||pt.y>innerHeight-140)focus(u)
  }
  return
 }
 focus(u,true)
}
function pick(x,y,ground=false){
 mouse.set(2*x/innerWidth-1,1-2*y/innerHeight)
 ray.setFromCamera(mouse,camera)
 if(!ground&&game.cask&&selected==='move'&&ray.intersectObject(field.cask,true).length)return {cask:true,p:game.cask}
 let target=null,best=Infinity
 if(!ground)for(const u of game.living){
  const a=actors[u.id],p=project(a.group.position),q=project(a.group.position.clone().add(new V(0,a.height,0)))
  const h=Math.max(18,Math.abs(p.y-q.y))
  const j=Math.max(0,Math.min(1,(p.y-y)/h))
  const metric=Math.hypot(x-p.x-(q.x-p.x)*j,y-p.y-(q.y-p.y)*j)
  if(metric<Math.max(14,Math.min(72,h*.35))&&metric<best&&p.z<1){best=metric;target=u}
 }
 if(target)return {p:target,target}
 const hit=ray.intersectObject(game.site?.ground||world.ground,false)[0]
 if(!hit)return null
 let v=hit.point
 const i=cell(v.x,v.z)
 if(i<0)return null
 const p=point(i)
 target=ground?null:game.occupant(p)
 if(target&&dist(target,p)<.4)return {p:target,target}
 return {p,target:null}
}
function preview(x,y,click=false){
 if(busy||paused||game.result||game.actor.enemy||game.forced||auto||!$('sceneMenu').hidden)return
 holdTip=false;resetAim()
 const item=pick(x,y,movingCask);if(!item)return
 let {target,p}=item
 if(skills[selected].type==='self'||game.system.skill(game.actor,skills[selected]).centered){target=game.actor;p=target}
 if(movingCask){
  const plan=game.caskPlan(p)
  if(click)return plan.error?flash(plan.error):lift(p)
  field.glow(true)
  cursor.visible=true;cursor.position.copy(spot(p,.14));cursor.material.color.set(plan.error?0xff4730:0xa5ffdb)
  pathline.geometry.dispose()
  pathline.geometry=new T.BufferGeometry().setFromPoints(arc(game.cask,p).getPoints(30))
  pathline.visible=true;pathline.material.color.copy(cursor.material.color)
  ui.cost(plan.cost);return note(x,y,plan.error||'念力搬运 · '+(plan.cost?'1 AP':'放下剑匣'))
 }
 if(item.cask){
  field.glow(true)
  if(click)return openCask()
  return note(x,y,'琼华剑匣　·　'+(game.loot.bag.length?'查看':'已空')+'<br>右键操作　拖动搬运')
 }
 const key=selected==='move'&&target?.enemy?'hit':selected
 if(click&&selected==='move'&&target&&!target.enemy){inspect(target);return}
 casting.point(p)
 const plan=game.plan(key,p,target,true)
 ui.cost(plan.error?0:plan.cost??skills[key].ap)
 if(click){
  if(plan.error)return flash(plan.error)
  return perform({key,p,target})
 }
 if(target)hovered=target.id
 cursor.visible=!target;cursor.position.copy(spot(p,.1));cursor.material.color.set(plan.error?0xff785b:0xffefaa)
 const s=game.system.skill(game.actor,skills[key])
 const changes=field.preview(s,plan)
 if(!((s.radius||s.shape)&&plan.region)&&!changes.length&&game.explore&&(target?.enemy||plan.path&&p.x>-3||showTags))field.show(field.warning,true)
 if(s.radius){radius.visible=true;radius.scale.setScalar(s.radius);radius.position.copy(spot(p,.15))}
 if(plan.path)routeGuide.draw(game.trace(plan.path),plan,game.actor.ap,plan.aim??p)
 else if(key!=='move'&&target!==game.actor){
  const verts=[spot(game.actor,.14),spot(plan.aim??p,.14)]
  pathline.geometry.dispose();pathline.geometry=new T.BufferGeometry().setFromPoints(verts)
  pathline.visible=true;pathline.material.color.set(plan.error?0xf78267:0xffdf8f)
 }
 atRisk=!!plan.damage&&s.type!=='heal'
 for(const a of plan.targets??[])ahead.add(a.id)
 if(target){
  const n=plan.targets?.includes(target)?(plan.hits[target.id]??plan.damage):0,blocked=Math.min(n,s.type==='phy'?target.armor:s.type==='mag'?target.ward:0)
  const hp=s.type==='heal'?Math.min(target.max,target.hp+n):Math.max(0,target.hp-n+blocked+(plan.defenses?.[target.id]?.absorb??0))
  const armor=target.armor-(s.type==='phy'?blocked:0),ward=target.ward-(s.type==='mag'?blocked:0)
  ui.target(target,dist(game.actor,p).toFixed(1)+' 米 · '+(target.enemy?'敌方':'我方')+(plan.back?' · 背刺':plan.high?' · 高地':''),{hp,armor,ward,resolve:target.resolve-(plan.cuts?.[target.id]??0)})
 }
 const alarm=game.explore&&plan.path&&game.alarm(plan.path.at(-1))
 if(alarm)cursor.position.copy(spot(plan.path.at(-1),.11))
 const extra=(plan.back?' · 背刺':'')+(plan.high?' · 高地':'')+(plan.threats?.length?' · 借机攻击 ×'+plan.threats.length:'')
 const names=(plan.targets||[]).filter(v=>v!==target)
 const friendly=names.filter(v=>!v.enemy&&plan.damage&&s.type!=='heal')
 const warnings=[alarm?'进入警戒区 · 将在边界交战':'',plan.contactLoss?'移动途中 · 损失 '+plan.contactLoss+' 精':'',friendly.length?'会波及 '+friendly.map(v=>v.name).join('、'):'']
 if(plan.approach)warnings.push('移动 '+plan.moveCost+' AP　＋　'+(key==='hit'?'普攻':s.title)+' '+(plan.cost-plan.moveCost)+' AP')
 if(key==='move'&&plan.cost>game.actor.ap)warnings.push('需要 '+plan.cost+' AP　·　还差 '+(plan.cost-game.actor.ap)+' AP')
 if(plan.qi)warnings.push('气 '+game.actor.qi+' → '+(game.actor.qi-plan.qi))
 for(const v of plan.targets??[]){
  const amount=plan.hits[v.id],cut=plan.cuts[v.id]
  if(amount||cut)warnings.push(v.name+'　'+(amount?(s.type==='heal'?'恢复 ':'伤害 ')+amount:'')+(cut?'　定力 '+v.resolve+' → '+(v.resolve-cut)+(cut===v.resolve?' · 破定':''):''))
 }
 if(game.system.narrow(game.actor,s.id))warnings.push('Shift · 切换范围')
 if(plan.mp)warnings.push('神 '+game.actor.mp+' → '+(game.actor.mp-plan.mp))
 if(key==='hit'&&venom(game.actor)===9)warnings.push('雷毒 · 普攻反噬')
 for(const [id,rows] of Object.entries(plan.linked??{})){
  const note=linkedSummary(rows)
  if(note)warnings.push(game.units[id].name+' · '+note)
 }
 for(const v of plan.targets??[])if(s.type==='heal'&&s.power&&venom(v)===7&&plan.hits[v.id]===0)warnings.push(v.name+' · 水毒禁疗')
 if(plan.execute!=null)warnings.push('魂梦魅曲 · 处决')
 if(plan.block)warnings.push('四方肃敛 · 格挡 '+plan.block)
 if(plan.counter)warnings.push('五灵归宗 · 御剑反制 '+plan.counter)
 if(s.shape&&!plan.error)warnings.unshift(plan.targets.length?'命中 '+plan.targets.length+' 人 · '+plan.targets.map(v=>v.name).join('、'):'没有命中目标')
 for(const [id,d] of Object.entries(plan.defenses??{})){
  if(d.guard)warnings.push(game.units[id].name+' · '+({wall:'壁 · 免疫物理',spellGuard:'界 · 免疫法术',absorb:'宁 · 恢复 '+d.absorb+' 精'})[d.guard])
  else if(d.resisted)warnings.push(game.units[id].name+(d.resisted>0?' · 减伤 ':' · 增伤 ')+Math.abs(d.resisted))
  if(d.mirror)warnings.push('刃风壁 · 反弹 '+d.mirror)
  if(d.block)warnings.push(game.units[id].name+' · 格挡 '+d.block)
  if(d.counter)warnings.push(game.units[id].name+' · 御剑反制 '+d.counter+' 物理伤害')
 }
 for(const [id,bonus] of Object.entries(plan.hunting??{}))warnings.push('猎兽 · 对'+game.units[id].name+' +'+bonus)
 for(const [id,reason] of Object.entries(plan.sleep??{}))warnings.push(game.units[id].name+' · '+(reason||(game.units[id].boss?'首领抵抗睡眠 · 失衡，行动点 −2':'入眠')))
 const k=game.kind(p)
 for(const c of plan.contacts??[]){
  const notes=c.control?c.changes.filter(k=>!/^续?(冻结|寒冷|定身|麻痹)$/.test(k)).concat(c.control):c.changes
  if(notes.length)warnings.push(game.units[c.id].name+' · '+notes.join('、'))
 }
 if(target)warnings.push(...describe(target,game.units))
 const explain=['','水面 · 遇雷传导，遇寒结冰','油脂 · 遇火连片燃烧','燃烧 · 每轮首次接触损失 4% 精，遇水生雾','冰面 · 移动减速','带电水面 · 每轮首次接触损失 4% 精','岩障 · 阻隔移动和视线','蒸汽 · 阻隔视线','毒液 · 遇火燃烧，接触中毒','碎石 · 移动减速'][k]
 const surfaceResult=[...new Set(changes.map(c=>land[c.to]))].join('、')
 if(surfaceResult)warnings.push('落点地表 · '+surfaceResult)
 const detail=warnings.filter(Boolean).join('<br>')||(!target&&explain)
 if(detail)note(x,y,detail)
 $('tip').innerHTML=key==='move'?'<b>'+s.title+'　'+(game.explore?'探路':(plan.cost??s.ap)+' AP')+'</b>'+land[k]+' · '+dist(game.actor,p).toFixed(1)+' 米'+extra+(plan.error?'　'+plan.error:''):''
 if(key!=='move'&&plan.error)note(x,y,plan.error+(detail?'<br>'+detail:''))
}
function positionBox(el,x,y){
 el.hidden=false
 el.style.left=Math.max(4,Math.min(innerWidth-el.offsetWidth-6,x))+'px'
 el.style.top=Math.max(4,Math.min(innerHeight-el.offsetHeight-6,y))+'px'
}
function note(x,y,html){
 const el=$('fieldNote');el.innerHTML=html
 // Prefer the free side of the cursor. The two rows of disciples often sit directly below it.
 el.hidden=false
 const w=el.offsetWidth,h=el.offsetHeight
 let best=Infinity,place
 const gap=Math.min(100,Math.max(66,innerWidth*.068))
 const people=game.living.map(u=>{
  const a=actors[u.id],feet=project(a.group.position),head=project(a.group.position.clone().add(new V(0,a.height+.48,0)))
  return {x:feet.x,y:feet.y,top:head.y-36,r:Math.max(55,(feet.y-head.y)*.55)}
 })
 for(const [left,top] of [[x+gap,y-h-12],[x+gap,y+16],[x-w-gap,y-h-12],[x-w-gap,y+16],[x-w/2,y+98],[x-w/2,y-h-138]]){
  const l=T.MathUtils.clamp(left,4,innerWidth-w-6),t=T.MathUtils.clamp(top,6,innerHeight-h-10)
  let score=Math.abs(l-left)+Math.abs(t-top)+(t+h>innerHeight-130?130:0)
  if(l<x+18&&l+w>x-18&&t<y+18&&t+h>y-18)score+=600
  if(l+w>innerWidth-212&&t<190)score+=100
  if(l<innerWidth/2+156&&l+w>innerWidth/2-156&&t<innerHeight*.11+120)score+=150
  for(const q of people)if(q.x>=l-q.r&&q.x<=l+w+q.r&&q.y>=t&&q.top<=t+h)score+=200
  if(score<best){place=[l,t];best=score}
 }
 positionBox(el,...place)
}
function menu(x,y,actions){
 resetAim();lastMove=null
 const el=$('sceneMenu');el.replaceChildren()
 for(const [label,fn] of actions){
  const b=document.createElement('button');b.textContent=label
  b.onclick=()=>{el.hidden=true;if(!busy&&!paused&&!auto&&!game.result)fn()}
  el.append(b)
 }
 positionBox(el,x,y)
}
function context(x,y){
 if(busy||paused||auto||game.actor.enemy||game.result)return
 if(selected!=='move'||movingCask)return select('move')
 const item=pick(x,y),u=item?.target
 if(item?.cask)return menu(x,y,[['打开剑匣',openCask],['念力搬运',()=>{movingCask=true;field.glow(true);flash('选择落点 · 右键取消')}],['取消',()=>{}]])
 if(!u)return select('move')
 const options=[['查看 · '+u.name,()=>examine(u)],['镜头跟随',()=>focus(u)]]
 if(!u.enemy&&game.explore&&game.stage!==-2)options.unshift(['设为主控',()=>inspect(u)],[
  game.detached.has(u.id)?'归队':'单独行动',()=>{
   if(game.detached.has(u.id))game.detached.delete(u.id)
   else game.detached.add(u.id)
   inspect(u)
  }])
 menu(x,y,options)
}
function examine(u){
 if(!u.enemy)return openWindow('i',u)
 paused=true
 $('book').innerHTML='<h2>'+u.name+'</h2><p>'+(u.enemy?'敌方':'我方')+'　·　'+u.title+'</p><p>生命　'+u.hp+' / '+u.max+'<br>定力　'+u.resolve+' / '+u.resolveMax+'<br>削定至零后，符合条件的招式可施加强控。'+(u.boss?'首领将定、眠和冻结转为失衡，少 2 AP。':'')+'<br>整轮未被削定回 10。破定未受控，行动结束恢复一半。<br>武 '+u.values.wu+'　防 '+u.values.defense+'　速 '+u.values.speed+'　运 '+u.values.luck+'　灵 '+u.values.ling+'<br>水火雷风土　'+['water','fire','thunder','wind','earth'].map(k=>u.values[k]).join('　')+(u.revealed?'<br>剩余消耗品 '+u.stock:'')+'</p><p>'+(land[game.kind(u)]||'玉台')+'　·　'+[...describe(u,game.units),has(u,'frozen')||u.stun||u.status.sleep?'受控':u.react?'可借机攻击':'借机攻击已用'].join('<br>')+'</p>'
 $('panel').showModal()
}
function openCask(){
 if(dist(game.actor,game.cask)>2.5||!game.clear(game.actor,game.cask))return flash('需要靠近剑匣，或用念力移至身边')
 resetAim();openWindow('x')
}
function arc(a,b){
 const from=spot(a),to=spot(b)
 return new T.QuadraticBezierCurve3(from,from.clone().lerp(to,.5).add(new V(0,2,0)),to)
}
async function lift(p){
 const plan=game.caskPlan(p)
 if(plan.error)return flash(plan.error)
 const path=arc(game.cask,p)
 busy=true;movingCask=false;renderUI()
 game.actor.ap-=plan.cost
 await tween(.52,t=>{field.cask.position.copy(path.getPoint(T.MathUtils.smoothstep(t,0,1)))})
 Object.assign(game.cask,p)
 game.say(game.actor.name+' · 念力搬运')
 busy=false;renderUI()
 if(!game.actor.ap)endTurn()
}
function engage(opener=null){
 game.engage(opener)
 const el=$('encounter');el.textContent=game.chapter.name+'　·　'+game.objective;el.hidden=false
 setTimeout(()=>el.hidden=true,1400)
 renderUI()
}
function tween(seconds,step){
 return new Promise(resolve=>{let t=0;tickAction=dt=>{
  t=Math.min(seconds,t+dt);step(t/seconds,dt)
  if(t>=seconds){tickAction=null;resolve()}
 }})
}
const wait=seconds=>tween(seconds,()=>{})
function spark(position,c,scale=1){
 const count=22,xyz=[],velocity=[]
 for(let j=0;j<count;j++){
  const a=Math.random()*TAU,r=Math.random()*scale*2
  xyz.push(0,0,0);velocity.push(Math.sin(a)*r,Math.random()*3+.3,Math.cos(a)*r)
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 const cloud=new T.Points(geo,new T.PointsMaterial({color:c,size:.115,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 cloud.position.copy(position);cloud.frustumCulled=false;scene.add(cloud)
 effects.push({object:cloud,time:0,move:t=>{
  const a=geo.attributes.position
  for(let j=0;j<xyz.length;j++)a.array[j]=velocity[j]*t-(j%3===1?3.5*t*t:0)
  a.needsUpdate=true;cloud.material.opacity=1-t
 }})
}
function burst(pos,c,size){
 spark(pos,c,size)
 const obj=ring(1,c,.09);obj.position.copy(pos);obj.position.y+=.1
 effects.push({object:obj,time:0,move:t=>{obj.scale.setScalar(.15+size*Math.sqrt(t));obj.material.opacity=1-t}})
}
function streak(from,to,c,zigzag=false){
 const pts=[]
 for(let i=0;i<=14;i++){
  const p=from.clone().lerp(to,i/14)
  if(zigzag&&i>0&&i<14)p.add(new V(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(.58))
  pts.push(p)
 }
 const obj=mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),42,zigzag?.038:.023,5,false),c)
 obj.material.blending=T.AdditiveBlending
 scene.add(obj);effects.push({object:obj,time:0,move:t=>obj.material.opacity=Math.max(0,1-t*2.4)})
}
function contact(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96
 const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(48,48,1,48,48,48)
 g.addColorStop(0,'#142038bb');g.addColorStop(.5,'#17213756');g.addColorStop(1,'#17243900')
 ctx.fillStyle=g;ctx.fillRect(0,0,96,96)
 const tex=new T.CanvasTexture(canvas)
 const obj=new T.Mesh(new T.PlaneGeometry(1.14,.91),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}))
 obj.rotation.x=-Math.PI/2;scene.add(obj);return obj
}
function showEvents(events=game.events){
 swordResponse(actors,events)
 for(const e of events){
  const a=actors[e.id]
  if(e.revive){a.death=null;a.group.visible=true;a.group.rotation.x=0;a.play('Z01',true)}
  a.hurtUntil=clock+1.45
  floatingText(a.unit,e.msg,e.type)
  if(e.dead){a.play(a.main.asset.tracks.has('Z12')?'Z12':'Z04',false,1.65);a.death=0}
  else if(e.type!=='heal'&&e.type!=='element'&&!has(a.unit,'frozen')&&a.unit!==game.actor){a.recoil=.38;a.play('Z04',false,2.4)}
 }
}
async function move(tracks){
 const events=game.events.slice()
 let duration=0
 for(const r of tracks){
  r.actor=actors[r.u.id];r.time=[0];r.step=0
  const short=r.path.length<=4
  r.actor.play(short?'C02':'C03',true,1.24)
  for(let j=1;j<r.path.length;j++)r.time.push(r.time.at(-1)+dist(r.trace[j-1],r.trace[j])/(short?2.9:5))
  duration=Math.max(duration,r.time.at(-1))
 }
 await tween(Math.max(.01,duration),f=>{
  const t=f*duration
  for(const r of tracks){
   if(r.done)continue
   const {actor:a,time,trace:path,u}=r
   while(r.step+1<time.length&&time[r.step+1]<=t)r.step++
   const j=r.step,q=path[j],v=path[j+1]
   if(v){
    const h=(t-time[j])/(time[j+1]-time[j])
    a.place({x:q.x+(v.x-q.x)*h,z:q.z+(v.z-q.z)*h},Math.atan2(v.x-q.x,v.z-q.z))
   }else{
    if(j)u.yaw=Math.atan2(q.x-path[j-1].x,q.z-path[j-1].z)
    Object.assign(u,q);a.place(u);r.done=true
    if(u.hp)a.play('Z01',true)
   }
   if(r===tracks[0])while(events.length&&events[0].step<=j){
    const event=events.shift()
    if(event.states)actors[event.id].transit=event.states
    spark(spot(path[event.step],.25),0xff9837,.54);showEvents([event])
   }
  }
 })
}
async function attack(a,key,goal,targets,hit,check){
 const u=a.unit,s=game.system.skill(u,skills[key]),ranged=s.range>=5
 const clip=s.clip||(key==='guard'?'Z05':ranged?(a.main.asset.tracks.has('Z07')?'Z07':'X01'):'Z03')
 const c=s.fx?colors[s.fx]:0xffd17e
 if(dist(u,goal)>.01)a.group.rotation.y=Math.atan2(goal.x-u.x,goal.z-u.z)
 const end=spot(goal,key==='guard'?1:.75)
 if(followAttacks&&pace===1&&distance>10&&camera.aspect>=.95&&key!=='guard'){
  const mid=spot(u,1).lerp(end,.5)
  // Keep the two ends of the attack inside the tactical frame, including portrait UI margins.
  const range=dist(u,goal)
  const width=Math.abs((goal.x-u.x)*Math.cos(azimuth)-(goal.z-u.z)*Math.sin(azimuth))
  const depth=Math.sqrt(Math.max(0,range*range-width*width))
  shot={mid,distance:Math.max(12,6+width*2.18/camera.aspect,6+depth*2.15),mix:0}
 }
 if(s.source||s.id&&!u.enemy){
  if(s.source){
   game.castingTitle=s.title;$('turn').textContent=s.title
   if(!incoming&&s.boss&&!s.ally)field.preview(s,check)
  }
  const run=(seconds,step)=>tween(seconds,(f,dt)=>{
   if(shot)shot.mix=T.MathUtils.smoothstep(f,0,.16)*(1-T.MathUtils.smoothstep(f,.78,1))
   step(f,dt)
  })
  try{
   await casting.fire(a,s,goal,targets,run,pace,(places,index)=>{
    for(const v of places){
     field.flash(spot(v,.9),c,index===1?6:3)
     if(index>1&&!s.beats&&s.shape!=='pierce'&&v.hp&&v!==u&&s.type!=='heal'){
      const victim=actors[v.id]
      victim.play('Z04');victim.recoil=.23
     }
    }
   },()=>{
    if(s.source)field.show()
    return hit()
   },check)
  }finally{shot=null;delete game.castingTitle;if(s.source)field.show()}
  return
 }
 casting.stop()
 let done=false,launched=false
 const projectile=mesh(new T.SphereGeometry(.118,8,6),c)
 scene.add(projectile);projectile.visible=false
 const deliver=createAbilities({emit:event=>{
  if(event.type==='flight')projectile.position.fromArray(event.position)
  if(event.type==='hit'&&!done){
   done=true;projectile.visible=false
   if(key==='bolt'||s.effect==='bolt')for(const v of game.plan(key,goal).targets||[]){
    const q=spot(v,1)
    streak(q.clone().add(new V(.58,4.8,0)),q,0xc7aaff,true);spark(q,0xb788ff)
   }
   field.flash(spot(goal,1),c,10)
   burst(spot(goal,.14),c,s.radius||.9);hit()
  }
 }})
 const duration=a.play(clip,false,1,m=>{
  if(/^ef\d/.test(m.tag)){spark(a.joint(m.bind),c,.6);field.flash(a.joint(m.bind),c,3)}
 })
 const speed=duration/Math.min(1.7,Math.max(.64,duration*.75))
 a.speed=speed
 const mark=a.clip.marks.find(m=>m.tag.toUpperCase()==='ATK')??a.clip.marks.find(m=>m.tag==='wphide')
 const release=Math.min(.78,(mark?.t??duration*.43)/duration)
 const period=duration/speed
 await tween(period,(t,dt)=>{
  if(shot)shot.mix=T.MathUtils.smoothstep(t,0,.38)*(1-T.MathUtils.smoothstep(t,.68,1))
  if(t>=release&&!launched){
   const from=a.joint(a.rig.asset.key.startsWith('101T')?'hook_ef_lhand':'hook_ef_rhand')
   if(ranged)streak(from,end,c,key==='bolt')
   projectile.position.copy(from);projectile.visible=ranged
   deliver.cast(u.id,{speed:ranged?34:0},[{origin:from.toArray(),position:end.toArray()}]);launched=true
  }
  if(launched)deliver.step(Math.min(1,dt))
 })
 shot=null
 if(deliver.size)await tween(.6,(_,dt)=>deliver.step(Math.min(1,dt)))
 if(!done)throw Error('技能未结算 '+key)
 projectile.removeFromParent();projectile.geometry.dispose();projectile.material.dispose()
}
// The enemy has committed to this order. Keep the warning through camera
// movement, but remove it before the first impact, even on a multi-hit art.
function warnParty(u,key,plan){
 if(!u.enemy)return
 const skill=game.system.skill(u,skills[key])
 if(skill.type==='heal'||skill.ally)return
 const victims=new Set((plan.targets??[]).filter(v=>!v.enemy).map(v=>v.id))
 if(!victims.size)return
 incoming=victims
 field.preview(skill,plan,true)
 $('turn').textContent=key==='hit'?'普攻':skill.title
 for(const node of document.querySelectorAll('#party .hero,#order .portrait')){
  if(victims.has(+node.dataset.id))node.classList.add('threatened')
 }
}
function clearWarning(){
 if(!incoming)return
 incoming=null;field.show()
 for(const node of document.querySelectorAll('.threatened'))node.classList.remove('threatened')
}
async function perform({key,p,target},automated=false){
 if(busy||game.result||(!automated&&(game.actor.enemy||game.forced||auto)))return
 const u=game.actor,a=actors[u.id],check=game.plan(key,p,target,!automated)
 if(check.approach){
  casting.stop()
  await perform({key:'move',p:check.approach},automated)
  if(game.actor!==u||!u.hp||game.result||dist(u,check.approach)>.05)return
  return perform({key,p,target},automated)
 }
 if(check.error){flash(check.error);return}
 const exploring=game.explore
 if(exploring&&key!=='move'){
  engage(u)
  if(game.actor!==u){casting.stop();selected='move';renderUI();schedule();return}
 }
 busy=true;holdTip=false;renderUI()
 const homePos=actors.map(a=>a.group.position.clone())
 if(key==='move'){
  const tracks=exploring?game.formation(check.path):[{u,path:check.path}]
  for(const r of tracks)r.trace=game.trace(r.path,r.u)
  const plan=game.apply(key,p,target)
  tracks[0].path=plan.path
  if(plan.path.length!==tracks[0].trace.length)tracks[0].trace=plan.path
  a.transit=plan.departure
  try{await move(tracks)}finally{for(const actor of actors)delete actor.transit}
  if(exploring&&!game.explore)engage()
 }else{
  const goal=check.aim??check.p
  warnParty(u,key,check)
  const impact=()=>{
   clearWarning()
   const plan=game.apply(key,p,target,{stagger:true})
   if(plan.error)throw Error(plan.error)
   if(plan.changes?.length)surfaceHits=plan.impacts?.length?plan.impacts:[plan.aim??plan.p]
   ui.render(selected,true);showEvents()
   if(plan.back||plan.high)flash(plan.back?'背刺 · 会心':'高地 · 增伤')
   if(plan.nextHit)return ()=>{if(plan.nextHit()){ui.render(selected,true);showEvents()}}
  }
  try{await attack(a,key,goal,check.targets||[],impact,check)}
  finally{clearWarning()}
  const moved=actors.filter(b=>!b.unit.absent&&dist(b.group.position,b.unit)>.02)
  if(moved.length)await tween(.21,t=>moved.forEach(b=>b.group.position.lerpVectors(homePos[b.unit.id],spot(b.unit),t)))
 }
 if(u.hp)a.play('Z01',true)
 busy=false;selected='move';renderUI()
 if(game.result)finish()
 else if(!u.hp||!u.ap)endTurn()
 else schedule()
}
function endTurn(){
 if(busy||game.result)return
 casting.stop()
 if(game.explore){selected='move';movingCask=false;$('sceneMenu').hidden=true;engage();return schedule()}
 game.end();showEvents();selected='move';renderUI()
 if(game.result)return finish()
 const u=game.actor
 const p=project(spot(u,1))
 if(p.x<120||p.x>innerWidth-100||p.y<100||p.y>innerHeight-160||focusId>=0)focus(u)
 if(distance<10){distance=16;elevation=.84}
 if(actors[game.actor.id].recoil>0){actors[game.actor.id].recoil=0;actors[game.actor.id].play('Z01',true)}
 schedule()
}
let timer
function schedule(){
 clearTimeout(timer)
 if(!(game.actor.enemy||game.forced||auto)||busy||game.result)return
 timer=setTimeout(()=>{
  if(paused||story.blocked)return schedule()
  if(busy||game.result||(!game.actor.enemy&&!game.forced&&!auto))return
  const action=game.decide()
  if(action)perform(action,true).catch(fatal);else endTurn()
 },450/pace)
}
// The script has three speaking heroes. Reserve allies and the patrol already
// occupy the perimeter before the conversation ends.
function prepareEncounter(){
 const site=game.site=world.site(game.stage<0?1:2)
 game.spurs=[]
 game.base=game.base.map((_,i)=>{
  const {x,z}=point(i)
  return [[0,0],[.25,0],[-.25,0],[0,.25],[0,-.25]].every(([dx,dz])=>site.walkable(x+dx,z+dz))?1:0
 })
 const cast=game.sceneActors=new Map()
 for(const i of [0,2,6])cast.set(actors[i].unit.model,actors[i])
 const station=(id,x,z,yaw)=>Object.assign(game.units[id],{x,z,yaw})
 if(game.stage===-2)cast.set('485Z',actors[10])
 else if(game.stage===-1){
  // The injured Xuliang is distinct from the member of the patrol using the same skin.
  cast.set('485Z',new Actor(lib,{model:'485Z',enemy:true,id:0,x:0,z:0,yaw:0,floor},scene))
  station(4,-2.4,1.25,1.95)
  station(7,5.5,-1,-1.45);station(8,6.5,2.5,-1.9)
  station(9,5,1.65,-1.85);station(10,6.75,.65,-1.6)
  game.cask={x:-4,z:1}
 }else{
  station(4,-4.6,1.35,1.8)
  cast.set('B21',actors[game.stage===1?1:5]);cast.set('B19',actors[3])
 }
}
function deploy(final,cast,map){
 const tracks=[]
 let duration=story.overhead?.86:1.32
 for(const [key,a] of cast){
  const [x,z,degrees,visible,y]=final.places[key]
  if(!visible){a.group.visible=a.shade.visible=false;continue}
  const to=map.position(x,y,z)
  let yaw=degrees*Math.PI/180+map.angle
  const fighting=actors.includes(a)&&!a.unit.absent
  // Ziying explicitly asks the other two to step back.
  if(game.stage===-2&&(key==='101'||key==='103')){
   to.set(key==='101'?-3.65:-3,0,key==='101'?.55:-2.05)
   yaw=Math.atan2(-to.x,-.5-to.z)
  }
  to.y=floor(to.x,to.z)
  const from=a.group.position.clone(),d=from.distanceTo(to)
  a.group.visible=true;a.shade.visible=!fighting
  if(fighting)Object.assign(a.unit,{x:to.x,z:to.z,yaw})
  else game.spectators.push(to)
  const walk=d>.08,seconds=walk?Math.max(.34,d/(d>3?6:3.2)):0
  const rest=fighting?'Z01':game.stage===-1&&key==='485Z'?'J02':'C01'
  if(walk){
   a.play(d>3?'C03':'C02',true,1.24)
   for(const w of a.rig.weapons)w.visible=false
  }else if(rest!=='J02'||a.clip.name!==rest)a.play(rest,rest!=='J02')
  duration=Math.max(duration,seconds)
  tracks.push({a,from,to,yaw,startYaw:a.group.rotation.y,seconds,rest,fighting})
 }
 for(const u of game.living)if(!tracks.some(t=>t.a===actors[u.id]))actors[u.id].play('Z01',true)
 game.sceneEffects=final.effects
 if(game.stage===1&&game.explore)game.engage()
 busy=true;document.body.classList.add('deploying')
 entry={time:0,duration,tracks,from:framed}
 field.reset();advanceEntry(0)
}
function advanceEntry(dt){
 entry.time+=dt
 for(const t of entry.tracks){
  const {a,from,to,seconds,yaw,startYaw,rest,fighting}=t
  const f=seconds?Math.min(1,entry.time/seconds):1
  const v=a.group.position.lerpVectors(from,to,seconds?f:Math.min(1,entry.time*5))
  if(seconds&&f>0&&f<1){
   const h=floor(v.x,v.z)
   if(Math.abs(h-v.y)<.28)v.y=h
  }
  const direction=Math.atan2(to.x-from.x,to.z-from.z)
  const turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k
  a.group.rotation.y=seconds?turn(turn(startYaw,direction,Math.min(1,f*5)),yaw,Math.max(0,f*5-4)):
   turn(startYaw,yaw,Math.min(1,entry.time*4))
  if(seconds&&f===1&&!t.arrived){t.arrived=true;a.play(rest,rest!=='J02')}
  if(!fighting){
   a.shade.position.copy(v);a.shade.position.y+=.065
   for(const w of a.rig.weapons)w.visible=false
  }
 }
 if(entry.time>=entry.duration){
  entry=null;busy=false;document.body.classList.remove('deploying')
  renderUI();if(!game.explore)schedule()
 }
}
function stageReady(opening,observers=[]){
 for(const a of game.sceneActors?.values()||[]){a.group.visible=false;if(a.shade)a.shade.visible=false}
 if(opening)prepareEncounter()
 casting.clear()
 auto=false;movingCask=false;selected='move';lastMove=null;holdTip=false;drag=null
 field.reset();home()
 for(const a of actors){
  aura(a,0,0,false)
  a.group.visible=!!a.unit.hp;a.death=null;a.recoil=0;a.hurtUntil=0
  a.group.rotation.x=0;a.place(a.unit);a.play(opening?'C01':'Z01',true)
  if(opening)for(const w of a.rig.weapons)w.visible=false
 }
 for(const [key,pos,yaw,clip] of observers){
  const a=game.sceneActors.get(key)
  if(!a)continue
  a.shade??=contact()
  a.group.visible=a.shade.visible=true
  a.group.position.fromArray(pos);a.group.rotation.y=yaw
  a.shade.position.copy(a.group.position);a.shade.position.y+=.065
  a.play(clip,clip!=='J02')
  if(clip==='J02')a.advance(a.clip.duration)
  for(const w of a.rig.weapons)w.visible=false
 }
 for(const f of floating)f.el.remove()
 floating.length=0
 $('encounter').hidden=true
 renderUI()
 if(!opening){update(0);if(!game.explore)schedule()}
}
function finish(){
 casting.clear()
 auto=false
 const next=game.chapter.next&&['前山告捷','冰封已破'].includes(game.result)
 const victory=game.result==='胜利'
 function report(){
  $('close').hidden=true
  $('book').innerHTML='<h1>'+game.result+'</h1><p>'+game.chapter.area+'　·　'+game.chapter.name+'　·　第 '+game.round+' 回合</p>'+
   (next?'<p>全队恢复精、神和定力，保留学会的招式、装备与剩余物品。</p><button id="second">'+({[-2]:'前往前山',[-1]:'登上卷云台',1:'迎战双剑'})[game.stage]+'</button>':'')+
   '<button id="again">'+(story.direct?'再战一次':'返回标题')+'</button>'
  $('again').onclick=()=>location.reload()
  if(next)$('second').onclick=()=>{
   if(!game.nextStage())return
   $('close').hidden=false;$('panel').close();story.present()
  }
  $('panel').showModal()
 }
 if(victory&&!story.direct)story.playSequence('finale',report)
 else report()
}
function panel(history=false){
 paused=true
 $('book').innerHTML=history?'<h2>战斗记录</h2>'+game.log.map(l=>'<div>'+l+'</div>').join(''):
  '<section class="menuRail preferences"><div class="palMark"></div>'+
  [['follow',followAttacks?'关闭出手跟随':'开启出手跟随'],['mat',enhanced?'切换原材质':'切换增强材质'],
   ['auto',auto?'停止托管':'自动对战'],['pace','速度 ×'+pace],['volume',story.theme.muted?'开启音乐':'静音'],
   ['cameraOption',story.cameraLabel()+' · 切换']].map(([key,text])=>'<button id="'+key+'">'+text+'</button>').join('')+'</section>'
 if(!history){
  $('cameraOption').onclick=story.switchCamera
  $('volume').onclick=()=>{story.toggleMusic();$('volume').textContent=story.theme.muted?'开启音乐':'静音'}
  $('follow').onclick=()=>{followAttacks=!followAttacks;shot=null;$('panel').close()}
  $('mat').onclick=()=>{enhanced=!enhanced;lib.finish(enhanced);$('panel').close();flash(enhanced?'增强材质':'原预览材质')}
  $('pace').onclick=()=>{pace=pace===1?2:pace===2?4:1;$('pace').textContent='速度 ×'+pace}
  $('auto').onclick=()=>{casting.stop();selected='move';if(game.explore)engage();auto=!auto;$('panel').close();renderUI();schedule()}
 }
 $('panel').showModal()
}
function pauseMenu(){
 if(busy||auto||game.forced||game.result||entry||story.blocked||paused)return
 paused=true
 const thumb=document.createElement('canvas')
 thumb.width=400;thumb.height=225
 renderer.render(scene,camera)
 thumb.getContext('2d').drawImage($('world'),0,0,400,225)
 story.pause(()=>panel(),()=>{paused=false},thumb.toDataURL('image/jpeg',.76))
}
function inputs(){
 const canvas=$('world')
 $('party').oncontextmenu=e=>{
  e.preventDefault()
  const node=e.target.closest('.hero')
  if(!node||busy||paused||auto||game.result)return
  const u=game.units[+node.dataset.id]
  if(!game.explore||game.stage===-2)return examine(u)
  menu(e.clientX,e.clientY,[['设为主控',()=>inspect(u)],[game.detached.has(u.id)?'归队':'单独行动',()=>{
   if(game.detached.has(u.id))game.detached.delete(u.id)
   else game.detached.add(u.id)
   inspect(u)
  }],['查看 · '+u.name,()=>examine(u)]])
 }
 document.addEventListener('pointerdown',e=>{
  if(!$('sceneMenu').hidden&&!e.target.closest('#sceneMenu')){
   $('sceneMenu').hidden=true
   if(e.target===canvas)e.stopPropagation()
  }
 },true)
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,pan:e.button!==0||e.shiftKey}
  drag.cask=!busy&&!auto&&!game.actor.enemy&&!drag.pan&&!movingCask&&!!pick(e.clientX,e.clientY)?.cask
 }
 canvas.onpointermove=e=>{
  if(!drag){lastMove=[e.clientX,e.clientY];return}
  if(drag.cask){
   if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>5)movingCask=true
   if(movingCask)preview(e.clientX,e.clientY)
   return
  }
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  drag.x=e.clientX;drag.y=e.clientY;shot=null
  if(drag.pan){
   focusId=-1
   const f=distance/innerHeight*.8
   aim.x-=f*(dx*Math.cos(azimuth)+dy*Math.sin(azimuth))
   aim.z-=f*(dy*Math.cos(azimuth)-dx*Math.sin(azimuth))
   aim.x=T.MathUtils.clamp(aim.x,-11,11);aim.z=T.MathUtils.clamp(aim.z,-8,8)
  }else{azimuth-=dx*.008;elevation=T.MathUtils.clamp(elevation+dy*.005,.15,1.48)}
  resetAim()
 }
 canvas.onpointerup=e=>{
  const d=drag;drag=null
  if(d?.cask&&movingCask){
   const p=pick(e.clientX,e.clientY,true)?.p
   movingCask=false;resetAim()
   if(p)lift(p).catch(fatal)
   return
  }
  if(d&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<5){
   if(d.pan)context(e.clientX,e.clientY)
   else Promise.resolve(preview(e.clientX,e.clientY,true)).catch(fatal)
  }
 }
 canvas.onpointercancel=()=>{drag=null;movingCask=false;resetAim()}
 canvas.onpointerleave=()=>{lastMove=null;resetAim()}
 canvas.onwheel=e=>{e.preventDefault();shot=null;distance=T.MathUtils.clamp(distance*Math.exp(e.deltaY*.001),3.8,52);resetAim()}
 $('help').onclick=()=>panel();$('history').onclick=()=>panel(true)
 $('panel').oncancel=e=>{if(game.result)e.preventDefault()}
 // A native close event can arrive after the next Escape has reopened the pause rail.
 $('panel').onclose=()=>{if(!$('panel').open&&!story.blocked)paused=false}
 $('close').onclick=()=>{if(!game.result){$('panel').close();paused=false}}
 $('center').onclick=home;$('near').onclick=()=>focus(game.actor,true)
 $('end').onclick=endTurn
 window.addEventListener('keyup',e=>{if(e.key==='Alt')showTags=false})
 window.addEventListener('blur',()=>showTags=false)
 window.addEventListener('keydown',e=>{
  if(e.key==='Alt'){showTags=true;e.preventDefault();return}
  if(entry||e.defaultPrevented||!$('veil').hidden||$('panel').open||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.code==='KeyR'&&!busy&&!auto&&!story.blocked&&!game.explore){
   if(game.withdraw()){casting.stop();selected='move';renderUI();flash('脱离战斗')}
   else flash('前山阻击 · 全队退出警戒与危险地面后消耗 2 AP 脱战')
   return
  }
  const i='1234567890-'.indexOf(e.key)
  if(i>=0){
   if(game.actor.page===1)$('skills').querySelectorAll('[data-do^="quick/"]')[i]?.click()
   else select(abilities(game.actor)[i+(game.actor.page===2?29:0)])
  }
  if(e.key==='Escape'){
   e.preventDefault()
   if(!$('sceneMenu').hidden)$('sceneMenu').hidden=true
   else if(selected!=='move'||auto)select('move')
   else pauseMenu()
  }
  if(e.key==='Shift'&&!busy&&game.system.narrow(game.actor,skills[selected].id)){
   game.actor.shortRange=!game.actor.shortRange
   flash(game.actor.shortRange?'收窄半径 0.5 米':'恢复正常范围')
   resetAim()
  }
  if(e.code==='KeyR')home()
  if(e.code==='KeyF')focus(game.actor,true)
  if(e.code==='Space'){e.preventDefault();if(!$('end').disabled)endTurn()}
 })
 window.addEventListener('resize',()=>{
  const portrait=camera.aspect<.9
  resize()
  if(focusId<0&&portrait!==(camera.aspect<.9))home()
  // Resizing clears the canvas while the inventory suspends the simulation.
  if(paused&&$('titleScreen').hidden)renderer.render(scene,camera)
 })
}
function update(dt){
 clock+=dt
 for(const a of actors){
  if(!a.group.visible||game.storyCast?.includes(a))continue
  if(!casting.drives(a))a.advance(dt)
  if(!has(a.unit,'frozen')&&a.recoil>0){a.recoil-=dt;if(a.recoil<=0&&a.unit.hp&&game.actor!==a.unit)a.play('Z01',true)}
  if(a.death!=null){
   a.death+=dt
   if(!a.main.asset.tracks.has('Z12'))a.group.rotation.x=-Math.min(1.47,a.death*1.75)
   if(a.death>1.25)a.group.visible=false
  }
 }
 casting.tick(dt)
 if(tickAction&&dt>0)tickAction(dt)
 const talking=!$('sceneTalk').hidden
 for(const a of actors)aura(a,dt,clock,!talking&&!game.result&&!a.unit.absent)
 if(talking)stage.tick(dt)
 else{
  for(const a of game.sceneActors?.values()||[])if(!actors.includes(a))a.advance(dt)
  if(entry)advanceEntry(dt)
 }
 fieldGroup.visible=!!game.site||!talking
 if(game.surface.dirty.size){world.updateSurface(game.surface,surfaceHits);field.heat()}
 surfaceHits=null
 field.tick(clock)
 view();if(talking)stage.marks();world.tick(clock,radiusNow)
 ui.map(center,Math.atan2(camera.position.x-center.x,camera.position.z-center.z),radiusNow,Math.floor(clock*15))
 $('radar').classList.toggle('inShot',!!shot)
 if(lastMove&&!drag&&!holdTip){preview(...lastMove);lastMove=null}
 const targetRect=$('target').hidden?null:$('target').getBoundingClientRect()
 const taken=[],scale=Math.min(innerWidth/1093,innerHeight/616),badge=Math.max(.87,scale)
 for(const u of game.units){
  const a=actors[u.id],tag=ui.tags[u.id],v=a.group.position,pt=project(v.clone().add(new V(0,a.height+.23,0)))
  const r=rings[u.id]
  const active=u===game.actor
  r.visible=!!u.hp&&!talking&&!entry&&(active||hovered===u.id||showTags||ahead.has(u.id)||incoming?.has(u.id))
  if(r.visible){
   const size=a.footprint(r.position)
   r.position.y=floor(r.position.x,r.position.z)+.065
   r.scale.setScalar(size)
   r.material.uniforms.tint.value.set(incoming?.has(u.id)?0xff782b:active?0xffdf97:color(u))
   r.material.uniforms.strength.value=active?.91+.07*Math.sin(clock*2):.76
   if(active&&pathline.visible&&!movingCask&&selected!=='move'){
    const positions=pathline.geometry.attributes.position
    if(positions?.count===2){
     positions.setXYZ(0,r.position.x,r.position.y+.035,r.position.z)
     positions.needsUpdate=true
    }
   }
  }
  const shadow=shadows[u.id]
  shadow.visible=!!u.hp&&(!talking||!game.storyCast.includes(a));shadow.position.copy(v);shadow.position.y+=.067
  shadow.rotation.set(-Math.PI/2+Math.atan(floor(v.x,v.z+.5)-floor(v.x,v.z-.5)),0,Math.atan(floor(v.x+.5,v.z)-floor(v.x-.5,v.z)),'ZXY')
  tag.hidden=!(showTags||hovered===u.id||a.hurtUntil>clock||u.stun||u.status.sleep||states(u).length)||!u.hp||pt.z>=1||pt.z<=-1||pt.y<78||distance<8||pt.y>innerHeight-90
  if(tag.hidden)continue
  const left=pt.y<388*scale?96*scale:36*badge
  let x=Math.max(left,Math.min(innerWidth-36*badge,pt.x)),y=pt.y
  if(pt.x<0||pt.x>innerWidth){tag.hidden=true;continue}
  // Leave the compass and the next nameplate clear, even during camera motion.
  for(let n=0;n<=taken.length;n++){
   const side=innerWidth<=840?144:209*scale,below=innerWidth<=840?129:202*scale
   if(x>innerWidth-side&&y<below){
    if(n===0&&below-y<x-(innerWidth-side))y=below
    else x=innerWidth-side
   }
   if(targetRect&&y>targetRect.top-3*badge&&y<targetRect.bottom+31*badge){
    const dx=x-innerWidth*.5
    const limit=(y>targetRect.top+86*badge?81:158)*badge
    if(Math.abs(dx)<limit){
     if(y>=targetRect.bottom+10*badge)y=targetRect.bottom+31*badge
     else x=innerWidth*.5+(dx>0?limit:-limit)
    }
   }
   if(!taken.some(p=>Math.abs(p.x-x)<70*badge&&Math.abs(p.y-y)<29*badge))break
   y-=30*badge
  }
  taken.push({x,y})
  tag.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px)'
  tag.classList.toggle('focus',hovered===u.id)
 }
 for(let j=effects.length-1;j>=0;j--){
  const f=effects[j];f.time+=dt*1.3
  if(f.time>=1){f.object.removeFromParent();f.object.geometry.dispose();f.object.material.dispose();effects.splice(j,1)}
  else f.move(f.time)
 }
 for(let j=floating.length-1;j>=0;j--){
  const f=floating[j],p=project(f.pos);f.el.style.left=p.x+'px';f.el.style.top=p.y+'px'
  if(performance.now()>f.until){f.el.remove();floating.splice(j,1)}
 }
 world.reflect(renderer,camera,actors)
 renderer.render(scene,camera)
 if(ink&&!talking&&!entry&&!paused&&!game.result&&!story?.blocked)ink(game,incoming?game.actor.id:hovered,incoming??ahead,showTags,!!incoming||atRisk)
}
function fatal(error){
 console.error(error);$('loading').hidden=false;$('status').textContent='战场加载或运行失败 · '+error.message
}
import {loadingArt} from './frontend.mjs'
async function boot(){
 loadingArt()
 const paper=new Image()
 paper.src=window.localBattle?.['M19B-zjtai-05.png']||'./M19B-zjtai-05.png'
 document.documentElement.style.setProperty('--silk','url("'+(window.localBattle?.['silk.png']||'./silk.png')+'")')
 renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,alpha:true})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08
 renderer.setSize(104,104,false)
 world=await summit(scene,game)
 field=fieldProps(game,fieldGroup);scene.add(fieldGroup)
 lib=await library((n,total)=>{const progress=$('loading').querySelector('progress');progress.max=total;progress.value=n;$('status').textContent='装配角色　'+n+' / '+total})
 // Both phases of Xuanxiao use the scene's B21 skin. B20 still owns phase-one stats and skills.
 const campaignMode=!new URLSearchParams(location.search).has('battle')
 actors=game.units.map(u=>new Actor(lib,u,scene,campaignMode&&u.model==='B20'?'B21':u.model))
 for(const a of actors)a.group.visible=!!a.unit.hp
 ink=targetInk(renderer,scene,camera,actors)
 const portraits=lib.heads
 const mountModel=wardrobe(lib)
 renderer.setSize(440,440,false)
 for(const a of actors){
  const u=a.unit
  if(!portraits[u.model]){
   a.group.visible=true
   portraits[u.model]=a.equipmentPreview(renderer,true)
   a.group.visible=!!u.hp
  }
  rings.push(footing())
  shadows.push(contact())
 }
 await paper.decode()
 ui=hud(game,actors,portraits,select,inspect,html=>{holdTip=!!html;$('tip').innerHTML=html},locate,paper,u=>{lastMove=null;resetAim();hovered=u?.id??-1})
 openWindow=windows({game,aimItem:select,portraits,illustrations:lib.illustrations,mountModel,locate,atlas:ui.atlas,panel:pauseMenu,redraw:renderUI,lock:()=>busy||auto||game.forced,replay:()=>story.replay(),
  pause:v=>{if(v)casting.stop();paused=v;holdTip=false;lastMove=null;movingCask=false;$('sceneMenu').hidden=true;resetAim()},
  resume:()=>{selected='move';renderUI();if(!story?.speaker&&!game.actor.ap&&!game.actor.enemy)endTurn()}})
 casting=await createCasting(scene,spot)
 stage=dialogueStage()
 story=await campaign(game,portraits,stageReady,stage,prepareEncounter)
 inputs();resize();home();renderUI()
 let prev=performance.now()
 function animate(now){
  try{
   const dt=Math.max(0,Math.min(.12,(now-prev)/1000));prev=now
   if(!paused&&$('titleScreen').hidden)update(story.speaker?dt:dt*pace)
   requestAnimationFrame(animate)
  }catch(e){fatal(e)}
 }
 update(0)
 $('loading').hidden=true
 window.battleView={game,actors,project,spot,get casting(){return casting.state},get dialogue(){return {positions:stage.positions,motions:stage.motions,camera:camera.matrixWorld.toArray(),overhead:story.overhead,map:game.storyMap,elapsed:stage.elapsed,shot:story.camera?.id}},get state(){return {threatened:incoming?[...incoming]:[],entering:!!entry,entryProgress:entry?entry.time/entry.duration:1,busy,selected,auto,enhanced,pace,center:center.toArray(),radiusNow,followAttacks,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles}}}
 requestAnimationFrame(animate)
}
window.addEventListener('unhandledrejection',e=>fatal(e.reason))
boot().catch(fatal)
