import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/battle/battle.mjs'
import {snapshot,restoreSnapshot} from '../src/battle/battle-save.mjs'

function duel(){
 const g=new Battle({chapter:true})
 g.start(-2)
 const hero=g.actor,enemy=g.units[10]
 Object.assign(hero,{x:-1,z:0})
 Object.assign(enemy,{x:.5,z:0,armor:80,hp:150})
 return {g,hero,enemy}
}
test('Sifang guards a single physical strike before armour. Fire and falling damage do not consume it',()=>{
 const {g,hero:h}=duel()
 const full=h.armor
 assert.ok(!g.apply('5520',h,h).error)
 assert.equal(h.armor,full)
 g.lose(h,3,'true');g.lose(h,3,'mag')
 g.end()
 const p=g.plan('hit',h,h)
 assert.equal(p.hits[h.id],p.damage/2)
 assert.equal(h.status.block,2)
 const r=g.apply('hit',h,h)
 assert.equal(h.armor,full-r.hits[h.id])
 assert.equal(g.events[0].block,p.damage/2)
 assert.equal(h.status.block,undefined)
 assert.deepEqual(g.plan('hit',h,h).defenses,{})
})
test('GuiZong opens both sword skills, expires and counters only once per round across a save',()=>{
 const {g,hero:h,enemy:e}=duel()
 const ready=open=>{
  for(const k of ['5523','5524'])assert.equal(!g.plan(k,e,e).error,open)
 }
 ready(false)
 g.apply('5522',h,h);ready(true)
 assert.equal(h.status.reflect,undefined)
 g.end()
 const expected=g.plan('hit',h,h).defenses[h.id].counter
 assert.ok(expected>0)
 g.apply('hit',h,h)
 assert.equal(e.armor,80-expected)
 assert.equal(g.events.at(-1).counterFrom,h.id)
 restoreSnapshot(g,snapshot(g))
 assert.equal(h.status.sword,2)
 g.apply('hit',h,h)
 assert.equal(e.armor,80-expected)
 g.end();ready(true)
 g.end();g.apply('hit',h,h)
 assert.equal(e.armor,80-expected*2)
 g.end();ready(false)
 assert.equal(h.status.sword,undefined)
})
test('Blessings coexist, expire without a hit, and old paired reflect migrates only once',()=>{
 const {g,hero:h}=duel()
 g.apply('5520',h,h);g.apply('5522',h,h)
 const save=snapshot(g)
 save.units[h.id].status.reflect=2
 restoreSnapshot(g,save)
 assert.equal(h.status.reflect,2)
 delete save.boonVersion
 restoreSnapshot(g,save)
 assert.deepEqual(h.status,{block:2,sword:2})
 g.end();g.end()
 assert.deepEqual(h.status,{block:1,sword:1})
 g.end();g.end()
 assert.deepEqual(h.status,{})
})
test('GuiZong does not recurse, retaliate after death or activate from ordinary reflect',()=>{
 const {g,hero:h,enemy:e}=duel()
 h.status.reflect=2
 assert.ok(g.plan('5524',e,e).error)
 h.status={sword:2};e.status.sword=2
 g.end()
 g.apply('hit',h,h)
 assert.equal(g.events.filter(ev=>ev.counterFrom!=null).length,1)
 const left=e.armor
 h.swordRound=0;h.hp=1;h.armor=0
 g.apply('hit',h,h)
 assert.equal(e.armor,left);assert.deepEqual(h.status,{})
})
test('Walk preview prices one intercept without consuming either blessing',()=>{
 const {g,hero:h,enemy:e}=duel()
 g.apply('5520',h,h);g.apply('5522',h,h)
 const p={x:-2.5,z:0},preview=g.plan('move',p)
 assert.equal(preview.block,9)
 assert.equal(preview.counter,22)
 assert.equal(h.status.block,2)
 assert.equal(e.react,true)
 const before=h.armor
 g.apply('move',p)
 assert.equal(h.armor,before-10)
 assert.equal(e.armor,58)
 assert.ok(!h.status.block&&h.status.sword)
})
test('Fortify protects successive physical hits and stacks before Sifang without adding armour',()=>{
 const {g,hero:h}=duel()
 h.known.push('5025');h.memory.push('5025')
 h.armor=5
 assert.ok(!g.apply('5025',h,h).error)
 assert.equal(h.armor,5)
 g.apply('5520',h,h)
 g.end()
 const r=g.apply('hit',h,h)
 assert.equal(r.damage,32)
 assert.equal(r.hits[h.id],13)
 const p=g.plan('hit',h,h)
 assert.equal(p.hits[h.id],26)
 assert.ok(h.status.fortify&&!h.status.block)
})
