// Offline probes. Use game rules for all eligibility, spending, hits and surfaces.
import {readFileSync,writeFileSync} from 'node:fs'
import {createSurface} from '@astra/engine/elements'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {Battle,skills,S,land,cell,W,H} from '../src/battle/battle.mjs'
import {buildParty} from './p4_party.mjs'
import {Campaign} from '../src/battle/tactics.mjs'
import {give} from '../src/battle/party.mjs'
import {palNames,palIds,roll,states,stateName,settle} from '../src/battle/affinities.mjs'
import {monsters} from '../src/battle/enemy-data.mjs'

const dir=new URL('../docs/.local/',import.meta.url)
const read=name=>JSON.parse(readFileSync(new URL(name,dir)))
const data=read('P4-REFERENCE.json'),{routes,supply}=read('P4-ROUTES.json')
const extra=execFileSync(process.execPath,[fileURLToPath(new URL('p4_routes.mjs',import.meta.url)),'--fire-first'],
 {input:JSON.stringify({...data,supply}),maxBuffer:8*1024*1024})
routes[3]=JSON.parse(extra)[0]
const keys=new Map(Object.entries(skills).filter(([,s])=>s.id).map(([k,s])=>[s.id,k]))
const models=supply.models
const title={...Object.fromEntries(palIds.map((k,i)=>[k,palNames[i]])),block:'格挡',sword:'五灵归宗',
 flame:'火暖魄',expose:'五灵易伤',rage:'狂煞',inspire:'天玄五音',quiet:'静梦'}
const scenes=['单体','横排','纵列','连水','连水 · 10 定力','油地','玄霄','横排 · 6 米']
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)]
function reference(level){
 const pool=Object.keys(data.foes).map(Number).filter(id=>monsters[id]&&!monsters[id].boss&&data.foes[id].base.hp>0)
 const diff=id=>Math.abs(data.foes[id].level-level),gap=Math.min(...pool.map(diff))
 const near=pool.filter(id=>diff(id)===gap),def=median(near.map(id=>data.foes[id].base.defense??0))
 return near.filter(id=>(data.foes[id].base.defense??0)===def).sort((a,b)=>a-b)[0]
}
const costOf=new Map(supply.offers.filter(o=>o.stage).sort((a,b)=>b.stage-a.stage).map(o=>[o.item,o]))
function build(r,level,id){
 return buildParty(data,models,r,level,[0,-1.5,1.5].map(z=>({monsterId:id,x:0,z})),{stage:id===2598?1:0})
}
// Copy mutable combat state only. Gear, progression and map topology stay read-only.
const seeds=new Map()
function fork(base,model,scene,skill){
 const g=Object.assign(Object.create(Battle.prototype),base,{log:[],events:[],surface:createSurface(W,H)})
 g.units=base.units.map(v=>({...v,bag:v.bag.map(x=>({...x})),turn:{},used:new Set(),status:{},cooldowns:{},exposed:{},
  hp:v.enemy?v.max:Math.ceil(v.max/2),mp:v.maxMp,ap:6,qi:100,mpTurn:true,acted:true,react:false}))
 g.order=g.units.slice()
 g.system=Object.assign(Object.create(Campaign.prototype),base.system,{game:g})
 g.system.party=Object.assign(Object.create(Object.getPrototypeOf(base.system.party)),base.system.party,
  {units:g.units.filter(v=>!v.enemy)})
 g.index=g.units.findIndex(v=>v.model===model)
 const u=g.actor,foes=g.units.filter(v=>v.enemy)
 Object.assign(u,{x:scene===7?-6:-1.5,z:0,yaw:Math.PI/2})
 const friends=g.units.filter(v=>v!==u&&!v.enemy)
 friends.forEach((v,i)=>Object.assign(v,{x:u.x-1.5,z:(i-1)*1.5}))
 if(skill.effect==='revive'&&friends.length)friends[0].hp=0
 if(skill.effect==='clean')for(const v of [u,...friends]){v.status.weaken=1;g.system.refresh(v)}
 if(scene===0||scene===6){
  for(const v of foes.slice(1)){v.hp=0;v.absent=true}
  g.order=g.order.filter(v=>!v.absent)
 }
 if(scene===2)foes.forEach((v,i)=>Object.assign(v,{x:i*1.5,z:0}))
 if(scene===4)for(const v of foes)v.resolve=10
 if([3,4,5].includes(scene))for(let i=-3;i<=3;i++)g.surface.set(cell(0,i/2),scene===5?S.oil:S.water)
 // Stable non-critical seed for the test hit, prerequisite and follow-up previews.
 const label=u.id+'-'+foes[0].id
 if(seeds.has(label))g.actionNo=seeds.get(label)
 else while([0,1,2].some(i=>foes.some(v=>roll({round:1,actionNo:g.actionNo+i},u,v,39)<.35)||
  roll({round:1,actionNo:g.actionNo+i},foes[0],u,39)<.35))g.actionNo++
 seeds.set(label,g.actionNo)
 return g
}

