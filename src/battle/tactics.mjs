// PAL4 tactical trial. Keep durable growth on the combatants themselves.
// These rows are authored from COMBAT-DESIGN sections 06 and 11.
import {Progression,projectStats,elements} from './progression.mjs'
import {entries,items,give,remember} from './party.mjs'
import {has,controlled,roll,ailments,clock} from './affinities.mjs'
import {monsters} from './enemy-data.mjs'
import {attune,modifyHit,reactRunes,weaponLinks} from './imbue.mjs'
import {arrive,settleLoot,spoils,treasury} from './expedition.mjs'
import {enemyProfile} from './enemy-balance.mjs'
export const trees={
 '101':[
  ["猎手", ["定射", "主动移动前首个弓技伤害 +10%", 5501], ["远望", "飞羽箭高地射程 +2 米", 5501], ["落星", "落星式半径 +0.5 米，确认前同步扩大燃料警示", 5502]],
  ["游猎", ["游射", "弓技命中后下一点移动 AP 在平地可走 3.75 米", 5501], ["牵制", "膝裂命中正在移动受限的目标，额外削定 6", 5503], ["乘势", "逐月式后本回合首次脱离近战不触发借机攻击", 5504]],
  ["勇武", ["协攻", "弓技打中本轮已被队友命中的敌人，气 +3", 5501], ["血勇", "精低于 50% 时，第一次主动普攻命中额外回 5 气", 0], ["奋战", "狂煞的防御代价从 −25% 变为 −10%，不提高伤害上限", 5505]],
 ],
 '103':[
  ["身法", ["轻足", "每回合第一个移动 AP 忽略泥砂额外成本", 0], ["掠影", "凌空摘星命中后，首次撤离免借机", 5508], ["回身", "免借机撤离后，下回合第一段移动增加 1 米", 5508]],
  ["奇袭", ["绕背", "背后近战命中额外削定 4", 0], ["趁隙", "背击破定目标额外回 5 气", 0], ["无影", "无影连剑诀对侧面目标也可获得 15% 位置加成，不与背击叠加", 5512]],
  ["机巧", ["巧取", "成功搜囊后揭示该敌人剩余消耗品", 5507], ["识毒", "五毒砂可在确认前收窄半径 0.5 米保护友方", 5511], ["引燃", "本人布下的毒液首次被队友点燃时，菱纱回 5 气，每轮一次", 5511]],
 ],
 '106':[
  ["仁心", ["扶危", "对精低于 30% 的目标治疗 +15%", 5513], ["余香", "沉水润心有效治疗至少两人后回 5 气", 5513], ["续生", "苏合通窍触发时复起精由 30% 提高至 45%", 5516]],
  ["灵音", ["余韵", "首个有效群体增益返还至多 5 神，若为特技则改回 2 气，均不超过本次所耗", 0], ["清音", "熏檀净衣解掉强控时目标回复 10 定力", 5515], ["迭奏", "天玄五音额外延长一个目标回合，同名不可叠加", 5514]],
  ["幻梦", ["察隙", "攻击已有弱化的目标额外削定 3", 0], ["静梦", "醉生梦死未能催眠的合法目标，速 −10% 1 回合", 5517], ["醒梦", "本人催眠被队友主动唤醒时，唤醒者回 5 气，每轮一次", 5517]],
 ],
 '105':[
  ["守心", ["固守", "本回合未移动，结束时回 5 定力，破定时无效", 0], ["肃敛", "四方肃敛首次成功格挡回 5 气", 5520], ["护持", "格挡时自身 2 米内队友各回 5 定力，不能提前解除控制", 5520]],
  ["剑诀", ["识隙", "对降防目标近击削定 +4", 0], ["凝锋", "化相真如剑对孤立目标增伤 10%，以 2 米无其友军为准", 5521], ["破云", "上清破云剑命中破定者返 10 气", 5524]],
  ["御剑", ["剑围", "三才朝元可缩小半径 0.5 米以避免破冰", 5519], ["归宗", "五灵归宗在无反击的一轮结束时多保留 1 回合，每次施放仅一次", 5522], ["残光", "千方残光剑命中至少三名敌人时，所有命中目标额外削定 4", 5523]],
 ],
}
// coefficient, resolve loss, AP, range and radius
const rules={
 5000:[1.5, 12, 2, 9, 0],
 5001:[1.3, 0, 1, 10, 0],
 5002:[0, 0, 3, 8, 0],
 5003:[0, 0, 2, 8, 0],
 5004:[1.8, 18, 3, 10, 3],
 5005:[1.5, 0, 3, 0, 6],
 5006:[1.6, 10, 2, 9, 0],
 5007:[0, 0, 1, 8, 0],
 5008:[2, 14, 3, 9, 2],
 5009:[0, 0, 2, 9, 0],
 5010:[2.1, 16, 3, 10, 2.25],
 5011:[2.4, 20, 4, 10, 3.5],
 5012:[1.6, 12, 2, 10, 0],
 5013:[0, 0, 1, 8, 0],
 5014:[1.7, 15, 3, 10, 2.5],
 5015:[0, 0, 2, 10, 0],
 5016:[0, 0, 2, 8, 0],
 5017:[2.2, 24, 3, 12, 0],
 5018:[1.2, 10, 2, 9, 2],
 5019:[0, 0, 2, 0, 5],
 5020:[0, 0, 2, 0, 5],
 5021:[1.6, 18, 3, 10, 0],
 5022:[1.1, 0, 2, 0, 5],
 5023:[0, 0, 2, 8, 0],
 5024:[1.6, 16, 2, 9, 0],
 5025:[0, 0, 1, 8, 0],
 5026:[2, 0, 2, 10, 0],
 5027:[1.3, 12, 2, 9, 0],
 5028:[0, 0, 2, 8, 0],
 5029:[2.3, 26, 4, 11, 3.5],
 5501:[1.8, 12, 2, 11, 0],
 5502:[1.6, 14, 3, 12, 3],
 5503:[1.4, 24, 2, 11, 0],
 5504:[3, 20, 3, 12, 0],
 5505:[0, 0, 1, 0, 0],
 5506:[3.6, 30, 4, 14, 0],
 5507:[0, 0, 1, 2, 0],
 5508:[1.4, 8, 2, 4, 0],
 5509:[0, 0, 3, 0, 0],
 5510:[2.3, 12, 3, 9, 3],
 5511:[0, 0, 2, 8, 2.5],
 5512:[2.2, 16, 2, 3, 0],
 5513:[1.7, 0, 2, 0, 4],
 5514:[0, 0, 3, 0, 5],
 5515:[0, 0, 2, 0, 4],
 5516:[0, 0, 2, 8, 0],
 5517:[0, 18, 3, 9, 2.5],
 5518:[0, 20, 3, 9, 0],
 5519:[1.8, 18, 3, 9, 2],
 5520:[0, 0, 1, 0, 0],
 5521:[2.1, 18, 2, 8, 0],
 5522:[0, 0, 1, 0, 0],
 5523:[2.6, 22, 3, 11, 3],
 5524:[3.4, 28, 3, 11, 0],
 5742:[1.1, 8, 2, 12, 2],
 5744:[1.7, 16, 3, 12, 2.6],
 5745:[1.5, 16, 3, 12, 2.6],
 5831:[1.5, 14, 3, 12, 2.7],
 5833:[1.9, 18, 3, 12, 3],
 5834:[1.9, 18, 3, 12, 3],
 5837:[1.8, 14, 2, 12, 0],
 5839:[1.8, 0, 3, 0, 12],
 15100:[1.8, 14, 2, 12, 0],
 15086:[1.4, 8, 2, 4, 0],
 13041:[1.6, 12, 2, 10, 0],
 13043:[1.1, 0, 2, 9, 0],
}

