import * as T from 'three'
import {Actor,library} from './actors.mjs'
import {createCasting} from './casting.mjs'
import {fieldProps} from './field.mjs'
import {summit} from './summit.mjs'
import {aura} from './aura.mjs'
import {states,stateName,linkedSummary,has} from './affinities.mjs'
import {traits} from './party.mjs'
const effectsOf=v=>states(v).map(e=>stateName(e)+' '+e.remaining).concat(Object.entries(v.status).map(([k,n])=>(traits[k]??k)+' '+n))
import {skills,colors,land} from './battle.mjs'
import {monsters} from './enemy-data.mjs'
import {skillIcon as tile} from './art.mjs'
import {entries,scenario,trackKey,issues,groundNames} from './scenario.mjs'
import {clock} from './stunts.mjs'

const $=id=>document.getElementById(id),files=window.localBattle
const read=key=>fetch(files[key]).then(r=>r.json())
const cache=new Map(),pending=new Map(),scene=new T.Scene()
const camera=new T.PerspectiveCamera(35,1,.08,130)
const renderer=new T.WebGLRenderer({antialias:true})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
$('stage').append(renderer.domElement)
for(const name of ['walnut','silk','clasp','commands','emblems','techniques','spells']){
 document.documentElement.style.setProperty('--'+name,'url("'+files[name+'.png']+'")')
}
const spot=(p,h=0)=>new T.Vector3(p.x,.56+h,p.z)
// In the arena use the existing elemental illustrations for boss spells.
const spellTiles={skySword:5523,restore:5001,solarFlame:5010,snow:5004,frostBlade:5000,rain:5005,wangshu:5003,burn:5008,xihe:5011}
const skillIcon=key=>tile(spellTiles[key]??key)
const schools=['水','火','雷','风','土','无属性']
const row=(a,b)=>'<div class="pair"><span>'+a+'</span><strong>'+b+'</strong></div>'
let world,field,cast,plans,notes,gear,info,current,actors=[],chosen,filter='all',list=[],serial=0
let angle=.18,elevation=.44,zoom=1,frame=0,playing=false,auto=false,timer,phase='',progress=0,span=1,marks=[],effectCount=0,commits=0
let wide=false,sound=true
const rate=()=>Number($('speed').value)
const notice=msg=>{$('notice').textContent=msg;$('notice').hidden=!msg}
const idle=a=>a.play('Z01',true)
const allKeys=m=>[...m.keys,'hit']
const getTrack=(id,key)=>plans[trackKey(id,key)]
const gaps=m=>m.keys.some(k=>issues(getTrack(m.id,k)).length)||notes[m.model]?.length

