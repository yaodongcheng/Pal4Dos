import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {Campaign,computeHit,trees} from '../src/battle/tactics.mjs'
import {Battle,skills,cell,S} from '../src/battle/battle.mjs'
import {snapshot,restoreSnapshot} from '../src/battle/battle-save.mjs'
import {give,study,remember,bookId,texts} from '../src/battle/party.mjs'
import {has} from '../src/battle/affinities.mjs'

const file=new URL('../docs/.local/progression.json',import.meta.url)
const data=existsSync(file)?JSON.parse(readFileSync(file)):null
const check=(name,fn)=>test(name,{skip:data?.foes?false:'python -B tools/build_progression.py'},fn)
function start(level=55,stage=-1){
 const system=new Campaign(data,{level,trial:true})
 const g=new Battle({system,growth:'qionghua',chapter:true,explore:true})
 g.start(stage,true)
 g.floor=()=>0;g.base.fill(1);g.cask=null
 for(const i of [...g.surface.active])g.surface.set(i,0)
 for(const u of g.order)Object.assign(u,{x:u.id-6,z:6})
 return g
}
function pair(g,id=0){
 g.explore=false;g.index=g.order.findIndex(u=>u.id===id)
 const u=g.actor,v=g.order.find(a=>a.enemy)
 Object.assign(u,{x:-1,z:0,qi:100,ap:6,acted:true})
 Object.assign(v,{x:1,z:0,yaw:-Math.PI/2})
 return [u,v]
}
test('design examples use one final round, independent five-element resistance and conduction',()=>{
 const shot={type:'phy',level:10,k:1.8}
 assert.equal(computeHit({wu:110},{defense:70},shot),132)
 assert.equal(computeHit({wu:110},{defense:70},{...shot,bonus:.35}),178)
 assert.equal(computeHit({wu:110},{defense:70},{...shot,bonus:.35,crit:true}),241)
 const spell={type:'mag',school:2,k:1.6}
 assert.equal(computeHit({ling:100,thunder:50},{wind:50,thunder:0},spell),211)
 assert.equal(computeHit({ling:100,thunder:50},{wind:0,thunder:0},{...spell,scale:.4}),70)
 assert.equal(Object.values(trees).flat().length,12)
})
check('level 1–99, capped awards, signature permissions and exact equipment values',()=>{
 const g=start(1),a=g.units[0]
 assert.ok(!a.known.includes('arrow'))
 const r={heroes:[{model:a.model,minLevel:10,xp:54}]}
 assert.ok(g.system.award('training',r))
 assert.ok(!g.system.award('training',r))
 assert.equal(a.level,10);assert.equal(a.spirit,19);assert.ok(a.known.includes('arrow'))
 assert.equal(a.values.wu,a.breakdown.wu.base+a.breakdown.wu.gear)
 a.props=[];g.system.refresh(a)
 assert.match(a.locks[5501],/长弓/)
 g.system.award('final',{heroes:[{model:a.model,minLevel:99}]})
 assert.equal(a.level,99);assert.equal(a.available,12)
})
check('equipment, book, ready bar and insights round trip. Derived values are recomputed',()=>{
 const g=start(60),a=g.actor
 const old=a.values.wu,weapon=a.equip['武器']
 assert.ok(g.system.equip(a,weapon,false));assert.ok(a.values.wu<old)
 assert.ok(g.system.equip(a,weapon,true));assert.equal(a.values.wu,old)
 assert.ok(!study(g,a,'ice').error);assert.ok(a.values.water>=13)
 assert.equal(remember(a,'ice',false),true)
 assert.ok(g.system.invest(a,0,'定射'))
 assert.equal(g.system.invest(a,0,'定射'),false)
 const s=snapshot(g);s.units[0].values.wu=0
 restoreSnapshot(g,s)
 assert.equal(a.values.wu,old);assert.equal(a.available,11)
 assert.deepEqual(a.talents,['定射'])
 assert.ok(a.known.includes('ice')&&!a.memory.includes('ice'))
 const [u,v]=pair(g)
 assert.ok(!g.plan('ice',v,v).error);assert.equal(g.system.reset(a),false)
})
check('36 nodes across four heroes respect 1/2/3 costs, owner and prerequisites',()=>{
 const g=start(60)
 for(const u of g.units.filter(a=>!a.enemy)){
  for(let i=0;i<3;i++){
   assert.ok(g.system.reset(u))
   for(let j=1;j<=3;j++){
    const next=g.system.node(u,i)
    assert.ok(g.system.invest(u,i,next.name),next.name)
    assert.ok(u.talents.includes(next.name))
   }
   assert.equal(u.available,6)
  }
  for(let j=1;j<=3;j++)assert.ok(g.system.invest(u,0,g.system.node(u,0).name))
  assert.equal(u.available,0);assert.ok(!g.system.invest(u,1,g.system.node(u,1).name))
 }
 const q=start(1);assert.ok(!q.system.invest(q.actor,0,'定射'))
})
check('all 30 books plus 6 stunts can be known and used without memory capacity',()=>{
 const g=start(60),u=g.actor
 u.spirit=180
 for(const t of texts){give(u,bookId(t.key),1);assert.ok(!study(g,u,t.key).error,t.key)}
 assert.equal(u.known.length,36);assert.equal(u.memory.length,36)
 assert.equal(u.spirit,0)
})
check('volley deducts once, one resolve hit, no armour and deterministic preview',()=>{
 const g=start(),[u,v]=pair(g)
 assert.equal(v.armor+v.ward,0)
 const before=v.hp
 const p=g.plan('5504',v,v)
 assert.equal(v.resolve,40);assert.equal(u.qi,100)
 const a=g.apply('5504',v,v,{stagger:true})
 assert.ok(!a.error,a.error)
 while(a.nextHit()){}
 assert.equal(v.resolve,20);assert.equal(u.qi,60);assert.equal(u.ap,3)
 assert.equal(before-v.hp,p.hits[v.id])
 u.qi=0;assert.match(g.plan('arrow',v,v).error,/气不足/)
})
check('a spell may break resolve and control on the same cast. One turn later it resets',()=>{
 const g=start(),[u,v]=pair(g)
 u.known.push('5017')
 v.resolve=24
 const p=g.apply('5017',v,v)
 assert.ok(!p.error,p.error);assert.equal(v.resolve,0);assert.ok(has(v,'root'))
 g.end();assert.equal(g.actor,v);assert.ok(g.plan('move',{x:2,z:0}).error)
 g.end();assert.equal(v.resolve,40);assert.ok(v.awake)
})
check('normal attacks, retained AP and split walking pay the same accumulated price',()=>{
 const g=start(),[u,v]=pair(g)
 u.qi=0
 const hit=g.apply('hit',v,v)
 assert.ok(!hit.error);assert.equal(u.qi,10);assert.equal(v.resolve,32)
 v.x=7
 assert.equal(g.apply('move',{x:0,z:0}).cost,1)
 assert.equal(g.apply('move',{x:1,z:0}).cost,0)
 assert.equal(u.ap,3)
 g.end();assert.equal(u.ap,2)
})
check('initiative interleaves by speed and awards are idempotent on victory',()=>{
 const g=start();g.engage()
 assert.equal(g.actor.model,'103')
 assert.deepEqual(g.order.map(v=>!!v.enemy),[false,true,false,true,false,true,false,true])
 const u=g.actor,x=u.xp
 for(const v of g.order)if(v.enemy)v.hp=0
 g.check();assert.ok(u.xp>x);const total=u.xp;g.check();assert.equal(u.xp,total)
})