const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const keys=Object.fromEntries(entries.map(e=>[e.id,e.key]))
const isBow=s=>[5501,5502,5503,5504,5506].includes(s.id)
const attrs=['wu','defense','speed','luck','ling']
const names=['武','防','速','运','灵','水','火','雷','风','土']
const slotIcon={武器:0,身体:1,头部:2,饰品:3,足部:2}
const cost=[0,1,3,6]
const free=u=>u.insights-u.paths.reduce((sum,n)=>sum+cost[n],0)
const on=(u,key)=>u.talents?.includes(key)
const hard=u=>!!(u.status.sleep||u.status.bind||controlled(u)||u.stagger||['root','frozen','shock'].some(k=>has(u,k)))
const qi=(u,n)=>{if(!u.enemy&&u.hp)u.qi=clamp(u.qi+n,0,100)}
const healResolve=(u,n)=>{if(u.hp&&u.resolve>0&&!hard(u))u.resolve=Math.min(u.resolveMax,u.resolve+n)}
function effects(u){
 const a=u.status,rows=[]
 const add=(n,...keys)=>rows.push({group:'stats',percent:Object.fromEntries(keys.map(k=>[k,n]))})
 if(a.inspire)add(10,...attrs)
 if(a.rage){add(35,'wu');add(on(u,'奋战')?-10:-25,'defense')}
 for(const [name,key,val] of [['fortify','defense',25],['might','wu',20],['haste','speed',20],['fortune','luck',20],['focus','ling',20],
  ['weaken','wu',-20],['sunder','defense',-25],['slow','speed',-20],['jinx','luck',-20],['dull','ling',-20],['quiet','speed',-10]])if(a[name])add(val,key)
 if(has(u,'chill'))add(-15,'speed')
 return rows
}
export function computeHit(a,b,{k,type,school,level,bonus=0,crit=false,resist=0,scale=1}){
 let raw
 if(type==='phy')raw=a.wu*k*(40+10*level)/(40+10*level+b.defense)
 else if(type==='heal')raw=a.ling*k
 else{
  const element=elements[school]
  const r=element?clamp(resist+b[element]/500-b[elements[(school+1)%5]]/250,-.5,.8):0
  raw=a.ling*k*(1+(element?a[element]/500:0))*(1-r)
 }
 return Math.round(raw*scale*(1+clamp(bonus,-.5,.75))*(crit?1.35:1))
}
export class Campaign {
 constructor(data,{level=1,trial=false,roster={},safe=false,encounterId=null,balance='tactical',strategy='field'}={}){
  this.strategy=strategy
  this.balance=balance
  this.data=data;this.level=level;this.trial=trial;this.roster=roster;this.safe=safe;this.encounterId=encounterId
 }
 init(game,skills){
  this.game=game;this.skills=skills
  game.treasury=treasury()
  if(this.trial&&this.data.stores)for(const area of Object.keys(this.data.stores))arrive(game,area,true)
  this.trees=trees
  const heroes=game.units.filter(u=>!u.enemy)
  const party=this.party=new Progression(this.data,heroes.map(u=>({model:u.model,level:this.level,spirit:0,...this.roster[u.model]})))
  const awards=[]
  heroes.forEach((u,i)=>{
   const seed=party.units[i],cfg=this.roster[u.model]??{}
   const gear=Object.entries(this.data.gear).filter(([,g])=>g.limits[u.model]>0&&g.limits[u.model]<=seed.joined)
   const trialGear=Object.keys(slotIcon).flatMap(slot=>gear.filter(([,g])=>g.slot===slot).slice(-2).map(([id])=>+id))
   Object.assign(u,{formal:true,joined:seed.joined,xp:seed.xp,qi:0,trained:cfg.trained??this.trial,gear:[],equipped:[],unlocks:[],
    props:cfg.props??(this.trial&&u.model==='101'?Object.keys(this.data.props).map(Number):[]),paths:[0,0,0],
    points:0,capacity:36,known:[],memory:[],bar:['move','hit'],spirit:cfg.spirit??(this.trial?10:0),studyByBook:true})
   if(!this.trial)u.bag=[]
   u.bag=u.bag.filter(t=>!items[t.key][4]&&!['dew','rune'].includes(t.key))
   awards.push({model:u.model,gear:(cfg.gear??(this.trial?trialGear:[])).map(id=>({id,uid:u.model+'-'+id})),
    stunts:cfg.stunts??(this.trial&&u.model==='101'?[5502,5504,5506]:[])})
  })
  party.units=heroes;party.books=game.books;party.rewardIds=game.rewardIds
  if(!this.trial){game.loot.bag=[];game.gold=0}
  game.loot.bag=game.loot.bag.filter(t=>!items[t.key][4]&&t.key!=='dew')
  this.award('system:roster',{heroes:awards})
  for(const u of heroes){
   if(this.trial)for(const {uid,id} of u.gear){
    const slot=this.data.gear[id].slot
    if(!u.equip[slot])this.equip(u,'gear:'+uid,true,true)
   }
   u.hp=u.max;u.mp=u.maxMp
  }
 }
 registerGear(u){
  for(const {uid,id} of u.gear){
   const a=u.gear.find(x=>x.uid===uid),g=this.data.gear[id]
   const bonus=[...a.forge||[],a.rune].filter(Boolean).map(k=>this.data.recipes[k].name).join(' · ')
   const tip=[...attrs,...elements].map((k,i)=>g.stats[k]?names[i]+(g.stats[k]>0?'+':'')+g.stats[k]:'').filter(Boolean).join('　')
   items['gear:'+uid]=[g.name,slotIcon[g.slot],0,g.slot+' · '+g.limits[u.model]+'级　'+tip+'　'+bonus,g.slot]
  }
 }
 get teamXp(){
  return Math.max(0,...this.party.units.map(u=>u.xp))
 }
 award(id,reward){
  // One reward per source. The legacy identical per-member amounts represent one party grant.
  if(this.party.rewardIds.has(id))return false
  const rows=reward.heroes??[],deltas=new Set(rows.filter(r=>r.xp!=null).map(r=>r.xp))
  if(reward.teamXp!=null)deltas.add(reward.teamXp)
  const delta=[...deltas][0]??0
  if(deltas.size>1||!Number.isSafeInteger(delta)||delta<0)throw Error('全队经验数值不一致')
  if(deltas.size||rows.some(r=>r.minLevel!=null)){
   const selected=new Map(rows.map(r=>[r.model,r]))
   if(selected.size!==rows.length||rows.some(r=>!this.party.units.some(u=>u.model===r.model)))throw Error('经验奖励角色异常')
   const floor=Math.max(0,...rows.map(r=>this.data.heroes[r.model].levels[(r.minLevel??1)-1]?.xp??0))
   const total=Math.max(floor,this.teamXp+delta)
   reward={...reward,heroes:this.party.units.map(u=>({...selected.get(u.model),model:u.model,xp:total-u.xp}))}
  }
  const before=new Map(this.party.units.map(u=>[u,u.gear.length]))
  if(!this.party.award(id,reward))return false
  for(const u of this.party.units){
   this.registerGear(u)
   for(const g of u.gear.slice(before.get(u)))give(u,'gear:'+g.uid,1)
   this.refresh(u)
  }
  return true
 }
 equip(u,key,wear,initial=false){
  const game=this.game,slot=items[key]?.[4],uid=key.slice(5)
  if(!slot||!key.startsWith('gear:')||!u.gear.some(g=>g.uid===uid))return false
  if(!initial&&!game.explore&&(slot!=='武器'||u!==game.actor||u.ap<1||game.forced||game.result))return false
  const old=u.equip[slot],index=u.bag.findIndex(t=>t.key===key)
  if(wear?index<0:old!==key)return false
  try{this.party.equip(u.model,uid,wear)}catch{return false}
  if(wear){u.bag.splice(index,1);u.equip[slot]=key}else delete u.equip[slot]
  if(old)give(u,old,1)
  if(!initial&&!game.explore)u.ap--
  this.refresh(u);return true
 }
 refresh(u){
  if(!u.formal)return
  let stats
  if(!u.enemy){
   const p=this.party.panel(u.model,{effects:effects(u),activeProps:u.props,statuses:u.status.sword?[7445]:[]})
   u.level=p.level;u.insights=p.insight;u.nextXp=p.nextXp
   u.talents=trees[u.model].flatMap((t,i)=>t.slice(1,1+u.paths[i]).map(row=>row[0]))
   u.available=free(u);u.artInfo=p.arts;u.locks={}
   for(const art of p.arts){
    const k=keys[art.id]
    if(art.passive)continue
    if(art.missing.length)u.locks[art.id]='需要'+art.missing.join('、').replace('状态 7445','五灵归宗')
    if(art.known&&!u.known.includes(k)){u.known.push(k);remember(u,k)}
   }
   stats=p.stats
   attune(this.data,u)
  }else{
   const m=this.data.foes[u.monsterId]
   const profile=enemyProfile(u.monsterId,m,this.balance)
   // M03B presents two identical leaders at once. Both still act independently.
   if(this.encounterId==='story:2582'&&u.monsterId===2582){
    profile.base={...profile.base,hp:Math.round(profile.base.hp*.50),
     wu:Math.round(profile.base.wu*.63),ling:Math.round(profile.base.ling*.63)}
   }
   u.resolveMax=profile.resolve
   u.resolve=Math.min(u.resolve??profile.resolve,profile.resolve)
   u.level=m.level
   stats=projectStats(profile.base,[],[0,0,0,0,0],effects(u))
  }
  u.breakdown=stats
  u.values=Object.fromEntries(Object.entries(stats).map(([k,r])=>[k,r.value]))
  u.max=u.values.hp;u.maxMp=u.values.mp
  u.hp=Math.min(u.hp,u.max);u.mp=Math.min(u.mp,u.maxMp)
 }
 insight(u,i,n){
  const branch=trees[u.model]?.[i],row=branch?.[n]
  if(!row||![1,2,3].includes(n))return null
  const [name,hint,need]=row,done=n<=u.paths[i],missing=[]
  if(!done){
   if(n>u.paths[i]+1)missing.push('先领悟「'+branch[n-1][0]+'」')
   if(need&&!u.known.includes(keys[need]))missing.push('未习得'+this.data.arts[need].name)
   if(free(u)<n)missing.push('感悟点不足')
   if(!this.game.explore)missing.push('战斗中不能领悟')
  }
  return {name,hint,n,need,done,reason:missing.join(' · ')}
 }
 node(u,i){return this.insight(u,i,u.paths[i]+1)}
 invest(u,i,name){
  if(!this.party.units.includes(u)||this.game.result||![0,1,2].includes(i))return false
  const next=this.node(u,i)
  if(!next||next.reason||next.name!==name)return false
  u.paths[i]++;this.refresh(u);return true
 }
 reset(u){
  if(!this.party.units.includes(u)||!this.game.explore||!(this.safe||this.trial))return false
  u.paths=[0,0,0];this.refresh(u);return true
 }
 restore(){
  this.party.rewardIds=this.game.rewardIds
  for(const u of this.game.units){
   const {hp,max,resolve,resolveMax}=u
   if(!u.enemy){
    if(!Array.isArray(u.paths)||u.paths.length!==3||!u.paths.every(n=>Number.isInteger(n)&&n>=0&&n<=3))throw Error('感悟记录异常')
    this.registerGear(u)
   }
   this.refresh(u)
   // Preserve progress in old tactical saves even when an encounter was retuned.
   if(u.enemy&&max>0&&max!==u.max&&hp>0)u.hp=clamp(Math.round(hp*u.max/max),1,u.max)
   if(u.enemy&&resolveMax>0&&resolveMax!==u.resolveMax&&resolve>0)
    u.resolve=clamp(Math.round(resolve*u.resolveMax/resolveMax),1,u.resolveMax)
   if(!u.enemy&&free(u)<0)throw Error('感悟点超额')
  }
 }
 initializeEnemy(u){
  const boss=!!monsters[u.monsterId]?.boss
  Object.assign(u,{formal:true,armor:0,capA:0,ward:0,capW:0,resolveMax:boss?100:40,boss,turn:{},
   cutRound:0,hitRound:0,escapeStep:0,nextStep:0,runCost:0,received:0,deadRound:0})
  this.refresh(u);u.hp=u.max;u.resolve=u.resolveMax
 }
 start(game){
  for(const u of game.units){
   const boss=!!monsters[u.monsterId]?.boss
   Object.assign(u,{formal:true,armor:0,capA:0,ward:0,capW:0,resolveMax:u.enemy?boss?100:40:60,
    boss,turn:{},stagger:0,cutRound:0,hitRound:0,escapeStep:0,nextStep:0,runCost:0,shortRange:false,turnTag:0,
    received:0,ember:0,woken:0,protected:false,deadRound:0,rebirthBoost:false,swordExtra:false})
   this.refresh(u)
   if(u.enemy){
    const m=this.data.foes[u.monsterId]
    u.stock=m.count;u.revealed=false
   }else u.qi=Math.max(20,u.qi)
   u.hp=u.absent?0:u.max;u.mp=u.maxMp;u.resolve=u.resolveMax
   u.mpTurn=false;u.acted=false
  }
  if(!game.explore)this.sequence(game,true)
 }
 sequence(g,first=false){
  const queue=[[],[]]
  for(const u of g.order){
   this.refresh(u)
   queue[+u.enemy].push(u)
  }
  const cmp=(a,b)=>b.values.speed-a.values.speed||a.id-b.id
  for(const q of queue)q.sort((a,b)=>Number(!a.hp)-Number(!b.hp)||cmp(a,b))
  let i=queue[0][0]&&(!queue[1][0]||cmp(queue[0][0],queue[1][0])<=0)?0:1
  g.order=[]
  while(queue[0].length||queue[1].length){
   if(queue[i].length)g.order.push(queue[i].shift())
   i=1-i
  }
  g.index=0
  if(first)for(const u of g.order)u.mpTurn=u.acted=u===g.actor
 }

