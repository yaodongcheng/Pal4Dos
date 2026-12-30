import * as T from 'three'
import {orbitCamera} from '@astra/engine/core'
import {createAbilities} from '@astra/engine/abilities'
import {Battle,abilities,skills,colors,floor,cell,point,land,dist,bridge} from './battle.mjs'
import {valley} from './valley.mjs'
import {library,Actor} from './actors.mjs'
import {$,hud,skillText} from './hud.mjs'

const V=T.Vector3
const game=new Battle(),scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.08,96)
const aim=new V(0,.5,0),ray=new T.Raycaster(),mouse=new T.Vector2()
let renderer,actors,world,lib,ui,selected='move',busy=false,enhanced=true,auto=false
let distance=24,azimuth=.18,elevation=.84,drag,clock=0,pace=1,paused=false
let tickAction=null,focusId=-1,hovered=-1,lastMove=null,toastTimer,holdTip=false
const TAU=Math.PI*2
const rings=[],effects=[],floating=[],ahead=[],shadows=[]
const project=v=>{const s=v.clone().project(camera);return {x:(s.x+1)*innerWidth*.5,y:(1-s.y)*innerHeight*.5,z:s.z}}
const spot=(p,h=0)=>new V(p.x,floor(p.x,p.z)+h,p.z)
const color=u=>u.enemy?0xff7453:0x76ffd3
const mesh=(geo,c,opacity=1)=>new T.Mesh(geo,new T.MeshBasicMaterial({color:c,transparent:true,opacity,side:T.DoubleSide,depthWrite:false}))
function ring(r,c,w=.038){
 const m=mesh(new T.RingGeometry(r-w,r,64),c,.94);m.rotation.x=-Math.PI/2;scene.add(m);return m
}
const cursor=ring(.38,0xffecad,.055),radius=ring(1,0xffd781,.018)
const pathline=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffec9c,depthTest:false,transparent:true}))
pathline.renderOrder=5;scene.add(pathline)
const spots=new T.InstancedMesh(new T.SphereGeometry(.055,6,4),new T.MeshBasicMaterial({color:0xffeb98,depthTest:false}),160)
spots.frustumCulled=false;spots.count=0;spots.renderOrder=6;scene.add(spots)
const pulse=ring(.88,0xffd577,.028)
function flash(message){
 $('toast').textContent=message;clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>$('toast').textContent='',1500)
}
function floatingText(u,text,type){
 const el=document.createElement('div')
 el.className='float '+type;el.textContent=text;$('pop').append(el)
 const y=actors[u.id].height+.4+floating.filter(p=>p.id===u.id).length*.54
 floating.push({el,id:u.id,pos:spot(u,y),until:performance.now()+1250})
}
function resize(){
 renderer.setPixelRatio(Math.min(1.55,devicePixelRatio));renderer.setSize(innerWidth,innerHeight,false)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
let shot=null,showTags=false,followAttacks=true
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
 azimuth=portrait?Math.PI/2:.18;elevation=portrait?1:.89
 view()
}
function focus(u,close=false){
 shot=null;resetAim();focusId=u.id;aim.copy(spot(u,.93))
 if(close){distance=5.5;elevation=.25;azimuth=u.yaw+.19}
 else if(distance>19)distance=16
}
function view(){
 if(focusId>=0)aim.copy(actors[focusId].group.position).y+=.93
 center.copy(aim);radiusNow=distance
 let pitch=elevation
 if(shot){
  center.lerp(shot.mid,shot.mix)
  radiusNow=T.MathUtils.lerp(distance,shot.distance,shot.mix)
  pitch=T.MathUtils.lerp(elevation,.78,shot.mix)
 }
 // Astra uses Z-up and the south axis here is reversed.
 const {position:[x,north,y]}=orbitCamera({center:[center.x,-center.z,center.y],yaw:azimuth-Math.PI/2,
  pitch,radius:radiusNow,aspect:camera.aspect,focal:camera.getFocalLength(),near:camera.near,far:camera.far})
 camera.position.set(x,y,-north);camera.lookAt(center);camera.updateMatrixWorld()
}
function resetAim(){
 cursor.visible=radius.visible=pathline.visible=false;spots.count=0;hovered=-1
 for(const a of ahead)a.visible=false
 if(!holdTip)$('tip').innerHTML=''
 ui?.target(null)
}
function renderUI(){
 ui.render(selected,busy||auto)
 resetAim()
}
function select(k){
 if(busy||game.actor.enemy||game.result||auto)return
 if(game.actor.used.has(k))return flash('本回合已使用')
 if(skills[k].ap>game.actor.ap)return flash('行动点不足')
 if(k==='guard')return perform({key:k,p:game.actor,target:game.actor})
 selected=k;holdTip=false;renderUI()
 $('tip').innerHTML=k==='move'?'':skillText(k)
}
function inspect(u){
 if(selected==='cure'&&!busy&&!auto&&!game.actor.enemy&&!u.enemy)return perform({key:'cure',p:u,target:u})
 focus(u,true)
}
function pick(x,y){
 mouse.set(2*x/innerWidth-1,1-2*y/innerHeight)
 ray.setFromCamera(mouse,camera)
 let target=null,best=Infinity
 for(const u of game.living){
  const a=actors[u.id],p=project(a.group.position),q=project(a.group.position.clone().add(new V(0,a.height,0)))
  const h=Math.max(18,Math.abs(p.y-q.y))
  const j=Math.max(0,Math.min(1,(p.y-y)/h))
  const metric=Math.hypot(x-p.x-(q.x-p.x)*j,y-p.y-(q.y-p.y)*j)
  if(metric<Math.max(14,Math.min(72,h*.35))&&metric<best&&p.z<1){best=metric;target=u}
 }
 if(target)return {p:target,target}
 const hit=ray.intersectObject(world.ground,false)[0]
 if(!hit)return null
 let v=hit.point
 if(Math.abs(v.x)<3.1){
  const plank=ray.ray.intersectPlane(new T.Plane(new V(0,1,0),-.65),new V())
  if(plank&&bridge(plank.x,plank.z))v=plank
 }
 const i=cell(v.x,v.z)
 if(i<0)return null
 const p=point(i)
 target=game.occupant(p)
 if(target&&dist(target,p)<.4)return {p:target,target}
 return {p,target:null}
}
function preview(x,y,click=false){
 if(busy||game.result||game.actor.enemy||auto)return
 holdTip=false;resetAim()
 const item=pick(x,y);if(!item)return
 const {target,p}=item
 const key=selected==='move'&&target?.enemy?'hit':selected
 if(click&&selected==='move'&&target&&!target.enemy){focus(target,true);return}
 const plan=game.plan(key,p,target)
 if(click){
  if(plan.error)return flash(plan.error)
  return perform({key,p,target})
 }
 if(target)hovered=target.id
 cursor.visible=true;cursor.position.copy(spot(p,.1));cursor.material.color.set(plan.error?0xff785b:0xffefaa)
 const s=skills[key]
 if(s.radius){radius.visible=true;radius.scale.setScalar(s.radius);radius.position.copy(spot(p,.15))}
 const points=plan.path||[game.actor,p],verts=points.map(v=>spot(v,.14))
 pathline.geometry.dispose();pathline.geometry=new T.BufferGeometry().setFromPoints(verts)
 pathline.visible=true;pathline.material.color.set(plan.error?0xf78267:0xffdf8f)
 if(plan.path){
  spots.count=verts.length
  verts.forEach((v,i)=>spots.setMatrixAt(i,new T.Matrix4().makeTranslation(v.x,v.y,v.z)))
  spots.instanceMatrix.needsUpdate=true
 }
 if(plan.targets)for(const a of plan.targets){ahead[a.id].position.copy(spot(a,.13));ahead[a.id].visible=true}
 let stats=''
 if(target){
  const n=plan.targets?.includes(target)?plan.damage:0,blocked=Math.min(n,s.type==='phy'?target.armor:s.type==='mag'?target.ward:0)
  const hp=s.type==='heal'?Math.min(target.max,target.hp+n):Math.max(0,target.hp-n+blocked)
  const change=(v,next)=>v===next?v:v+'→'+next
  ui.target(target,dist(game.actor,p).toFixed(1)+' 米 · '+(target.enemy?'敌方':'我方')+(plan.back?' · 背刺':plan.high?' · 高地':''))
  stats='生命 '+change(target.hp,hp)+'　物甲 '+change(target.armor,target.armor-(s.type==='phy'?blocked:0))+'　法甲 '+change(target.ward,target.ward-(s.type==='mag'?blocked:0))+'<br>'
 }
 const extra=(plan.back?' · 背刺':'')+(plan.high?' · 高地':'')+(plan.threats?.length?' · 借机攻击 ×'+plan.threats.length:'')
 $('tip').innerHTML=stats+'<b>'+s.title+'　'+(plan.cost??s.ap)+' AP</b>'+land[game.kind(p)]+' · '+dist(game.actor,p).toFixed(1)+' 米'+(plan.damage?' · '+plan.damage+(s.type==='heal'?' 治疗':' 伤害'):'')+extra+(plan.error?'　'+plan.error:'')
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
 g.addColorStop(0,'#100b05ee');g.addColorStop(.5,'#150d077f');g.addColorStop(1,'#100d0400')
 ctx.fillStyle=g;ctx.fillRect(0,0,96,96)
 const tex=new T.CanvasTexture(canvas)
 const obj=new T.Mesh(new T.PlaneGeometry(1.37,1.18),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}))
 obj.rotation.x=-Math.PI/2;scene.add(obj);return obj
}
function showEvents(){
 for(const e of game.events){
  const a=actors[e.id]
  a.hurtUntil=clock+1.45
  floatingText(a.unit,e.msg,e.type)
  if(e.dead){a.play(a.main.asset.tracks.has('Z12')?'Z12':'Z04',false,1.65);a.death=0}
  else if(e.type!=='heal'&&a.unit!==game.actor){a.recoil=.38;a.play('Z04',false,2.4)}
 }
}
async function move(a,path){
 const speed=path.length<=4?2.9:5
 a.play(path.length<=4?'C02':'C03',true,1.24)
 const total=path.slice(1).reduce((n,p,i)=>n+dist(path[i],p),0)
 if(total)await tween(total/speed,t=>{
  let r=total*t
  for(let j=1;j<path.length;j++){
   const u=path[j-1],v=path[j],d=dist(v,u)
   if(r>d&&j<path.length-1){r-=d;continue}
   const f=Math.min(1,r/d)
   a.place({x:u.x+(v.x-u.x)*f,z:u.z+(v.z-u.z)*f},Math.atan2(v.x-u.x,v.z-u.z))
   break
  }
 })
 a.place(a.unit)
}
async function attack(a,key,goal,hit){
 const u=a.unit,s=skills[key],ranged=s.range>=5
 const clip=key==='arrow'||key==='cure'||key==='nova'?'T01':key==='stab'?'T03':key==='guard'?'Z05':ranged?(a.main.asset.tracks.has('Z07')?'Z07':'X01'):'Z03'
 const c=s.fx?colors[s.fx]:0xffd17e
 if(dist(u,goal)>.01)a.group.rotation.y=Math.atan2(goal.x-u.x,goal.z-u.z)
 const end=spot(goal,key==='guard'?1:.75)
 let done=false,launched=false
 const projectile=mesh(new T.SphereGeometry(.118,8,6),c)
 scene.add(projectile);projectile.visible=false
 const deliver=createAbilities({emit:event=>{
  if(event.type==='flight')projectile.position.fromArray(event.position)
  if(event.type==='hit'&&!done){
   done=true;projectile.visible=false
   if(key==='bolt')for(const v of game.plan(key,goal).targets||[]){
    const q=spot(v,1)
    streak(q.clone().add(new V(.58,4.8,0)),q,0xc7aaff,true);spark(q,0xb788ff)
   }
   burst(spot(goal,.14),c,s.radius||.9);hit()
  }
 }})
 const duration=a.play(clip,false,1,m=>{
  if(/^ef\d/.test(m.tag))spark(a.joint(m.bind),c,.6)
 })
 const speed=duration/Math.min(1.7,Math.max(.64,duration*.75))
 a.speed=speed
 const mark=a.clip.marks.find(m=>m.tag.toUpperCase()==='ATK')??a.clip.marks.find(m=>m.tag==='wphide')
 const release=Math.min(.78,(mark?.t??duration*.43)/duration)
 const period=duration/speed
 if(followAttacks&&pace===1&&distance>10&&camera.aspect>=.95&&key!=='guard'){
  const mid=spot(u,1).lerp(end,.5)
  // Keep the two ends of the attack inside the tactical frame, including portrait UI margins.
  const range=dist(u,goal)
  const width=Math.abs((goal.x-u.x)*Math.cos(azimuth)-(goal.z-u.z)*Math.sin(azimuth))
  const depth=Math.sqrt(Math.max(0,range*range-width*width))
  shot={mid,distance:Math.max(12,6+width*2.18/camera.aspect,6+depth*2.15),mix:0}
 }
 await tween(period,(t,dt)=>{
  if(shot)shot.mix=T.MathUtils.smoothstep(t,0,.38)*(1-T.MathUtils.smoothstep(t,.68,1))
  if(t>=release&&!launched){
   const from=a.joint(key==='arrow'?'hook_ef_lhand':'hook_ef_rhand')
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
async function perform({key,p,target},automated=false){
 if(busy||game.result||(!automated&&(game.actor.enemy||auto)))return
 const u=game.actor,a=actors[u.id],check=game.plan(key,p,target)
 if(check.error){flash(check.error);return}
 busy=true;holdTip=false;renderUI()
 const homePos=actors.map(a=>a.group.position.clone())
 if(key==='move'){
  const plan=game.apply(key,p,target)
  await move(a,plan.path);showEvents()
 }else{
  const goal={x:p.x,z:p.z}
  await attack(a,key,goal,()=>{
   const plan=game.apply(key,p,target)
   if(plan.error)throw Error(plan.error)
   ui.render(selected,true);showEvents()
   if(plan.back||plan.high)flash(plan.back?'背刺 · 会心':'高地 · 增伤')
  })
  const moved=actors.filter(b=>dist(b.group.position,b.unit)>.02)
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
 if(!(game.actor.enemy||auto)||busy||game.result)return
 timer=setTimeout(()=>{
  if(paused)return schedule()
  if(busy||game.result||(!game.actor.enemy&&!auto))return
  const action=game.decide()
  if(action)perform(action,true).catch(fatal);else endTurn()
 },450/pace)
}
function finish(){
 auto=false
 $('book').innerHTML='<h1>'+game.result+'</h1><p>松溪渡　·　第 '+game.round+' 回合</p><p>我方存活 '+game.living.filter(u=>!u.enemy).length+' / 4</p><button id="again">再战一次</button>'
 $('again').onclick=()=>location.reload()
 $('panel').showModal()
}
function panel(history=false){
 paused=true
 $('book').innerHTML=history?'<h2>松溪战报</h2>'+game.log.map(l=>'<div>'+l+'</div>').join(''):'<h2>松溪渡 · 战法</h2><p>全歼六名敌人。每回合获得 <b>4 AP</b>，除走位和近击外每招限用一次，点地走位，点敌近击。选招后再点目标。按头像查看角色，点战法可切换材质或托管。金条为物甲，青条为法甲。背刺 +50%，高地远攻 +25%。</p><p>水面接雷可传导，破法甲后麻痹。水遇寒气结冰，油遇火蔓延，火遇水生雾遮断视线。范围法术可波及同伴。敌人每轮能借机攻击一次。</p><p>左键拖动转镜，右键拖动平移，滚轮缩放。点头像近看。1–0 与 − 选招，右键或 Esc 取消，空格结束回合，R 全景，F 近景。按住 Alt 查看全部血条，点击小地图定位。原速下出手时镜头自动跟随。</p><button id="follow">'+(followAttacks?'关闭出手跟随':'开启出手跟随')+'</button> <button id="mat">'+(enhanced?'切换原材质':'切换增强材质')+'</button> <button id="auto">'+(auto?'停止托管':'自动对战')+'</button> <button id="pace">速度 ×'+pace+'</button> <button id="again">重新开始</button>'
 if(!history){
  $('follow').onclick=()=>{followAttacks=!followAttacks;shot=null;$('panel').close()}
  $('mat').onclick=()=>{enhanced=!enhanced;lib.finish(enhanced);$('panel').close();flash(enhanced?'增强材质':'原预览材质')}
  $('pace').onclick=()=>{pace=pace===1?2:pace===2?4:1;$('pace').textContent='速度 ×'+pace}
  $('again').onclick=()=>location.reload()
  $('auto').onclick=()=>{auto=!auto;$('panel').close();renderUI();schedule()}
 }
 $('panel').showModal()
}
function inputs(){
 const canvas=$('world')
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,pan:e.button!==0||e.shiftKey}
 }
 canvas.onpointermove=e=>{
  if(!drag){lastMove=[e.clientX,e.clientY];return}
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
  if(d&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<5){
   if(d.pan)select('move')
   else Promise.resolve(preview(e.clientX,e.clientY,true)).catch(fatal)
  }
 }
 canvas.onpointercancel=()=>drag=null
 canvas.onpointerleave=()=>{lastMove=null;resetAim()}
 canvas.onwheel=e=>{e.preventDefault();shot=null;distance=T.MathUtils.clamp(distance*Math.exp(e.deltaY*.001),3.8,52);resetAim()}
 $('help').onclick=()=>panel();$('history').onclick=()=>panel(true)
 $('panel').onclose=()=>{paused=false};$('close').onclick=()=>$('panel').close()
 $('center').onclick=home;$('near').onclick=()=>focus(game.actor,true)
 $('end').onclick=endTurn
 window.addEventListener('keyup',e=>{if(e.key==='Alt')showTags=false})
 window.addEventListener('blur',()=>showTags=false)
 window.addEventListener('keydown',e=>{
  if(e.key==='Alt'){showTags=true;e.preventDefault();return}
  if($('panel').open||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return
  const i='1234567890-'.indexOf(e.key)
  if(i>=0)select(abilities(game.actor)[i])
  if(e.key==='Escape')select('move')
  if(e.code==='KeyR')home()
  if(e.code==='KeyF')focus(game.actor,true)
  if(e.code==='Space'){e.preventDefault();if(!$('end').disabled)endTurn()}
 })
 window.addEventListener('resize',()=>{
  const portrait=camera.aspect<.9
  resize()
  if(focusId<0&&portrait!==(camera.aspect<.9))home()
 })
}
function update(dt){
 clock+=dt
 for(const a of actors){
  if(!a.group.visible)continue
  a.advance(dt)
  if(a.recoil>0){a.recoil-=dt;if(a.recoil<=0&&a.unit.hp&&game.actor!==a.unit)a.play('Z01',true)}
  if(a.death!=null){
   a.death+=dt
   if(!a.main.asset.tracks.has('Z12'))a.group.rotation.x=-Math.min(1.47,a.death*1.75)
   if(a.death>1.25)a.group.visible=false
  }
 }
 if(tickAction&&dt>0)tickAction(dt)
 if(game.surface.dirty.size)world.updateSurface(game.surface)
 view();world.tick(clock,radiusNow)
 ui.map(center,azimuth,radiusNow,Math.floor(clock*15))
 $('radar').classList.toggle('inShot',!!shot)
 if(lastMove&&!drag&&!holdTip){preview(...lastMove);lastMove=null}
 for(const u of game.units){
  const a=actors[u.id],tag=ui.tags[u.id],v=a.group.position,pt=project(v.clone().add(new V(0,a.height+.23,0)))
  const r=rings[u.id]
  r.position.copy(v);r.position.y+=.087;r.visible=!!u.hp
  const shadow=shadows[u.id]
  shadow.visible=!!u.hp;shadow.position.copy(v);shadow.position.y+=.067
  shadow.rotation.set(-Math.PI/2+Math.atan(floor(v.x,v.z+.5)-floor(v.x,v.z-.5)),0,Math.atan(floor(v.x+.5,v.z)-floor(v.x-.5,v.z)),'ZXY')
  tag.hidden=!(showTags||hovered===u.id||a.hurtUntil>clock||u.stun)||!u.hp||pt.z>=1||pt.z<=-1||pt.y<78||distance<8||pt.y>innerHeight-90
  tag.style.transform='translate('+Math.round(pt.x)+'px,'+Math.round(pt.y)+'px)'
  tag.classList.toggle('focus',hovered===u.id)
 }
 pulse.position.copy(actors[game.actor.id].group.position);pulse.position.y+=.097
 pulse.scale.setScalar(1+.05*Math.sin(clock*4))
 for(let j=effects.length-1;j>=0;j--){
  const f=effects[j];f.time+=dt*1.3
  if(f.time>=1){f.object.removeFromParent();f.object.geometry.dispose();f.object.material.dispose();effects.splice(j,1)}
  else f.move(f.time)
 }
 for(let j=floating.length-1;j>=0;j--){
  const f=floating[j],p=project(f.pos);f.el.style.left=p.x+'px';f.el.style.top=p.y+'px'
  if(performance.now()>f.until){f.el.remove();floating.splice(j,1)}
 }
 renderer.render(scene,camera)
}
function fatal(error){
 console.error(error);$('loading').hidden=false;$('status').textContent='战场加载或运行失败 · '+error.message
}
async function boot(){
 renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,alpha:true})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08
 renderer.setSize(104,104,false)
 world=valley(scene)
 lib=await library((n,total)=>{document.querySelector('progress').value=n;$('status').textContent='装配角色　'+n+' / '+total})
 actors=game.units.map(u=>new Actor(lib,u,scene))
 const portraits={}
 for(const a of actors){
  const u=a.unit
  if(!portraits[u.model])portraits[u.model]=a.portrait(renderer)
  rings.push(ring(.62,color(u),.047))
  shadows.push(contact())
  ahead.push(ring(.75,0xffd26a,.04))
 }
 ui=hud(game,actors,portraits,select,inspect,html=>{holdTip=!!html;$('tip').innerHTML=html},locate)
 inputs();resize();home();renderUI()
 let prev=performance.now()
 function animate(now){
  try{
   const dt=Math.max(0,Math.min(.12,(now-prev)/1000));prev=now
   update(paused?0:dt*pace)
   requestAnimationFrame(animate)
  }catch(e){fatal(e)}
 }
 update(0)
 $('loading').hidden=true
 window.battleView={game,actors,project,spot,get state(){return {busy,selected,auto,enhanced,pace,center:center.toArray(),radiusNow,followAttacks,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles}}}
 requestAnimationFrame(animate)
}
window.addEventListener('unhandledrejection',e=>fatal(e.reason))
boot().catch(fatal)