check('an approach quotes movement and attack separately, preview cannot consume AP or mutate enemies',()=>{
 const g=start(),[u,v]=pair(g)
 v.x=4
 const before=JSON.stringify(g.units)
 const p=g.plan('hit',v,v,true)
 assert.ok(p.approach,p.error);assert.equal(p.cost,p.moveCost+2)
 assert.equal(p.costs.length,p.path.length)
 assert.equal(p.costs.at(-1),p.moveCost)
 assert.deepEqual(p.path.at(-1),p.approach)
 assert.deepEqual(p.danger,g.plan('move',p.approach).danger)
 assert.equal(JSON.stringify(g.units),before)
 const old=u.ap,hp=v.hp
 g.apply('move',p.approach)
 const a=g.apply('hit',v,v)
 assert.ok(!a.error,a.error);assert.equal(old-u.ap,p.cost)
 assert.equal(hp-v.hp,p.hits[v.id])
})
check('defensive insights and action limits alter real mechanics',()=>{
 const g=start(60),hero=g.units[6]
 for(let i=0;i<3;i++)g.system.invest(hero,0,g.system.node(hero,0).name)
 const [u,v]=pair(g,6)
 const ally=g.units[0];Object.assign(ally,{x:-1,z:1.5,resolve:30})
 u.resolve=30
 g.apply('5520',u,u);assert.equal(u.qi,80)
 g.end();assert.equal(u.resolve,35)
 g.index=g.order.indexOf(v)
 const action=g.apply('hit',u,u)
 assert.ok(!action.error,action.error);assert.equal(ally.resolve,35);assert.equal(u.qi,90)
 g.index=g.order.indexOf(u)
 const t=u.bag.find(s=>s.key==='tonic')
 assert.ok(g.consume(u,t));assert.ok(!g.consume(u,t))
})
check('a cleared resolve window ends after the next activation, not on every hit',()=>{
 const g=start(),[u,v]=pair(g)
 v.resolve=8;g.apply('hit',v,v);assert.equal(v.resolve,0)
 g.end();assert.equal(v.resolve,0)
 g.end();assert.equal(v.resolve,20)
})
check('burning allied poison pays the poison owner once per round',()=>{
 const g=start(60),h=g.units[2]
 for(let j=0;j<3;j++)g.system.invest(h,2,g.system.node(h,2).name)
 const i=cell(2,0)
 h.qi=0
 for(let j=0;j<2;j++){
  g.surface.set(i,S.poison,{source:h.id})
  g.commitSurface(g.reactions('fire',[i]),0)
 }
 assert.equal(h.qi,5)
})

