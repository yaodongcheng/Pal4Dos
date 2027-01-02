import * as T from 'three'
import {createGridPlanner,smoothRoute} from '@astra/engine/navigation'
import {monsters} from '../battle/enemy-data.mjs'
import {Actor,library} from '../battle/actors.mjs'
import {dist} from '../battle/battle.mjs'
import {models,chest} from '../battle/expedition.mjs'
import {fieldParty,commitParty} from './journey.mjs'
import {population,region,area,inSight,recruits,collect} from './wild.mjs'
const V=T.Vector3,$=k=>document.getElementById(k)
const cache=new Map(),pending=new Map()
function script(name){
 return new Promise((resolve,reject)=>{
  const s=document.createElement('script')
  s.src=(window.openingMaps?location.pathname.split('/').at(-1).replace(/\.html$/i,'.maps/'):'')+'field/'+name+'.js'
  s.onload=()=>{s.remove();resolve(s.fieldBank)}
  s.onerror=()=>{s.remove();reject(Error('野外分包未找到 '+name))}
  document.head.append(s)
 })
}
window.enemyRig=async (key,marks,payload)=>{
 const job=pending.get(key)
 if(!job)return
 const files=window.localBattle??={},model=key+'.glb',data='foe-'+key+'.json',old=files[model]
 try{
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(payload):Uint8Array.from(atob(payload),c=>c.charCodeAt(0))
  files[model]=URL.createObjectURL(new Blob([bytes]))
  files[data]=URL.createObjectURL(new Blob([JSON.stringify({events:{[key]:marks},portraits:{},weapons:{}})]))
  job.resolve(await library(()=>{},data))
 }catch(e){job.reject(e)}
 finally{
  for(const f of [model,data]){URL.revokeObjectURL(files[f]);delete files[f]}
  if(old)files[model]=old
  pending.delete(key)
 }
}
function loadRig(k){
 if(!cache.has(k)){
  const task=Promise.withResolvers()
  pending.set(k,task);cache.set(k,task.promise)
  script(k).catch(task.reject)
 }
 return cache.get(k)
}
let bank
const effects=()=>bank??=script('effects')
const btn=(id,name)=>'<button data-field="'+id+'">'+name+'</button>'
function pin(p,camera){
 const v=new V(p.x,p.y,p.z).project(camera)
 return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2,visible:v.z>-1&&v.z<1&&Math.abs(v.x)<1&&Math.abs(v.y)<1}
}
function groundRoute(start,to,floor,open){
 const n=77,h=38,b=new Float32Array(n*n),positions=[],step=.45
 for(let i=0;i<b.length;i++){
  const x=start.x+(i%n-h)*step,z=start.z+(Math.floor(i/n)-h)*step
  const y=floor(x,z,start.y+.8)
  const p=positions[i]=new V(x,y,z)
  if(Number.isFinite(y)&&Math.abs(y-start.y)<2.5&&open(p))b[i]=1
 }
 const from=h*n+h,dx=Math.round((to.x-start.x)/step),dz=Math.round((to.z-start.z)/step)
 if(Math.abs(dx)>h||Math.abs(dz)>h)return []
 positions[from]=start.clone();b[from]=1
 const ok=(a,c)=>Math.abs(positions[a].y-positions[c].y)<.36
 const result=createGridPlanner(n,n,b)(from,from+dz*n+dx,{bias:1,extra:(a,c)=>ok(a,c)?0:Infinity})
 if(!result.path)return []
 const line=result.path.map(i=>positions[i])
 return smoothRoute(line.map(p=>[p.x,p.z]),([ax,az],[x,z],i)=>{
  const y=floor(x,z,line[i].y),prev=floor(ax,az,line[i-1]?.y??y)
  return Number.isFinite(y)&&Math.abs(y-prev)<.36&&Math.abs(y-line[i].y)<.36&&open({x,z})
 }).map(([x,z],i)=>new V(x,floor(x,z,line[i].y),z))
}
export function fieldView({pack,world,scene,camera,state,player,npc,save,stop,launch,menu,options,follow,error}){
 const d=pack.rules,catalog=population(pack,d)
 const overlay=document.createElement('aside'),panel=document.createElement('dialog')
 overlay.id='wildHud';panel.id='wildPanel'
 document.body.append(overlay,panel)
 const tip=document.createElement('output')
 tip.id='wildTip';overlay.append(tip)
 const root=new T.Group();scene.add(root)
 const marker=new T.Mesh(new T.RingGeometry(.33,.39,36),new T.MeshBasicMaterial({color:0xffdc84,depthTest:false,transparent:true,opacity:.87}))
 marker.rotation.x=-Math.PI/2;marker.renderOrder=12;marker.visible=false;root.add(marker)
 let id,ledger,owner,chosen,route=[],tags=[],foes=[],things=[],moving=false,split=new Set(),suppress=0,until=0,dirty=false,hot=null
 const selected=()=>chosen??state().leader
 const pos=()=>player(selected()).group.position
 const floor=(x,z,h)=>world().floor(x,z,h)
 const blocked=p=>things.some(t=>t.type==='cask'&&dist(p,t)<.64)
 const clear=(a,b)=>world().sight?.(a,b)??true
 const active=()=>state()?.finished&&owner===state().journey&&id===state().scene
 function say(s){tip.textContent=s;until=performance.now()+2800}
 function cancel(){route=[];marker.visible=false;moving=false;hot=null}
 function detach(){
  cancel()
  if(panel.open)panel.close()
  for(const t of tags)t.remove()
  for(const a of [...foes,...things]){
   a.actor?.group.removeFromParent()
   if(a.obj){a.obj.removeFromParent();a.obj.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}
  }
  tags=[];foes=[];things=[];owner=null;split.clear();chosen=null;overlay.hidden=true
 }
 function tag(a,text){
  const t=document.createElement('button');t.className='wildTag '+a.type;t.textContent=text;t.dataset.key=a.key
  t.onclick=()=>touch(a);overlay.append(t);tags.push(t);a.tag=t
 }
 function prop(t){
  const g=new T.Group(),box=(w,h,l,y,color)=>{
   const m=new T.Mesh(new T.BoxGeometry(w,h,l),new T.MeshStandardMaterial({color,roughness:.68}))
   m.position.y=y;g.add(m);return m
  }
  if(t.type==='cask'||t.type==='chest'){
   if(t.type==='cask'){
    const band=(r,h,y,color)=>{
     const mesh=new T.Mesh(new T.CylinderGeometry(r,r,h,16),new T.MeshStandardMaterial({color,roughness:.62}))
     mesh.position.y=y;g.add(mesh)
    }
    for(let i=0;i<16;i++){
     const a=i*Math.PI/8,stave=box(.143,.86,.046,.43,i%2?0x884930:0x64331b)
     stave.position.x=.345*Math.sin(a);stave.position.z=.345*Math.cos(a);stave.rotation.y=a
    }
    band(.345,.86,.43,0x64371a)
    for(const y of [.08,.43,.79])band(.38,.065,y,0x423e39)
    band(.055,.025,.88,0xc09754)
   }else{
   const w=1.03,h=.61
   box(w,h,.64,h/2,0x754329)
   for(const y of [.08,h-.1])box(w+.04,.076,.68,y,0x967141)
   box(.14,.16,.7,h-.16,0xc8964c)
   }
  }else if(t.type==='oil'){
   for(let i=0;i<5;i++){
    const m=new T.Mesh(new T.CircleGeometry(.66,26),new T.MeshBasicMaterial({color:0x302114,transparent:true,opacity:.48,depthWrite:false}))
    const x=.44*Math.cos(i*1.25),z=.44*Math.sin(i*1.25)
    m.rotation.x=-Math.PI/2;m.position.set(x,.055,z);g.add(m)
   }
  }else{
   const m=box(.18,.18,.18,.29,t.type==='loot'?0xf6c35b:0x9cebb2)
   m.material.emissive.setHex(t.type==='loot'?0xb66516:0x358f5e);m.rotation.set(.6,.4,.7)
  }
  g.position.set(t.x,t.y,t.z);root.add(g);t.obj=g
 }
 function add(t,text){
  if(ledger.claimed[t.key])return
  if(t.type!=='shop')prop(t)
  tag(t,text);things.push(t)
 }
 function bind(){
  detach()
  const s=state()
  owner=s.journey;id=s.scene;ledger=area(owner,id);overlay.hidden=false
  const here=player().group.position
  ledger.rest??=here.toArray()
  ledger.seen??={}
  const key=region(id),places=catalog.maps[key]||[],meta=pack.scenes[id]
  const actions=document.createElement('div')
  actions.className='fieldTools'
  actions.innerHTML=btn('map','舆图 M')+btn('journal','任务 J')+btn('team','队伍')
  actions.onclick=e=>{if(e.target.dataset.field)show(e.target.dataset.field)}
  overlay.append(actions);tags.push(actions)
  const local=ledger
  for(const src of places){
   const k=src.key,dead=ledger.dead[k]
   if(dead){add({...src,...dead,type:'loot'},src.name+' · 搜刮');continue}
   const m={...src,type:'foe',home:src,phase:0}
   const y=floor(m.x,m.z,m.y+.22)
   if(Number.isFinite(y)&&Math.abs(y-m.y)<1.5)m.y=y
   foes.push(m)
   loadRig(m.model).then(lib=>{
    if(local!==ledger||!foes.includes(m))return
    const unit={id:0,...m,enemy:true,floor:()=>m.y}
    m.actor=new Actor(lib,unit,root,m.model,{})
    tag(m,m.name+' · '+d.foes[m.monsterId].level+'级')
   }).catch(error)
  }
  const spots=meta.objects.filter(o=>o.type===7&&!o.script&&o.flags[0])
  for(const [index,o] of spots.entries()){
   const [x,y,z]=o.position.map(n=>n*.025)
   const type=index===0?'chest':'herb'
   add({key:key+'/'+o.name,type,x,y,z},type==='chest'?'宝箱':'采集')
  }
  if(places.length){
   for(const [i,m] of places.entries()){
    if(i%5)continue
    const k=m.key+'/cask'
    const stored=ledger.objects[k]
    if(stored?.broken){
     if(!stored.spent){
      const t={...stored,key:k,type:'oil'}
      prop(t);things.push(t)
     }
     continue
    }
    const {x,z}=ledger.objects[k]??{x:m.x+1.55,z:m.z+.85}
    const y=floor(x,z,m.y)
    if(Number.isFinite(y)&&Math.abs(y-m.y)<.6)add({type:'cask',key:k,x,y,z},'油桶')
   }
  }
  const town=id.split('/')[0]
  if(d.stores[town]){
   const found=meta.npcs.find(n=>n.visible&&/^4\d{3}$/.test(n.name)&&n.key&&npc(n.name)?.group.visible)
   if(found){const {x,y,z}=npc(found.name).group.position;add({key:'merchant',x,y,z,type:'shop'},'商人 · 交易')}
  }
  suppress=performance.now()+2400
 }
 function go(p,then){
  const a=pos()
  route=groundRoute(a,p,floor,q=>!blocked(q)||dist(q,a)<.8)
  if(!route.length){say('没有可走的路径');return}
  if(then)while(route.length>1&&dist(route.at(-2),p)<1.45)route.pop()
  const end=route.at(-1)
  marker.position.copy(end);marker.position.y+=.07;marker.visible=true
  route.shift();hot=then;moving=true
 }
 function click(e){
  if(!active()||panel.open)return
  const ray=new T.Raycaster()
  ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
  const t=[...foes,...things].find(t=>t.type!=='oil'&&ray.ray.distanceToPoint(new V(t.x,t.y+(t.actor?.83:.39),t.z))<.62)
  if(t)return touch(t)
  const hit=ray.intersectObjects(world().root.children,false).find(r=>Math.abs(r.point.y-pos().y)<2&&Math.abs(r.face.normal.y)>.5)
  if(hit)go(hit.point)
  else say('请选择可行走地面')
 }
 function touch(t){
  if(!active()||panel.open||ledger.claimed[t.key])return
  cancel()
  const p=pos()
  if(t.type==='foe'){
   if(dist(p,t)>9||Math.abs(p.y-t.y)>2.1||!clear(p,t))return say('请靠近到 9 米内并保持视线畅通')
   return engage(t,true)
  }
  if(dist(p,t)>2.4||Math.abs(p.y-t.y)>1.5)return go(new V(t.x,t.y,t.z),()=>touch(t))
  if(t.type==='shop')return show('shop')
  if(t.type==='cask')return show('cask',t)
  const g=fieldParty(d,owner),u=g.units.find(h=>h.model===models[selected()])
  if(t.type==='loot'){
   if(!collect(g,ledger,t,u))return
   say('获得 '+t.gold+' 钱　'+t.loot.map(k=>d.propsCatalog[k].name).join('、'))
  }else{
   const contents=t.type==='chest'?{gold:40,materials:[[3131,2]]}:{materials:[[3169,1]]}
   if(!chest(g,t.key,contents))return
   ledger.claimed[t.key]=true;say(t.type==='chest'?'获得 40 钱、赤铁石 × 2':'获得木炭 × 1')
  }
  commitParty(g,owner);save()
  t.obj.removeFromParent();t.tag.remove();things=things.filter(q=>q!==t)
 }
 function engage(m,initiated){
  if(!active()||!m.actor)return
  const p=pos().clone()
  const enemies=recruits(m,foes.filter(x=>x.actor),clear)
  const origin=p.clone().lerp(new V(m.x,m.y,m.z),.5)
  const within=a=>Math.abs(a.x-origin.x)<10.5&&Math.abs(a.z-origin.z)<7.6&&Math.abs(a.y-origin.y)<2.2
  const party=[selected(),...owner.team.filter(i=>i!==selected())].filter(i=>{
   const a=player(i)
   return a?.group.visible&&within(a.group.position)&&owner.travel?.heroes[models[i]]?.hp!==0
  })
  const group=enemies.filter(within)
  if(!group.length||!party.length)return
  const allies=party.map(i=>{const a=player(i).group;return {i,...a.position,yaw:a.rotation.y}})
  const local=q=>new V(q.x+origin.x,0,q.z+origin.z)
  const height=(x,z)=>floor(x+origin.x,z+origin.z,origin.y+.8)-origin.y
  const visible=(a,b)=>{const v=local(a),w=local(b);v.y=height(a.x,a.z)+origin.y;w.y=height(b.x,b.z)+origin.y;return clear(v,w)}
  const actors=party.map(i=>player(i)).concat(group.map(q=>q.actor))
  const surfaces=things.filter(t=>t.type==='oil').map(({key,x,z})=>({key,x,z,kind:'oil'}))
  const summons=new Map()
  const prepareSummons=async id=>{
   const model=monsters[id].model
   if(!summons.has(model))summons.set(model,await loadRig(model))
  }
  const request={prepareSummons,summons,arena:'field',ceiling:world().ceiling,scene:id,label:pack.scenes[id].label,scene3d:scene,origin,ledger,foes:group,allies,actors,
   blocks:things.filter(t=>t.type==='cask'),surfaces,initiated,detected:group.some(q=>inSight(q,p,clear)),
   eye:camera.position.clone().sub(origin),focus:p.clone().sub(origin),floor:height,sight:visible,effects}
  cancel();overlay.hidden=true;dirty=false
  launch(request).then(game=>{
   const gain=game.paid.reduce((sum,t)=>sum+t.xp,0)
   bind();save()
   if(gain)say('全队经验 +'+gain+'　·　点击战利品搜刮')
  }).catch(error)
 }
 function show(mode,t){
  if(!active())return
  cancel();stop()
  const s=state(),p=pos(),meta=pack.scenes[id]
  let body='',title=meta.label
  if(mode==='team'){
   title='队伍 · 行动方式'
   body=owner.team.map(i=>btn('lead'+i,(selected()===i?'◆ ':'')+d.heroes[models[i]].name)+btn('split'+i,split.has(i)?'重新跟随':'独立行动')+'<br>').join('')
  }else if(mode==='shop'){
   title='商人'
   body='<p>购入、出售、回购与图谱锻造。</p>'+btn('trade','交易与锻造')
  }else if(mode==='cask'){
   title='油桶'
   body='<p>推动可调整掩体位置。击破后油会留在地面，遇火燃烧。</p>'+btn('push','推开')+btn('break','击破')
  }else if(mode==='journal'){
   title='任务日志 · 全队经验 '+(owner.travel?.teamXp??0)
   body='<h3>当前线索</h3>'+options().map(e=>'<p>◇　'+e.label+'</p>').join('')+
    '<h3>已完成</h3>'+(s.logbook||[]).slice().reverse().map(e=>'<p>✓　'+e+'</p>').join('')+
    '<p>本区域野外经验　'+ledger.total+' / '+(catalog.maps[region(id)]||[]).reduce((n,a)=>n+a.xp,0)+'</p>'
  }else{
   body='<canvas width="600" height="336"></canvas><p>金色为队伍，红色为敌人，青色为物件，菱形为剧情地点。单击标记，右键撤销。</p>'+btn('back','返回落脚处')
  }
  panel.innerHTML='<header>'+title+btn('close','×')+'</header>'+body
  if(!panel.open)panel.showModal()
  if(mode==='map')drawMap(panel.querySelector('canvas'))
  panel.onclick=e=>{
   const k=e.target.dataset.field
   if(!k)return
   if(k.startsWith('split')){
    const i=+k.slice(-1)
    if(split.has(i))split.delete(i);else split.add(i)
    return show(mode)
   }
   panel.close()
   if(k.startsWith('lead')){
    const i=+k.slice(-1)
    if(player(i)?.group.visible)chosen=i
    else say('该队员尚未入场')
   }
   if(k==='trade')menu('g')
   if(k==='back'){
    if(foes.some(m=>dist(m,p)<6||dist(m,{x:ledger.rest[0],z:ledger.rest[2]})<6))return say('附近有敌人，无法返回')
    const delta=new V(...ledger.rest).sub(p)
    for(const i of owner.team){
     const a=player(i)
     if(!a?.group.visible||i!==selected()&&split.has(i))continue
     const q=a.group.position.clone().add(delta),y=floor(q.x,q.z,q.y)
     if(Number.isFinite(y)&&Math.abs(y-q.y)<.9){q.y=y;a.group.position.copy(q)}
    }
    save()
   }
   if(k==='push'||k==='break'){
    const n=Math.max(.01,dist(t,p)),x=t.x+(t.x-p.x)*1.4/n,z=t.z+(t.z-p.z)*1.4/n,y=floor(x,z,t.y)
    if(k==='push'&&(!Number.isFinite(y)||Math.abs(y-t.y)>.38||!clear(t,{x,y,z})||foes.some(m=>dist(m,{x,z})<1)))return say('这里无法推动')
    ledger.objects[t.key]=k==='break'?{x:t.x,y:t.y,z:t.z,broken:true}:{x,z}
    if(k==='break')say('油桶破裂 · 地面可被引燃')
    save();bind()
   }
  }
 }
 function drawMap(c){
  const ctx=c.getContext('2d'),a=pos(),scale=10
  const seen=Object.values(ledger.seen)
  const distance=(x,z)=>Math.min(...seen.map(([i,j])=>Math.hypot(i-x,j-z)))
  const terrain=document.createElement('canvas')
  terrain.width=c.width;terrain.height=c.height
  const b=terrain.getContext('2d')
  b.fillStyle='#110f10';b.fillRect(0,0,600,336)
  const visible=new Set()
  for(const [i,j] of seen){
   const cx=Math.round((i-a.x)*scale/4+75),cy=Math.round((j-a.z)*scale/4+42)
   for(let y=Math.max(0,cy-27);y<=Math.min(83,cy+27);y++)
    for(let x=Math.max(0,cx-27);x<=Math.min(149,cx+27);x++)visible.add(y*150+x)
  }
  for(const k of visible){
   const x=k%150*4,z=Math.floor(k/150)*4,rx=a.x+(x-300)/scale,rz=a.z+(z-168)/scale
   const d=distance(rx,rz)
   if(d>=10.5)continue
   const h=floor(rx,rz,a.y+1.6),rise=Math.abs(h-a.y)
   const slope=Number.isFinite(h)?Math.abs(h-floor(rx-.42,rz,h)):Infinity
   const light=rise>2.4||!Number.isFinite(slope)?13:slope>.38?22:41+5*(h-a.y)-slope*38
   b.fillStyle='hsl(38 27% '+light+'% / '+Math.min(1,(10.5-d)/2.4)+')'
   b.fillRect(x,z,4,4)
  }
  const dot=(x,z,r,color,diamond=false)=>{
   ctx.save();ctx.translate(300+(x-a.x)*scale,168+(z-a.z)*scale)
   ctx.fillStyle=color;ctx.strokeStyle='#291a10';ctx.lineWidth=1.7;ctx.beginPath()
   if(diamond){ctx.rotate(Math.PI/4);ctx.rect(-r,-r,r*2,r*2)}
   else ctx.arc(0,0,r,0,Math.PI*2)
   ctx.fill();ctx.stroke();ctx.restore()
  }
  function draw(){
   ctx.drawImage(terrain,0,0)
   ctx.fillStyle='#e4c99a';ctx.font='16px serif';ctx.fillText('北',567,26)
   ctx.fillText('└────┘  5 米',16,318)
   for(const t of [...foes,...things])if(distance(t.x,t.z)<9)dot(t.x,t.z,4.8,t.type==='foe'?'#e85942':'#a2dfc9')
   for(const e of options())for(const t of e.targets||[]){
    if(!t.points?.length)continue
    const [x,,z]=t.points[0].map(n=>n/40)
    if(distance(x,z)<10)dot(x,z,5,'#fff5da',true)
   }
   dot(ledger.rest[0],ledger.rest[2],6,'#ca934c',true)
   for(const q of ledger.marks)dot(...q,5,'#7fcfff',true)
   for(const i of owner.team){
    const actor=player(i)
    if(actor?.group.visible)dot(actor.group.position.x,actor.group.position.z,5,'#e0b15b')
   }
   dot(a.x,a.z,7,'#fff0b5')
   ctx.save();ctx.translate(300,168);ctx.rotate(-player(selected()).group.rotation.y)
   ctx.fillStyle='#fff0b5';ctx.beginPath();ctx.moveTo(-4,7);ctx.lineTo(4,7);ctx.lineTo(0,15);ctx.fill();ctx.restore()
  }
  c.onclick=e=>{ledger.marks.push([a.x+(e.offsetX/c.clientWidth*600-300)/scale,a.z+(e.offsetY/c.clientHeight*336-168)/scale]);draw();save()}
  c.oncontextmenu=e=>{e.preventDefault();ledger.marks.pop();draw();save()}
  draw()
 }
 function observe(){
  if(!active())bind()
  const p=pos(),grid=Math.round(p.x/3)+','+Math.round(p.z/3)
  ledger.seen[grid]??=[p.x,p.z]
 }
 function tick(dt){
  if(!active())bind()
  if(panel.open)return
  const a=player(selected()),p=a.group.position
  if(!a.group.visible)return
  const now=performance.now()
  if(now>until)tip.textContent=''
  observe()
  if(moving){
   const next=route[0]
   if(!next){
    moving=false;marker.visible=false;a.play('C01',true);save()
    const f=hot;hot=null;f?.()
    return
   }
   const d=p.distanceTo(next)
   a.group.rotation.y=Math.atan2(next.x-p.x,next.z-p.z)
   if(a.clip.name!=='C02')a.play('C02',true)
   p.lerp(next,Math.min(1,dt*3/Math.max(.001,d)))
   if(d<=dt*3)route.shift()
   follow(dt)
  }
  for(const t of [...foes,...things]){
   if(!t.tag)continue
   if(t.actor){
    const m=t.home
    t.phase+=dt*.66
    const x=m.x+Math.sin(t.phase)*.9,z=m.z+Math.sin(t.phase*.5)*.55,y=floor(x,z,t.y)
    if(Number.isFinite(y)&&Math.abs(y-t.y)<.22&&!blocked({x,z})){
     t.x=x;t.y=y;t.z=z;t.yaw=m.yaw+Math.sin(t.phase)*.8
     t.actor.group.position.set(x,y,z);t.actor.group.rotation.y=t.yaw
    }
    t.actor.advance(dt)
    if(now>suppress){
     const spotted=[selected(),...owner.team.filter(i=>i!==selected())].find(i=>{
      const actor=player(i)
      return actor?.group.visible&&owner.travel?.heroes[models[i]]?.hp!==0&&inSight(t,actor.group.position,clear)
     })
     if(spotted!=null){chosen=spotted;engage(t,false);return}
    }
   }
   const q=pin({x:t.x,y:t.y+(t.actor?1.8:1.22),z:t.z},camera)
   t.tag.hidden=!q.visible||dist(t,p)>13||Math.abs(t.y-p.y)>3.6||!clear(p,t)
   if(!t.tag.hidden){t.tag.style.left=q.x+'px';t.tag.style.top=q.y+'px'}
  }
 }
 return {tick,observe,detach,cancel,click,show,blocked,selected,split,get paused(){return panel.open},get moving(){return moving},
  get status(){return {id,selected:selected(),foes:foes.map(({key,x,y,z})=>({key,x,y,z})),things:things.map(({key,x,y,z,type})=>({key,x,y,z,type}))}}}
}
