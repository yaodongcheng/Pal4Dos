import {palNames} from './affinities.mjs'
import {monsters,arts} from './enemy-data.mjs'

// IDs remain authoritative even for different phases using the same skin.
// Stable action keys also keep existing saves, icons and combat logs readable.
const aliases={5701:'caveGust',5702:'sealFire',5742:'rain',5744:'burn',5745:'snow',
 5830:'coldSword',5831:'wangshu',5832:'waterDraw',5833:'skySword',5834:'solarFlame',
 5837:'frostBlade',5839:'restore',13041:'thunder',13042:'lightning',13043:'breeze',
 13044:'iceCharm',13045:'windCharm',15086:'thrust',15087:'taiyi',15100:'xihe'}
export const artKey=id=>aliases[id]??'enemy'+id
export const m19={1:2598,3:2597,5:2599,7:2574,8:2574,9:2573,10:2572}
export const m19Ids=[...new Set([...Object.values(m19),2726])]
export const caveIds=[2579,2580,2602]
export function artsFor(id){
 const m=monsters[id]
 if(!m)throw Error('未知怪物编号 '+id)
 return Object.keys(m.bindings).filter(k=>!arts[k].disabled)
  .sort((a,b)=>(m.bindings[a].slot??7)-(m.bindings[b].slot??7)).map(artKey)
}
export function bindEnemy(u,id){
 const keys=artsFor(id)
 if(!u.enemy||u.model!==monsters[id].model)throw Error('怪物与模型不匹配 '+id)
 const special=keys[0]??'hit'
 // Chapter rosters acquire their monster ID after construction. A form
 // change keeps spent MP, and a restored save keeps its remaining MP.
 const maxMp=monsters[id].mp
 if(u.maxMp!==maxMp){
  const spent=u.monsterId?Math.max(0,u.maxMp-u.mp):0
  u.maxMp=maxMp;u.mp=Math.max(0,maxMp-spent)
 }
 Object.assign(u,{monsterId:id,arts:keys,special,title:enemySkills[special]?.title??'近击'})
}
export function enemySlot(monsterId,x,z,options={}){
 const m=monsters[monsterId]
 if(!m)throw Error('未知怪物编号 '+monsterId)
 const {name=m.name,hp=Math.round((45+m.level*1.3)*(m.boss?2:1)),
  armor=Math.round(m.level*.35),ward=Math.round(m.level*.35)}=options
 return [m.model,name,x,z,hp,armor,ward,null,null,monsterId]
}

// Tactical values, not raw PAL damage. The original function and target select
// the family. Exceptions below cover mixed elements and encounter tuning.
const schools={
 0:[5830,5831,5832,5833,5837,5839],1:[5834,15057,15100],2:[15026,15067,15094,15095],
 3:[5804,5815,15058],4:[5803,15027,15045,15079]}
const tuned={
 // Tutorial actions take a full turn. No borrowed player spell on 2579.
 5701:{ap:4,power:22,range:12,radius:1.6,cooldown:0},
 5702:{ap:4,power:16,range:12,cooldown:0},
 5742:{power:16,radius:2.1,ground:'water',effect:'poison'},
 5744:{power:23,radius:2.6},5745:{power:22,radius:2.6,effect:'chill'},
 5830:{effect:'coldSword',cooldown:3},5831:{power:21,radius:2.7,effect:'dispel'},
 5832:{power:23,ground:'water',effect:'drain'},5833:{power:25,shape:'rain',radius:3,blades:33},
 5834:{power:26,shape:'rain',radius:3,blades:9},5837:{power:34},5839:{power:32,radius:12,cooldown:3},
 13041:{power:17,radius:1.1},13042:{ap:3,power:20},13043:{power:18,radius:2.5,ground:'wind'},
 13044:{power:15},13045:{ap:3,power:16},15086:{power:25,range:4},
 15087:{ap:3,power:21,range:8},15100:{power:33,range:9,shape:'sweep',angle:46}
}
const details={
 armor:'补充物甲',ward:'补充法甲',barrier:'补充双甲',might:'强化物理攻击',haste:'移动消耗减半',
 reflect:'反击来袭者',coldSword:'补充法甲，下次攻击附加寒气',drain:'吸收实际精损失的一半',
 poison:'附毒两回合',chill:'寒冷减速，湿身破法甲可冻结',slow:'破物甲后减速',stun:'破法甲后眩晕',
 seal:'破法甲后封招',shove:'击退目标',dispel:'驱散反击与强攻',stealGold:'夺取金钱',
 shift:'切换五灵形态',summon:'从空位召来援军',heal:'回复精'}