check('non-trial needs a grant and charges spirit points, one book and actual MP',()=>{
 const system=new Campaign(data,{level:55})
 const g=new Battle({chapter:true,system,explore:true})
 g.start(-1,true)
 const a=g.actor
 assert.equal(g.books.ice,0);assert.equal(a.gear.length,0);assert.equal(g.gold,0)
 assert.ok(!a.known.includes('5504'));assert.match(a.locks[5501],/长弓/)
 assert.ok(system.award('intro',{heroes:[{model:a.model,spiritFloor:10}],books:[{id:5000,n:1}]}))
 assert.ok(!study(g,a,'ice').error);assert.equal(a.spirit,5);assert.equal(g.books.ice,0)
 const [u,v]=pair(g),mp=u.mp
 const p=g.plan('ice',v,v)
 assert.ok(!p.error,p.error);assert.ok(p.mp>0)
 g.apply('ice',v,v);assert.equal(u.mp,mp-skills.ice.mp)
})
check('tooltips use the same coefficient and resolve model as combat without changing legacy skills',()=>{
 const g=start(),s=k=>g.system.skill(g.actor,skills[k])
 assert.equal(s('arrow').formula,'武 × 1.8　削定 12')
 assert.match(s('hit').desc,/30%/)
 assert.doesNotMatch(s('5517').desc+s('5503').desc+s('5518').desc,/物甲|法甲/)
 assert.equal(skills.arrow.power,38)
})

