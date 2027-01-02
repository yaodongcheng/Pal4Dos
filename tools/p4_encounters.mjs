// Reproducible, synthetic formations. No story flags, user saves or XP writes.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Campaign} from '../src/battle/tactics.mjs'
import {Battle,skills,cell,S} from '../src/battle/battle.mjs'
import {enemyProfile} from '../src/battle/enemy-balance.mjs'
import {renderEncounters} from './p4_report.mjs'
import {buildParty} from './p4_party.mjs'
import {artsFor} from '../src/battle/enemy-arts.mjs'
const dir=new URL('../docs/.local/',import.meta.url)
const read=name=>JSON.parse(readFileSync(new URL(name,dir)))
const data=read('P4-REFERENCE.json'),{routes,supply}=read('P4-ROUTES.json')
const bands={normal:[3,5],elite:[4,7],boss:[6,10]}
const roster=Object.entries(data.foes).map(([k,m])=>{
 const id=+k,profile=enemyProfile(id,m)
 return {id,name:m.name,level:m.level,original:m.base,arts:artsFor(id).map(key=>skills[key].title),...profile}
})
const ordinary=roster.filter(a=>a.tier==='normal')
function formation(unit,route,layout,balance){
 const level=unit.level,column=layout===1||layout===2
 const models=supply.models.filter(k=>routes[route].levels[level].party[k])
 const count=unit.tier==='boss'?1:unit.tier==='elite'?Math.min(2,models.length):models.length
 const nearby=ordinary.filter(x=>x.id!==unit.id).sort((a,b)=>Math.abs(a.level-level)-Math.abs(b.level-level)||a.id-b.id)
 const enemies=Array.from({length:count},(_,i)=>({
  monsterId:i===0?unit.id:nearby[i-1].id,x:column?1.5+i*1.5:3,z:column?0:(i-(count-1)/2)*2
 }))
 // A nonzero test stage keeps the old river demo's terrain and rocks out.
 const g=buildParty(data,models,routes[route],level,enemies,{balance,stage:3})
 for(const [i,u] of g.system.party.units.entries()){
  u.x=-3;u.z=(i-(models.length-1)/2)*(column?1:2)
 }
 if(layout===3)g.spurs=[[0,0]]
 if(layout===1)for(let x=1;x<=6;x+=.5)g.surface.set(cell(x,0),S.water)
 g.explore=true;g.engage()
 return g
}
function chapter(stage,balance,invest){
 const system=new Campaign(data,{level:55,trial:true,balance,strategy:'benchmark'})
 const g=new Battle({chapter:true,system,growth:'qionghua',explore:true})
 g.start(stage,true)
 if(invest)for(const u of system.party.units)for(const i of ({101:[0,1],103:[1,2],106:[2,0],105:[1,0]})[u.model]){
  for(let n;(n=system.node(u,i))&&system.invest(u,i,n.name);){}
 }
 g.rewardIds.add('encounter:'+stage)
 g.engage()
 return g
}
function saveForBow(g,u,reasons){
 if(g.forced||u.model!=='101'||!u.memory.includes('5506'))return g.decide()
 for(const v of g.living.filter(a=>a.enemy)){
  const p=g.plan('5506',v,v)
  if(!p.error&&p.damage)return {key:'5506',p:v,target:v}
  if(u.qi>=80)reasons.add(p.error||'没有有效伤害')
 }
 // Restrict only the AI's candidate list. Pay the actual costs in Battle.apply.
 const memory=u.memory
 try{
  u.memory=memory.filter(k=>!skills[k].qi)
  return g.decide()
 }finally{u.memory=memory}
}
function play(g,trace=false,saveQi=false){
 const log=[],team=g.living.filter(v=>!v.enemy),enemies=g.living.filter(v=>v.enemy)
 let moves=0,actions=0,enemyActions=0,passes=0,steps=0,active=null,first=0,casts=0
 const reasons=new Set(),arts=new Set(),blocked=new Map(),ready=new Set(),used=new Set()
 let longest=0,skips=0,peak=0
 g.onSkip=(u,round)=>{
  const prev=blocked.get(u.id)
  const streak=prev?.round===round-1?prev.streak+1:1
  blocked.set(u.id,{round,streak})
  skips++;longest=Math.max(longest,streak)
 }
 // Count legal high-cost attacks evaluated by the AI separately from casts.
 const plan=g.plan.bind(g)
 g.plan=(...args)=>{
  const p=plan(...args)
  if(!p.error&&p.qi>=40&&p.damage&&!g.actor.enemy)ready.add(skills[args[0]].title)
  return p
 }
 while(!g.result&&g.round<=14&&steps++<480){
  const u=g.actor
  // A reaction or a burning tile can down the current actor mid-command.
  if(u.model==='101'&&u.hp&&u.ap)peak=Math.max(peak,u.qi)
  const m=u.hp&&u.ap&&(saveQi?saveForBow(g,u,reasons):g.decide())
  if(!m){
   if(!active)passes++
   active=null;g.end();continue
  }
  const before=u.ap
  const p=g.apply(m.key,m.p,m.target)
  assert.ok(!p.error,[p.error,u.name,m.key,g.round])
  active=u
  assert.ok(g.units.every(v=>[v.hp,v.mp,v.resolve,v.ap].every(x=>Number.isFinite(x)&&x>=0)&&v.hp<=v.max))
  if(m.key==='move')moves++
  else if(u.enemy){
   enemyActions++
   if(!first)first=g.round
   if(m.key!=='hit'){casts++;arts.add(skills[m.key].title)}
  }else{actions++;if(p.qi>=40)used.add(skills[m.key].title)}
  if(trace)log.push([g.round,u.name,skills[m.key].title,before-u.ap,team.reduce((n,a)=>n+a.hp,0),g.living.filter(v=>v.enemy).reduce((n,a)=>n+a.hp,0)])
 }
 const hp=team.reduce((n,u)=>n+u.hp,0),max=team.reduce((n,u)=>n+u.max,0)
 return {result:g.result||'超时',rounds:Math.min(14,g.round),left:Math.round(100*hp/max),
  alive:team.filter(u=>u.hp).length,party:team.length,opponents:enemies.map(u=>u.monsterId),first,enemyActions,
  actions,passes,moves,casts,skips,longest,peak,...(saveQi?{reasons:[...reasons]}:{}),ready:[...ready],used:[...used],arts:[...arts],...(trace?{log}:{})}
}
const sample=process.argv.slice(2).map(Number)
const stages=[]
for(const stage of [-2,-1,1,2])for(const invest of [false,true])for(const mode of ['p3','tactical']){
 const record=play(chapter(stage,mode,invest),true)
 stages.push({stage,invest,mode,...record})
 console.error(stage,+invest,mode,record.result,record.rounds,record.left,record.casts)
}
const jobs=[]
for(const row of roster){
 if(row.tier==='script'||sample.length&&!sample.includes(row.id))continue
 for(const route of [1,0,2])for(const layout of [0,1,2,3]){
  for(const mode of (route===1?['p3','tactical']:['tactical'])){
   const g=formation(row,route,layout,mode)
   const result=play(g,route===1&&mode==='tactical'&&!layout)
   jobs.push({id:row.id,route,layout,mode,...result})
  }
 }
 if(jobs.length%160===0)console.error('simulated',jobs.length)
}
const reserves=[]
for(const unit of roster.filter(a=>a.tier==='boss'&&(!sample.length||sample.includes(a.id)))){
 for(const layout of [0,1,2,3]){
  const g=formation(unit,1,layout,'tactical')
  if(!g.living.find(u=>u.model==='101')?.memory.includes('5506'))continue
  const row=play(g,true,true)
  const turn=row.log.find(r=>r[2]===skills['5506'].title)?.[0]||0
  delete row.log
  reserves.push({id:unit.id,layout,turn,...row})
 }
}
const report={reserves,layouts:['横排 · 平地','纵列 · 浅水','纵列 · 平地','横排 · 石障'],roster,bands,stages,jobs,profiles:routes.slice(0,3).map(r=>r.name)}
const file=sample.length?'P4-PILOT':'P4-ENCOUNTERS'
writeFileSync(new URL(file+'.json',dir),JSON.stringify(report))
if(!sample.length)renderEncounters(report)
for(const [tier,band] of Object.entries(bands)){
 for(const mode of ['p3','tactical']){
  const cases=jobs.filter(r=>r.route===1&&r.mode===mode&&roster.find(e=>e.id===r.id).tier===tier)
  if(!cases.length)continue
  const rounds=cases.map(j=>j.rounds).sort((a,b)=>a-b)
  console.log(tier,mode,cases.length,'wins',cases.filter(j=>j.result==='胜利').length,'in band',cases.filter(j=>j.result==='胜利'&&j.rounds>=band[0]&&j.rounds<=band[1]).length,'median',(rounds[rounds.length/2]+rounds[rounds.length/2-1])/2)
 }
}
