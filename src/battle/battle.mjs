import {enemySkills,artsFor,bindEnemy,enemySlot,m19,m19Ids,chooseArt} from './enemy-arts.mjs'
import {monsters} from './enemy-data.mjs'
import {createHeightField} from '@astra/engine/terrain'
import {createGridPlanner,smoothRoute} from '@astra/engine/navigation'
import {createMeshQuery} from '@astra/engine/mesh-query'
import {clock,contact,has,canReact,settle,loss} from './affinities.mjs'
import {createSurface,createReactions} from '@astra/engine/elements'
import {prepare,register,items} from './party.mjs'
import {bookId} from './party.mjs'
import {setupGrowth,grant} from './growth.mjs'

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
export const S={dry:0,water:1,oil:2,fire:3,ice:4,charge:5,stone:6,steam:7,poison:8,rubble:9}
export const land=['玉台','浅水','油脂','燃烧','冰面','电流','岩障','蒸汽','毒液','碎石']
export const colors=['#e0c088','#60cff6','#bd8539','#ff642d','#b6f7ff','#bb90ff','#cda279','#edfafc','#accd5b','#b89163']
const mapSlots=[
 ['101','云天河',-4,0,120,42,34,'飞羽箭','arrow'],
 ['B18','归邪',3.5,0,74,31,12,'鬼斩','shove'],
 ['103','韩菱纱',-6.5,-2.5,96,32,28,'无影连剑诀','stab'],
 ['B19','夙瑶',5,-3,82,16,38,'寒气','ice'],
 ['106','柳梦璃',-7,3,95,26,48,'沉水润心','cure'],
 ['B15','句芒',6.5,2,87,22,16,'流风','wind'],
 ['105','慕容紫英',-4.5,3.5,115,43,35,'三才朝元','nova'],
 ['B20','玄霄',8,-5,96,25,38,'炎咒','fire'],
 ['B18','归邪·影',3,-5,66,26,12,'裂地','shove'],
 ['B21','玄霄·幻身',8,3,86,19,34,'雷咒','bolt']
]
// Stable actor ids across the two encounters. Only active enemies have health.
const peak=[mapSlots[0],['B20','玄霄',3.5,0,310,68,80,'凝冰剑','frostBlade'],
 mapSlots[2],['B19','夙瑶',4,-1.5,195,48,70,'望舒冰舞','wangshu'],
 mapSlots[4],['B21','玄霄·变身',4,2,1100,90,115,'羲和斩','xihe'],mapSlots[6],
 ['487Z','女修行弟子·甲',5,-2,62,12,22,'如沐春风','breeze'],
 ['487Z','女修行弟子·乙',5,2,62,12,22,'如沐春风','breeze'],
 ['486Z','男修行弟子·乙',3.5,0,76,15,24,'雷咒','thunder'],
 ['485Z','男修行弟子·甲',2,-1,90,24,12,'刺芒剑','thrust']]
export const chapters={
 '-2':{area:'琼华前山',name:'同门相争',objective:'紫英独战虚凉',map:'M19A',music:'p40',sequence:[6,10],dialog:'gate',next:-1},
 '-1':{area:'琼华前山',name:'前山阻击',objective:'击退四名修行弟子',map:'M19A',music:'p40',sequence:[0,7,2,8,4,9,6,10],dialog:'after',next:1},
 1:{area:'卷云台',name:'兄弟阋墙',objective:'击败玄霄',map:'M19B',music:'p30',sequence:[0,1,2,4,6],dialog:'summit',next:2},
 2:{area:'卷云台',name:'双剑齐出',objective:'击败夙瑶',map:'M19C',music:'p47',sequence:[0,3,2,5,4,6],dialog:'duel'}
}
const skill=(title,ap,range,power,type,desc,fx,radius=0)=>({title,ap,range,power,type,desc,fx,radius})
export const skills={
 move:skill('走位',0,0,0,'move','每 2.5 米消耗 1 点。浅水与冰面减速。',0),
 hit:skill('近击',2,2,32,'phy','背后出手提高 50% 伤害。',0),
 arrow:skill('飞羽箭',2,11,38,'phy','远程物理攻击，高处威力提升。',0),
 stab:skill('无影连剑诀',2,3,46,'phy','近身连击，可背刺。',0),
 cure:skill('沉水润心',2,10,42,'heal','回复范围内友方生命，净化眩晕。',1,2.5),
 nova:skill('三才朝元',3,9,39,'mag','剑气覆盖半径 2 米，仅伤敌方。',4,2),
 water:skill('润泽',1,10,0,'ground','铺开水面，遇火产生蒸汽。',1,2.45),
 fire:skill('炎咒',2,9,26,'mag','范围内友军也会受伤。',3,1.75),
 ice:skill('寒泉',2,9,21,'mag','法甲耗尽时冻结水中目标。',4,1.9),
 bolt:skill('雷动',2,10,27,'mag','法甲耗尽时麻痹水中目标。',5,1.1),
 wind:skill('风卷',2,8,19,'mag','推开目标 2.5 米。',1),
 earth:skill('岩障',2,8,0,'ground','升起两轮岩障，阻隔移动和视线。',6,.85),
 shove:skill('震退',2,2.2,23,'phy','推离 2.5 米。撞上障碍或跌落造成额外伤害。',6),
 guard:skill('守势',1,0,0,'self','恢复 14 点双甲，仅每回合一次。',0)
}
register(skills)
Object.assign(skills,enemySkills)
// Compatibility for the M19 art inspector only. Combat uses monster IDs.
export const bossArts=Object.fromEntries(m19Ids.map(id=>[monsters[id].model,artsFor(id)]))
// Ground reactions are separate from damage and status. Only skills with
// a physical footprint change the map. No extra actions are granted.
const footprints={
 5000:'ice',5001:'water',5002:'water',5003:'clean',5004:'ice',5005:'water',
 5006:'fire',5008:'fire',5009:'fire',5010:'fire',5011:'fire',
 5012:'bolt',5014:'bolt',5015:'bolt',5017:'bolt',5018:'wind',5021:'wind',5022:'wind',
 5024:'rubble',5027:'sand',5029:'rubble',
 5501:'spark',5502:'spark',5506:'spark',5511:'poison',5513:'water',5515:'clean',

}
const terrainText={water:'洒水灭火，可结冰或导电',ice:'凝霜成冰，遇火融为水',fire:'点燃油脂与毒液，融冰蒸水',
 spark:'可引燃油脂与毒液',bolt:'沿相连水面传导',wind:'吹散蒸汽',rubble:'留下碎石，阻缓移动',
 sand:'铺设可燃油砂',poison:'留下可燃毒液',clean:'净化毒液与带电水面'}