check('four Qionghua stages can settle through normal decisions with and without insights',()=>{
 for(const stage of [-2,-1,1,2])for(const invest of [false,true]){
  const system=new Campaign(data,{level:55,trial:true})
  const g=new Battle({chapter:true,system,growth:'qionghua',explore:true})
  g.start(stage,true)
  if(invest)for(const u of system.party.units){
   const branches={101:[0,1],103:[1,2],105:[1,0],106:[2,0]}
   for(const i of branches[u.model]){
    for(let j=0;j<3;j++){
     const n=system.node(u,i)
     if(!n||!system.invest(u,i,n.name))break
    }
   }
  }
  g.engage()
  for(let step=0;step<220&&!g.result;step++){
   const m=g.actor.ap&&g.decide()
   if(!m){g.end();continue}
   const p=g.apply(m.key,m.p,m.target)
   assert.ok(!p.error,p.error)
   assert.ok(g.units.every(u=>Number.isFinite(u.hp)&&u.hp>=0&&u.resolve>=0&&u.mp>=0))
  }
  assert.ok(['前山告捷','冰封已破','胜利','败北'].includes(g.result),'stage '+stage+' stalled')
 }
})

check('group healing centers on the caster, point spells can target ground, and attacks avoid direct friendly fire',()=>{
 const g=start(),[u,v]=pair(g),ally=g.units[2]
 u.known.push('5022','fire','ice','5010','wind','5001')
 Object.assign(ally,{x:1,z:1})
 const group=g.plan('5022',{x:7,z:0})
 assert.deepEqual(group.p,{x:u.x,z:u.z});assert.equal(group.cost,2)
 assert.ok(group.targets.includes(ally));assert.ok(!group.targets.includes(v))
 const fire=g.plan('fire',{x:1,z:0})
 assert.deepEqual(fire.targets.map(t=>t.id),[v.id])
 assert.ok(g.plan('ice',{x:3,z:2}).changes.length)
 const rain=g.plan('5010',v,v)
 assert.equal(rain.impacts.length,3);assert.ok(!rain.targets.includes(ally))
 assert.deepEqual(g.plan('wind',{x:4,z:0}).targets.map(t=>t.id),[v.id])
 assert.deepEqual(g.plan('5001',ally,ally).changes,[])
 g.surface.set(cell(1,1),S.fire)
 assert.equal(g.plan('5001',ally,ally).changes[0].to,S.dry)
})

check('insight map previews exact prerequisites and completed branches stay independent',()=>{
 const g=start(60),a=g.units[6],sys=g.system
 const before=a.available
 assert.match(sys.insight(a,0,3).reason,/肃敛/)
 assert.equal(sys.invest(a,0,'护持'),false)
 assert.equal(a.available,before)
 assert.equal(sys.insight(a,0,1).reason,'')
 assert.ok(sys.invest(a,0,'固守'))
 assert.ok(sys.insight(a,0,1).done)
 assert.equal(sys.insight(a,0,2).reason,'')
 assert.equal(sys.insight(a,1,1).reason,'')
 assert.equal(sys.insight(a,2,1).reason,'')
 assert.ok(sys.reset(a));assert.equal(a.available,before)
 assert.ok(!sys.insight(a,0,1).done)
 assert.match(sys.insight(a,0,2).reason,/固守/)
})