// Keep only the current cast and a small buffer of recently inspected rigs.
window.enemyRig=(key,events,encoded)=>{
 const job=pending.get(key)
 if(!job)return
 const bin=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
 const model=key+'.glb',data=key+'-actor.json'
 files[model]=URL.createObjectURL(new Blob([bin],{type:'model/gltf-binary'}))
 const weapons={}
 const weapon=({'101':'WT05','103':'WL01','105':'WT11',B19:'WT11',B20:'WT05',B21:'WT05'})[key]
 if(weapon)weapons[weapon]=gear[weapon]
 files[data]=URL.createObjectURL(new Blob([JSON.stringify({events:{[key]:events},portraits:{},weapons})],{type:'application/json'}))
 library(()=>{},data).then(lib=>{
  cache.set(key,lib)
  job.resolve(lib)
 },job.reject).finally(()=>{
  for(const f of [model,data]){URL.revokeObjectURL(files[f]);delete files[f]}
  pending.delete(key)
 })
}
function model(key){
 if(cache.has(key))return Promise.resolve(cache.get(key))
 if(pending.has(key))return pending.get(key).promise
 const job=Promise.withResolvers()
 pending.set(key,job)
 const script=document.createElement('script')
 script.src='EnemyArena.models/'+encodeURIComponent(key)+'.js'
 script.onerror=()=>{script.remove();pending.delete(key);job.reject(Error('缺少模型分包 '+key+'，请检查 EnemyArena.models'))}
 script.onload=()=>script.remove()
 document.head.append(script)
 return job.promise
}
function releaseOld(){
 for(const [key,lib] of cache){
  if(cache.size<=7)break
  if(actors.some(a=>a.lib===lib))continue
  cache.delete(key)
  const rig=lib.instantiate(key)
  rig.root.traverse(o=>{
   if(!o.isMesh)return
   o.geometry.dispose();o.material.map?.dispose();o.material.dispose();o.skeleton?.dispose()
  })
 }
}
function roster(){
 const q=$('query').value.trim().toLowerCase()
 list=entries.filter(m=>(filter==='all'||(filter==='boss'?m.boss:filter==='gap'?gaps(m):!m.keys.length))&&m.search.includes(q))
 $('count').textContent=list.length+' / '+entries.length
 $('roster').innerHTML=list.map(m=>'<button data-id="'+m.id+'" class="'+(m===chosen?'on':'')+'" title="'+m.name+' · '+m.model+'"><span>'+m.name+'</span><small>'+(gaps(m)?'<b class="warn">◇ </b>':'')+m.id+'</small></button>').join('')||'<p>未找到敌人</p>'
}
function filteredKeys(m){
 const q=$('query').value.trim().toLowerCase()
 const match=m.keys.filter(k=>skills[k].title.includes(q)||String(skills[k].source).includes(q))
 return q&&match.length?match:allKeys(m)
}
function summary(){
 const {game:g,caster:u,target:v,s,key,plan}=current
 const track=getTrack(chosen.id,key)
 const source=s.source,issuesList=[...issues(track),...notes[chosen.model]??[]]
 const title=s.title==='近击'?'普通攻击':s.title
 $('owner').innerHTML=chosen.name+' <span>'+chosen.id+'</span>'
 $('artName').textContent=title+(source?' · '+source:'')
 $('arts').innerHTML=allKeys(chosen).map(k=>{
  const skill=skills[k],name=skill.title+' '+(skill.source||'')
  return '<button data-key="'+k+'" title="'+name+'" aria-label="'+name+'" class="'+(key===k?'on':'')+'">'+skillIcon(k)+(issues(getTrack(chosen.id,k)).length?'<sup>◇</sup>':'')+'</button>'
 }).join('')
 $('info').innerHTML='<div>'+skillIcon(key)+'<div><h2>'+title+'</h2><small>'+(
  source?schools[s.school]+' · '+({phy:'物理',mag:'法术',heal:'辅助'}[s.type]||'特技'):'物理 · 近身')+'</small></div></div>'+
  row('行动点','<span class="dots">'+'◆'.repeat(plan.cost)+'</span>　'+plan.cost+' AP')+
  row('距离 / 冷却',(s.self?'自身':s.range+' 米')+' / '+(s.cooldown?s.cooldown+' 回合':'无'))+
  row(s.type==='heal'?'回复':'伤害',plan.damage||'—')+
  '<p>'+s.desc+(s.radius?' · 半径 '+s.radius+' 米':'')+(s.terrainText?'<br>'+s.terrainText:'')+'</p>'
 const clip=track?.clip??'Z03'
 const marksList=actors[u.id].rig.asset.tracks.has(clip)?clip:'动作缺失'
 $('resources').innerHTML='<b>'+chosen.model+'　/　'+marksList+'</b><br>'+
  (track?'特效 '+track.layers.length+' 层　音效 '+track.cues.length+' 个<br>':'本体普攻 · 动作攻击点<br>')+
  (!chosen.keys.length?'原表无专招<br>':'')+
  (issuesList.length?'<span class="warn">'+issuesList.join('<br>')+'</span>':'')+
  (source&&!monsters[chosen.id].bindings[source].slot?'<small> 原表 AI 指定</small>':'')
 $('hero').disabled=s.ally&&!s.radius
 $('hero').parentElement.firstChild.textContent=s.ally?'对阵角色':'受招角色'
 $('ward').disabled=!!s.ally
 marks=track?track.hits.map(t=>clock(source,t)):[actors[u.id].rig.asset.bake('Z03').marks.find(e=>e.tag==='ATK')?.t??.42]
 span=Math.max(.1,track?.duration??actors[u.id].rig.asset.bake('Z03').duration,...marks)
 $('markers').innerHTML=marks.map(t=>'<i title="命中 '+t.toFixed(2)+' 秒" style="left:'+100*t/span+'%"></i>').join('')
 $('record').innerHTML=row('目标',v.name)+row('命中',marks.map(t=>t.toFixed(2)).join(' / ')+' 秒')+
  '<span class="good">'+[linkedSummary(plan.linked?.[v.id]??[]),plan.contacts.find(c=>c.id===v.id)?.changes.join('、')||land[g.kind(v)]].filter(Boolean).join(' · ')+'</span>'
}
function record(){
 const {game:g,target:v,caster:u}=current
 $('record').innerHTML=row('受招',v.name)+row('当前精',v.hp+' / '+v.max)+row('剩余 AP',u.ap)+
  '<b>'+g.events.map(e=>g.units[e.id].name+' '+e.msg).join(' · ')+'</b><br>'+
  (u.monsterId!==chosen.id?'换形至 '+u.monsterId+'<br>':'')+
  [land[g.kind(v)],...effectsOf(v)].join(' · ')
}
function refreshLabels(){
 $('labels').innerHTML=actors.map(({unit:v})=>'<div><span class="name">'+v.name+'　'+v.hp+'<i style="--hp:'+100*v.hp/v.max+'%;--ward:'+100*v.ward/Math.max(1,v.capW)+'%"><em></em></i></span>'+
 (effectsOf(v).length?'<small>'+effectsOf(v).join('　')+'</small>':'')+'</div>').join('')
}
function buttons(){
 const busy=playing||!current
 for(const id of ['aim','go','speed'])$(id).disabled=busy
 $('aim').disabled=busy||!current.s.source||commits>0
 $('aim').textContent=cast?.state?.aiming?'取消':'蓄力'
 $('go').textContent=playing?'施放中':commits?'再演一次':cast?.state?.aiming?'释放':'施放'
 $('cycle').setAttribute('aria-pressed',String(auto))
 $('cycle').textContent=auto?'停止':'连播'
}
function error(e){
 playing=false;auto=false;clearTimeout(timer);cast?.clear();buttons()
 notice(e.message);console.error(e)
}
function phaseText(){
 const state=cast?.state
 const message=state?(state.ready?state.phase:'装载特效')+' · '+state.elapsed.toFixed(2)+' 秒':phase
 if($('state').textContent!==message)$('state').textContent=message
 $('line').style.width=(commits&&!playing?100:Math.min(100,(state?.elapsed??progress)*100/span))+'%'
}
function addActor(lib,u){
 const a=new Actor(lib,u,scene)
 a.group.updateMatrixWorld(true)
 const ys=a.rig.bones.map(b=>b.getWorldPosition(new T.Vector3()).y-.56).filter(Number.isFinite)
 a.lift=Math.min(5,Math.max(1.75,...ys)+.22)
 actors.push(a)
 return a
}
function clean(){
 for(const a of actors){
  aura(a,0,0,false)
  a.group.removeFromParent()
  a.group.traverse(o=>o.skeleton?.dispose())
 }
 actors=[]
 $('labels').replaceChildren()
}
async function select(m,key,start=false){
 const token=++serial
 clearTimeout(timer);cast.clear();playing=false;current=null;chosen=m
 buttons();field.show();notice('正在装配 '+m.name+'…')
 for(const b of $('roster').children)b.classList.toggle('on',+b.dataset.id===m.id)
 const draft=scenario(m.id,key,{ground:$('ground').value,ward:+$('ward').value,hero:$('hero').value})
 const {game:g,s,plan}=draft
 const required=new Set(g.units.map(v=>v.model))
 if(s.summon)required.add(monsters[s.summon].model)
 await Promise.all([...required].map(model))
 if(serial!==token)return
 clean()
 current=draft
 for(const v of g.units)addActor(cache.get(v.model),v)
 releaseOld()
 field.reset(g);field.heat();world.updateSurface(g.surface)
 field.preview(s,plan)
 phase='准备就绪';commits=effectCount=progress=0
 refreshLabels();summary();buttons();notice('')
 history.replaceState(null,'','#'+m.id+'/'+(s.source||'hit'))
 if(start||auto)await play()
}
function step(d){
 if(!current||!list.length)return
 const keys=filteredKeys(chosen)
 let i=keys.indexOf(current.key)+d,m=chosen
 if(i<0||i>=keys.length||!list.includes(chosen)){
  const j=list.indexOf(chosen)
  m=list[j<0?0:(j+d+list.length)%list.length]
  i=d===1?0:filteredKeys(m).length-1
 }
 $('roster').querySelector('[data-id="'+m.id+'"]')?.scrollIntoView({block:'nearest'})
 return select(m,filteredKeys(m)[i])
}
function charge(){
 if(!current||playing||commits||!current.s.source)return
 if(cast.state?.aiming)cast.stop()
 else{
  const {s,caster,target}=current
  cast.aim(actors[caster.id],s,rate());cast.point(target)
 }
 buttons()
}
async function play(){
 if(!current||playing)return
 if(commits)return select(chosen,current.key,true)
 const token=serial,{game:g,caster:u,target:v,key,s,plan}=current
 const a=actors[u.id],speed=rate()
 playing=true;buttons();field.show()
 phase='起手'
 const run=async(seconds,fn)=>{
  let t=0,at=performance.now()
  do{
   const now=await new Promise(requestAnimationFrame)
   if(token!==serial)throw Error('已切换')
   const dt=Math.min(.12,Math.max(0,now-at)/1000)*speed
   at=now;t+=dt;progress=t
   fn(Math.min(1,t/Math.max(.001,seconds)),dt)
  }while(t<seconds)
 }
 const apply=()=>{
  if(token!==serial||commits)throw Error('重复命中')
  const outcome=g.apply(key,v,v)
  if(outcome.error)throw Error(outcome.error)
  commits++
  for(const member of g.units.slice(actors.length))addActor(cache.get(member.model),member)
  for(const b of actors)if(b!==a)b.place(b.unit)
  field.heat();world.updateSurface(g.surface)
  record();refreshLabels()
 }
 const feedback=targets=>{
  effectCount++
  for(const p of targets){
   field.flash(spot(p,.92),colors[s.fx]||0xffda93,4)
   const b=actors[p.id]
   if(!b||b===a||s.ally||has(p,'frozen'))continue
   const hit=b.rig.asset.tracks.has('Z04')?'Z04':'Z02'
   b.play(hit,false,1.4)
  }
 }
 try{
  if(s.source)await cast.fire(a,s,plan.aim??plan.p,plan.targets,run,speed,feedback,apply,plan)
  else{
   a.play('Z03',false,speed)
   await run(span,(_,dt)=>{
    if(progress>=marks[0]&&!commits){apply();feedback(plan.targets);phase='收势'}
   })
   idle(a)
  }
  if(token!==serial)return
  for(const b of actors)if(b!==a&&b.unit.hp&&!has(b.unit,'frozen'))idle(b)
  playing=false;phase='命中 '+effectCount+' 次 · 结算 '+commits+' 次'
  buttons()
  if(auto)timer=setTimeout(()=>step(1)?.catch(error),Math.max(1100,1000*(span-marks.at(-1))/speed))
 }catch(e){if(token===serial)throw e}
}
function render(now){
 requestAnimationFrame(render)
 const dt=Math.max(0,Math.min(.12,(now-frame)/1000));frame=now
 const t=now/1000
 const w=innerWidth,h=innerHeight
 if(renderer.domElement.clientWidth!==w||renderer.domElement.clientHeight!==h||camera.aspect!==w/h||!renderer.domElement.dataset.ready){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setSize(w,h)
  renderer.domElement.dataset.ready='1'
 }
 camera.aspect=w/h
 const narrow=w<=760&&!wide
 const space=wide?w:Math.max(250,narrow?w-18:w-$('library').offsetWidth*2-55)
 const bottom=wide?0:h-$('deck').getBoundingClientRect().top
 const top=wide?0:$('library').offsetTop
 const height=Math.max(2,...actors.map(a=>a.lift))
 const radius=Math.max(10.8,14*h/space,2.05*height*h/Math.max(150,h-bottom-(narrow?55:top)))*zoom
 const focus=.56+Math.min(height*.46,1.75)
 camera.position.set(Math.sin(angle)*Math.cos(elevation)*radius,focus+Math.sin(elevation)*radius,Math.cos(angle)*Math.cos(elevation)*radius)
 camera.lookAt(0,focus,0)
 camera.setViewOffset(w,h,0,Math.max(0,(bottom-(narrow?54:top))*.5),w,h)
 camera.updateMatrixWorld()
 world.tick(t);field.tick(t);cast.tick(dt,rate)
 const tags=[]
 for(const a of actors){
  if(!cast.drives(a))a.advance(dt)
  aura(a,dt,t)
  const p=a.group.position.clone().add(new T.Vector3(0,a.lift,0)).project(camera)
  const tag=$('labels').children[a.unit.id]
  if(tag)tags.push({tag,x:Math.round((p.x+1)*w/2),y:Math.round((1-p.y)*h/2),width:tag.offsetWidth,height:tag.offsetHeight})
 }
 // Stack only overlapping labels, keeping the nearer character's bar fixed.
 tags.sort((a,b)=>b.y-a.y)
 for(const [i,t] of tags.entries()){
  for(let j=0;j<i;j++){
   const b=tags[j]
   if(Math.abs(t.x-b.x)<(t.width+b.width)/2 && t.y-t.height<b.y+4)t.y=Math.min(t.y,b.y-b.height-4)
  }
  t.tag.style.transform='translate('+t.x+'px,'+t.y+'px) translate(-50%,-100%)'
 }
 phaseText()
 world.reflect(renderer,camera,actors)
 renderer.render(scene,camera)
}
function manual(){auto=false;clearTimeout(timer);buttons()}
function bind(){
 $('query').oninput=()=>{manual();roster()}
 $('filters').onclick=e=>{
  if(!e.target.dataset.filter)return
  filter=e.target.dataset.filter;manual()
  for(const b of $('filters').children)b.classList.toggle('on',b===e.target)
  roster()
 }
 $('roster').onclick=e=>{
  const b=e.target.closest('[data-id]')
  if(!b)return
  const m=entries.find(m=>m.id===+b.dataset.id)
  manual();select(m,filteredKeys(m)[0]).catch(error)
 }
 $('arts').onclick=e=>{
  const b=e.target.closest('[data-key]')
  if(!b)return
  manual();select(chosen,b.dataset.key).catch(error)
 }
 for(const id of ['hero','ground','ward'])$(id).onchange=()=>{manual();if(current)select(chosen,current.key).catch(error)}
 $('aim').onclick=()=>{manual();charge()}
 $('go').onclick=()=>play().catch(error)
 $('reset').onclick=()=>{manual();if(chosen)select(chosen,current?.key??allKeys(chosen)[0]).catch(error)}
 $('back').onclick=()=>{manual();step(-1)?.catch(error)}
 $('next').onclick=()=>{manual();step(1)?.catch(error)}
 $('cycle').onclick=()=>{
  if(auto)return manual()
  if(!list.length||!current)return
  auto=true;buttons()
  if(!list.includes(chosen)||!filteredKeys(chosen).includes(current.key))select(list[0],filteredKeys(list[0])[0]).catch(error)
  else play().catch(error)
 }
 $('sound').onclick=()=>{
  sound=!sound;cast.setSound(sound)
  $('sound').setAttribute('aria-pressed',String(sound));$('sound').textContent='音效　'+(sound?'开':'关')
 }
 $('wide').onclick=()=>{
  wide=!wide;document.body.classList.toggle('wide',wide)
  $('wide').textContent=wide?'返回':'净屏'
 }
 $('camera').onclick=()=>{zoom=1;angle=.18;elevation=.44}
 const canvas=renderer.domElement
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
 canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return
  angle-=e.movementX*.009;elevation=T.MathUtils.clamp(elevation+e.movementY*.006,.13,1.38)
 }
 canvas.onwheel=e=>{zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.001),.42,1.68)}
 addEventListener('keydown',e=>{
  if(e.repeat||e.target.matches('input,select'))return
  if(e.key==='Escape'){if(wide)$('wide').click();else $('reset').click()}
  if(e.code==='Space'){e.preventDefault();$('go').click()}
  if(e.key==='ArrowRight')$('next').click()
  if(e.key==='ArrowLeft')$('back').click()
 })
}
async function boot(){
 const base=scenario(2598,'frostBlade').game
 ;[world,cast,plans,notes,gear]=await Promise.all([summit(scene,base,{arena:true}),createCasting(scene,spot),read('skill-plans.json'),read('rig-notes.json'),read('gear.json')])
 field=fieldProps(base,scene)
 $('ground').innerHTML=Object.entries(groundNames).map(([k,n])=>'<option value="'+k+'">'+n+'</option>').join('')
 bind();roster();requestAnimationFrame(render)
 const [id,skill]=location.hash.slice(1).split('/')
 const m=entries.find(e=>e.id===Number(id))??entries.find(e=>e.id===2598)
 const key=allKeys(m).find(k=>String(skills[k].source||'hit')===(skill||'5837'))??allKeys(m)[0]
 await select(m,key)
 $('roster').querySelector('.on')?.scrollIntoView({block:'center'})
 window.arena={get current(){return current},get actors(){return actors},get state(){return {playing,commits,effectCount,cast:cast.state,cache:cache.size}}}
}
boot().catch(error)