for(const s of Object.values(skills)){
 const ground=s.ground??footprints[s.id]
 if(!ground)continue
 s.ground=ground
 s.groundRadius=s.radius||({spark:.65,rubble:1.25,sand:1.65,wind:2,bolt:.65}[ground]??1.25)
 s.terrainText=terrainText[ground]
}
const touch={[S.water]:'water',[S.fire]:'fire',[S.charge]:'charge',[S.poison]:'poison',[S.ice]:'frost'}
export const hazardous=k=>k===S.fire||k===S.charge||k===S.poison
export const abilities=u=>u.enemy?['move','hit',...(u.arts??[u.special])]:u.bar
const cells=Array.from({length:W*H},(_,i)=>point(i))
const area=(p,r)=>cells.flatMap((q,i)=>dist(p,q)<=r?[i]:[])
const at=u=>cell(u.x,u.z)
const face=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
function unit(slot,i){
 if(!Array.isArray(slot))slot=enemySlot(slot.monsterId,slot.x,slot.z,slot)
 const [model,name,x,z,hp,armor,ward,title,special,monsterId]=slot,enemy=!!monsterId||model.startsWith('B')||model.endsWith('Z')
 const u={id:i,model,name,x,z,hp,max:hp,armor,ward,capA:armor,capW:ward,title,special,enemy,yaw:enemy?-Math.PI/2:Math.PI/2,ap:4,stun:0,react:true,used:new Set()}
 if(monsterId)bindEnemy(u,monsterId)
 return u
}
export class Battle{
 constructor({explore=false,chapter=false,growth='sample',rewards={},roster}={}){
  this.stage=chapter?1:0
  this.spurs=[]
  this.floor=chapter?(x,z)=>this.site?.heightAt(x,z)??.56:floor
  this.base=chapter?Float32Array.from(cells,p=>Math.hypot(p.x,p.z)<=11.45?1:0):base
  this.ford=chapter?()=>false:ford
  this.units=(roster??(chapter?peak:mapSlots)).map(unit)
  for(const u of this.units)u.floor=this.floor

  this.explore=explore
  this.order=this.units.slice()
  this.detached=new Set()
  this.cask=chapter||explore?{x:-5.5,z:1}:null
  this.units.forEach(prepare)
  this.rewards=rewards
  setupGrowth(this,growth)
  this.units[0].acted=true
  this.gold=1200
  this.loot={bag:[{key:'key',n:1},{key:'fruit',n:4},{key:'coat',n:1},{key:'page',n:3},{key:'herb',n:5},{key:'tonic',n:3},{key:'dew',n:3},{key:'gold',n:100}]}
  if(growth==='qionghua')this.loot.bag.push({key:bookId('5001'),n:1},{key:bookId('5019'),n:1})
  this.round=1;this.index=0;this.log=[];this.result='';this.events=[]
  this.surface=createSurface(W,H)
  if(roster)return
  cells.forEach(({x,z},i)=>{if(this.ford(x,z))this.surface.set(i,S.water)})
  if(chapter){this.start(1,explore);return}
  for(const p of [{x:4,z:-1},{x:-4,z:2}])for(const i of area(p,1.1))this.surface.set(i,S.oil)
  if(explore)this.paint('fire',area({x:-5.5,z:-4.5},1.24))
  this.say('战术测试 · 全歼敌人')
 }
 get actor(){return this.order[this.index]}
 get chapter(){return chapters[this.stage]}
 get objective(){return this.chapter?.objective||'全歼敌人'}
 nextStage(){
  if(!this.chapter?.next||!['冰封已破','前山告捷'].includes(this.result))return false
  this.start(this.chapter.next,this.stage<0)
  return true
 }
 start(stage,explore=false){
  this.stage=stage;this.result='';this.round=1;this.index=0;this.events=[];this.explore=explore
  this.detached.clear()
  this.spectators=[]
  const ids=this.chapter.sequence
  this.order=ids.map(i=>this.units[i])
  this.surface=createSurface(W,H)
  this.spurs=stage<0?[]:[[-3,3],[-2,-3],[2,3],[3,-3.5]]
  this.cask=stage===-1?{x:-5.5,z:1}:null
  if(stage===-1){
   this.paint('water',area({x:1,z:0},1.7))
   this.paint('fire',area({x:-5.5,z:-4.5},1.15))
  }else if(stage===1){
   this.paint('water',[...area({x:.5,z:-1},1.92),...area({x:-1.2,z:-1.7},1.12),...area({x:1.65,z:.05},1.06)])
   this.paint('ice',[...area({x:.5,z:-1},1.22),...area({x:-.65,z:-1.6},.77)])
  }else if(stage===2){
   this.paint('water',area({x:0,z:-2},1.6))
   this.paint('ice',area({x:0,z:-2},1.6))
   this.paint('fire',area({x:0,z:2.5},1.8))
  }else this.surface.dirty.add(0)
  for(const u of this.units){
   const s=peak[u.id],absent=!ids.includes(u.id)
   Object.assign(u,{absent,name:s[1],x:s[2],z:s[3],hp:absent?0:u.max,armor:u.capA,ward:u.capW,
    yaw:u.enemy?-Math.PI/2:Math.PI/2,ap:4,stun:0,react:true,acted:u.id===ids[0],status:{},elements:null,exposed:{},awake:false,cooldowns:{},robbed:false})
   u.used.clear()
  }
  this.bindChapterEnemies()
  if(stage===-2){
   Object.assign(this.units[10],{name:'虚凉',x:3,z:0})
   Object.assign(this.units[6],{x:-3,z:0})
  }
  if(stage===-2)this.log=[]
  this.say(this.chapter.name+' · '+this.objective)
 }
 bindChapterEnemies(){
  for(const u of this.units)if(u.enemy)bindEnemy(u,this.stage===-2&&u.id===10?2726:m19[u.id])
 }
 lead(u){
  if(!this.explore||!this.living.includes(u)||u.enemy)return false
  this.index=this.order.indexOf(u)
  return true
 }
 engage(){
  if(!this.explore)return
  this.explore=false
  const leader=this.actor
  this.order[this.index]=this.order[0];this.order[0]=leader
  this.index=0
  for(const u of this.units)u.acted=u===leader
  this.say(leader.name+'领战 · '+this.objective)
 }
 alarm(p){
  return this.living.some(v=>v.enemy&&dist(v,p)<=5.25&&this.clear(v,p))
 }
 caskPlan(p){
  const error=!this.cask||!p||at(p)<0?'请选择落点':
   dist(this.actor,this.cask)>5||dist(this.actor,p)>5?'念力范围 5 米':
   !this.open(p,null)||this.ford(p.x,p.z)||hazardous(this.kind(p))?'此处无法放置':
   !this.clear(this.actor,this.cask)||!this.clear(this.actor,p)||!this.clear(this.cask,p)?'视线受阻':
   !this.explore&&!this.actor.ap?'行动点不足':''
  return {error,cost:this.explore?0:1}
 }
 get living(){return this.units.filter(u=>u.hp>0)}
 consume(u,stack){
  if(this.result||u!==this.actor||u.enemy||!u.hp||!u.ap||!u.bag.includes(stack))return false
  const k=stack.key
  if(!['tonic','dew','fruit'].includes(k))return false
  const [bar,cap]=k==='dew'?['ward','capW']:['hp','max']
  if(u[bar]>=u[cap])return false
  u[bar]=Math.min(u[cap],u[bar]+({tonic:30,dew:20,fruit:12}[k]))
  if(!--stack.n)u.bag.splice(u.bag.indexOf(stack),1)
  if(!this.explore)u.ap--
  this.say(u.name+' 使用 '+items[k][0]);return true
 }
 say(s){this.log.unshift(s);this.log.length=Math.min(24,this.log.length)}
 kind(p){return this.surface.kind[at(p)]||0}
 occupant(p,except){return this.units.find(u=>u!==except&&u.hp>0&&dist(p,u)<.94)}
 open(p,u){return !this.spectators?.some(q=>dist(q,p)<.92)&&!this.spurs.some(([x,z])=>Math.hypot(p.x-x,p.z-z)<.91)&&!!this.base[at(p)]&&this.kind(p)!==S.stone&&!this.occupant(p,u)&&(!this.cask||dist(this.cask,p)>=.94)}
 clear(a,b,wind=false){
  const y=this.floor(a.x,a.z)+1.3, end=this.floor(b.x,b.z)+1
  if(!this.stage&&terrainQuery.cast([a.x,a.z,y],[b.x,b.z,end]))return false
  const steps=Math.ceil(dist(a,b)*5)
  for(let j=1;j<steps;j++){
   const t=j/steps,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,h=y+(end-y)*t
   const k=this.kind({x,z})
   if(this.spurs.some(([rx,rz])=>Math.hypot(rx-x,rz-z)<.56)||k===S.stone||(!wind&&k===S.steam)||!this.stage&&rocks.some(([rx,rz,r,hh])=>Math.hypot(rx-x,rz-z)<r&&this.floor(rx,rz)+hh>h))return false
  }
  return true
 }
 route(u,p,reserved=[]){
  const free=q=>this.open(q,u)&&!reserved.some(r=>dist(q,r)<.94)
  if(!free(p)||at(u)===at(p))return null
  const weights=this.base.map((v,i)=>!v||!free(cells[i])?0:v*(hazardous(this.surface.kind[i])?2:this.surface.kind[i]===S.ice?1.75:this.surface.kind[i]===S.rubble?1.5:this.surface.kind[i]===S.water&&!this.ford(cells[i].x,cells[i].z)?1.25:1))
  if(this.site)weights[at(u)]=1
  const path=createGridPlanner(W,H,weights)(at(u),at(p),{bias:1,extra:(i,j)=>Math.abs(this.floor(cells[i].x,cells[i].z)-this.floor(cells[j].x,cells[j].z))> .62?Infinity:0})
  if(path.status!=='found')return null
  const route=path.path.map(i=>cells[i])
  // Story blocking preserves sub-cell coordinates at the start of a move.
  if(this.site)route[0]={x:u.x,z:u.z}
  if(this.explore){
   const j=route.findIndex((q,i)=>i&&this.alarm(q))
   if(j>=0)route.length=j+1
  }
  const danger=route.filter((q,i)=>i&&hazardous(this.kind(q))&&this.kind(q)!==this.kind(route[i-1]))
  return {path:route,danger,cost:this.explore?0:Math.ceil(path.cost/5*(u.status.haste?.5:1)*(u.status.slow?2:1)/clock(u).multiplier('speed')-1e-7)}
 }
 // The planner owns discrete costs and hazard events. Keep their step numbers
 // while replacing grid zigzags with safe continuous movement.
 trace(path,u=this.actor){
  const threats=this.explore||u.status.hide?[]:this.living.filter(e=>e.enemy!==u.enemy&&canReact(e))
  const same=(p,q)=>this.kind(p)===this.kind(q)&&
   (!this.explore||this.alarm(p)===this.alarm(q))&&threats.every(e=>(dist(p,e)<=2)===(dist(q,e)<=2))
  const guard=([x,z],[bx,bz],i)=>{
   const a=path[i-1],b=path[i]
   if(!same({x,z},a)||!same({x:bx,z:bz},b))return false
   let prev=this.floor(x,z)
   const steps=Math.max(2,Math.ceil(Math.hypot(x-bx,z-bz)*12))
   for(let j=1;j<=steps;j++){
    const p={x:x+(bx-x)*j/steps,z:z+(bz-z)*j/steps}
    const h=this.floor(p.x,p.z)
    if(!this.open(p,u)||Math.abs(h-prev)>.62||(!same(p,a)&&!same(p,b)))return false
    prev=h
   }
   return true
  }
  return smoothRoute(path.map(p=>[p.x,p.z]),guard).map(([x,z])=>({x,z}))
 }
 formation(path){
  const tracks=[{u:this.actor,path}]
  if(this.detached.has(this.actor.id))return tracks
  const dest=path.at(-1),reserved=[dest]
  for(const u of this.living){
   if(u.enemy||u===this.actor||this.detached.has(u.id)||dist(u,dest)<2.1)continue
   const candidates=cells.filter(q=>dist(q,dest)>=1.25&&dist(q,dest)<3&&this.open(q,u)&&
    !hazardous(this.kind(q))&&!this.alarm(q)&&reserved.every(r=>dist(q,r)>1.24))
   const rank=q=>dist(q,dest)+.55*dist(u,q)
   candidates.sort((a,b)=>rank(a)-rank(b))
   for(const q of candidates.slice(0,6)){
    const r=this.route(u,q,reserved)
    if(!r||r.danger.length||this.alarm(r.path.at(-1)))continue
    reserved.push(q);tracks.push({u,path:r.path});break
   }
  }
  return tracks
 }
 plan(key,p,target=null){
  const u=this.actor,s=skills[key],bad=error=>({error,key}),one=!s?.radius
  if(!s||this.result||u.hp<=0||!p||at(p)<0||this.stage&&!this.base[at(p)])return bad('超出战场')
  if((this.stage||u.monsterId)&&u.enemy&&!['move','hit'].includes(key)&&!u.arts?.includes(key))return bad('非本角色招式')
  if(!u.enemy&&key!=='hit'&&key!=='move'&&!s.id&&!u.arts?.includes(key))return bad('没有此招式')
  if(s.source&&(!u.enemy||!u.monsterId||!monsters[u.monsterId].bindings[s.source]))return bad('非本角色招式')
  if(!clock(u).allows('act'))return bad('冻结中')
  if(key==='move'&&!clock(u).allows('move'))return bad('定身中')
  if(s.id&&!u.enemy){
   if(!s.owners.includes(u.model)||!u.known.includes(key))return bad('尚未习得此技能')
   if(!u.memory.includes(key))return bad('未记忆此技能')
  }
  if(u.status.seal&&(s.source||s.id))return bad('封招中')
  if(s.self&&target&&target!==u)return bad('仅限自身')
  if(s.self){target=u;p=u}
  if(s.source&&target&&s.ally!==(target.enemy===u.enemy))return bad('阵营不符')
  if(s.summon&&!this.summonSites(u,s).length)return bad('无法召来援军')
  if(s.effect==='stealGold'&&!this.gold)return bad('没有金钱')
  if(u.cooldowns[key])return bad('技能冷却中')
  if(s.effect==='sword'&&!u.status.sword)return bad('需先施放五灵归宗')
  if(s.effect==='coin'&&this.gold<1000)return bad('金钱不足')
  if(s.effect==='steal'&&target?.robbed)return bad('已搜过该目标')
  if(u.used.has(key))return bad('本回合已使用')
  if(s.type==='self'){p=u;target=u}
  if(s.effect==='revive'){
   if(!this.units.includes(target)||target.absent||target.hp||target.enemy||dist(p,target)>.01||!this.open(target,target))return bad('请选择落点未被占用的倒下队友')
  }else if(target&&(!this.living.includes(target)||dist(p,target)>.01))return bad('目标已改变')
  if(key==='move'){
   const r=this.route(u,p)
   if(!r)return bad('无法通行')
   const threats=this.explore?[]:this.living.filter(e=>!u.status.hide&&e.enemy!==u.enemy&&canReact(e)&&r.path.some((q,i)=>i&&dist(q,e)>2&&dist(r.path[i-1],e)<=2))
   return {...r,...this.previewRoute(u,r.path),key,p,threats,error:r.cost>u.ap?'行动点不足':null}
  }
  if(s.ap>u.ap)return bad('行动点不足')
  if(one&&s.type!=='self'&&(!target||(s.type==='heal')!==(u.enemy===target.enemy)))return bad(s.type==='heal'?'请选择队友':'请选择敌人')
  const dh=this.floor(u.x,u.z)-this.floor(p.x,p.z),high=dh>.8&&s.range>=5
  if(dist(u,p)>s.range+(high?1.5:0))return bad('距离过远')
  if(s.ground!=='wind'&&dist(u,p)>0&&!this.clear(u,p))return bad('视线受阻')
  if(s.ground==='wind'&&!this.clear(u,p,true))return bad('视线受阻')
  const region=s.radius?area(p,s.radius):[at(p)]
  if(key==='earth'&&(!this.base[at(p)]||this.living.some(v=>dist(v,p)<1.25)||this.cask&&dist(this.cask,p)<1.25))return bad('岩障需要空地')
  const ground=key==='hit'&&u.status.flame?'fire':s.ground
  const footprint=ground&&s.groundRadius!==s.radius?area(p,s.groundRadius??.8):region.slice()
  if(ground==='wind')for(let t=0;t<=1;t+=.025)footprint.push(cell(u.x+(p.x-u.x)*t,u.z+(p.z-u.z)*t))
  const changes=ground?this.reactions(ground,footprint):[]
  const primary=new Set(region)
  if(ground==='bolt'){
   const all=new Set(region)
   for(const {i} of changes)all.add(i)
   region.splice(0,region.length,...all)
  }
  const targets=one&&ground!=='bolt'?[target]:this.living.filter(v=>region.includes(at(v))&&
    (s.type==='heal'?u.enemy===v.enemy:!s.source&&['fire','ice','bolt'].includes(ground)||u.enemy!==v.enemy))
  if(s.source&&!targets.length)return bad('没有有效目标')
  const back=(key==='hit'||key==='stab')&&Math.cos(face(target,u)-target.yaw)<-.4
  const bonus=s.type==='phy'?(u.stats[s.range>=5?1:0]-10)*3+(key==='hit'&&u.equip['武器']?6:0):
   s.type==='mag'||s.type==='heal'?(u.stats[2]-10)*3:0
  const boost=s.type==='phy'?1+(u.status.might?.25:0)+(u.status.rage?.4:0):1
  const rune=u.rune&&s.school===2?5:0
  const damage=s.power?Math.round((s.power+bonus+rune)*boost*(back?1.5:high?1.25:1)):0
  const plan={key,p:{x:p.x,z:p.z},cost:s.ap,targets,region,damage,high,back,changes,hits:{},contacts:[]}
  for(const v of targets){
   const secondary=ground==='bolt'&&!primary.has(at(v))
   const n=secondary?Math.round(damage*.4):damage
   if(secondary)plan.hits[v.id]=n
   if(!ground&&s.effect!=='clean'&&!u.status.coldSword&&!['chill','poison'].includes(s.effect))continue
   const cold=!!(u.status.coldSword&&damage&&s.type!=='heal')
   const broken=v.ward<=(s.type==='mag'?n:0)+(cold?12:0)+(key==='hit'&&u.status.flame?14:0)
   const kind=ground==='spark'&&changes.some(c=>c.i===at(v)&&c.to===S.fire)?'fire':ground
   plan.contacts.push(contact(v,{kind,wet:[S.water,S.charge].includes(this.kind(v)),broken,
    source:u.id,skill:key,round:this.round,clean:s.effect==='clean',poison:s.effect==='poison',
    cold:cold||s.effect==='chill',secondary,root:s.id===5017}))
  }
  // Bystanders on a newly painted tile receive contact, never a second direct hit.
  for(const v of this.living){
   if(targets.includes(v))continue
   const c=changes.find(c=>c.i===at(v))
   if(!c)continue
   const kind=touch[c.to]??(c.to===S.steam&&ground==='water'?'water':null)
   if(kind)plan.contacts.push(contact(v,{kind,source:u.id,skill:key,round:this.round}))
  }
  return plan
 }
 summonSites(u,s){
  const remaining=s.count-this.living.filter(t=>t.summoner===u.id&&t.monsterId===s.summon).length
  if(remaining<=0||this.living.length>=24)return []
  const sites=[]
  for(const q of area(u,2.5).map(point).sort((a,b)=>dist(a,u)-dist(b,u))){
   if(this.open(q,u)&&dist(u,q)>=1.2&&!hazardous(this.kind(q))&&sites.every(t=>dist(t,q)>=1.2))sites.push(q)
   if(sites.length===remaining||this.living.length+sites.length===24)break
  }
  return sites
 }
 reinforce(u,s){
  for(const q of this.summonSites(u,s)){
   const v=unit(enemySlot(s.summon,q.x,q.z),this.units.length)
   prepare(v);v.floor=this.floor;v.summoner=u.id
   this.units.push(v);this.order.push(v)
   this.events.push({id:v.id,type:'summon',msg:'应召参战'})
  }
 }
 lose(u,n,type,cause){
  if(!u.hp)return
  const bar=type==='phy'?'armor':type==='mag'?'ward':null
  const blocked=bar?Math.min(u[bar],n):0
  if(bar)u[bar]-=blocked
  u.hp=Math.max(0,u.hp-n+blocked)
  if(!u.hp&&u.status.rebirth){delete u.status.rebirth;u.hp=Math.ceil(u.max*.4);this.say(u.name+' 苏合通窍 · 复生')}
  this.events.push({id:u.id,msg:(blocked?'破甲 '+blocked+' ':'')+(n>blocked?'−'+(n-blocked):''),type,dead:!u.hp})
  if(!u.hp){u.elements=null;this.say(u.name+' 倒下了')}
  else if(cause)this.say(u.name+' · '+cause+' −'+n)
 }
 attach(u,result){
  if(!u.hp)return
  u.elements=result.next
  if(result.changes.length){
   const msg=result.changes.join('、')
   this.events.push({id:u.id,type:'element',msg,states:u.elements.states})
   this.say(u.name+' · '+msg)
  }
 }
 previewRoute(u,path){
  // Fork the same contact rules, including ignition of connected fuel.
  const sim=Object.create(this)
  sim.units=this.units.map(v=>({...v,status:{...v.status},exposed:{...v.exposed}}))
  sim.surface=createSurface(W,H)
  for(const i of this.surface.active)sim.surface.set(i,this.surface.kind[i],{source:this.surface.sources.get(i)})
  sim.events=[];sim.log=[]
  const walker=sim.units[u.id]
  for(const q of path.slice(1)){
   const previous=sim.kind(walker)
   Object.assign(walker,q);sim.hazard(walker,previous)
   if(!walker.hp)break
  }
  return {contactLoss:u.hp-walker.hp,contacts:sim.events.filter(e=>e.type==='element').map(e=>({id:e.id,changes:[e.msg]})),
   changes:[...sim.surface.dirty].filter(i=>sim.surface.kind[i]!==this.surface.kind[i]).map(i=>({i,from:this.surface.kind[i],to:sim.surface.kind[i]}))}
 }
 hazard(u,previous=S.dry,damageOnly=false){
  if(!u.hp)return
  const i=at(u),k=this.kind(u)
  if(k===previous)return
  const flame=u.elements?.states.find(e=>e.id==='burn')
  if(flame&&(k===S.oil||k===S.poison)){
   const changes=this.reactions('fire',[i])
   this.commitSurface(changes,{source:flame.source,via:u.id})
   for(const v of this.living)if(v!==u&&changes.some(c=>c.i===at(v)))this.hazard(v)
   return
  }
  if(!touch[k])return
  const origin=this.surface.sources.get(i),source=typeof origin==='object'?origin?.source:origin
  if((k===S.fire||k===S.charge)&&u.exposed?.[k]!==this.round){
   ;(u.exposed??={})[k]=this.round
   this.lose(u,loss(u,touch[k]),'true',land[k])
   Object.assign(this.events.at(-1),{source,via:origin?.via})
  }
  if(u.hp&&!damageOnly)this.attach(u,contact(u,{kind:touch[k],source,via:origin?.via,round:this.round}))
 }
 push(u,v){
  const angle=face(u,v),start={x:v.x,z:v.z},before=this.floor(v.x,v.z)
  for(let j=1;j<=5;j++){
   const p=point(cell(start.x+Math.sin(angle)*j*.5,start.z+Math.cos(angle)*j*.5))
   if(!this.open(p,v)){this.lose(v,12,'phy','撞击');break}
   const previous=this.kind(v)
   Object.assign(v,p);this.hazard(v,previous)
   if(!v.hp)break
  }
  if(before-this.floor(v.x,v.z)>.85)this.lose(v,16,'true','跌落')
 }
 check(){
  if(this.stage===2&&!this.units[3].hp)this.result='胜利'
  else if(!this.living.some(u=>u.enemy))this.result=this.stage===1?'冰封已破':this.stage<0?'前山告捷':'胜利'
  else if(!this.living.some(u=>!u.enemy))this.result='败北'
  const reward=this.rewards[this.stage]
  if(reward&&['胜利','前山告捷','冰封已破'].includes(this.result)){
   if(grant(this,reward.id,reward))this.say('战斗奖励已收入行囊')
  }
 }
 apply(key,p,target){
  const plan=this.plan(key,p,target)
  if(plan.error)return plan
  if(this.explore&&key!=='move')this.engage()
  const u=this.actor,s=skills[key]
  this.events=[];u.ap-=plan.cost
  if(!['move','hit'].includes(key))u.used.add(key)
  if(s.cooldown)u.cooldowns[key]=s.cooldown
  if(key==='move'){
   const walked=[plan.path[0]]
   plan.departure=u.elements?.states??[]
   for(const q of plan.path.slice(1)){
    const start=this.events.length
    if(!this.explore)for(const e of this.living){
     if(!u.status.hide&&e.enemy!==u.enemy&&canReact(e)&&dist(e,u)<=2&&dist(e,q)>2){
      e.react=false;this.lose(u,19,'phy',e.name+' 借机攻击')
     }
    }
    if(!u.hp){for(const ev of this.events.slice(start))ev.step=walked.length-1;break}
    u.yaw=face(u,q);Object.assign(u,q);walked.push(q)
    this.hazard(u,this.kind(walked.at(-2)))
    for(const ev of this.events.slice(start))ev.step=walked.length-1
    if(!u.hp)break
   }
   plan.path=walked
   if(!this.explore)this.say(u.name+' 移动 · '+plan.cost+' AP')
   else if(!u.hp||this.alarm(u))this.engage()
  }else if(key==='guard'){
   u.armor=Math.min(u.capA,u.armor+14);u.ward=Math.min(u.capW,u.ward+14);this.say(u.name+' 守势')
  }else{
   if(dist(u,p)>0)u.yaw=face(u,p)
   this.say(u.name+' · '+s.title+(plan.back?' 背刺':'')+(plan.high?' 高地':''))
   const effect=s.effect||key
   if(effect==='escape'){this.result='撤离';return plan}
   if(effect==='coin')this.gold-=1000
   if(effect==='stealGold')this.gold=Math.max(0,this.gold-(s.source===5811?9999:30))
   if(s.summon)this.reinforce(u,s)
   if(s.forms){
    const id=s.forms[(this.round-1)%s.forms.length]
    bindEnemy(u,id)
    for(const k of u.arts)if(skills[k].forms)u.cooldowns[k]=s.cooldown
   }
   const cold=u.status.coldSword&&plan.damage&&s.type!=='heal'
   if(cold)delete u.status.coldSword
   for(const v of plan.targets){
    const dealt=plan.hits[v.id]??plan.damage
    const armor=n=>v.armor=Math.min(v.capA,v.armor+n)
    const ward=n=>v.ward=Math.min(v.capW,v.ward+n)
    if(effect==='steal'){v.robbed=true;this.gold+=250}
    if(effect==='melt')v.armor=Math.max(0,v.armor-24)
    if(effect==='inspire'){armor(12);ward(12);v.status.haste=v.status.might=2}
    if(effect==='coldSword'){ward(22);v.status.coldSword=3}
    if(effect==='armor')armor(28)
    if(effect==='ward')ward(32)
    if(effect==='barrier'){armor(24);ward(24)}
    if(effect==='clean'){v.stun=0;delete v.status.slow;if(s.id===5003)ward(20)}
    if(effect==='rage')v.armor=Math.max(0,v.armor-12)
    if(['rebirth','might','haste','hide','flame','rage','reflect'].includes(effect))v.status[effect]=2
    if(s.id===5522)v.status.sword=2
    if(s.type==='heal'){
     const amount=Math.min(v.max-v.hp,plan.damage)
     v.hp+=amount;if(key==='cure')v.stun=0
     if(amount)this.events.push({id:v.id,msg:'+'+amount,type:'heal',revive:effect==='revive'})
     continue
    }
    if(effect==='stun'&&!dealt&&!v.ward)v.stun=1
    if(!plan.damage)continue
    const before=v.hp
    this.lose(v,dealt,s.type)
    if(effect==='drain'){
     const amount=Math.min(u.max-u.hp,Math.floor((before-v.hp)/2))
     if(amount>0){u.hp+=amount;this.events.push({id:u.id,msg:'+'+amount,type:'heal'})}
    }
    if(cold)this.lose(v,12,'mag','九幽淬寒剑')
    if(!v.ward&&effect==='seal')v.status.seal=2
    if(key==='hit'&&u.status.flame)this.lose(v,14,'mag','火暖魄')
    if(v!==u&&v.status.reflect)this.lose(u,10,'mag','反击')
    if(effect==='dispel'){delete v.status.reflect;delete v.status.might}
    if(!v.armor&&effect==='slow')v.status.slow=2
    if(!v.ward&&effect==='execute'&&v.hp<v.max/3)this.lose(v,v.hp,'true','魂梦魅曲')
    if(v.hp&&!v.ward&&effect==='stun'&&s.ground!=='bolt')v.stun=1
   }
   this.commitSurface(plan.changes,u.id)
   for(const result of plan.contacts){
    const v=this.units[result.id]
    this.attach(v,result)
    if(!plan.targets.includes(v)&&[S.fire,S.charge].includes(this.kind(v)))this.hazard(v,S.dry,true)
   }
   for(const v of plan.targets){
    if(v.hp&&['wind','shove','gust'].includes(effect))this.push(u,v)
   }
  }
  this.check();return plan
 }
 reactions(key,region){
  const f=this.surface,base=this.base,seen=new Set(),changes=[]
  const fuel=k=>k===S.oil||k===S.poison
  const wet=k=>k===S.water||k===S.charge
  const queue=createReactions([{type:'tile',run({i,depth,lit},push){
   if(seen.has(i)||!base[i]||f.kind[i]===S.stone)return
   seen.add(i)
   const k=f.kind[i]
   const ignite=lit||key==='fire'||key==='spark'&&fuel(k)||['poison','sand'].includes(key)&&k===S.fire
   if(depth<6&&(ignite||key==='bolt'&&wet(k))){
    f.neighbors(i,j=>{
     if(!seen.has(j)&&(ignite?fuel(f.kind[j]):wet(f.kind[j])))push({type:'tile',key:j,i:j,lit:ignite})
    })
   }
   let next
   if(ignite)next=k===S.ice?S.water:wet(k)?S.steam:S.fire
   else if(key==='water')next=k===S.fire?S.steam:k===S.ice?S.ice:S.water
   else if(key==='bolt'&&wet(k))next=S.charge
   else if(key==='ice')next=k===S.fire?S.water:S.ice
   else if(key==='earth')next=S.stone
   else if(key==='wind'&&k===S.steam)next=S.dry
   else if(key==='sand')next=S.oil
   else if(key==='poison')next=S.poison
   else if(key==='rubble')next=S.rubble
   else if(key==='clean'&&(k===S.poison||k===S.charge))next=k===S.charge?S.water:S.dry
   if(next!=null)changes.push({i,from:k,to:next})
  }}],{budget:W*H,maxDepth:6})
  for(const i of region)queue.push({type:'tile',key:i,i})
  while(queue.pending)queue.step()
  return changes
 }
 commitSurface(changes,source){
  for(const {i,to} of changes)this.surface.set(i,to,{duration:to===S.steam?1:2,source})
 }
 paint(key,region){this.commitSurface(this.reactions(key,region))}
 end(){
  this.events=[]
  if(this.result)return
  for(let k=0;k<=this.order.length*2;k++){
   settle(this,this.actor)
   this.check()
   if(this.result)return
   this.index++
   if(this.index===this.order.length){
    if(this.roundComplete?.())return
    this.index=0;this.round++
    // Settle the old round before starting a fresh one-turn meltwater timer.
    const thaw=[]
    this.surface.step(1,(i,k)=>{
     const p=cells[i]
     if(this.ford(p.x,p.z))this.surface.set(i,S.water)
     else if(k===S.charge||k===S.ice)thaw.push(i)
    })
    for(const i of thaw)this.surface.set(i,S.water,{duration:1})
    for(const u of this.units)u.react=true
   }
   const u=this.actor
   if(!u.hp)continue
   for(const key in u.cooldowns)if(!--u.cooldowns[key])delete u.cooldowns[key]
   for(const key in u.status)if(!--u.status[key])delete u.status[key]
   this.hazard(u);this.check()
   if(this.result)return
   if(!u.hp)continue
   if(u.stun||!clock(u).allows('act')){if(u.stun)u.stun--;u.ap=0;this.say(u.name+' 受控 · 跳过行动');continue}
   u.ap=Math.min(6,4+(u.acted?u.ap:0))-(has(u,'shock')?2:0);u.acted=true;u.used.clear();return
  }
 }
 // Utility scores use the same plans as the player. Avoid friendly splash.
 decide(){
  const u=this.actor,foes=this.living.filter(v=>v.enemy!==u.enemy).sort((a,b)=>dist(a,u)-dist(b,u))
  let best=null,score=0
  if(u.monsterId){
   const move=chooseArt(this,u,foes,skills,hazardous,at)
   if(move||u.ap<2||u.used.size)return move
  }
  const attacks=u.enemy?['hit',u.special,'bolt','fire','wind']:['hit',...u.memory.filter(k=>skills[k].power&&['phy','mag'].includes(skills[k].type)&&skills[k].effect!=='coin')]
  if(!u.monsterId)for(const v of foes)for(const key of new Set(attacks)){
   if(u.enemy&&key!==u.special&&key!=='hit'&&!(key==='bolt'&&(this.kind(v)===S.water||has(v,'wet')))&&!(key==='wind'&&u.special==='shove'))continue
   const p=this.plan(key,v,v)
   if(p.error||!p.damage||skills[key].type==='heal')continue
   const value=p.targets.reduce((n,t)=>n+(t.enemy===u.enemy?-2:this.stage===2&&t.id===3?3:1)*(p.damage+(t.hp+t[skills[key].type==='phy'?'armor':'ward']<=p.damage?45:0)),0)/p.cost
   if(value>score){score=value;best={key,p:v,target:v}}
  }
  if(best||!u.ap)return best
  const v=foes[0]
  if(!v)return null
  // Reserve AP for the cast. Prefer open high ground over a full sprint into melee.
  const skill=skills[u.arts?.find(k=>skills[k].type!=='heal'&&!u.cooldowns[k])??u.special]
  if(u.enemy&&skill.type!=='heal'&&u.ap>skill.ap&&skill.range>3&&!u.used.has(u.special)){
   const reach=(u.ap-skill.ap)*2.5
   const candidates=cells.filter(q=>dist(q,u)<=reach&&dist(q,u)>.4&&this.open(q,u)&&
    ![S.fire,S.charge,S.ice,S.poison].includes(this.kind(q))&&dist(q,v)<skill.range&&this.clear(q,v))
   const rate=q=>this.floor(q.x,q.z)*.85-dist(u,q)-Math.abs(dist(v,q)-skill.range*.75)*.48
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
  return u.monsterId||this.stage||!u.enemy||u.used.has('guard')?null:{key:'guard',p:u,target:u}
 }
}