check('Sky Sword only freezes a soaked hero when that hit empties resolve, independently of qi and spirit',()=>{
 for(const [wet,resolve,awake,reason] of [[false,18,false,'未湿身'],[true,60,false,'定力尚存'],[true,18,false,'冻结'],[true,18,true,'清醒']]){
  const g=start(55,1)
  const [caster]=pair(g,1),v=g.units[0]
  Object.assign(v,{x:2,z:0,resolve,awake,qi:0,mp:0})
  if(wet)g.surface.set(cell(v.x,v.z),S.water)
  const p=g.plan('skySword',v,v)
  assert.ok(!p.error,p.error)
  assert.match(p.contacts.find(r=>r.id===v.id).control,new RegExp(reason))
  assert.equal(v.resolve,resolve)
  assert.equal(p.cuts[v.id],awake?0:18)
  assert.equal(p.impacts.length,33)
  const before=v.hp
  assert.ok(!g.apply('skySword',v,v).error)
  assert.equal(v.hp,before-p.hits[v.id])
  assert.equal(g.kind(v),S.ice)
  assert.equal(has(v,'frozen'),reason==='冻结')
  assert.equal(has(v,'chill'),reason!=='冻结')
  assert.equal(v.resolve,resolve-p.cuts[v.id])
  assert.equal(caster.id,1)
 }
})
check('a soaked boss converts ice control to stagger and the preview names the exception',()=>{
 const g=start(55,1),[u,v]=pair(g)
 u.known.push('ice')
 v.resolve=1
 g.surface.set(cell(v.x,v.z),S.water)
 const plan=g.apply('ice',v,v)
 assert.ok(!plan.error,plan.error)
 assert.match(plan.contacts.find(c=>c.id===v.id).control,/首领抵抗冻结/)
 assert.equal(has(v,'frozen'),false)
 assert.equal(v.stagger,1)
 assert.equal(v.protected,true)
})
check('formal HUD previews resolve, never qi, with legacy armour preserved',async()=>{
 const {bars}=await import('../src/battle/hud.mjs')
 const g=start(),[u,v]=pair(g)
 for(const t of [u,v]){
  const preview=bars(t,true,{resolve:t.resolveMax/2})
  assert.match(preview,/class="resolve" style="--w:100%;--next:50%"/)
  assert.doesNotMatch(preview,/armor|ward|气|神/)
  assert.match(preview,/精 /)
 }
 assert.match(bars({...u,formal:false}),/class="armor"/)
})

check('fire releases ice control, melts the tile first and makes steam on the next hit',()=>{
 const g=start(),[u,v]=pair(g)
 u.known.push('ice','fire')
 v.resolve=1
 g.surface.set(cell(v.x,v.z),S.water)
 assert.ok(!g.apply('ice',v,v).error)
 assert.ok(v.protected&&has(v,'frozen'))
 assert.equal(g.kind(v),S.ice)
 assert.ok(!g.apply('fire',v,v).error)
 assert.equal(g.kind(v),S.water)
 assert.ok(!has(v,'frozen')&&!has(v,'burn')&&v.awake&&!v.protected)
 assert.equal(v.resolve,v.resolveMax)
 const i=cell(v.x,v.z)
 g.paint('fire',[i]);assert.equal(g.kind(v),S.steam)
 g.paint('wind',[i]);assert.equal(g.kind(v),S.dry)
})

check('40 resolve: Knee Break and Thunder can spend a saved AP to break and root on the second command',()=>{
 const g=start(),[u,v]=pair(g)
 u.known.push('5503','5017')
 u.ap=5
 const knee=g.apply('5503',v,v)
 assert.ok(!knee.error,knee.error)
 assert.equal(knee.cuts[v.id],24)
 assert.equal(v.resolve,16)
 assert.equal(u.ap,3)
 const thunder=g.apply('5017',v,v)
 assert.ok(!thunder.error,thunder.error)
 assert.equal(thunder.cuts[v.id],16)
 assert.equal(v.resolve,0)
 assert.ok(has(v,'root'))
 assert.equal(u.ap,0)
})
check('a quiet round restores ten resolve, never out of a broken window or beyond the cap',()=>{
 const g=start(),[u,v]=pair(g)
 g.round=3
 u.resolve=38;v.resolve=19;v.cutRound=2
 g.system.round(g)
 assert.equal(u.resolve,48)
 assert.equal(v.resolve,19)
 g.round=4;u.resolve=58;v.resolve=0
 g.system.round(g)
 assert.equal(u.resolve,60)
 assert.equal(v.resolve,0)
})
