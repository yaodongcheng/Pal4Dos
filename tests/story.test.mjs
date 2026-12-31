import {test} from 'node:test'
import assert from 'node:assert/strict'
import {options,nearby,commitEvent} from '../src/opening/story.mjs'
import {Battle} from '../src/battle/battle.mjs'
import {grant} from '../src/battle/growth.mjs'
import {allocate,changeRank,study} from '../src/battle/party.mjs'

test('both research points bind one gated handler with one atomic reward',()=>{
 const state={event:'pick',scene:'cabin',flags:{0:2},items:{},equip:[],x:0,y:0,z:0,
  research:{a:true,b:true},objects:{a:false,b:true}}
 const targets=['a','b'].map((name,i)=>({name,kind:'gob',points:[[i*100,0,0]]}))
 const edge={id:'pick',before:{0:2},after:{0:3},scene:'cabin',targets,
  steps:[{name:'giAddProperty',args:[3103,1,true]}]}
 const pack={routes:[edge]}
 assert.equal(nearby(options(pack,state),state),undefined)
 state.x=90
 assert.equal(nearby(options(pack,state),state),edge)
 commitEvent(state,edge)
 assert.deepEqual(state.items,{3103:1})
 assert.equal(options(pack,state).length,0)
 assert.throws(()=>commitEvent(state,edge))
 assert.deepEqual(state.items,{3103:1})
})
test('journey rewards validate ownership and stock before granting anything',()=>{
 const b=new Battle({growth:'journey'}),u=b.actor
 assert.deepEqual(u.known,[])
 assert.deepEqual(u.bar,['move','hit'])
 const reward={heroes:[{model:'101',spirit:1,attributes:1,stunts:[5501]}],books:[{id:5006,n:1}]}
 assert.throws(()=>grant(b,'gate',{...reward,heroes:[...reward.heroes,{model:'103',stunts:[5501]}]}))
 assert.equal(b.books.fire,0)
 assert.equal(u.points,0)
 assert.equal(grant(b,'gate',reward),true)
 assert.equal(grant(b,'gate',reward),false)
 assert.deepEqual(u.known,['arrow'])
 assert.equal(b.books.fire,1)
 assert.ok(study(b,u,'fire').error)
 assert.ok(changeRank(u,1,1))
 assert.ok(study(b,u,'fire').equipped)
 assert.equal(b.books.fire,0)
 assert.ok(!changeRank(u,1,-1))
 const enemy=b.units[1],before=b.plan('fire',enemy,enemy).damage
 assert.ok(!allocate(u,1.5)&&!allocate(enemy,1))
 assert.ok(allocate(u,2))
 assert.equal(b.plan('fire',enemy,enemy).damage,before+3)
})
test('victory grant is idempotent across check and stage changes, defeat earns nothing',()=>{
 const opts={chapter:true,growth:'journey',rewards:{1:{id:'demo',heroes:[{model:'101',attributes:1}]}}}
 const b=new Battle(opts)
 for(const u of b.units)if(u.enemy)u.hp=0
 b.check();b.check()
 assert.equal(b.units[0].points,1)
 assert.ok(b.nextStage())
 assert.equal(b.units[0].points,1)
 const lost=new Battle(opts)
 for(const u of lost.units)if(!u.enemy)u.hp=0
 lost.check()
 assert.equal(lost.units[0].points,0)
})