function adapt(source,r){
 const {functionId:f,target:t}=r
 const school=Number(Object.keys(schools).find(k=>schools[k].includes(source))??r.school)
 const group=t===3||t===4,self=t===0||t===5,ally=self||t===1||t===3
 const boss=[5742,5744,5745,5830,5831,5832,5833,5834,5837,5839,15100].includes(source)
 const physical=f===9117&&school===5
 let type=ally?'heal':physical?'phy':'mag',effect='',ground
 if(!ally)ground=['ice','fire','bolt','wind','rubble'][school]
 switch(f){
  case 9116:
  case 9118:if(ally)effect='heal';else if([13007,13021].includes(source))effect='chill';break
  case 9117:
   if([15005,15032,15033,15036,15037,15054].includes(source))effect='shove'
   if([15008,15074].includes(source))effect='slow'
   break
  case 9000:
   effect='linked'
   break
  case 9106:effect='drain';break
  case 9136:
   if(source===5807)effect='drain'
   else {effect='poison';ground='poison'}
   break
  case 9115:effect='summon';break
  case 9123:effect='stealGold';break
  case 9125:effect='shift';break
  default:throw Error('未处理招式 '+source)
 }
 const support=ally&&effect!=='heal'
 const s={...r,source,school,type,boss,effect,ground,ally,self,fx:[4,3,5,1,6,0][school],
  ap:group&&!boss?3:2,range:self?0:boss?12:physical&&source!==15077?group?5:2.5:10,
  radius:group?2.2:0,power:support||effect==='linked'||effect==='stealGold'?0:ally?24:group?20:physical?25:22,
  cooldown:group||support||effect==='linked'?2:0,...tuned[source]}
 s.desc=[self?'自身':ally?group?'范围友方':'单体友方':group?'范围敌方':'单体敌方',details[s.effect]].filter(Boolean).join(' · ')
 if(s.shape==='sweep')s.desc='正面 '+s.angle+'° 横斩，焚烧扇形内的地面'
 if(s.shape==='rain')s.desc='半径 '+s.radius+' 米内降下 '+s.blades+' 柄剑，每个目标只结算一次'
 if(r.linked)s.desc+=' · '+r.linked.map(([id,p])=>palNames[id]+(p<1?' '+Math.round(p*100)+'%':'')).join('、')
 return s
}
export const enemySkills=Object.fromEntries(Object.entries(arts).filter(([,r])=>!r.disabled)
 .map(([id,r])=>[artKey(id),adapt(+id,r)]))