function stock(g,s,times=1){
 if(!s.incense)return 0
 const price=s.incense.reduce((a,[id,n])=>{
  const offer=costOf.get(+id)
  return a+(offer&&offer.stage<=g.actor.level?offer.price*n:Infinity)
 },0)
 const copies=Math.min(times,Math.floor(g.gold/price))
 if(!copies)return 0
 for(const [id,n] of s.incense)give(g.actor,String(id),n*copies)
 g.gold-=price*copies
 return price*copies
}
function target(g,s){
 const u=g.actor
 if(s.effect==='revive')return g.units.find(v=>!v.enemy&&!v.hp)
 if(s.type==='self'||s.type==='heal')return u
 const enemies=g.living.filter(v=>v.enemy)
 return s.shape==='strip'&&enemies.at(-1).x>enemies[0].x?enemies.at(-1):enemies[0]
}
function cast(g,key){
 const u=g.actor,s=g.system.skill(u,skills[key]),v=target(g,s)
 if(!v)return {error:'没有目标'}
 if(s.effect==='sword'&&!u.status.sword){
  const prep=g.apply('5522',u,u)
  if(prep.error)return prep
 }
 const p=g.apply(key,v,v,{stagger:true})
 while(p.nextHit?.()){}
 return p
}
function follow(g){
 const u=g.actor,v=g.living.find(t=>t.enemy)
 if(!v)return {}
 const out=g.plan('hit',v,v),index=g.index
 g.index=g.order.indexOf(v)
 const incoming=g.plan('hit',u,u)
 g.index=index
 const defense=incoming.defenses?.[u.id]
 return {atk:out.hits?.[v.id],taken:incoming.hits?.[u.id],counter:(defense?.counter||0)+(defense?.mirror||0)}
}
function probe(base,model,key,scene){
 const s=skills[key],g=fork(base,model,scene,s),u=g.actor
 const before=g.units.map(v=>({hp:v.hp,resolve:v.resolve}))
 const support=['self','heal'].includes(s.type)
 const prev=support?follow(g):{}
 stock(g,s)
 const plan=cast(g,key)
 if(plan.error)return {error:plan.error}
 if(Object.keys(plan.critical).length)throw Error('暴击影响对照')
 if(s.effect==='sword')assert.equal(6-u.ap,s.ap+1)
 const res={ap:6-u.ap,qi:100-u.qi,mp:u.maxMp-u.mp}
 if(g.gold!==base.gold)res.gold=base.gold-g.gold
 const tags=new Set(),ground={}
 const recipients={}
 const tag=(v,label)=>{
  const k=(v.enemy?'敌':'我')+'·'+label
  tags.add(k);(recipients[k]??=[]).push(v.id)
 }
 let damage=0,heal=0,cut=0,down=0,tick=0,hit=0,collateral=0
 for(const v of g.units){
  if(v.absent)continue
  const delta=before[v.id].hp-v.hp
  if(v.enemy){
   damage+=delta;cut+=before[v.id].resolve-v.resolve
   if(!v.hp)down++
   if(plan.targets.includes(v))hit++
  }else if(delta<0)heal-=delta
  else collateral+=delta
  if(!v.hp)continue
  for(const [k,n] of Object.entries(v.status))if(n)tag(v,title[k]||k)
  if(v.stagger)tag(v,'首领踉跄')
  for(const e of states(v))tag(v,stateName(e))
 }
 if(support){
  // Reviving a companion behind the actor turns them around. Hold facing
  // fixed across previews to isolate stat and guard changes from backstabs.
  u.yaw=Math.PI/2
  const after=follow(g)
  for(const k of ['atk','taken','counter'])if(after[k]!=null&&prev[k]!=null&&after[k]!==prev[k])res[k]=after[k]-prev[k]
 }
 if(s.effect==='clean'&&!u.status.weaken)tags.add('解除武降')
 if(s.effect==='escape')tags.add(g.result)
 for(const c of plan.changes)if(c.to!==c.from)ground[land[c.to]]=(ground[land[c.to]]||0)+1
 for(const v of g.living.filter(v=>v.enemy)){
  const hp=v.hp
  g.hazard(v)
  settle(g,v)
  tick+=hp-v.hp
 }
 for(const [k,n] of Object.entries({damage,heal,hit,cut,tick,down,collateral}))if(n)res[k]=n
 if(tags.size)res.tags=[...tags].map(t=>recipients[t]?.length>1?t+' ×'+recipients[t].length:t)
 if(Object.keys(ground).length)res.ground=ground
 if(s.effect==='flame'){
  const foe=g.living.find(v=>v.enemy),hp=foe.hp
  const followup=g.apply('hit',foe,foe)
  if(!followup.error)res.atk=hp-foe.hp-Math.min(hp,prev.atk)
 }
 return res
}

