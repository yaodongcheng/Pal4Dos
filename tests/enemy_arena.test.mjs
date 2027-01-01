import test from 'node:test'
import assert from 'node:assert/strict'
import {entries,scenario,groundNames,trackKey,issues} from '../src/arena/scenario.mjs'
import {skills} from '../src/battle/battle.mjs'
import {has} from '../src/battle/affinities.mjs'

test('arena covers the original owners and correct combinations, including the basic-only actors',()=>{
 const ids=new Set(),tracks=new Set()
 let attacks=0
 for(const m of entries){
  for(const key of [...m.keys,'hit']){
   const {game,caster,target,plan}=scenario(m.id,key)
   assert.equal(game.actor,caster)
   assert.equal(caster.monsterId,m.id)
   assert.ok(plan.targets.includes(target))
   assert.equal(plan.cost,skills[key].ap)
   assert.ok(!game.apply(key,target,target).error)
   if(key==='hit')continue
   ids.add(skills[key].source);tracks.add(trackKey(m.id,key));attacks++
  }
 }
 assert.deepEqual([entries.length,entries.filter(m=>!m.keys.length).length,attacks,ids.size,tracks.size],[126,8,233,184,215])
 assert.throws(()=>scenario(2579,'caveGust'))
 assert.throws(()=>scenario(2598,'enemy5749'))
})
test('the six starting surfaces and three receivers use normal ice, ward and AP rules',()=>{
 for(const hero of ['101','103','105'])for(const ground of Object.keys(groundNames))for(const ward of [0,20,80]){
  const {game,caster,target,plan}=scenario(2598,'frostBlade',{hero,ground,ward})
  assert.equal(target.model,hero)
  assert.ok(!has(target,'frozen'))
  assert.ok(!game.apply('frostBlade',target,target).error)
  assert.equal(caster.ap,4-plan.cost)
  assert.equal(has(target,'frozen'),ground==='water'&&ward<=plan.damage)
 }
})
test('the inspector labels all fallback cases without assuming that presence of a clip means full art',()=>{
 assert.equal(issues({notes:['basic attack instead of X02','ATK only'],cues:[]}).length,3)
 assert.match(issues({notes:['missing receiver H_483_X01'],cues:[{}]})[0],/H_483_X01/)
 assert.deepEqual(issues({cues:[{}]}),[])
})
