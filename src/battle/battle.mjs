import {enemySkills,artsFor,bindEnemy,enemySlot,m19,m19Ids,chooseArt} from './enemy-arts.mjs'
import {monsters} from './enemy-data.mjs'
import {createHeightField} from '@astra/engine/terrain'
import {createGridPlanner,smoothRoute} from '@astra/engine/navigation'
import {createMeshQuery} from '@astra/engine/mesh-query'
import {clock,contact,has,canReact,settle,loss,restriction,venom,controlled,linkedPlan,ailments,roll} from './affinities.mjs'
import {createSurface,createReactions} from '@astra/engine/elements'
import {prepare,register,items,incense,supplies} from './party.mjs'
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
import {priority} from './enemy-arts.mjs'
export const bossArts=Object.fromEntries(m19Ids.map(id=>[monsters[id].model,artsFor(id)]))
// Ground reactions are separate from damage and status. Only skills with
// a physical footprint change the map. No extra actions are granted.
const footprints={
 5000:'ice',5001:'water',5002:'water',5004:'ice',5005:'water',
 5006:'fire',5008:'fire',5010:'fire',5011:'fire',
 5012:'bolt',5014:'bolt',5017:'bolt',5018:'wind',5021:'wind',5022:'wind',
 5024:'rubble',5027:'sand',5029:'rubble',
 5501:'spark',5502:'spark',5506:'spark',5511:'poison',5515:'purify',5523:'shatter',5524:'shatter',

}
const terrainText={water:'洒水灭火，可结冰或导电',ice:'凝霜成冰，遇火融为水',fire:'点燃油脂与毒液，融冰蒸水',
 spark:'可引燃油脂与毒液',bolt:'沿相连水面传导',wind:'吹散蒸汽',rubble:'留下碎石，阻缓移动',
 purify:'清除毒液，保留带电水',shatter:'击碎落剑处薄冰',sand:'铺设可燃油砂',poison:'留下可燃毒液',clean:'净化毒液与带电水面'}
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
 // The isolated endgame uses UpgradeData's level 55 MP caps only.
 const mp=monsters[monsterId]?.mp??({'101':266,'103':325,'106':543,'105':384}[model]??100)
 Object.assign(u,{mp,maxMp:mp})
 if(monsterId)bindEnemy(u,monsterId)
 return u
}
const powerScale=u=>1+Math.max(u.status.rage?.35:0,u.status.might?.2:0,u.status.inspire?.1:0)-(u.status.weaken?.2:0)
const spellScale=u=>1+(u.status.focus?.2:u.status.inspire?.1:0)-(u.status.dull?.2:0)
const hunted=(u,v)=>u.model==='101'&&!u.enemy&&!!monsters[v.monsterId]?.beast&&(u.level??2)>=2
const sleepReason=v=>monsters[v.monsterId]?.sleepImmune?'免疫睡眠':v.awake?'清醒':v.ward?'法甲抵抗':has(v,'frozen')?'已冻结':''
export class Battle{
 constructor({explore=false,chapter=false,growth='sample',rewards={},roster,system}={}){
  this.actionNo=0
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
  if(system&&!system.trial)growth='journey'
  setupGrowth(this,growth)
  this.units[0].acted=true;this.units[0].mpTurn=true
  this.gold=1200
  this.loot={bag:[{key:'key',n:1},{key:'fruit',n:4},{key:'coat',n:1},{key:'page',n:3},{key:'herb',n:5},{key:'tonic',n:3},{key:'dew',n:3},{key:'gold',n:100}]}
  if(growth==='qionghua')this.loot.bag.push({key:bookId('5001'),n:1},{key:bookId('5019'),n:1})
  if(growth==='qionghua')for(const key of Object.keys(supplies))this.loot.bag.push({key,n:key==='3006'?4:1})
  this.round=1;this.index=0;this.log=[];this.result='';this.events=[]
  this.surface=createSurface(W,H)
  this.system=system
  system?.init(this,skills)
  if(roster){system?.start(this);return}
  cells.forEach(({x,z},i)=>{if(this.ford(x,z))this.surface.set(i,S.water)})
  if(chapter){this.start(1,explore);return}
  for(const p of [{x:4,z:-1},{x:-4,z:2}])for(const i of area(p,1.1))this.surface.set(i,S.oil)
  if(explore)this.paint('fire',area({x:-5.5,z:-4.5},1.24))
  this.say('战术测试 · 全歼敌人')
 }
 get actor(){return this.order[this.index]}
 get forced(){return controlled(this.actor)}
 get chapter(){return chapters[this.stage]}
 get objective(){return this.chapter?.objective||'全歼敌人'}
 nextStage(){
  if(!this.chapter?.next||!['冰封已破','前山告捷'].includes(this.result))return false
  this.start(this.chapter.next,this.stage<0)
  return true
 }
 start(stage,explore=false){
  this.withdrew=false;this.ambushed=false;this.recovered=false;this.actionNo=0;this.stage=stage;this.result='';this.round=1;this.index=0;this.events=[];this.explore=explore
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
   Object.assign(u,{absent,mp:u.maxMp,mpTurn:u.id===ids[0],name:s[1],x:s[2],z:s[3],hp:absent?0:u.max,armor:u.capA,ward:u.capW,
    yaw:u.enemy?-Math.PI/2:Math.PI/2,ap:4,stun:0,react:true,acted:u.id===ids[0],status:{},swordRound:0,mirrorRound:0,slept:false,elements:null,exposed:{},awake:false,cooldowns:{},robbed:false})
   u.used.clear()
  }
  this.bindChapterEnemies()
  this.system?.start(this)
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
 canWithdraw(){
  return !!(this.system&&this.stage===-1&&!this.withdrew&&!this.explore&&!this.result&&!this.forced&&!this.actor.enemy&&
   this.actor.ap>=2&&this.living.filter(a=>!a.enemy).every(a=>!this.alarm(a)&&!hazardous(this.kind(a))))
 }
 withdraw(){
  if(!this.canWithdraw())return false
  this.withdrew=true;this.actor.ap-=2;this.explore=true;this.say('全队脱离警戒 · 保留当前战况')
  return true
 }
 engage(opener=null){
  if(!this.explore)return
  this.explore=false
  if(this.system){
   const flank=opener&&!opener.enemy&&!this.alarm(opener)&&this.living.some(v=>v.enemy&&
    this.clear(opener,v)&&Math.cos(Math.atan2(opener.x-v.x,opener.z-v.z)-v.yaw)<-.35)
   this.system.sequence(this,true)
   if(flank&&!this.withdrew&&this.round===1&&!this.ambushed){
    this.ambushed=true
    this.order.splice(this.order.indexOf(opener),1);this.order.unshift(opener)
    for(const u of this.order)u.acted=u.mpTurn=u===opener
    this.say(opener.name+' · 伏击先手')
   }
   this.say(this.actor.name+' 先手 · '+this.objective)
   return
  }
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
  if(u.formal&&u.turn.item&&!this.explore)return false
  const k=stack.key
  if(u.status.seal||u.status.forbid||controlled(u)||u.status.sleep||u.status.bind||has(u,'frozen'))return false
  if(!Number.isSafeInteger(stack.n)||stack.n<=0)return false
  if(+k>=3035&&+k<=3039){
   if(venom(u)!==+k-3035+7)return false
   const c=clock(u);c.remove('poison');u.elements=c.save()
  }else if(k==='3047'){
   if(this.explore)return false
   u.status.fortune=2
  }else if(k==='3006'){
   if(venom(u)===11||u.mp>=u.maxMp)return false
   u.mp=Math.min(u.maxMp,u.mp+75)
  }else{
   if(!['tonic','dew','fruit'].includes(k)||k!=='dew'&&venom(u)===7)return false
   const [bar,cap]=k==='dew'?['ward','capW']:['hp','max']
   if(u[bar]>=u[cap])return false
   u[bar]=Math.min(u[cap],u[bar]+({tonic:30,dew:20,fruit:12}[k]))
  }
  if(!--stack.n)u.bag.splice(u.bag.indexOf(stack),1)
  if(!this.explore){u.ap--;if(u.formal)u.turn.item=true}
  this.system?.refresh(u)
  this.say(u.name+' 使用 '+items[k][0]);return true
 }
 say(s){this.log.unshift(s);this.log.length=Math.min(24,this.log.length)}
 kind(p){return this.surface.kind[at(p)]||0}
 occupant(p,except){return this.units.find(u=>u!==except&&u.hp>0&&dist(p,u)<.94)}
 open(p,u){return !this.spectators?.some(q=>dist(q,p)<.92)&&!this.spurs.some(([x,z])=>Math.hypot(p.x-x,p.z-z)<.91)&&!!this.base[at(p)]&&this.kind(p)!==S.stone&&!this.occupant(p,u)&&(!this.cask||dist(this.cask,p)>=.94)}
 clear(a,b,wind=false,lob=false){
  const y=this.floor(a.x,a.z)+1.3, end=this.floor(b.x,b.z)+1
  if(!lob&&!this.stage&&terrainQuery.cast([a.x,a.z,y],[b.x,b.z,end]))return false
  const steps=Math.ceil(dist(a,b)*5)
  for(let j=1;j<steps;j++){
   const t=j/steps,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,h=y+(end-y)*t+(lob?12*t*(1-t):0)
   const k=this.kind({x,z})
   if(lob&&this.floor(x,z)>=h)return false
   if(this.spurs.some(([rx,rz])=>Math.hypot(rx-x,rz-z)<.56)||k===S.stone||(!wind&&k===S.steam)||!this.stage&&rocks.some(([rx,rz,r,hh])=>Math.hypot(rx-x,rz-z)<r&&this.floor(rx,rz)+hh>h))return false
  }
  return true
 }
 // The shooting axis is fixed by the click. Only the arrow can continue
 // past it. Terrain changes are resolved separately from direct damage.
 formationStrike(s,u,p){
  const open=q=>at(q)>=0&&(!this.stage||this.base[at(q)])&&this.kind(q)!==S.stone&&
   !this.spurs.some(([x,z])=>Math.hypot(x-q.x,z-q.z)<.56)&&this.clear(u,q)
  if(s.shape==='rain'){
   // One area, independent of facing or population. Sub-effects never
   // expand the area or apply damage. Each pair arrives on one PAL4 cue.
   const covers=q=>dist(p,q)<=s.radius&&open(q)
   const region=area(p,s.radius).filter(i=>open(cells[i]))
   if(!open(p))return {error:'落点受阻'}
   const impacts=[]
   const dense=s.blades===33
   const place=(a,fraction,delay)=>{
    const r=s.radius*fraction
    const q={x:p.x+Math.cos(a)*r,z:p.z+Math.sin(a)*r}
    if(delay!=null)q.delay=delay
    if(covers(q)){impacts.push(q);return}
    // At an edge or pillar move this blade to the nearest clear patch.
    let best=p,score=Infinity
    for(const i of region){
     const v=cells[i],d=dist(v,q)+impacts.filter(t=>dist(t,v)<s.radius*(dense?.21:.37)).length*s.radius
     if(d<score){score=d;best=v}
    }
    impacts.push({...q,x:best.x,z:best.z})
   }
   if(!s.blades){
    for(let i=0;i<3;i++)place(.24+i*2*Math.PI/3,.55)
   }else{
    // Preserve X02's rq, rq2 and rq3 cue order. Xuanxiao's smaller swords
    // fill the gaps between pairs, crossing the centre on every beat.
    place(0,0,0)
    for(const [i,n] of [0,5,2,6,3,7,4,1].entries())
     place(.24+n*Math.PI/4,dense?.85+.025*Math.cos(n*3):i%2?.73:.82,(i%4+1)*.2)
    if(dense){
     let inner=0,middle=0
     for(let i=0;i<8;i++){
      const beat=i*.1
      place(.24+(i*3+.5)*Math.PI/4,.88+.026*Math.sin(i*5),beat+.024)
      if(i%4===3)place(.1+middle++*3*Math.PI/5,.52,beat+.05)
      else place(.6+inner++*Math.PI/3,.28,beat+.05)
      place(.1+middle++*3*Math.PI/5,.565+.025*Math.cos(i*4),beat+.076)
     }
    }
   }
   return {impacts,region,covers}
  }
  const length=dist(u,p)
  if(length<.05)return {error:'请选择出招方向'}
  const dx=(p.x-u.x)/length,dz=(p.z-u.z)/length
  const forward=q=>(q.x-u.x)*dx+(q.z-u.z)*dz
  let reach=s.shape==='strip'?length:s.range,aim=p
  if(s.shape==='pierce'){
   reach=0
   for(let i=1;i<=s.range*5;i++){
    const q={x:u.x+dx*i/5,z:u.z+dz*i/5}
    if(!open(q))break
    reach=i/5;aim=q
   }
   if(!reach)return {error:'箭路受阻'}
  }
  const cosine=Math.cos((s.angle??0)*Math.PI/360)
  const covers=q=>{
   const t=forward(q)
   if(t<=0||t>reach+1e-6)return false
   if(s.shape==='pierce'||s.shape==='strip'){
    if(Math.abs((q.z-u.z)*dx-(q.x-u.x)*dz)>s.width/2+1e-6)return false
   }else if(dist(u,q)>reach||t+1e-6<dist(u,q)*cosine)return false
   return open(q)
  }
  const region=[]
  for(let i=0;i<cells.length;i++)if(covers(cells[i]))region.push(i)
  return {region,covers,aim,forward}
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
  if(this.system&&!this.explore)return {...this.system.movement(u,route,weights,at),danger}
  return {path:route,danger,cost:this.explore?0:Math.ceil(path.cost/5*(u.status.haste?.5:u.status.inspire?1/1.1:1)*(u.status.slow?2:1)/clock(u).multiplier('speed')-1e-7)}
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
 // Use the same route and a disposable combat state to quote the whole order.
 // The attack is planned again at arrival in case an interception stopped it.
 approach(key,p,target){
  const u=this.actor,s=this.system.skill(u,skills[key])
  if(this.explore||this.forced||u.enemy||has(u,'root')||u.ap<s.ap)return null
  const candidates=cells.filter(q=>dist(q,p)<=s.range&&dist(q,u)<=(u.ap-s.ap+1)*4&&
   this.open(q,u)&&this.clear(q,p,s.ground==='wind',s.shape==='lob'))
  candidates.sort((a,b)=>dist(u,a)-dist(u,b))
  for(const q of candidates.slice(0,8)){
   const walk=this.plan('move',q)
   if(walk.error||walk.cost+s.ap>u.ap)continue
   const sim=Object.create(this)
   sim.units=this.units.map(v=>({...v,status:{...v.status},turn:{...v.turn},used:new Set(v.used),exposed:{...v.exposed}}))
   sim.order=this.order.map(v=>sim.units[v.id])
   sim.surface=createSurface(W,H)
   for(const i of this.surface.active)sim.surface.set(i,this.surface.kind[i],{source:this.surface.sources.get(i)})
   sim.events=[];sim.log=[];sim.rewards={};sim.check=()=>{}
   sim.apply('move',q)
   const plan=sim.plan(key,p,target&&sim.units[target.id],false)
   if(plan.error)continue
   return {...plan,targets:plan.targets.map(t=>this.units[t.id]),approach:q,moveCost:walk.cost,
    cost:walk.cost+plan.cost,threats:walk.threats,path:walk.path,costs:walk.costs,danger:walk.danger,contactLoss:walk.contactLoss}
  }
  return null
 }
 plan(key,p,target=null,walk=false){
  const u=this.actor,s=this.system?.skill(u,skills[key])??skills[key],bad=error=>({error,key}),one=!s?.radius&&!s?.shape&&!s?.point
  if(!s||this.result||u.hp<=0||!p||at(p)<0||this.stage&&!this.base[at(p)])return bad('超出战场')
  if((this.stage||u.monsterId)&&u.enemy&&!['move','hit'].includes(key)&&!u.arts?.includes(key))return bad('非本角色招式')
  if(!u.enemy&&key!=='hit'&&key!=='move'&&!s.id&&!s.item&&!u.arts?.includes(key))return bad('没有此招式')
  if(s.source&&(!u.enemy||!u.monsterId||!monsters[u.monsterId].bindings[s.source]))return bad('非本角色招式')
  if(s.blocked)return bad(s.blocked)
  if(s.item&&u.turn?.item)return bad('本回合已使用物品')
  if(s.item&&!u.bag.some(t=>t.key===s.item&&t.n>0))return bad('物品已移走')
  if(u.status.sleep)return bad('沉睡中')
  if(!clock(u).allows('act'))return bad('冻结中')
  if(key==='move'&&!clock(u).allows('move'))return bad('定身中')
  if(s.id&&!u.enemy){
   if(!s.owners.includes(u.model)||!u.known.includes(key))return bad('尚未习得此技能')
   if(!this.system&&!u.memory.includes(key))return bad('未记忆此技能')
  }
  if(u.status.bind)return bad('定 · 无法行动')
  if(u.status.mad&&!['hit','move'].includes(key))return bad('狂 · 只能普攻')
  const denial=restriction(u,s)
  if(denial)return bad(denial)
  const wild=controlled(u)&&key!=='move'&&s.type!=='self'&&!s.self
  if(s.self&&target&&target!==u)return bad('仅限自身')
  if(s.self){target=u;p=u}
  if(!wild&&s.source&&target&&s.ally!==(target.enemy===u.enemy))return bad('阵营不符')
  if(s.summon&&!this.summonSites(u,s).length)return bad('无法召来援军')
  if(s.effect==='stealGold'&&!this.gold)return bad('没有金钱')
  if(u.cooldowns[key])return bad('技能冷却中')
  if(s.effect==='sword'&&!u.status.sword)return bad('需先施放五灵归宗')
  if(s.effect==='coin'&&this.gold<1000)return bad('金钱不足')
  const supplies=incense(u,s)
  if(supplies?.missing)return bad('缺少香料 · '+supplies.missing)
  if(s.effect==='steal'&&target?.robbed)return bad('已搜过该目标')
  if(u.used.has(key))return bad('本回合已使用')
  if(s.type==='self'||s.centered){p=u;target=u}
  if(s.effect==='revive'){
   if(!this.units.includes(target)||target.absent||target.hp||target.enemy||dist(p,target)>.01||!this.open(target,target))return bad('请选择落点未被占用的倒下队友')
  }else if(target&&(!this.living.includes(target)||dist(p,target)>.01))return bad('目标已改变')
  if(one&&target?.status.hide&&target!==u&&key!=='move')return bad('目标隐匿中')
  if(key==='move'){
   const r=this.route(u,p)
   if(!r)return bad('无法通行')
   return {...r,...this.previewRoute(u,r.path),key,p,error:r.cost>u.ap?'行动点不足':null}
  }
  if(s.ap>u.ap)return bad('行动点不足')
  if(one&&s.type!=='self'&&(!target||(wild?target===u&&s.type!=='heal':(s.type==='heal')!==(u.enemy===target.enemy))))return bad(s.type==='heal'?'请选择队友':'请选择敌人')
  const dh=this.floor(u.x,u.z)-this.floor(p.x,p.z),high=dh>.8&&s.range>=5
  const directed=['pierce','sweep','strip'].includes(s.shape)
  if(dist(u,p)>s.range+(high&&!directed?s.highRange??1.5:0))return (walk&&this.system&&this.approach(key,p,target))||bad('距离过远')
  if(s.ground!=='wind'&&dist(u,p)>0&&!this.clear(u,p,false,s.shape==='lob'))return bad('视线受阻')
  if(s.ground==='wind'&&!this.clear(u,p,true))return bad('视线受阻')
  const strike=directed||s.shape==='rain'?this.formationStrike(s,u,p):null
  if(strike?.error)return bad(strike.error)
  const region=strike?.region??(s.radius?area(p,s.radius):[at(p)])
  if(key==='earth'&&(!this.base[at(p)]||this.living.some(v=>dist(v,p)<1.25)||this.cask&&dist(this.cask,p)<1.25))return bad('岩障需要空地')
  const ground=key==='hit'&&u.status.flame?(u.formal?'spark':'fire'):s.ground
  const primary=new Set(region)
  const eligible=v=>(!v.status.hide||v===u)&&(wild?v!==u||s.type==='heal':s.type==='heal'?u.enemy===v.enemy:!this.system&&!s.source&&['fire','ice','bolt'].includes(ground)||u.enemy!==v.enemy)
  const direct=one?[target]:this.living.filter(v=>eligible(v)&&(strike?strike.covers(v):primary.has(at(v))))
  if(strike?.forward)direct.sort((a,b)=>strike.forward(a)-strike.forward(b))
  // Keep the cell under a non-grid-aligned victim in the ground preview.
  if(strike)for(const v of direct)if(!primary.has(at(v))){region.push(at(v));primary.add(at(v))}
  let footprint=strike||s.groundRadius===s.radius?region.slice():ground?area(p,s.groundRadius??.8):[]
  if(ground==='shatter'&&s.id!==5519||ground==='douse')footprint=direct.map(at)
  if(ground==='spark'&&s.shape)footprint=[...new Set(direct.flatMap(v=>area(v,.65)))]
  if(ground==='wind')for(let t=0;t<=1;t+=.025)footprint.push(cell(u.x+(p.x-u.x)*t,u.z+(p.z-u.z)*t))
  const changes=ground?this.reactions(ground,footprint,s.source===5745):[]
  if(ground==='bolt'){
   const all=new Set(region)
   for(const {i} of changes)all.add(i)
   region.splice(0,region.length,...all)
  }
  const targets=ground==='bolt'?this.living.filter(v=>region.includes(at(v))&&eligible(v)):direct
  if(s.source&&!targets.length)return bad('没有有效目标')
  const back=(key==='hit'||key==='stab')&&Math.cos(face(target,u)-target.yaw)<-.4
  const bonus=s.type==='phy'?(u.stats[s.range>=5?1:0]-10)*3+(key==='hit'&&u.equip['武器']?6:0):
   s.type==='mag'||s.type==='heal'?(u.stats[2]-10)*3:0
  const boost=s.type==='phy'?powerScale(u)*(u.status.mad&&key==='hit'?2:1):spellScale(u)
  const rune=u.rune&&s.school===2?5:0
  const damage=s.power?Math.round((s.power+bonus+rune)*boost*(back?1.5:high?1.25:1)):0
  const plan={key,qi:u.formal&&!u.enemy?s.qi??0:0,cuts:{},open:[],radius:s.radius,p:{x:p.x,z:p.z},cost:s.ap,targets,region,damage,high,back,changes,hits:{},defenses:{},contacts:[],hunting:{},sleep:{},linked:{},critical:{},mp:!this.system&&this.growth==='journey'?0:s.mp??0,beats:s.beats??1}
  if(strike){
   plan.aim=strike.aim??plan.p
   plan.impacts=strike.impacts??targets.map(({x,z})=>({x,z}))
  }
  if(this.system)plan.damage=0
  for(const v of targets){
   const secondary=ground==='bolt'&&!primary.has(at(v))
   let n=secondary?Math.round(damage*.4):directed?Math.round((s.power+bonus+rune)*boost*
    (this.floor(u.x,u.z)-this.floor(v.x,v.z)>.8?1.25:1)):damage
   if(this.system){
    n=this.system.hit(this,u,v,s,plan,secondary,high,hunted(u,v))
    plan.hits[v.id]=n
    if(s.k)plan.damage=Math.max(1,n)
   }
   const remaining=u.formal?v.resolve-plan.cuts[v.id]:null
   if(s.type==='heal'&&venom(v)===7&&s.effect!=='revive')plan.hits[v.id]=0
   if(!this.system&&!secondary&&n>0&&v.enemy!==u.enemy&&s.type!=='heal'){
    // Only turn on the luck modifier when a luck effect is present.
    const luck=a=>(a.status.fortune?.10:a.status.inspire?.05:0)-(a.status.jinx?.10:0)
    if(roll(this,u,v,39)<luck(u)-luck(v)){
     plan.critical[v.id]=true
     n=Math.round(n*1.35);plan.hits[v.id]=n
    }
   }
   if(s.effect==='sleep')plan.sleep[v.id]=sleepReason(v)||(u.formal&&(remaining>0||v.protected)?'定力抵抗':'')
   if(s.effect==='execute'){
    const m=monsters[v.monsterId]
    if((u.formal?!remaining:!v.ward)&&v.hp<=v.max/4&&!m?.boss&&!m?.deathImmune&&!v.status.absorb&&!v.status.spellGuard){
     plan.execute=v.id;plan.hits[v.id]=v.hp;plan.damage=v.hp
     continue
    }
   }
   if(!this.system&&s.type==='phy'&&hunted(u,v)&&n){
    plan.hunting[v.id]=Math.round(n*.1);n+=plan.hunting[v.id]
   }
   if(!this.system&&(secondary||directed||plan.hunting[v.id]))plan.hits[v.id]=n
   if(!secondary&&v!==u&&['phy','mag'].includes(s.type)&&(n>0||s.linked||['sleep','expose','sunder'].includes(s.effect))){
    const response=this.defense(v,n,s.type,v.enemy!==u.enemy)
    if(response.guard){
     plan.cuts[v.id]=0
     plan.hits[v.id]=0;plan.defenses[v.id]=response
     if(s.effect==='sleep')plan.sleep[v.id]=response.guard==='absorb'?'宁':'界'
     continue
    }
    if(response.block||response.counter||response.resisted||response.mirror){
     plan.defenses[v.id]=response
     plan.hits[v.id]=n-response.resisted-response.block
    }
   }
   const links=!secondary?linkedPlan(this,u,v,s,plan.hits[v.id]??n,remaining):[]
   if(links.length)plan.linked[v.id]=links
   const poison=links.find(r=>r.id>=7&&r.id<=11)
   const element=footprints[5000+6*plan.runeGround?.[v.id]]
   if(element)changes.push(...this.reactions(element,[at(v)]))
   if(!element&&!poison&&!ground&&s.effect!=='clean'&&!u.status.coldSword&&!['chill','poison'].includes(s.effect))continue
   const cold=!!(u.status.coldSword&&damage&&s.type!=='heal')
   const broken=u.formal?!remaining&&!v.awake&&!v.protected:v.ward<=(s.type==='mag'?(plan.hits[v.id]??n):0)+(cold?12:0)+(key==='hit'&&u.status.flame?14:0)
   const kind=element||(ground==='spark'&&changes.some(c=>c.i===at(v)&&c.to===S.fire)?'fire':ground)
   plan.contacts.push(contact(v,{kind,wet:[S.water,S.charge].includes(this.kind(v)),broken,
    source:u.id,skill:key,round:this.round,clean:s.effect==='clean',poison:s.effect==='poison',
    toxin:poison?.ok?poison.id:null,suppressPoison:!!poison&&!poison.ok,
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
  // Ice frogs also know their own summon. Recruits must not create a
  // recursive turn queue before the other side gets to act.
  if(this.system&&(u.summoner!=null||this.living.some(t=>t.summoner===u.id)))return []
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
   if(this.system){
    v.arrivalRound=this.round
    this.system.initializeEnemy(v)
   }
   this.units.push(v);this.order.push(v)
   this.events.push({id:v.id,type:'summon',msg:'应召参战'})
  }
 }
 defense(v,n,type,hostile=true){
  const guard=type==='phy'?(v.status.wall?'wall':null):v.status.absorb?'absorb':v.status.spellGuard?'spellGuard':null
  if(guard)return {guard,absorb:guard==='absorb'?Math.min(v.max-v.hp,venom(v)===7?0:n):0,block:0,counter:0,resisted:n}
  // During the dual-armour trial use a defence factor instead of final 防.
  const bonus=v.status.fortify ? .25 : v.status.inspire ? .1 : 0
  const factor=1+bonus-((v.status.rage||v.status.sunder) ? .25 : 0)
  const resisted=v.formal?0:type==='phy'?n-Math.round(n/factor):v.status.expose?-Math.round(.15*n):0
  n-=resisted
  const block=type==='phy'&&v.status.block?Math.floor(n/2):0
  const alive=v.hp+(type==='phy'?v.armor:v.ward)>n-block
  const reactive=hostile&&alive&&n>0&&!v.status.sleep&&!v.status.bind&&!controlled(v)
  const mirror=reactive&&type==='phy'&&v.status.reflect&&v.mirrorRound!==this.round?Math.round(.25*(n-block)):0
  const ready=reactive&&v.status.sword&&v.swordRound!==this.round&&!v.stun&&!has(v,'frozen')
  const base=skills.hit.power+(v.stats[0]-10)*3+(v.equip['武器']?6:0)
  const counter=ready?Math.max(1,v.formal?this.system.basic(v,this.actor,1.05):Math.round(.7*base*powerScale(v))):0
  return {block,counter,resisted,mirror}
 }
 directHit(u,v,amount,type,defense,cause){
  if(defense?.guard){
   const {guard,absorb}=defense
   delete v.status[guard]
   v.hp+=absorb
   const msg=guard==='absorb'?'宁 · 吸收 +'+absorb:guard==='wall'?'壁 · 免疫物攻':'界 · 免疫法术'
   this.events.push({id:v.id,msg,type:absorb?'heal':'element',guard})
   this.say(v.name+' · '+msg)
   return
  }
  if(!amount||!v.hp)return
  if(v.status.sleep){delete v.status.sleep;this.system?.release(v);this.say(v.name+' · 惊醒')}
  if(defense?.block){
   delete v.status.block
   if(v.talents?.includes('肃敛'))v.qi=Math.min(100,v.qi+5)
   if(v.talents?.includes('护持'))for(const a of this.living)if(a!==v&&a.enemy===v.enemy&&a.resolve>0&&dist(a,v)<=2)a.resolve=Math.min(a.resolveMax,a.resolve+5)
   this.say(v.name+' · 四方肃敛 格挡 '+defense.block)
  }
  this.lose(v,amount,type,cause)
  if(defense?.resisted)this.events.at(-1).msg=(defense.resisted>0?'减伤 −':'增伤 +')+Math.abs(defense.resisted)+'  '+this.events.at(-1).msg
  if(defense?.block){
   const e=this.events.at(-1)
   e.block=defense.block;e.msg='格挡 '+e.block+'  '+e.msg
  }
  if(defense?.mirror&&u.hp&&v.hp&&v.mirrorRound!==this.round){
   v.mirrorRound=this.round
   this.lose(u,defense.mirror,'phy','刃风壁')
  }
  if(defense?.counter&&v.hp&&u.hp&&v.swordRound!==this.round){
   v.swordRound=this.round
   this.lose(u,defense.counter,'phy','五灵归宗反制')
   const e=this.events.at(-1)
   e.counterFrom=v.id;e.msg='御剑反制  '+e.msg
  }
 }
 lose(u,n,type,cause){
  if(!u.hp)return
  const bar=type==='phy'?'armor':type==='mag'?'ward':null
  const blocked=bar?Math.min(u[bar],n):0
  if(bar)u[bar]-=blocked
  u.hp=Math.max(0,u.hp-n+blocked)
  const reborn=!u.hp&&!!u.status.rebirth
  if(reborn){delete u.status.rebirth;u.hp=Math.ceil(u.max*(u.rebirthBoost?.45:.3));this.say(u.name+' 苏合通窍 · 复生')}
  this.events.push({id:u.id,msg:(blocked?'破甲 '+blocked+' ':'')+(n>blocked?'−'+(n-blocked):''),type,dead:!u.hp})
  if(reborn)Object.assign(this.events.at(-1),{reborn:true,msg:'苏合通窍 · 复生 +'+u.hp,type:'heal'})
  if(!u.hp){if(u.formal)u.deadRound=this.round;u.elements=null;u.status={};this.say(u.name+' 倒下了')}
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
 leaveReach(u,q,record){
  if(this.explore||u.status.hide)return
  for(const e of this.living){
   if(!u.hp)break
   if(e.enemy===u.enemy||!canReact(e)||dist(e,u)>2||dist(e,q)<=2)continue
   if(u.turn?.freeExit){
    u.turn.freeExit=false
    if(u.talents.includes('回身'))u.nextStep=1
    return
   }
   e.react=false
   const amount=e.formal?this.system.basic(e,u):hunted(e,u)?21:19
   const defense=this.defense(u,amount,'phy')
   record?.(e,defense)
   this.directHit(e,u,amount-defense.resisted-defense.block,'phy',defense,e.name+' 借机攻击')
   this.backlash(e)
  }
 }
 backlash(u){
  if(u.hp&&venom(u)===9)this.lose(u,loss(u,'poison'),'true','雷毒反噬')
 }
 previewRoute(u,path){
  // Fork the same contact rules, including ignition of connected fuel.
  const sim=Object.create(this)
  sim.units=this.units.map(v=>({...v,turn:{...v.turn},status:{...v.status},exposed:{...v.exposed}}))
  sim.surface=createSurface(W,H)
  for(const i of this.surface.active)sim.surface.set(i,this.surface.kind[i],{source:this.surface.sources.get(i)})
  sim.events=[];sim.log=[]
  const walker=sim.units[u.id],threats=[]
  let block=0,counter=0
  for(const q of path.slice(1)){
   sim.leaveReach(walker,q,(e,d)=>{threats.push(this.units[e.id]);block+=d.block;counter+=d.counter})
   if(!walker.hp)break
   const previous=sim.kind(walker)
   Object.assign(walker,q);sim.hazard(walker,previous)
   if(!walker.hp)break
  }
  return {contactLoss:u.hp-walker.hp,threats,block,counter,contacts:sim.events.filter(e=>e.type==='element').map(e=>({id:e.id,changes:[e.msg]})),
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
  if(['胜利','前山告捷','冰封已破'].includes(this.result))this.system?.victory(this)
  const reward=this.rewards[this.stage]
  if(reward&&['胜利','前山告捷','冰封已破'].includes(this.result)){
   if(this.system?this.system.award(reward.id,reward):grant(this,reward.id,reward))this.say('战斗奖励已收入行囊')
  }
 }
 apply(key,p,target,{stagger=false}={}){
  const plan=this.plan(key,p,target)
  if(plan.error)return plan
  const u=this.actor,s=this.system?.skill(u,skills[key])??skills[key]
  if(this.explore&&key!=='move'){
   this.engage(u)
   if(u!==this.actor)return {error:'先手已变更'}
  }
  this.events=[];u.ap-=plan.cost;u.mp-=plan.mp??0;this.actionNo=(this.actionNo??0)+1
  if(key!=='move')delete u.status.hide
  if(key!=='move')this.system?.before(u,s,plan)
  if(s.item){
   if(u.formal)u.turn.item=true
   const stack=u.bag.find(t=>t.key===s.item&&t.n>0)
   if(!--stack.n)u.bag.splice(u.bag.indexOf(stack),1)
  }else if(!['move','hit'].includes(key))u.used.add(key)
  if(s.cooldown)u.cooldowns[key]=s.cooldown
  if(key==='move'){
   const walked=[plan.path[0]]
   plan.departure=u.elements?.states??[]
   for(const q of plan.path.slice(1)){
    const start=this.events.length
    this.leaveReach(u,q)
    if(!u.hp){for(const ev of this.events.slice(start))ev.step=walked.length-1;break}
    u.yaw=face(u,q);Object.assign(u,q);walked.push(q)
    this.hazard(u,this.kind(walked.at(-2)))
    for(const ev of this.events.slice(start))ev.step=walked.length-1
    if(!u.hp)break
   }
   plan.path=walked
   this.system?.moveDone(u,plan)
   if(!this.explore)this.say(u.name+' 移动 · '+plan.cost+' AP')
   else if(!u.hp||this.alarm(u))this.engage()
  }else if(key==='guard'){
   if(u.formal){u.resolve=Math.min(u.resolveMax,u.resolve+15);u.status.block=1;u.turn.fresh??={};u.turn.fresh.block=true}
   u.armor=Math.min(u.capA,u.armor+14);u.ward=Math.min(u.capW,u.ward+14);this.say(u.name+' 守势')
  }else{
   if(dist(u,p)>0)u.yaw=face(u,p)
   this.say(u.name+' · '+s.title+(plan.back?' 背刺':'')+(plan.high?' 高地':''))
   const effect=s.effect||key
   if(effect==='escape'){this.result='撤离';return plan}
   if(s.incense)incense(u,s,true)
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
   const linked=v=>{
    for(const {key,id,name,reason,ok} of plan.linked[v.id]??[]){
     if(ok&&id>=7&&id<=11)continue // Astra owns both the timer and tick source.
     if(ok){
      if([1,4,5,6].includes(id))for(const k of ['bind','sleep','mad','confuse'])delete v.status[k]
      v.status[key]=[1,4,15].includes(id)||v.formal&&[5,6].includes(id)?1:2
      if(key==='hide')v.veilTurn=v===u
     }
     const msg=ok?name:(reason||'未触发')+' · '+name
     this.events.push({id:v.id,type:'element',msg});this.say(v.name+' · '+msg)
    }
   }
   const strike=(v,beat=0)=>{
    if(!v.hp&&effect!=='revive')return
    const d=plan.defenses[v.id]
    if(d?.guard){
     if(!beat)this.directHit(u,v,0,s.type,d)
     return
    }
    if(!beat)this.system?.applyCut(v,plan)
    if(!beat&&(!plan.damage||s.type==='heal'))linked(v)
    if(!beat&&plan.critical[v.id])this.say(v.name+' · 暴击')
    const total=plan.hits[v.id]??plan.damage
    const part=Math.floor(total/plan.beats),last=beat===plan.beats-1
    const dealt=last?total-part*beat:part
    if(!beat&&plan.hunting[v.id])this.say('猎兽 · 对'+v.name+' 物伤 +'+plan.hunting[v.id])
    if(effect==='sleep'){
     const reason=plan.sleep[v.id]
     if(!reason){for(const k of ['bind','mad','confuse'])delete v.status[k];v.status.sleep=1}
     const msg=reason||'入眠'
     this.events.push({id:v.id,type:'element',msg});this.say(v.name+' · '+msg)
     return
    }
    if(['expose','sunder','wall','spellGuard','absorb','inspire'].includes(effect))v.status[effect]=2
    if(effect==='rebirth')v.status.rebirth=3
    if(effect==='hide'){v.status.hide=1;v.veilTurn=v===u}
    const armor=n=>v.armor=Math.min(v.capA,v.armor+n)
    const ward=n=>v.ward=Math.min(v.capW,v.ward+n)
    if(effect==='steal'){if(v.formal)v.stock=Math.max(0,v.stock-1);v.robbed=true;this.gold+=250;this.events.push({id:u.id,type:'heal',msg:'窃取 +250 金'});this.say('搜得 250 金 · '+v.name)}
    if(effect==='melt')v.armor=Math.max(0,v.armor-24)
    if(effect==='coldSword'){if(!u.formal)ward(22);v.status.coldSword=3}
    if(v.formal&&['armor','ward','barrier'].includes(effect)){
     v.resolve=Math.min(v.resolveMax,v.resolve+(effect==='barrier'?24:15))
     v.status[effect==='ward'?'focus':'fortify']=2
     if(effect==='barrier')v.status.block=2
    }
    if(effect==='armor')armor(28)
    if(effect==='ward')ward(32)
    if(effect==='barrier'){armor(24);ward(24)}
    if(effect==='clean'){
     v.stun=0
     for(const k of ailments)delete v.status[k]
    }
    if(['might','haste','flame','rage','reflect'].includes(effect))v.status[effect]=2
    if(effect==='block')v.status.block=2
    if(effect==='fortify')v.status.fortify=2
    if(effect==='guardSwords')v.status.sword=2
    if(s.type==='heal'){
     const amount=Math.min(v.max-v.hp,total)
     if(!amount&&plan.damage&&venom(v)===7)this.events.push({id:v.id,msg:'水毒 · 禁疗',type:'element'})
     v.hp+=amount;if(key==='cure')v.stun=0
     if(amount)this.events.push({id:v.id,msg:'+'+amount,type:'heal',revive:effect==='revive'})
     return
    }
    if(!u.formal&&effect==='stun'&&!dealt&&!v.ward)v.stun=1
    if(!plan.damage)return
    if(plan.execute===v.id)this.say('魂梦魅曲 · 处决')
    const before=v.hp
    this.directHit(u,v,dealt,s.type,beat?null:d)
    if(!last||!v.hp)return
    linked(v)
    if(effect==='drain'&&venom(u)!==7){
     const amount=Math.min(u.max-u.hp,Math.floor((before-v.hp)/2))
     if(amount>0){u.hp+=amount;this.events.push({id:u.id,msg:'+'+amount,type:'heal'})}
    }
    if(cold)this.lose(v,this.system?Math.round(u.values.ling*.45):12,'mag','九幽淬寒剑')
    if(!v.ward&&effect==='seal')v.status.seal=2
    if(key==='hit'&&u.status.flame)this.lose(v,this.system?Math.round(u.values.ling*.3):14,'mag','火暖魄')
    if(effect==='dispel')for(const k of ['reflect','might','sword','block','fortify','wall','spellGuard','absorb','inspire','haste','rebirth','flame','hide','rage','focus','fortune'])delete v.status[k]
    if(!v.armor&&effect==='slow')v.status.slow=2
    if(!u.formal&&v.hp&&!v.ward&&effect==='stun'&&s.ground!=='bolt')v.stun=1
   }
   const land=(changes,contacts)=>{
    this.commitSurface(changes,u.id)
    for(const result of contacts){
     const v=this.units[result.id]
     this.attach(v,result)
     if(!plan.targets.includes(v)&&[S.fire,S.charge].includes(this.kind(v)))this.hazard(v,S.dry,true)
    }
   }
   // One frozen plan and one payment. The live player advances at arrow
   // crossings; synchronous simulations consume the same targets at once.
   if(stagger&&s.shape==='pierce'&&plan.targets.length>1){
    let index=0
    const pending=new Set(plan.changes.map(c=>c.i))
    const ignition=plan.targets.map(v=>new Set(this.reactions('spark',area(v,.65)).map(c=>c.i)))
    const bystanders=plan.contacts.filter(c=>!plan.targets.includes(this.units[c.id]))
    plan.nextHit=()=>{
     if(index>=plan.targets.length)return false
     this.events=[]
     const v=plan.targets[index++]
     strike(v)
     const last=index===plan.targets.length
     const ignited=last?pending:ignition[index-1]
     const changes=plan.changes.filter(c=>ignited.has(c.i)&&pending.delete(c.i))
     land(changes,[...plan.contacts.filter(c=>c.id===v.id),...bystanders.filter(c=>changes.some(t=>t.i===at(this.units[c.id])))])
     if(last){this.system?.after(this,u,s,plan);this.check()}
     return true
    }
    plan.nextHit()
    return plan
   }
   let beat=0
   const advance=()=>{
    if(beat>=plan.beats)return false
    if(stagger&&beat)this.events=[]
    for(const v of plan.targets)strike(v,beat)
    if(++beat===plan.beats){
     land(plan.changes,plan.contacts)
     this.system?.after(this,u,s,plan)
     if(key==='hit')this.backlash(u)
     for(const v of plan.targets){
      if(v.hp&&!plan.defenses[v.id]?.guard&&['wind','shove','gust'].includes(effect))this.push(u,v)
     }
     this.check()
    }
    return true
   }
   advance()
   if(stagger&&plan.beats>1)plan.nextHit=advance
   else while(beat<plan.beats)advance()
   return plan
  }
  this.check();return plan
 }
 reactions(key,region,freezeWater=false){
  const f=this.surface,base=this.base,seen=new Set(),changes=[]
  const fuel=k=>k===S.oil||k===S.poison
  const wet=k=>k===S.water||k===S.charge
  const queue=createReactions([{type:'tile',run({i,depth,lit},push){
   if(seen.has(i)||!base[i]||f.kind[i]===S.stone)return
   seen.add(i)
   const k=f.kind[i]
   const ignite=lit||key==='fire'||key==='spark'&&fuel(k)||['poison','sand'].includes(key)&&k===S.fire
   if(depth<6&&(ignite||(key==='bolt'||freezeWater)&&wet(k))){
    f.neighbors(i,j=>{
     if(!seen.has(j)&&(ignite?fuel(f.kind[j]):wet(f.kind[j])))push({type:'tile',key:j,i:j,lit:ignite})
    })
   }
   let next
   if(ignite)next=k===S.ice?S.water:wet(k)?S.steam:S.fire
   else if(key==='douse'&&k===S.fire)next=S.dry
   else if(key==='water')next=k===S.fire?S.steam:k===S.ice?S.ice:S.water
   else if(key==='bolt'&&wet(k))next=S.charge
   else if(key==='ice')next=k===S.fire?S.water:S.ice
   else if(key==='shatter'&&k===S.ice)next=S.water
   else if(key==='purify'&&k===S.poison)next=S.dry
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
  for(const {i,to,from} of changes){
   if(this.system&&from===S.poison&&to===S.fire){
    const prior=this.surface.sources.get(i)
    const owner=this.units[prior?.source??prior],caster=this.units[source?.source??source]
    if(owner?.talents?.includes('引燃')&&owner.hp&&caster&&caster!==owner&&caster.enemy===owner.enemy&&owner.ember!==this.round){
     owner.ember=this.round;owner.qi=Math.min(100,owner.qi+5)
    }
   }
   this.surface.set(i,to,{duration:to===S.steam?1:2,source})
  }
 }
 paint(key,region){this.commitSurface(this.reactions(key,region))}
 end(){
  this.events=[]
  if(this.result)return
  for(let k=0;k<=this.order.length*2;k++){
   if(this.actor.status.hide){
    if(!this.actor.veilTurn)delete this.actor.status.hide
    delete this.actor.veilTurn
   }
   const controlled=this.actor.protected
   settle(this,this.actor)
   this.system?.end(this,this.actor,controlled)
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
    this.system?.round(this)
   }
   const u=this.actor
   if(!u.hp||u.deadRound===this.round||u.arrivalRound===this.round)continue
   for(const key in u.cooldowns)if(!--u.cooldowns[key])delete u.cooldowns[key]
   if(!this.system)for(const key in u.status)if(!['sleep','bind','hide'].includes(key)&&!--u.status[key])delete u.status[key]
   if(u.mpTurn&&u.mp<u.maxMp)u.mp=Math.min(u.maxMp,u.mp+Math.max(1,Math.floor(u.maxMp*.05)))
   u.mpTurn=true
   this.hazard(u);this.check()
   if(this.result)return
   if(!u.hp)continue
   const control=u.status.bind?'bind':u.status.sleep?'sleep':null
   if(control||u.stun||!clock(u).allows('act')){
    if(control){delete u.status[control];u.slept=true}
    else if(u.stun)u.stun--
    u.ap=u.formal?Math.min(2,u.ap):0
    this.onSkip?.(u,this.round,control||'control')
    this.say(u.name+' '+(control==='bind'?'定':control?'沉睡':'受控')+' · 跳过行动')
    continue
   }
   u.slept=false;u.ap=Math.min(6,4+(u.acted?u.ap:0))-(has(u,'shock')||u.stagger?2:0);u.acted=true;u.used.clear();return
  }
 }
 // Utility scores use the same plans as the player. Avoid friendly splash.
 decide(){
  const u=this.actor,foes=this.living.filter(v=>!v.status.hide&&(this.forced?v!==u:v.enemy!==u.enemy)).sort((a,b)=>dist(a,u)-dist(b,u))
  if(!u.hp)return null
  let best=null,score=0
  if(this.forced){
   // Never change faction flags. Only the forced selection ignores allegiance.
   const actions=[]
   const picks=u.status.mad?['hit']:['hit',...(u.enemy?u.arts??[]:u.memory)]
   for(const key of new Set(picks)){
    const s=skills[key]
    if(!s||s.effect==='coin'||s.effect==='escape'||s.effect==='revive'||s.summon||s.forms)continue
    const possible=s.self||s.type==='self'?[u]:s.type==='heal'?[u,...foes]:foes
    for(const v of possible){
     if(s.type==='heal'&&s.power&&v.hp===v.max)continue
     if(!this.plan(key,v,v).error)actions.push({key,p:v,target:v})
    }
   }
   if(actions.length)return actions[Math.floor(roll(this,u,u,271)*actions.length)]
   if(u.ap<2)return null
   if(foes.length)foes.unshift(...foes.splice(Math.floor(roll(this,u,u,123)*foes.length),1))
  }
  const field=this.system?.strategy==='field'&&!this.forced
  if(field&&u.enemy)foes.sort((a,b)=>dist(a,u)/priority(this,u,a)-dist(b,u)/priority(this,u,b))
  if(field&&!u.enemy&&u.model==='101'&&u.memory.includes('5506')&&!u.locks?.[5506]){
   // Reserve a full action window rather than spending the last AP on a cheap shot.
   const art=this.system.skill(u,skills['5506'])
   const lane=foes.filter(v=>dist(u,v)<=art.range&&this.clear(u,v))
   if(lane.length&&u.qi>=art.qi){
    const shots=lane.map(v=>({v,p:this.plan('5506',v,v)})).filter(x=>!x.p.error&&x.p.damage)
    shots.sort((a,b)=>b.p.targets.length-a.p.targets.length)
    if(shots.length&&(shots[0].p.targets.length>=2||shots[0].v.boss))
     return {key:'5506',target:shots[0].v,p:shots[0].v}
   }
   if(u.qi>=art.qi-10&&u.ap>=2&&u.ap<art.ap&&!u.turn.spentQi&&lane.some(v=>v.boss&&v.hp>v.max*.4))return null
  }
  if(field&&!u.enemy){
   // Save a threatened ally before spending AP on a finishing blow.
   for(const v of this.units.filter(t=>!t.enemy&&!t.absent&&t.hp<t.max*.38).sort((a,b)=>a.hp/a.max-b.hp/b.max)){
    for(const key of u.memory){
     const s=this.system.skill(u,skills[key])
     if(s.type!=='heal'||(!v.hp)!==(s.effect==='revive')||!s.power&&v.hp)continue
     const target=s.centered?u:v,p=this.plan(key,target,target)
     if(!p.error&&p.targets.includes(v)&&p.hits[v.id]>0)return {key,p:target,target}
    }
   }
  }
  if(u.monsterId&&!this.forced){
   const move=chooseArt(this,u,foes,skills,hazardous,at)
   if(move||u.ap<2||u.used.size)return move
   if(field&&u.ap<=2&&u.arts.some(key=>{
    const s=this.system.skill(u,skills[key])
    return s.ap>u.ap&&s.ap<=6&&!u.cooldowns[key]&&u.mp>=(s.mp||0)&&foes.some(t=>dist(u,t)<=s.range&&this.clear(u,t))
   }))return null
  }
  const attacks=u.enemy?['hit',u.special,'bolt','fire','wind']:['hit',...u.memory.filter(k=>skills[k].power&&['phy','mag'].includes(skills[k].type)&&skills[k].effect!=='coin')]
  if(!u.monsterId&&!this.forced)for(const v of foes)for(const key of new Set(attacks)){
   if(u.enemy&&key!==u.special&&key!=='hit'&&!(key==='bolt'&&(this.kind(v)===S.water||has(v,'wet')))&&!(key==='wind'&&u.special==='shove'))continue
   const p=this.plan(key,v,v)
   if(p.error||!p.damage||skills[key].type==='heal')continue
   const value=p.targets.reduce((n,t)=>{
    const amount=p.hits[t.id]??p.damage
    return n+(t.enemy===u.enemy?-2:this.stage===2&&t.id===3?3:1)*(amount+(t.hp+t[skills[key].type==='phy'?'armor':'ward']<=amount?45:0))
   },0)/p.cost
   const weight=field&&skills[key].qi>=40?1.18:1
   if(value*weight>score){score=value*weight;best={key,p:v,target:v}}
  }
  if(best||!u.ap)return best
  const v=foes[0]
  if(!v)return null
  // Reserve AP for the cast. Prefer open high ground over a full sprint into melee.
  const skill=skills[u.arts?.find(k=>skills[k].type!=='heal'&&!u.cooldowns[k])??u.special]
  if(!this.forced&&u.enemy&&skill.type!=='heal'&&u.ap>skill.ap&&skill.range>3&&!u.used.has(u.special)){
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
  const flank=p=>Math.cos(Math.atan2(p.x-v.x,p.z-v.z)-v.yaw)
  const cost=p=>dist(p,u)+(field&&u.enemy?flank(p)*1.35+(hazardous(this.kind(p))?8:0)-this.floor(p.x,p.z)*.5:0)
  const options=area(v,2).filter(i=>this.open(cells[i],u)).sort((i,j)=>cost(cells[i])-cost(cells[j]))
  if(dist(u,v)>2)for(const i of options.slice(0,6)){
   const route=this.route(u,cells[i])
   if(!route)continue
   for(let j=Math.min(route.path.length-1,5*u.ap);j>0;j--){
    const p=route.path[j]
    const m=this.plan('move',p)
    if(!m.error&&(!field||!m.contactLoss||m.contactLoss<u.hp*.5))return {key:'move',p}
   }
  }
  return this.forced||u.monsterId||this.stage||!u.enemy||u.used.has('guard')?null:{key:'guard',p:u,target:u}
 }
}