 skill(u,s){
  if(!s)return s
  const id=s.id??s.source
  const [k,cut,ap,range,radius]=rules[id]??(s.type==='phy'&&!id?[1.5,8]:[s.power?s.power/18:0,s.power?10:s.linked&&!s.ally?15:0])
  const r={...s,k,cut,ap:ap||s.ap,range:range||s.range,radius:radius||s.radius}
  if(range===0&&radius>0){r.centered=true;r.range=0}
  if([5000,5006,5012,5024,5027,13041].includes(id)){
   r.point=true;r.radius=0;r.groundRadius=id===5027?1.5:.5
  }
  if(id===5010)Object.assign(r,{shape:'rain',desc:'半径 2.25 米内落下火雨，地表可波及友方'})
  if(id===5021)Object.assign(r,{shape:'strip',width:3})
  if(id===5001||id===5005)Object.assign(r,{ground:'douse',terrainText:'熄灭受疗者与脚下的火'})
  if(id===5002)Object.assign(r,{ground:null,terrainText:''})
  if(id===5519)r.type='phy'
  if(id===5518)r.k=1.5
  if(id===5519)r.ground='shatter'
  if(u.runes?.length&&s===this.skills?.hit)r.linked=weaponLinks(this.game,u)
  if(id===5502&&on(u,'落星'))r.radius+=.5
  if(u.shortRange&&this.narrow(u,id))r.radius-=.5
  if(r.radius&&r.ground&&!s.shape)r.groundRadius=r.radius
  if(id===5501&&on(u,'远望'))r.highRange=3.5
  if(id===5509&&this.game.stage)r.blocked='本场不可撤离'
  if(s.effect==='revive'||s.effect==='sleep'||id===5017)r.cooldown=2
  else if(!s.source)r.cooldown=0
  r.desc=(r.desc??'').replaceAll('法甲耗尽','破定').replaceAll('破法甲','破定').replace('破物甲后使','使').replace('背后出手提高 50%','背后出手提高 30%')
  const notes={5006:'引燃落点，遇冰融水，遇水成雾。',5007:'两回合内近击附加灵 × 0.3 火伤。',5015:'目标五系有效抗性降低 15 个百分点，持续两回合。',5019:'速提高 20%，移动消耗降低 20%，持续两回合。',5025:'防提高 25%，持续两回合。',5514:'武、防、速、运、灵各提高 10%，同类取高。'}
  r.desc=(notes[id]??r.desc).replace('，波及友方','，地表可波及友方')
  if(id===5002)r.desc='复活倒下的同伴并恢复 35% 精，点左侧头像选择'
  if(id===5505&&on(u,'奋战'))r.desc=r.desc.replace('25%','10%')
  if(id===5516&&on(u,'续生'))r.desc=r.desc.replace('30%','45%')
  r.formula=[r.k?(r.type==='phy'?'武':'灵')+' × '+Number(r.k.toFixed(2)):'',r.cut?'削定 '+r.cut:''].filter(Boolean).join('　')
  return r
 }
 narrow(u,id){return id===5511&&on(u,'识毒')||id===5519&&on(u,'剑围')}
 hit(g,u,v,s,plan,secondary,high,hunted){
  const type=s.type,heal=type==='heal',id=s.id
  const a=u.values,b=v.values
  const raw=type==='phy'||type==='mag'
  const flanking=Math.cos(Math.atan2(u.x-v.x,u.z-v.z)-v.yaw)
  const weak=ailments.some(k=>v.status[k])
  const broke=v.resolve===0
  let cut=secondary||!raw||v.awake||hard(v)||v.enemy===u.enemy?0:s.cut
  if(cut){
   if(id===5503&&on(u,'牵制')&&(v.status.slow||has(v,'chill')||has(v,'root')))cut+=6
   if(plan.back&&on(u,'绕背'))cut+=4
   if(on(u,'察隙')&&weak)cut+=3
   if(on(u,'识隙')&&v.status.sunder&&s.range<=2)cut+=4
   if(id===5523&&on(u,'残光')&&plan.targets.filter(t=>u.enemy!==t.enemy).length>=3)cut+=4
  }
  plan.cuts[v.id]=Math.min(v.resolve,cut)
  if(broke)plan.open.push(v.id)
  let bonus=heal?(on(u,'扶危')&&v.hp<v.max*.3?.15:0):plan.back?.3:high?.25:0
  if(id===5512&&!plan.back&&on(u,'无影')&&Math.abs(flanking)<=.5)bonus+=.15
  if(isBow(s)&&on(u,'定射')&&!u.turn.moved&&!u.turn.bow)bonus+=.1
  if(id===5521&&on(u,'凝锋')&&!g.living.some(t=>t!==v&&t.enemy===v.enemy&&distance(v,t)<=2))bonus+=.1
  const crit=raw&&!secondary&&s.k&&u.enemy!==v.enemy&&roll(g,u,v,39)<clamp(.05+(a.luck-b.luck)/(500+20*u.level)+(u.crit||0),0,.35)
  if(crit)plan.critical[v.id]=true
  const options={k:s.k,type,school:s.school,level:u.level,bonus,crit,resist:(v.resist?.[s.school]??0)-(v.status.expose?.15:0),
   scale:secondary?.4:plan.key==='hit'&&u.status.mad?2:1}
  const normal=computeHit(a,b,options)
  const base=raw?modifyHit(g,u,v,s,plan,normal):normal
  if(type==='phy'&&hunted&&base){
   const n=modifyHit(g,u,v,s,plan,computeHit(a,b,{...options,bonus:bonus+.1}))
   plan.hunting[v.id]=n-base;return n
  }
  if(heal)return Math.min(v.max-v.hp,s.effect==='revive'?Math.round(v.max*.35):base)
  return base
 }
 basic(u,v,k=1.5){
  return computeHit(u.values,v.values,{type:'phy',level:u.level,k})
 }
 movement(u,route,weights,at){
  let units=u.runCost,flat=0
  const initial=Math.ceil(units-1e-6),costs=[0]
  const factor=1+(u.status.slow?.25:0)-(u.status.haste?.2:0)
  const credit=u.escapeStep+(u.turn.roam?1.25:0)
  for(let i=1;i<route.length;i++){
   const p=route[i],m=distance(route[i-1],p)
   const w=weights[at(p)]||1
   const light=on(u,'轻足')&&!u.turn.moved&&flat<2.5&&this.game.kind(p)===9
   flat+=m;units+=m*factor*(light?1:w)/2.5
   costs.push(Math.max(credit?1:0,Math.ceil(units-credit/2.5-1e-6)-initial))
  }
  return {path:route,cost:costs.at(-1),costs,runCost:Math.max(0,units-credit/2.5)}
 }
 moveDone(u,plan){
  if(!this.game.explore){
   u.runCost=plan.runCost;u.turn.moved=true;u.turn.roam=false;u.escapeStep=0
   u.ap+=plan.cost-plan.costs[plan.path.length-1]
   plan.cost=plan.costs[plan.path.length-1]
  }
 }
 before(u,s,plan){
  u.runCost=0
  if(!u.enemy){u.qi-=plan.qi;if(plan.qi)u.turn.spentQi=true}
  u.shortRange=false
  plan.prior=plan.targets.map(v=>({v,hp:v.hp,buffs:JSON.stringify(v.status),controlled:hard(v),asleep:v.status.sleep,
   owner:v.sleepOwner,marked:v.hitRound===this.game.round&&v.hitter!==u.id,poison:has(v,'poison')}))
 }
 applyCut(v,plan){
  const n=plan.cuts[v.id]
  if(!n||!v.hp)return
  v.resolve=Math.max(0,v.resolve-n);v.cutRound=this.game.round
  this.game.say(v.name+' · 定力 −'+n+(!v.resolve?' · 破定':''))
 }
 after(g,u,s,plan){
  let dealt=false,kill=false,healed=0,effective=false,assist=false
  for(const {v,hp,buffs,controlled:was,asleep,owner,marked,poison} of plan.prior){
   if(plan.defenses[v.id]?.guard)continue
   const hostile=u.enemy!==v.enemy
   const direct=hostile&&hp>v.hp&&plan.hits[v.id]>0
   if(direct){
    if(u.runes?.length||v.runes?.length||v.mod)reactRunes(g,u,v,s,plan)
    dealt=true;assist||=marked;kill||=!v.hp;v.hitRound=g.round;v.hitter=u.id
    if(v.hp&&v.received<10){qi(v,5);v.received+=5}
    if(asleep&&!v.status.sleep&&owner!=null){
     const caster=g.units[owner]
     if(on(caster,'醒梦')&&caster!==u&&caster.enemy===u.enemy&&caster.woken!==g.round){
      qi(u,5);caster.woken=g.round
     }
    }
   }
   if(!v.hp)continue
   if(v.hp>hp&&!hostile)healed++
   if(s.effect==='sleep'){
    if(v.status.sleep)v.sleepOwner=u.id
    else if(on(u,'静梦'))v.status.quiet=1
   }
   if(s.effect==='rebirth')v.rebirthBoost=on(u,'续生')
   if(s.effect==='inspire'&&on(u,'迭奏'))v.status.inspire=Math.max(3,v.status.inspire)
   if(s.effect==='guardSwords')v.swordExtra=on(u,'归宗')
   if(s.effect==='steal'&&on(u,'巧取'))v.revealed=true
   if(was&&!hard(v)){
    this.release(v)
    if(s.effect==='clean'&&on(u,'清音'))healResolve(v,10)
   }
   if(v.boss&&(v.status.bind||v.status.sleep||has(v,'frozen'))){
    delete v.status.bind;delete v.status.sleep
    const c=clock(v);c.remove('frozen');v.elements=c.save()
    v.stagger=1;v.react=false;g.say(v.name+' · 首领抵抗，行动点 −2')
   }
   if(hard(v))v.protected=true
   if(JSON.stringify(v.status)!==buffs||poison&&!has(v,'poison'))effective=true
   for(const k of Object.keys(v.status))if(v===u&&v.status[k]!==JSON.parse(buffs)[k])(v.turn.fresh??={})[k]=true
   this.refresh(v)
  }
  if(plan.key==='hit'&&dealt){
   qi(u,10)
   if(on(u,'血勇')&&u.hp<u.max/2&&!u.turn.blood){qi(u,5);u.turn.blood=true}
  }
  if(s.school<5&&s.id&&(dealt||effective||healed))qi(u,5)
  if(kill)qi(u,10)
  if(isBow(s)){
   u.turn.bow=true
   if(dealt&&on(u,'游射')&&!u.turn.roamed)u.turn.roam=u.turn.roamed=true
   if(assist&&on(u,'协攻')&&!u.turn.assist){qi(u,3);u.turn.assist=true}
  }
  if(s.id===5504&&on(u,'乘势')||s.id===5508&&on(u,'掠影')&&dealt)u.turn.freeExit=true
  if(plan.back&&plan.open.length&&dealt&&on(u,'趁隙')&&!u.turn.breach){qi(u,5);u.turn.breach=true}
  if(s.id===5513&&healed>=2&&on(u,'余香'))qi(u,5)
  if(s.type==='heal'&&s.radius&&effective&&!u.turn.chord&&on(u,'余韵')){
   qi(u,Math.min(2,plan.qi));u.mp=Math.min(u.maxMp,u.mp+Math.min(5,plan.mp));u.turn.chord=true
  }
  if(s.id===5524&&plan.open.length&&dealt&&on(u,'破云'))qi(u,10)
  this.refresh(u)
 }
 release(u){
  u.resolve=u.resolveMax;u.awake=true;u.protected=false
 }
 end(g,u,was){
  if(!u.hp)return
  if(on(u,'固守')&&!u.turn.moved)healResolve(u,5)
  if(this.strategy==='field'&&!u.enemy&&u.ap>=2&&!u.turn.spentQi&&!was&&!u.slept&&!hard(u)&&u.acted&&!g.explore&&!u.turn.focused){
   qi(u,10);u.turn.focused=true
   g.say(u.name+' · 留力，气 +10')
  }
  for(const key of Object.keys(u.status)){
   if(['hide','sleep','bind'].includes(key)||u.turn.fresh?.[key])continue
   if(!--u.status[key])delete u.status[key]
  }
  if(u.stagger)u.stagger=0
  if(was||u.protected)this.release(u)
  else if(!u.resolve)u.resolve=Math.ceil(u.resolveMax/2)
  u.ap=Math.min(u.ap,2)
  u.runCost=0;u.turn={};u.escapeStep=u.nextStep;u.nextStep=0
  this.refresh(u)
 }
 round(g){
  for(const u of g.living){
   if(u.runes?.includes(8161)&&venom(u)!==7)u.hp=Math.min(u.max,u.hp+Math.round(u.max*.1))
   if(u.cutRound!==g.round-1)healResolve(u,10)
   if(u.status.sword&&u.swordExtra&&u.swordRound!==g.round-1){u.status.sword++;u.swordExtra=false}
   u.received=0
   if(u.stagger)u.react=false
  }
  this.sequence(g)
 }
 recover(g){
  if(!g.result||!['胜利','前山告捷','冰封已破'].includes(g.result)||g.recovered)return false
  g.recovered=true
  for(const u of this.party.units.filter(v=>!v.absent)){
   u.status={};u.elements=null;u.cooldowns={};u.resolve=u.resolveMax
   this.refresh(u)
   u.hp=Math.min(u.max,u.hp+Math.ceil(u.max*.25))
   u.mp=Math.min(u.maxMp,u.mp+Math.ceil(u.maxMp*.2))
  }
  return true
 }
 victory(g){
  const id='encounter:'+(this.encounterId??g.stage)
  if(g.rewardIds.has(id)||g.limit)return
  const defeated=g.units.filter(e=>e.enemy&&!e.hp&&!e.absent&&e.summoner==null)
  const {xp,rate}=spoils(g,defeated)
  if(!defeated.length)return
  settleLoot(g,id,defeated,rate)
  const members=g.units.filter(u=>!u.enemy&&!u.absent)
  const levels=members.map(u=>u.level)
  this.award(id,{teamXp:xp})
  for(const [i,u] of members.entries())if(u.level>levels[i])g.say(u.name+' 升至 '+u.level+' 级')
  g.say('全队经验 +'+xp)
 }
}
