import assert from 'node:assert/strict'
import {Battle} from '../src/battle/battle.mjs'
import {Campaign} from '../src/battle/tactics.mjs'

export function buildParty(data,models,r,level,enemies,{balance='source',stage=0}={}){
 const {party,cash}=r.levels[level],roster=[],config={}
 for(const model of models){
  const u=party[model]
  if(!u)continue
  roster.push([model,data.heroes[model].name,-4,roster.length*1.5,1,0,0,'近击','hit'])
  config[model]={gear:u.gear.map(g=>r.ledger[g.index].id),trained:true,
   props:r.ledger.filter(e=>e.kind==='弓'&&e.level<=level&&e.model===model).map(e=>e.id),
   stunts:u.arts.filter(a=>!data.arts[a.id].level).map(a=>a.id),
   spirit:u.spirit+u.books.reduce((n,k)=>n+data.skills[k].points,0)}
 }
 roster.push(...enemies)
 const system=new Campaign(data,{level,roster:config,balance,strategy:'benchmark'})
 const g=new Battle({roster,system,chapter:true,explore:true})
 g.stage=stage;g.floor=()=>0;g.base.fill(1);g.cask=null;g.gold=cash
 g.rewardIds.add('encounter:'+g.stage) // A kill in a probe must never cause a level-up.
 for(const u of system.party.units){
  const snap=party[u.model]
  for(const item of u.gear)assert.ok(system.equip(u,'gear:'+item.uid,true,true))
  for(const k of snap.books){
   system.award('book-'+u.model+'-'+k,{books:[{id:k,n:1}]})
   assert.equal(system.party.read(u.model,k).error,undefined)
  }
  for(let i=0;i<3;i++){
   for(let node;(node=system.node(u,i))&&snap.talents.includes(node.name);)
    assert.ok(system.invest(u,i,node.name))
  }
  system.refresh(u)
  assert.deepEqual(u.values,snap.stats)
  assert.deepEqual(u.talents,snap.talents)
  assert.equal(u.spirit,snap.spirit)
  u.hp=u.max;u.mp=u.maxMp
 }
 g.explore=false
 return g
}