// Three of the actor's turns versus a stationary, full-HP Xuanxiao. No free refills.
function sustain(base,model,key){
 const s=skills[key],g=fork(base,model,6,s),u=g.actor
 const steps=[]
 g.order=[u,...g.order.filter(v=>v!==u)];g.index=0
 u.qi=20;u.ap=4
 stock(g,s,3)
 for(let turn=0;turn<3&&u.hp&&!g.result;turn++){
  const start=[u.ap,u.qi,u.mp]
  const prep=s.effect==='sword'&&!u.status.sword
  const p=cast(g,key)
  let normal=false
  const enemy=g.living.find(v=>v.enemy)
  if(key!=='hit'&&enemy&&!g.result&&u.ap>=2)normal=!g.apply('hit',enemy,enemy).error
  steps.push([(prep&&u.status.sword&&p.error?'已归宗 · ':'')+(p.error||''),normal?1:0,...start,u.ap,u.qi,u.mp])
  if(turn===2)break
  let guard=0
  while(!g.result){
   g.end()
   if(g.actor===u)break
   if(++guard>30)throw Error('轮次未推进')
  }
 }
 return steps
}
const dict=[],lookup=new Map()
function intern(x){
 const key=JSON.stringify(x)
 if(!lookup.has(key)){lookup.set(key,dict.length);dict.push(x)}
 return lookup.get(key)
}
const meta={},modelInfo=Object.fromEntries(models.map(m=>[m,data.heroes[m].name]))
const results=[],ids=new Set(),bars=new Set()
let count=0
const sequence=process.argv.slice(2).map(Number)
const levels=sequence.length?sequence:Array.from({length:99},(_,i)=>i+1)
for(const level of levels){
 const id=reference(level)
 const row={foe:id,profiles:[]}
 for(const r of routes){
  const base=build(r,level,id),boss=build(r,level,2598),party={}
  for(const u of base.system.party.units){
   const m=u.model,actions={}
   const candidates=['hit',...u.known.filter(k=>skills[k]?.id)]
   for(const key of candidates){
    const s=base.system.skill(u,skills[key])
    const id=s.id||0
    if(!meta[id])meta[id]={name:s.title,beats:s.beats||1,type:s.type,ap:s.ap,qi:s.qi||0,mp:s.mp||0,
     effect:s.effect,range:s.range,desc:s.desc,incense:s.incense}
    const tests=[]
    for(let scene=0;scene<scenes.length;scene++){
     if(scene>0&&scene<6&&['self','heal'].includes(s.type)){
      tests.push(tests[0]);continue
     }
     const result=probe(scene===6?boss:base,m,key,scene)
     count++
     if(!result.error)ids.add(id)
     else bars.add(id+' '+result.error)
     tests.push(intern(result))
    }
    actions[id]={tests,turns:intern(sustain(boss,m,key)),desc:s.desc,range:s.range,radius:s.radius}
   }
   party[m]={stats:u.values,actions,talents:u.talents,cash:base.gold}
  }
  row.profiles.push(party)
 }
 results[level]=row
 if(level%10===0)console.error(level,count,dict.length)
}
const foes=Object.fromEntries([...new Set([2598,...results.filter(Boolean).map(r=>r.foe)])].map(id=>{
 const v=data.foes[id]
 return [id,{name:v.name,level:v.level,hp:v.base.hp,def:v.base.defense}]
}))
if(!sequence.length)assert.equal(ids.size,55,'须覆盖 54 主动技能和近击')
const output={meta,models:modelInfo,results,foes,dict,scenes,count,routes:routes.map(r=>r.name)}
const json=JSON.stringify(output)
console.log({count,skills:ids.size,missing:[...keys.keys()].filter(k=>!ids.has(k)),blocked:[...bars].slice(0,22),size:json.length})
const file=sequence.length?'P4-SAMPLE':'P4-SKILLS'
writeFileSync(new URL(file+'.json',dir),json)
if(!sequence.length){
 const html=readFileSync(new URL('./p4_skills.html',import.meta.url),'utf8')
 writeFileSync(new URL(file+'.html',dir),html.replace('__DATA__',()=>json.replaceAll('<','\\u003c')))
}
