import {createHeightField} from '@astra/engine/terrain'
import {createGridPlanner} from '@astra/engine/navigation'
import {createMeshQuery} from '@astra/engine/mesh-query'
import {createSurface} from '@astra/engine/elements'

export const W=45,H=33, dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const cell=(x,z)=>Math.abs(Math.round(x*2))>22||Math.abs(Math.round(z*2))>16?-1:Math.round(x*2)+22+W*(Math.round(z*2)+16)
export const point=i=>({x:(i%W-22)/2,z:(Math.floor(i/W)-16)/2})
export const river=z=>.72*Math.sin(z*.45)
export const bridge=(x,z)=>Math.abs(z)<1.46&&Math.abs(x)<=2.85
export const ford=(x,z)=>Math.abs(z)>=1.46&&Math.abs(x-river(z))<1.23
const smooth=t=>Math.min(1,Math.max(0,t))**2*(3-2*Math.min(1,Math.max(0,t)))
const height=(x,z)=>{
  const bank=smooth((Math.abs(x-river(z))-.95)/1.8)
  const hill=1.52*smooth((-x-3)/5)*smooth((z+1)/4)+1.45*smooth((x-3)/5)*smooth((-z+1)/5)
  const rough=.11*Math.sin(x*1.25)*Math.cos(z)+.07*Math.sin(z*2.4+x)
  return -.28+(.62+rough+hill+Math.pow(Math.max(0,Math.abs(z)-9,Math.abs(x)-12),1.4)*.31)*bank
}
export const field=createHeightField({columns:161,rows:145,spacing:.25,origin:[-20,-18],height})
export const floor=(x,z)=>bridge(x,z)?.54+.18*(1-(x/2.85)**2):Math.max(-.12,field.heightAt(x,z)??0)
export const rocks=[[-3.6,-3.5,1,2.35],[3.95,3.8,1.15,2.4],[-8.8,1.6,1,1.85],[8.5,-2.5,.97,2.3],[6,6.5,.84,1.48],[-6.6,-6.6,1.26,2.55]]
const terrainQuery=createMeshQuery(field.positions,field.indices)
const base=Float32Array.from({length:W*H},(_,i)=>{
  const p=point(i)
  if(rocks.some(([x,z,r])=>dist(p,{x,z})<r+.36))return 0
  if(Math.abs(p.x)<=2.25&&Math.abs(p.z)===1.5)return 0
  return ford(p.x,p.z)?1.4:1
})
export const S={dry:0,water:1,oil:2,fire:3,ice:4,charge:5,stone:6,steam:7}
export const land=['草地','浅水','油脂','燃烧','冰面','电流','岩障','蒸汽']
export const colors=['#e0c088','#60cff6','#bd8539','#ff642d','#b6f7ff','#bb90ff','#cda279','#edfafc']
const mapSlots=[
 ['101','云天河',-4,0,120,42,34,'飞羽箭','arrow'],
 ['B18','归邪',3.5,0,74,31,12,'鬼斩','shove'],
 ['103','韩菱纱',-6.5,-2.5,96,32,28,'烟雨夺魂','stab'],
 ['B19','夙瑶',5,-3,82,16,38,'寒气','ice'],
 ['106','柳梦璃',-7,3,95,26,48,'沉水润心','cure'],
 ['B15','句芒',6.5,2,87,22,16,'流风','wind'],
 ['105','慕容紫英',-4.5,3.5,115,43,35,'三才朝元','nova'],
 ['B20','玄霄',8,-5,96,25,38,'炎咒','fire'],
 ['B18','归邪·影',3,-5,66,26,12,'裂地','shove'],
 ['B21','玄霄·幻身',8,3,86,19,34,'雷咒','bolt']
]
const skill=(title,ap,range,power,type,desc,fx,radius=0)=>({title,ap,range,power,type,desc,fx,radius})
export const skills={
 move:skill('走位',0,0,0,'move','每 2.5 米消耗 1 点。浅水与冰面减速。',0),
 hit:skill('近击',2,2,32,'phy','背后出手提高 50% 伤害。',0),
 arrow:skill('飞羽箭',2,11,38,'phy','远程物理攻击，高处威力提升。',0),
 stab:skill('烟雨夺魂',2,3,46,'phy','近身连击，可背刺。',0),
 cure:skill('沉水润心',2,10,42,'heal','回复友方生命，净化眩晕。',1),
 nova:skill('三才朝元',3,9,39,'mag','剑气覆盖半径 2 米，仅伤敌方。',4,2),
 water:skill('润泽',1,10,0,'ground','铺开水面，遇火产生蒸汽。',1,2.45),
 fire:skill('炎咒',2,9,26,'mag','引燃草地和油脂，融冰。范围内友军也会受伤。',3,1.75),
 ice:skill('寒泉',2,9,21,'mag','冻结水面，破法甲后冻结湿身目标。',4,1.9),
 bolt:skill('雷动',2,10,27,'mag','沿连通水面传导，破法甲后麻痹水中目标。',5,1.1),
 wind:skill('风卷',2,8,19,'mag','推开目标 2.5 米，驱散沿途蒸汽。',1),
 earth:skill('岩障',2,8,0,'ground','升起两轮岩障，阻隔移动和视线。',6,.85),
 shove:skill('震退',2,2.2,23,'phy','推离 2.5 米。撞上障碍或跌落造成额外伤害。',6),
 guard:skill('守势',1,0,0,'self','恢复 14 点双甲，仅每回合一次。',0)
}
export const abilities=u=>['move','hit',u.special,'water','fire','ice','bolt','wind','earth','shove','guard']
const cells=Array.from({length:W*H},(_,i)=>point(i))
const area=(p,r)=>cells.flatMap((q,i)=>dist(p,q)<=r?[i]:[])
const at=u=>cell(u.x,u.z)
const face=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
function unit(slot,i){
 const [model,name,x,z,hp,armor,ward,title,special]=slot,enemy=model.startsWith('B')
 return {id:i,model,name,x,z,hp,max:hp,armor,ward,capA:armor,capW:ward,title,special,enemy,yaw:enemy?-Math.PI/2:Math.PI/2,ap:4,stun:0,react:true,used:new Set()}
}
export class Battle{
 constructor(){
  this.units=mapSlots.map(unit)
  this.round=1;this.index=0;this.log=[];this.result='';this.events=[]
  this.surface=createSurface(W,H)
  cells.forEach(({x,z},i)=>{if(ford(x,z))this.surface.set(i,S.water)})
  for(const p of [{x:4,z:-1},{x:-4,z:2}])for(const i of area(p,1.1))this.surface.set(i,S.oil)
  this.say('击退桥对岸的六名敌人。')
 }
 get actor(){return this.units[this.index]}
 get living(){return this.units.filter(u=>u.hp>0)}
 say(s){this.log.unshift(s);this.log.length=Math.min(24,this.log.length)}
 kind(p){return this.surface.kind[at(p)]||0}
 occupant(p,except){return this.units.find(u=>u!==except&&u.hp>0&&dist(p,u)<.94)}
 open(p,u){return !!base[at(p)]&&this.kind(p)!==S.stone&&!this.occupant(p,u)}
 clear(a,b,wind=false){
  const y=floor(a.x,a.z)+1.3, end=floor(b.x,b.z)+1
  if(terrainQuery.cast([a.x,a.z,y],[b.x,b.z,end]))return false
  const steps=Math.ceil(dist(a,b)*5)
  for(let j=1;j<steps;j++){
   const t=j/steps,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,h=y+(end-y)*t
   const k=this.kind({x,z})
   if(k===S.stone||(!wind&&k===S.steam)||rocks.some(([rx,rz,r,hh])=>Math.hypot(rx-x,rz-z)<r&&floor(rx,rz)+hh>h))return false
  }
  return true
 }
 route(u,p){
  if(!this.open(p,u)||at(u)===at(p))return null
  const weights=base.map((v,i)=>!v||!this.open(cells[i],u)?0:v*([S.fire,S.charge].includes(this.surface.kind[i])?2:this.surface.kind[i]===S.ice?1.75:1))
  const path=createGridPlanner(W,H,weights)(at(u),at(p),{bias:1,extra:(i,j)=>Math.abs(floor(cells[i].x,cells[i].z)-floor(cells[j].x,cells[j].z))> .62?Infinity:0})
  if(path.status!=='found')return null
  return {path:path.path.map(i=>cells[i]),cost:Math.ceil(path.cost/5-1e-7)}
 }
 plan(key,p,target=null){
  const u=this.actor,s=skills[key],bad=error=>({error,key}),one=!s?.radius
  if(!s||this.result||u.hp<=0||!p||at(p)<0)return bad('超出战场')
  if(u.used.has(key))return bad('本回合已使用')
  if(s.type==='self'){p=u;target=u}
  if(target&&(!this.living.includes(target)||dist(p,target)>.01))return bad('目标已改变')
  if(key==='move'){
   const r=this.route(u,p)
   if(!r)return bad('无法通行')
   const threats=this.living.filter(e=>e.enemy!==u.enemy&&e.react&&!e.stun&&r.path.some((q,i)=>i&&dist(q,e)>2&&dist(r.path[i-1],e)<=2))
   return {...r,key,p,threats,error:r.cost>u.ap?'行动点不足':null}
  }
  if(s.ap>u.ap)return bad('行动点不足')
  if(one&&s.type!=='self'&&(!target||(s.type==='heal')!==(u.enemy===target.enemy)))return bad(s.type==='heal'?'请选择队友':'请选择敌人')
  const dh=floor(u.x,u.z)-floor(p.x,p.z),high=dh>.8&&s.range>=5
  if(dist(u,p)>s.range+(high?1.5:0))return bad('距离过远')
  if(key!=='wind'&&dist(u,p)>0&&!this.clear(u,p))return bad('视线受阻')
  if(key==='wind'&&!this.clear(u,p,true))return bad('视线受阻')
  const region=s.radius?area(p,s.radius):[at(p)]
  if(key==='earth'&&(!base[at(p)]||this.living.some(v=>dist(v,p)<1.25)))return bad('岩障需要空地')
  const wet=i=>[S.water,S.charge].includes(this.surface.kind[i])
  if(key==='bolt'){
   const all=new Set(region)
   for(const i of all)if(wet(i))this.surface.neighbors(i,j=>{if(wet(j))all.add(j)})
   region.splice(0,region.length,...all)
  }
  const targets=one?[target]:this.living.filter(v=>region.includes(at(v))&&(key!=='nova'||u.enemy!==v.enemy))
  const back=(key==='hit'||key==='stab')&&Math.cos(face(target,u)-target.yaw)<-.4
  const damage=Math.round(s.power*(back?1.5:high?1.25:1))
  return {key,p:{x:p.x,z:p.z},cost:s.ap,targets,region,damage,high,back}
 }
 lose(u,n,type,cause){
  if(!u.hp)return
  const bar=type==='phy'?'armor':type==='mag'?'ward':null
  const blocked=bar?Math.min(u[bar],n):0
  if(bar)u[bar]-=blocked
  u.hp=Math.max(0,u.hp-n+blocked)
  this.events.push({id:u.id,msg:(blocked?'破甲 '+blocked+' ':'')+(n>blocked?'−'+(n-blocked):''),type,dead:!u.hp})
  if(!u.hp)this.say(u.name+' 倒下了')
  else if(cause)this.say(u.name+' · '+cause+' −'+n)
 }
 hazard(u){
  const k=this.kind(u)
  if(k===S.fire||k===S.charge)this.lose(u,11,'mag',land[k])
 }
 push(u,v){
  const angle=face(u,v),start={x:v.x,z:v.z},before=floor(v.x,v.z)
  for(let j=1;j<=5;j++){
   const p=point(cell(start.x+Math.sin(angle)*j*.5,start.z+Math.cos(angle)*j*.5))
   if(!this.open(p,v)){this.lose(v,12,'phy','撞击');break}
   Object.assign(v,p)
  }
  if(before-floor(v.x,v.z)>.85)this.lose(v,16,'true','跌落')
  this.hazard(v)
 }
 check(){
  if(!this.living.some(u=>u.enemy))this.result='胜利'
  else if(!this.living.some(u=>!u.enemy))this.result='败北'
 }
 apply(key,p,target){
  const plan=this.plan(key,p,target)
  if(plan.error)return plan
  const u=this.actor,s=skills[key]
  this.events=[];u.ap-=plan.cost
  if(!['move','hit'].includes(key))u.used.add(key)
  if(key==='move'){
   const walked=[plan.path[0]]
   for(const q of plan.path.slice(1)){
    for(const e of this.living){
     if(e.enemy!==u.enemy&&e.react&&!e.stun&&dist(e,u)<=2&&dist(e,q)>2){
      e.react=false;this.lose(u,19,'phy',e.name+' 借机攻击')
     }
    }
    if(!u.hp)break
    u.yaw=face(u,q);Object.assign(u,q);walked.push(q)
    if(![S.fire,S.charge].includes(this.kind(walked.at(-2))))this.hazard(u)
    if(!u.hp)break
   }
   plan.path=walked
   this.say(u.name+' 移动 · '+plan.cost+' AP')
  }else if(key==='guard'){
   u.armor=Math.min(u.capA,u.armor+14);u.ward=Math.min(u.capW,u.ward+14);this.say(u.name+' 守势')
  }else{
   if(dist(u,p)>0)u.yaw=face(u,p)
   this.say(u.name+' · '+s.title+(plan.back?' 背刺':'')+(plan.high?' 高地':''))
   if(key==='wind')for(let t=0;t<=1;t+=.03){
    const i=cell(u.x+(p.x-u.x)*t,u.z+(p.z-u.z)*t)
    if(this.surface.kind[i]===S.steam)this.surface.set(i,S.dry)
   }
   for(const v of plan.targets){
    if(s.type==='heal'){
     const amount=Math.min(v.max-v.hp,plan.damage)
     v.hp+=amount;v.stun=0;this.events.push({id:v.id,msg:'+'+amount,type:'heal'});continue
    }
    if(!plan.damage)continue
    const wet=[S.water,S.charge].includes(this.kind(v))
    this.lose(v,plan.damage,s.type)
    if(v.hp&&wet&&!v.ward&&['bolt','ice'].includes(key)){
     v.stun=1;this.events.push({id:v.id,msg:key==='bolt'?'麻痹':'冻结',type:'mag'})
    }
    if(v.hp&&(key==='wind'||key==='shove'))this.push(u,v)
   }
   this.paint(key,plan.region)
  }
  this.check();return plan
 }
 paint(key,region){
  const f=this.surface,cellsToPaint=new Set(region)
  if(key==='fire')for(const i of cellsToPaint)if(f.kind[i]===S.oil)f.neighbors(i,j=>{if(f.kind[j]===S.oil)cellsToPaint.add(j)})
  for(const i of cellsToPaint){
   const k=f.kind[i],wet=k===S.water||k===S.charge
   if(!base[i]||k===S.stone)continue
   let next
   if(key==='water')next=k===S.fire?S.steam:S.water
   if(key==='fire')next=k===S.ice?S.water:wet?S.steam:S.fire
   if(key==='bolt'&&wet)next=S.charge
   if(key==='ice'&&wet)next=S.ice
   if(key==='earth')next=S.stone
   if(key==='wind'&&k===S.steam)next=S.dry
   if(next!=null)f.set(i,next,{duration:next===S.steam?1:2})
  }
 }
 end(){
  this.events=[]
  if(this.result)return
  for(let k=0;k<30;k++){
   this.index++
   if(this.index===this.units.length){
    this.index=0;this.round++
    this.surface.step(1,i=>{const p=cells[i];if(ford(p.x,p.z))this.surface.set(i,S.water)})
    for(const u of this.units)u.react=true
   }
   const u=this.actor
   if(!u.hp)continue
   this.hazard(u);this.check()
   if(this.result)return
   if(!u.hp)continue
   if(u.stun){u.stun--;this.say(u.name+' 受控 · 跳过行动');continue}
   u.ap=4;u.used.clear();return
  }
 }
 // Utility scores use the same plans as the player. Avoid friendly splash.
 decide(){
  const u=this.actor,foes=this.living.filter(v=>v.enemy!==u.enemy).sort((a,b)=>dist(a,u)-dist(b,u))
  let best=null,score=0
  for(const v of foes)for(const key of new Set(['hit',u.special,'bolt','fire','wind'])){
   if(u.enemy&&key!==u.special&&key!=='hit'&&!(key==='bolt'&&this.kind(v)===S.water)&&!(key==='wind'&&u.special==='shove'))continue
   const p=this.plan(key,v,v)
   if(p.error||!p.damage||skills[key].type==='heal')continue
   const value=p.targets.reduce((n,t)=>n+(t.enemy===u.enemy?-2:1)*(p.damage+(t.hp+t[skills[key].type==='phy'?'armor':'ward']<=p.damage?45:0)),0)/p.cost
   if(value>score){score=value;best={key,p:v,target:v}}
  }
  if(best||!u.ap)return best
  const v=foes[0]
  if(!v)return null
  // Reserve AP for the cast. Prefer open high ground over a full sprint into melee.
  const skill=skills[u.special]
  if(u.enemy&&u.ap>skill.ap&&skill.range>3&&!u.used.has(u.special)){
   const reach=(u.ap-skill.ap)*2.5
   const candidates=cells.filter(q=>dist(q,u)<=reach&&dist(q,u)>.4&&this.open(q,u)&&
    ![S.fire,S.charge,S.ice].includes(this.kind(q))&&dist(q,v)<skill.range&&this.clear(q,v))
   const rate=q=>floor(q.x,q.z)*.85-dist(u,q)-Math.abs(dist(v,q)-skill.range*.75)*.48
   candidates.sort((a,b)=>rate(b)-rate(a))
   for(const p of candidates.slice(0,8)){
    const plan=this.plan('move',p)
    if(!plan.error&&plan.cost<=u.ap-skill.ap&&!plan.threats.length)return {key:'move',p}
   }
  }
  const options=area(v,2).filter(i=>this.open(cells[i],u)).sort((i,j)=>dist(cells[i],u)-dist(cells[j],u))
  if(dist(u,v)>2)for(const i of options.slice(0,6)){
   const route=this.route(u,cells[i])
   if(!route)continue
   for(let j=Math.min(route.path.length-1,5*u.ap);j>0;j--){
    const p=route.path[j]
    if(!this.plan('move',p).error)return {key:'move',p}
   }
  }
  return u.used.has('guard')?null:{key:'guard',p:u,target:u}
 }
}