// Score legal Battle.plan results, including conductive spread beyond the radius.
// Rotate equivalent options so the strongest spell doesn't starve other actions.
// The field policy scores only legal PAL4 plans. The benchmark retains P4's
// original policy, so earlier comparisons can still be regenerated.
export function priority(game,u,v){
 const healer=v.memory?.some(k=>game.system.skills[k]?.type==='heal')
 const focus=v.hitRound===game.round&&game.units[v.hitter]?.enemy===u.enemy
 const hunt=[2598,2599].includes(u.monsterId)
 return 1+(1-v.hp/v.max)*.55+(healer?(hunt ? .52 : .24):0)+(focus ? .32 : 0)+(v.resolve===0 ? .2 : 0)
}
export function chooseArt(game,u,foes,skills,hazard,at){
 const friends=game.living.filter(t=>t.enemy)
 const keys=u.arts
 const field=game.system?.strategy==='field'
 let best=null,score=0
 const order=(game.round-1)*(keys.length===2?1:2)
 for(const [i,key] of [...keys,'hit'].entries()){
  const s=skills[key]
  if(s.ap>u.ap||u.used.has(key)||u.cooldowns[key])continue
  const candidates=s.self?[u]:s.ally?friends:foes.slice()
  if(s.shape||s.source===5744||s.source===5745){
   // Facing bisectors matter for a slash, world-space midpoints for a cast.
   for(let j=0;j<foes.length;j++)for(const b of foes.slice(j+1)){
    const a=foes[j]
    if(s.shape==='sweep'){
     const unit=v=>Math.max(.01,Math.hypot(v.x-u.x,v.z-u.z))
     const x=(a.x-u.x)/unit(a)+(b.x-u.x)/unit(b)
     const z=(a.z-u.z)/unit(a)+(b.z-u.z)/unit(b)
     if(Math.hypot(x,z)>.1)candidates.push({x:u.x+x,z:u.z+z})
    }else candidates.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2})
   }
  }
  for(const p of candidates){
   const target=p.id==null?undefined:p
   const plan=game.plan(key,p,target)
   if(plan.error)continue
   let value=0
   for(const t of plan.targets){
    for(const item of plan.linked[t.id]??[]){
     if(!item.reason&&!plan.defenses[t.id]?.guard&&!t.status[item.key])value+=(s.power?1:s.ally?30:24)*item.chance
    }
    if(s.ally){
     const missing=t.max-t.hp
     if(s.effect==='heal')value+=Math.min(missing,plan.damage)*(t.hp<t.max*.55?3:1.5)
     else if(s.effect==='summon'||s.effect==='shift')value+=42
     else if(s.effect==='coldSword'&&!t.status.coldSword)value+=30
     else if(['armor','barrier','ward'].includes(s.effect)){
      if(field&&!t.status.fortify)value+=Math.min(24,t.resolveMax-t.resolve)+Math.max(15,t.values.defense*.25)
      if(s.effect!=='ward')value+=Math.min(28,t.capA-t.armor)
      if(s.effect!=='armor')value+=Math.min(32,t.capW-t.ward)
     }else if(['might','haste','reflect'].includes(s.effect)&&!t.status[s.effect])value+=30
     if(field&&missing>t.max*.38){
      if(s.effect==='heal')value+=Math.min(missing,plan.hits[t.id]||plan.damage)*(u.monsterId===2597?4:2)
      else if(!s.power&&!t.status[s.effect])value+=u.max*.015
     }
     continue
    }
    const shield=s.type==='phy'?t.armor:t.ward
    const damage=plan.hits[t.id]??plan.damage
    if(field){
     if(t.enemy===u.enemy){value-=damage*2;continue}
     value+=Math.min(damage,t.hp+shield)*priority(game,u,t)
     if(damage>=t.hp+shield)value+=u.values.wu*.62
     if(plan.cuts[t.id]>=t.resolve&&t.resolve)value+=damage*.22
     if(plan.contacts.some(c=>c.id===t.id&&c.changes?.length))value+=damage*.28
     if(u.monsterId===2598&&s.ground==='ice'||u.monsterId===2599&&s.ground==='fire')value+=damage*.15
    }else value+=Math.min(damage,t.hp+shield)
    if(shield+t.hp<=damage)value+=55
    else{
     if(shield>0&&shield<=damage)value+=7
     const effects=plan.contacts.find(c=>c.id===t.id)?.changes||[]
     if(!t.stun&&(effects.includes('冻结')||shield<=damage&&s.effect==='stun'&&s.ground!=='bolt'))value+=22
     if(effects.includes('麻痹'))value+=12
     if(effects.some(e=>['中毒','燃烧','寒冷'].includes(e))||shield<=damage&&s.effect==='seal')value+=8
    }
    if(s.effect==='drain')value+=Math.min(u.max-u.hp,Math.max(0,plan.damage-shield)/2)
    if(s.effect==='stealGold'&&game.gold)value+=28
   }
   if(field&&s.ally&&s.effect==='summon')value+=u.values.wu*.55
   if(field&&s.ally&&s.effect==='coldSword'&&!u.status.coldSword)value+=u.values.wu*.8
   if(!value)continue
   if(u.status.coldSword&&s.effect==='drain')value+=40
   for(const t of friends)if(plan.changes.some(c=>c.i===at(t)&&hazard(c.to)))value-=t===u?50:35
   if(value<=0)continue
   const rank=keys.length?((i-order)%keys.length+keys.length)%keys.length:-1
   value=value/plan.cost+(key==='hit'?-5:rank===0?22:rank===1?8:0)
   if(value>score){score=value;best={key,p,target}}
  }
 }
 return best
}
