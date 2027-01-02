import * as T from 'three'
import {createCasting} from '../battle/casting.mjs'
import {aura,swordResponse} from '../battle/aura.mjs'
import {has,describe,states,stateName,restriction,linkedSummary} from '../battle/affinities.mjs'
import {Actor,wardrobe} from '../battle/actors.mjs'
import {incense,traits} from '../battle/party.mjs'
import {skillIcon} from '../battle/art.mjs'
import {windows} from '../battle/windows.mjs'
import {fieldProps} from '../battle/field.mjs'
import {skills,point,cell,land,colors,dist} from '../battle/battle.mjs'
import {surfaceLayers} from '../battle/valley.mjs'
import {fieldParty,commitParty} from './journey.mjs'
import {WildBattle} from './wild.mjs'
import {CaveBattle,teach,mastered} from './cave.mjs'

const $=id=>document.getElementById(id)
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const button=(cmd,label,disabled=false)=>'<button data-action="'+cmd+'" '+(disabled?'disabled':'')+'>'+label+'</button>'

export function encounters({lib,renderer,load,rules}){
 const hud=$('encounterHud'),mountModel=wardrobe(lib)
 // During AI turns the tactical camera stays wide and the player cannot act.
 const speed=u=>u.enemy?3:1.6
 let board=null,active=null,wildBoard=null,fieldRequest
 for(const name of ['commands','techniques','spells']){
  document.documentElement.style.setProperty('--'+name,'url("'+(window.localBattle?.[name+'.png']||'./'+name+'.png')+'")')
 }
 function inventory(game,signal,redraw,resume,lock,lesson=false,pause=()=>{}){
  return windows({game,signal,portraits:lib.heads,illustrations:lib.illustrations,mountModel,
   pause,panel:()=>{},redraw,lock,resume,
   allow:key=>['Escape','i','k'].includes(key)&&(!lesson||key!=='k'||game.units.some(u=>u.known?.length))})
 }
 async function lesson(request,journey,persist){
  const game=new CaveBattle(request,journey)
  game.explore=true
  game.index=game.order.findIndex(u=>!u.enemy&&u.hp>0)
  if(game.index<0)throw Error('教学没有可用队员')
  teach(game)
  const controller=new AbortController()
  hud.hidden=false;hud.dataset.phase='study'
  await new Promise(resolve=>{
   function save(){
    game.save(journey);persist()
    hud.innerHTML='<aside class="studyGuide"><strong>五灵仙术</strong><span>'+
     (mastered(journey)?'已学会仙术 · 可按 K 查看招式':'选中学习者，右键背包中的书册，选择「学习技能」')+
     '</span>'+button('continue',mastered(journey)?'继续剧情':'暂不学习')+'</aside>'
    hud.querySelector('button').onclick=()=>open('Escape')
   }
   const open=inventory(game,controller.signal,save,()=>{save();resolve()},()=>false,true)
   open('i')
  })
  controller.abort()
  hud.hidden=true;hud.replaceChildren();hud.dataset.phase=''
 }
 async function makeBoard(arena,wild=false){
  const map=wild?{root:new T.Group()}:await load(arena),scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.05,120)
  map.root.visible=true
  // Leave the ceiling outside the tactical view, including on narrow screens.
  const ceiling=new T.Plane(vec(0,-1,0),5)
  for(const mesh of map.root.children)mesh.material.clippingPlanes=[ceiling]
  if(!wild)scene.add(map.root,new T.HemisphereLight(0xe5f4ff,0xa2a8bd,1.65))
  const light=new T.DirectionalLight(0xffe8bf,2.3)
  light.position.set(-6,10,5);if(!wild)scene.add(light)
  scene.background=new T.Color(0x141721)
  scene.fog=new T.Fog(0x161927,16,36)
  const floor=(x,z)=>wild?fieldRequest.floor(x,z):map.floor(x,z,.18)
  const noise=new T.DataTexture(Uint8Array.from({length:128*128*4},()=>Math.random()*256),128,128)
  noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.needsUpdate=true
  const time={value:0}
  const surfaces=surfaceLayers(scene,noise,time,(x,z)=>floor(x,z)||0,()=>false,Math.random)
  const ring=(r,color)=>{
   const m=new T.Mesh(new T.RingGeometry(r*.93,r,56),new T.MeshBasicMaterial({color,transparent:true,opacity:.9,side:T.DoubleSide,depthTest:false}))
   m.rotation.x=-Math.PI/2;m.renderOrder=3;scene.add(m);return m
  }
  const aim=ring(1,0xffdb85),markers=[],cast=[]
  const casting=await createCasting(scene,(p,h)=>vec(p.x,(floor(p.x,p.z)||0)+h,p.z),wild?await fieldRequest.effects():null)
  return {arena,map,camera,scene,floor,time,casting,surfaces,cast,ring,markers,aim}
 }
 async function fight(request,journey){
  const arena=request.arena??'M01'
  const wild=arena==='field',previous=board,homes=[]
  if(wild){
   fieldRequest=request
   board=wildBoard??=await makeBoard(arena,true)
   if(request.ceiling)request.ceiling.constant=3.6
   board.scene.background=request.scene3d.background
   board.scene.fog=request.scene3d.fog
   request.scene3d.position.copy(request.origin).negate()
   board.scene.add(request.scene3d)
   board.start=performance.now()
  }else if(board?.arena!==arena)board=await makeBoard(arena)
  const {scene,camera,cast,markers,aim,ring,floor,casting}=board
  const controller=new AbortController(),{signal}=controller
  let game,field,selected,acting=false,notice='',resolveBattle,preview='',open,bag
  const done=new Promise(resolve=>{resolveBattle=resolve})
  const idle=a=>a.play('Z01',true)
  const living=()=>game.units.filter(u=>u.hp>0)
  function clearPreview(){
   aim.visible=false;field.show()
   for(const v of game.units){
    markers[v.id].material.color.set(v===game.actor?0xffe69c:v.enemy?0xde7861:0x6ccbc4)
   }
  }
  function cancel(){
   casting.stop()
   selected='move';notice=game.log[0]||'';clearPreview()
  }
  function select(key){
   clearPreview()
   selected=key
   const u=game.actor,s=skills[key]
   casting.aim(cast[u.id],s,speed(u))
   notice=s.desc;draw()
  }
  function reset(){
   casting.clear()
   bag?.abort();bag=new AbortController()
   game=wild?new WildBattle(request,journey,rules):new CaveBattle(request,journey,floor,rules)
   for(const summoned of cast.splice(game.units.length))summoned.group.removeFromParent()
   markers.forEach(m=>m.visible=false)
   if(board.field)board.field.reset(game)
   field=board.field??=fieldProps(game,scene)
   field.heat()
   for(const u of game.units){
    if(!cast[u.id]){
     const actual=wild&&request.actors[u.id]
     if(actual){
      homes.push({a:actual,parent:actual.group.parent,unit:actual.unit})
      scene.add(actual.group)
     }
     cast[u.id]=actual||new Actor(lib,u,scene)
     markers[u.id]??=ring(.54,u.enemy?0xef9276:0x72ded3)
    }
    const a=cast[u.id]
    aura(a,0,0,false);a.unit=u;a.group.visible=true;a.place(u);idle(a)
   }
   selected='move';notice=game.log[0];acting=false;aim.visible=false
   open=inventory(game,bag.signal,draw,draw,()=>acting||!!game.result,false,paused=>{if(paused)cancel()})
   active={game,draw,get selected(){return selected}};draw()
   if(wild&&(game.actor.enemy||game.forced))act('auto')
  }
  function draw(){
   const u=game.actor
   hud.dataset.phase=game.result&&!acting?'result':'combat'
   hud.dataset.enemy=game.mode;hud.dataset.round=game.round
   hud.dataset.turn=acting?'busy':String(u?.id)
   const order=game.order.map(v=>'<span class="'+(v===u?'current ':'')+(v.enemy?'enemy':'ally')+(v.hp?'':' down')+'">'+v.name+'</span>').join('')
   let bar=''
   if(game.result&&!acting){
    const failed=game.result==='败北'
    bar='<strong>'+(failed?'队伍倒下了':game.result==='撤离'?'脱离战斗':!game.limit?'战斗胜利':'坚持至第 '+game.round+' 回合 · 战斗结束')+'</strong>'+button(failed?'retry':'return',failed?'重试本场':wild?'返回探索':'继续剧情')
   }else if(acting||u.enemy||game.forced)bar='<strong>'+notice+'</strong>'
   else{
    const actions=[...u.bar.filter(Boolean),'guard'].map(k=>{
     const s=game.system?.skill(u,skills[k])??skills[k],cost=s.ap?s.ap+' AP':'按距离'
     const denial=restriction(u,s),missing=incense(u,s)?.missing,locked=denial||missing||s.effect==='sword'&&!u.status.sword
     return button(k,skillIcon(s.id??k)+'<span>'+s.title+'<small>'+(denial||missing?'不可用':locked?'需五灵归宗':cost)+'</small></span>',locked||s.ap>u.ap||u.used.has(k)||u.cooldowns[k])
    }).join('')
    bar='<img class="readerPic" src="'+lib.heads[u.model]+'"><strong>'+u.name+'<small>'+u.ap+' / 6 AP</small></strong>'+actions+
        button('book','招式 K')+(wild?button('retreat','撤离',!game.canWithdraw()):'')+button('end','结束回合')
   }
   const title=game.limit?'石沉溪洞　·　'+(game.mode===2579?'初遇魁召':'再战魁召'):game.chapter.area+'　·　'+game.chapter.name
   const progress=game.limit?'坚守　'+game.round+' / '+game.limit+' 回合':'第 '+game.round+' 回合'
   hud.innerHTML='<header><strong>'+title+'</strong><span>'+progress+'</span></header>'+
    '<div class="caveOrder">'+order+'</div><div class="caveLabels">'+living().map(v=>
     '<button class="unitTag '+(v.enemy?'hostile':'friendly')+'" title="'+describe(v,game.units).join(' · ')+'" data-unit="'+v.id+'">'+v.name+'　'+v.hp+'<i style="--health:'+100*v.hp/v.max+'%"></i>'+
     (v.enemy&&!states(v).length&&!Object.keys(v.status).length?'':'<small>'+(v.formal?'定 '+v.resolve+' '+(v.enemy?'':'气 '+v.qi+' 神 '+v.mp+' '):v.enemy?'':'法甲 '+v.ward+' ')+states(v).map(s=>stateName(s)+s.remaining).concat(Object.entries(v.status).map(([k,n])=>(traits[k]??k)+n)).join(' ')+'</small>')+'</button>').join('')+'</div>'+
    '<div class="caveBar"><p id="caveHint">'+(acting?'':notice)+'</p><nav>'+bar+'</nav></div>'
   hud.querySelector('[data-action="'+selected+'"]')?.classList.add('chosen')
   for(const v of game.units){
    const marker=markers[v.id]
    marker.visible=v.hp>0
    marker.material.color.set(v===u?0xffe69c:v.enemy?0xde7861:0x6ccbc4)
   }
   preview=''
  }
  function showHint(text){
   if(text!==preview){$('caveHint').textContent=text;preview=text}
  }
  async function perform(key,p,target){
   const u=game.actor,a=cast[u.id],s=game.system?.skill(u,skills[key])??skills[key]
   const plan=game.plan(key,p,target)
   if(plan.error){showHint(plan.error);return false}
   acting=true;clearPreview()
   if(wild&&s.summon)await request.prepareSummons(s.summon)
   notice=u.name+'　·　'+s.title
   draw()
   if(key==='move'){
    const moved=game.apply(key,p,target)
    swordResponse(cast,game.events)
    a.play(a.main.asset.tracks.has('C03')?'C03':'Z02',true)
    a.transit=moved.departure
    for(const [i,q] of moved.path.slice(1).entries()){
     const start=a.group.position.clone(),end=vec(q.x,floor(q.x,q.z),q.z)
     a.group.rotation.y=Math.atan2(end.x-start.x,end.z-start.z)
     const now=performance.now()
     do{
      await new Promise(requestAnimationFrame)
      a.group.position.lerpVectors(start,end,Math.min(1,(performance.now()-now)/95))
     }while(performance.now()-now<95)
     a.group.position.copy(end)
     for(const e of game.events)if(e.step===i+1&&e.id===u.id&&e.states)a.transit=e.states
    }
    delete a.transit
   }else{
    const rate=speed(u)
    if(dist(p,u)>.01)a.group.rotation.y=Math.atan2(p.x-u.x,p.z-u.z)
    const run=async(seconds,step)=>{
     let t=0,last=performance.now()
     while(t<seconds){
      const now=await new Promise(requestAnimationFrame)
      const dt=Math.min(.15,Math.max(0,(now-last)*rate/1000))
      last=now;t+=dt;step(Math.min(1,t/seconds),dt)
     }
    }
    const apply=()=>{
     const result=game.apply(key,p,target,{stagger:true})
     if(result.error)throw Error(result.error)
     for(const v of game.units.slice(cast.length)){
      cast[v.id]=new Actor(request.summons.get(v.model),v,scene,v.model,{})
      markers[v.id]??=ring(.54,0xef9276)
     }
     swordResponse(cast,game.events)
     draw()
     if(result.nextHit)return ()=>{if(result.nextHit()){swordResponse(cast,game.events);draw()}}
    }
    const feedback=(places,index)=>{
     for(const v of places){
      if(v===u&&s.type!=='heal')continue
      field.flash(vec(v.x,floor(v.x,v.z)+.85,v.z),colors[s.fx]||0xffd17e,index===1?6:3)
      if(v.id!=null&&v!==u&&s.type!=='heal'&&!has(v,'frozen'))cast[v.id].play(v.hp?'Z02':'Z04')
     }
    }
    if(s.source||s.id){
     await casting.fire(a,s,plan.aim??plan.p,plan.targets,run,rate,feedback,apply,plan)
    }else{
     // Basic strikes carry ATK events on the attack clip itself. Guard has
     // no receiver. Never send a spell through the basic-action path.
     const guard=key==='guard'
     if(!guard&&key!=='hit')throw Error('没有演出绑定 '+key)
     a.play(guard?'Z05':'Z03',false,rate)
     const at=guard?0:a.clip.marks.find(m=>m.tag==='ATK')?.t
     if(at==null&&!wild)throw Error('缺少普攻命中点 '+u.model)
     let hit=false
     const duration=Math.max((at??a.clip.duration*.5)+.18,Math.min(a.clip.duration,(at??a.clip.duration*.5)+.52))
     await run(duration,f=>{
      if(!hit&&f*duration>=(at??a.clip.duration*.5)){
       hit=true;apply()
       if(!guard)feedback(plan.targets,1)
      }
     })
    }
   }
   for(const v of game.units){
    const other=cast[v.id]
    other.place(v)
    if(key==='move'&&game.events.some(e=>e.type!=='element'&&e.id===v.id))other.play(v.hp?'Z02':'Z04')
   }
   const byUnit=new Map()
   for(const e of game.events)if(e.msg)byUnit.set(e.id,[...byUnit.get(e.id)??[],e.msg])
   for(const [id,msg] of byUnit){
    const a=cast[id],v=a.unit
    const q=a.group.position.clone().add(vec(0,1.45,0)).project(camera)
    const pop=document.createElement('div')
    pop.className='impactText'
    pop.textContent=msg.slice(-3).join('  ')+(v.hp?'':'　倒下')
    pop.style.cssText='left:'+((q.x+1)*50)+'%;top:'+((1-q.y)*50)+'%;color:'+(v.hp?'#fff1c1':'#ffb6a3')
    document.body.append(pop)
    setTimeout(()=>pop.remove(),1120)
   }
   const messages=game.events.map(e=>game.units[e.id].name+' '+e.msg).join('　')
   notice=messages||game.log[0]
   draw()
   await sleep(messages?490:130)
   for(const v of game.units)if(v.hp&&!has(v,'frozen'))idle(cast[v.id])
   return true
  }
  async function act(key,p,target){
   if(acting||game.result||!$('veil').hidden)return
   if(!skills[key]?.id)cancel()
   if(!['auto','end'].includes(key)&&!await perform(key,p,target))return
   acting=true
   if(key==='end'||!game.actor.hp||!game.actor.ap)game.end()
   while(!game.result&&(game.actor.enemy||game.forced)){
    while(!game.result&&game.actor.hp&&game.actor.ap){
     const move=game.decide(),before=game.actor.ap
     if(!move||!await perform(move.key,move.p,move.target)||game.actor.ap>=before)break
    }
    game.end()
   }
   acting=false;selected='move';draw()
  }
  function targetAt(e){
   const id=e.target.closest('[data-unit]')?.dataset.unit
   if(id!=null)return game.units[id]
   const ray=new T.Raycaster()
   ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
   const hit=ray.ray.intersectPlane(new T.Plane(vec(0,1,0),0),new T.Vector3())
   if(!hit)return null
   if(wild)for(let pass=0;pass<4;pass++){
    const h=floor(hit.x,hit.z)
    if(!Number.isFinite(h))return null
    if(Math.abs(hit.y-h)<.025)break
    if(!ray.ray.intersectPlane(new T.Plane(vec(0,1,0),-h),hit))return null
   }
   const i=cell(hit.x,hit.z)
   if(i<0||!game.base[i])return null
   return (selected!=='move'&&living().find(u=>Math.hypot(hit.x-u.x,hit.z-u.z)<.7))||point(i)
  }
  function focus(e,commit){
   if(acting||game.result||!$('veil').hidden)return
   const p=targetAt(e)
   clearPreview()
   if(!p){showHint(notice);return}
   casting.point(p)
   const target=p.id==null?null:p
   const plan=game.plan(selected,p,target)
   const s=skills[selected]
   const changes=field.preview(s,plan)
   aim.position.set(p.x,floor(p.x,p.z)+.12,p.z);aim.visible=true
   if(!plan.error&&(s.radius||s.shape)&&plan.region?.length)aim.visible=false
   aim.scale.setScalar(s.radius||.5)
   aim.material.color.set(plan.error?0xe0644c:0xf6d185)
   const immune=game.limit&&target?.enemy&&selected==='hit'
   const info=[s.title,plan.cost+' AP']
   if(!plan.error){
    for(const v of plan.targets??[]){
     markers[v.id].material.color.set(s.type==='heal'?0x86ffc0:v.enemy?0xffbc54:0xff6757)
     const note=linkedSummary(plan.linked?.[v.id]??[])
     if(note)info.push(v.name+' '+note)
     if(plan.hunting?.[v.id])info.push('猎兽 +'+plan.hunting[v.id])
     if(s.effect==='sleep')info.push(v.name+' '+(plan.sleep[v.id]||'入眠'))
     const d=plan.defenses?.[v.id]
     if(d?.guard)info.push(v.name+' '+(d.guard==='absorb'?'吸收 +'+d.absorb:'免疫'))
     else if(immune)info.push('敌人吸收物理伤害')
     else if(s.type==='heal')info.push(v.name+' 恢复 '+Math.min(plan.hits[v.id]??plan.damage,v.max-v.hp))
     else if(plan.damage){
      const n=plan.hits[v.id]??plan.damage,blocked=Math.min(n,s.type==='phy'?v.armor:v.ward)
      info.push(v.name+(blocked?' 破甲 '+blocked:'')+' −'+Math.min(v.hp,n-blocked))
     }
    }
    if(plan.contactLoss)info.push('损失 '+plan.contactLoss+' 精')
    for(const c of plan.contacts??[])if(c.changes.length)info.push(game.units[c.id].name+' '+c.changes.join('、'))
    if(changes.length)info.push([...new Set(changes.map(c=>land[c.to]))].join('、'))
   }
   showHint(plan.error||info.join(' · '))
   if(commit&&!plan.error)act(selected,p,target)
  }
  hud.addEventListener('pointermove',e=>{
   if(acting||game.result)return
   if(e.target.closest('nav')){clearPreview();showHint(notice)}
   else focus(e,false)
  },{signal})
  hud.addEventListener('pointerleave',()=>{if(!acting&&!game.result){clearPreview();showHint(notice)}},{signal})
  hud.addEventListener('contextmenu',e=>{e.preventDefault();if(!acting&&!game.result&&$('veil').hidden){cancel();draw()}},{signal})
  hud.addEventListener('click',e=>{
   if(acting)return
   const cmd=e.target.closest('[data-action]')?.dataset.action
   if(cmd==='retry'){reset();return}
   if(wild&&cmd==='retreat'){game.withdraw();draw();return}
   if(cmd==='return'&&game.settle(journey)){resolveBattle();return}
   if(game.result)return
   if(!cmd){if(!e.target.closest('nav'))focus(e,true);return}
   if(cmd==='book'){open('k');return}
   if(cmd==='end'||cmd==='guard'){act(cmd,game.actor,game.actor);return}
   select(cmd)
  },{signal})
  window.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.repeat||!$('veil').hidden||acting||game.result)return
   if(e.code==='Space'){e.preventDefault();act('end')}
   if(e.code==='Escape'){cancel();draw()}
  },{signal})
  hud.hidden=false;reset()
  await done
  casting.clear()
  for(const a of cast)aura(a,0,0,false)
  if(wild){
   request.scene3d.removeFromParent();request.scene3d.position.set(0,0,0)
   for(const {a,parent,unit} of homes){
    parent.add(a.group);a.group.position.add(request.origin)
    a.unit=unit
    a.play(a.main.asset.tracks.has('C01')?'C01':'Z01',true)
   }
   for(const a of cast.slice(homes.length))a.group.removeFromParent()
   cast.length=0
   markers.forEach(m=>m.visible=false);aim.visible=false
   board=previous
   fieldRequest=null
  }
  active=null;controller.abort();bag.abort()
  hud.hidden=true;hud.replaceChildren();hud.dataset.phase=''
  return game
 }
 function render(dt){
  if(!active)return false
  const {game}=active,{scene,camera,markers,cast,surfaces,time}=board
  camera.aspect=innerWidth/innerHeight
  camera.position.set(0,10,12.6).multiplyScalar(Math.max(1,1.35/camera.aspect))
  if(game.mode==='wild'){
   const f=Math.min(1,(performance.now()-board.start)/480)
   camera.position.multiplyScalar(1.18).lerp(fieldRequest.eye,1-f)
   camera.lookAt(vec(0,.35,0).lerp(fieldRequest.focus,1-f))
  }else camera.lookAt(0,.4,0)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  if($('veil').hidden){
   time.value+=dt
   board.casting.tick(dt,speed)
   board.field.tick(time.value)
   const tags=[]
   for(const a of cast){
    if(!board.casting.drives(a))a.advance(dt)
    aura(a,dt,time.value,!game.result)
    const u=a.unit
    markers[u.id].position.copy(a.group.position);markers[u.id].position.y+=.05
    const tag=hud.querySelector('[data-unit="'+u.id+'"]')
    if(!tag)continue
    const p=a.group.position.clone().add(vec(0,u.enemy?3.15:2.15,0)).project(camera)
    const foot=a.group.position.clone().project(camera)
    tags.push({tag,u,x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2,base:(1-foot.y)*innerHeight/2})
   }
   // The near row in M01 projects onto the far row's hands and impact
   // effects. In that case move the tag beside its own shoulder, away
   // from the centre of the cave formation.
   for(const {tag,u,x,y,base} of tags){
    const h=u.enemy?38:56
    const overlaps=tags.some(t=>t.u!==u&&t.y<y&&t.base+12>y-h&&Math.abs(t.x-x)<100)
    let left=x,top=y
    if(overlaps){
     top=y+(base-y)*.48+h*.35
     const space=side=>tags.filter(t=>t.u!==u&&t.y<top+8&&t.base+12>top-h&&Math.abs(t.x-(x+side*99))<103).length
     const side=space(-1)<=space(1)?-1:1
     left=x+side*99
    }
    tag.style.left=T.MathUtils.clamp(left,61,innerWidth-61)+'px'
    tag.style.top=top+'px'
   }
   if(game.surface.dirty.size){surfaces(game.surface);board.field.heat()}
   const clipping=renderer.localClippingEnabled
   renderer.localClippingEnabled=true
   try{renderer.render(scene,camera)}finally{renderer.localClippingEnabled=clipping}
  }
  return true
 }
 function party(journey,k,done,area){
  const g=fieldParty(rules,journey),c=new AbortController()
  g.locationName=area
  const save=()=>commitParty(g,journey)
  const open=windows({game:g,signal:c.signal,portraits:lib.heads,illustrations:lib.illustrations,mountModel,
   pause:()=>{},panel:()=>{},redraw:save,lock:()=>false,allow:key=>['Escape','i','k','g'].includes(key),
   resume:()=>{save();c.abort();done()}})
  open(k)
 }
 function suggestion(){
  const g=active?.game
  if(!g||g.result||g.actor.enemy)return
  const action=g.actor.ap&&g.decide()
  if(!action)return {key:'end'}
  const p=vec(action.p.x,g.mode==='wild'?g.floor(action.p.x,action.p.z):0,action.p.z).project(board.camera)
  return {key:action.key,target:action.target?.id,x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2}
 }
 return {fight,lesson,party,render,suggestion,get battle(){
  if(!active?.game.actor||active.game.result)return null
  const {game,selected}=active,u=game.actor
  return {selected,actor:u.id,ap:u.ap,clip:board.cast[u.id].clip.name,yaw:board.cast[u.id].group.rotation.y,
   casting:board.casting.state,units:game.units.map(v=>({x:v.x,z:v.z,hp:v.hp,ward:v.ward,ground:game.kind(v)}))}
 }}
}
