import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle,S,cell} from '../src/battle/battle.mjs'
import {has,states,clock,contact,describe} from '../src/battle/affinities.mjs'
import {snapshot,restoreSnapshot} from '../src/battle/battle-save.mjs'

function pair(){
 const g=new Battle({chapter:true})
 g.start(-2)
 const [a,b]=g.order
 g.base.fill(1);g.floor=()=>0
 Object.assign(a,{x:-2,z:0,ward:0,ap:6})
 Object.assign(b,{x:2,z:0,ward:0,hp:100,max:100})
 for(const key of ['bolt','ice','fire','5022','5017']){
  a.known.push(key);a.memory.push(key)
 }
 return [g,a,b]
}
const tile=u=>cell(u.x,u.z)
test('wet carried onto dry land permits a freeze, denies reactions and loses exactly one turn',()=>{
 const [g,a,b]=pair()
 g.surface.set(tile(b),S.water,{source:0});g.hazard(b)
 g.surface.set(tile(b),S.dry)
 assert.equal(states(b)[0].source,0)
 const preview=g.plan('ice',b,b)
 assert.ok(preview.contacts.find(c=>c.id===b.id).changes.includes('冻结'))
 assert.ok(has(b,'wet')&&!has(b,'frozen'))
 const hit=g.apply('ice',b,b)
 assert.deepEqual(b.elements,hit.contacts.find(c=>c.id===b.id).next)
 assert.ok(!clock(b).allows('act'))
 g.end();assert.equal(g.actor,a);assert.ok(b.awake&&!has(b,'frozen'))
 g.end();assert.equal(g.actor,b)
})
test('ward keeps a wet target mobile but chilled, fire thaws, clean removes DoT and control',()=>{
 const [g,a,b]=pair()
 b.ward=90
 g.paint('water',[tile(b)]);g.apply('ice',b,b)
 assert.equal(clock(b).multiplier('speed'),.85)
 assert.ok(!has(b,'frozen'))
 g.apply('fire',b,b)
 assert.equal(states(b).length,0)
 g.attach(a,contact(a,{kind:'ice',wet:true,broken:true}))
 assert.match(g.plan('move',{x:-3,z:0}).error,/冻结/)
 g.attach(a,contact(a,{kind:'fire'}));assert.ok(!has(a,'frozen')&&!has(a,'burn'))
 g.attach(a,contact(a,{kind:'poison'}))
 g.attach(a,contact(a,{kind:'bolt',wet:true,broken:true}))
 assert.ok(has(a,'shock')&&has(a,'poison'))
 a.ap=3
 assert.ok(!g.apply('5022',a,a).error);assert.equal(states(a).length,0)
})
test('fire is portable, ignites poison and oil once, only water extinguishes it on the route',()=>{
 const [g,a,b]=pair()
 g.surface.set(tile(a),S.fire,{source:0})
 const hp=a.hp
 g.hazard(a);g.hazard(a)
 assert.equal(hp-a.hp,Math.round(.04*a.max))
 g.surface.set(tile(a),0)
 b.x=1.5
 for(let x=-1.5;x<=1.5;x+=.5)g.surface.set(cell(x,0),x===-1.5?S.poison:S.oil)
 const p={x:-1.5,z:0}
 const preview=g.plan('move',p)
 assert.ok(preview.changes.some(c=>c.i===tile(b)))
 assert.equal(b.hp,100);assert.equal(g.kind(b),S.oil)
 g.apply('move',p)
 assert.equal(b.hp,96);assert.ok(has(b,'burn'))
 assert.equal(states(b)[0].source,0);assert.equal(states(b)[0].chain.via,a.id)
 assert.match(describe(b,g.units)[0],/经慕容紫英/)
 g.surface.set(tile(a),S.water);g.hazard(a)
 assert.ok(has(a,'wet')&&!has(a,'burn'))
 g.surface.set(tile(a),0);g.end();assert.ok(!has(a,'wet'))
})
test('DoT only ticks at owner end, reapplication refreshes once, save round-trip preserves ownership',()=>{
 const [g,a,b]=pair()
 for(let i=0;i<2;i++)g.attach(b,contact(b,{kind:'poison',source:a.id,skill:'5511'}))
 g.end();assert.equal(b.hp,100)
 g.end();assert.equal(b.hp,97)
 const snap=snapshot(g)
 g.start(1);assert.equal(states(b).length,0)
 restoreSnapshot(g,snap)
 assert.equal(states(b)[0].remaining,1)
 g.end();g.end()
 assert.equal(b.hp,94);assert.equal(states(b).length,0)
 assert.equal(g.events.find(e=>e.element==='poison').source,a.id)
 const legacy=snapshot(g);delete legacy.units[b.id].elements;legacy.units[b.id].status.poison=1
 restoreSnapshot(g,legacy)
 assert.equal(states(b)[0].remaining,1);assert.equal(b.status.poison,undefined)
})
test('Boss damage cap applies to ground and ticks and lethal ticks resolve combat',()=>{
 const g=new Battle({chapter:true}),boss=g.units[1]
 const hp=boss.hp
 g.surface.set(tile(boss),S.fire)
 g.end();assert.equal(g.actor,boss);assert.equal(hp-boss.hp,3)
 g.surface.set(tile(boss),0);g.end();assert.equal(hp-boss.hp,6)
 boss.hp=2
 while(!g.result&&g.actor!==boss)g.end()
 g.end();assert.equal(boss.hp,0);assert.equal(g.result,'冰封已破')
 assert.equal(states(boss).length,0)
})
test('direct lightning can shock, conduction at 40% does not shock, root allows casting',()=>{
 const [g,a,b]=pair()
 const other=g.units[0]
 Object.assign(other,{x:4,z:0,absent:false,hp:100,ward:0})
 for(let x=2;x<=4;x+=.5)g.surface.set(cell(x,0),S.water)
 const p=g.apply('bolt',b,b)
 assert.equal(other.hp,100-Math.round(p.damage*.4))
 assert.ok(has(b,'shock')&&!has(other,'shock'))
 assert.equal(100-b.hp,p.damage)
 g.apply('5017',b,b)
 assert.ok(has(b,'root')&&!has(b,'shock'))
 g.end();assert.equal(g.actor,b)
 assert.match(g.plan('move',{x:3,z:1}).error,/定身/)
 assert.equal(clock(b).allows('act'),true)
})
test('no propagation through walls or beyond three metres of connected fuel',()=>{
 const [g]=pair()
 for(let x=0;x<=5;x+=.5)g.surface.set(cell(x,0),S.oil)
 g.paint('spark',[cell(0,0)])
 assert.equal(g.kind({x:3,z:0}),S.fire)
 assert.equal(g.kind({x:3.5,z:0}),S.oil)
 g.surface.set(cell(4.5,0),S.stone)
 g.paint('fire',[cell(3.5,0)])
 assert.equal(g.kind({x:5,z:0}),S.oil)
})
