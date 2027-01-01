import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {aura,swordResponse} from '../src/battle/aura.mjs'
import {labels} from '../src/battle/affinities.mjs'

function fixture(){
 const scene=new T.Scene(),group=new T.Group(),material=new T.MeshStandardMaterial()
 scene.add(group)
 function rig(){
  const root=new T.Group(),chest=new T.Bone(),mesh=new T.Mesh(new T.BoxGeometry(),material)
  root.add(chest,mesh);group.add(root)
  chest.position.y=1.2
  return {root,chest,mesh,bones:[chest],ankles:[],byName:new Map([['hook_ef_chest',chest]])}
 }
 const actor={unit:{id:0,hp:100,elements:{states:[]}},height:2,group,rig:rig()}
 return {scene,actor,material,rig}
}
test('each equipped effect follows the current PAL rig, has bounded particles and returns the source material',()=>{
 const {actor:a,scene,material,rig}=fixture()
 for(const id of Object.keys(labels)){
  a.unit.elements.states=[{id}]
  for(let i=0;i<80;i++)aura(a,.05,i*.05)
  const previous=a.rig
  assert.notEqual(previous.mesh.material,material)
  assert.equal(a.aura.pool.dropped,0)
  assert.ok(a.aura.pool.count>0)
  assert.equal(scene.children.length,2)
  a.rig=rig();aura(a,.05,5)
  assert.equal(previous.mesh.material,material)
  assert.equal(scene.children.length,2)
  a.unit.elements.states=[];aura(a,.05,6)
  assert.equal(a.rig.mesh.material,material);assert.equal(scene.children.length,1)
 }
})
test('fire follows moving anchors while smoke lingers, death removes both',()=>{
 const {actor:a,material,scene}=fixture()
 a.unit.elements.states=[{id:'burn'}]
 aura(a,.12,.12)
 a.group.position.x=6
 aura(a,.02,.14)
 const buffer=a.aura.pool.instances()
 const x=Array.from(buffer).filter((_,i)=>i%8===0)
 assert.ok(x.some(v=>v>5.5)&&x.some(v=>v<.5))
 a.unit.hp=0;aura(a,.1,.24)
 assert.equal(a.aura,null);assert.equal(a.rig.mesh.material,material)
 assert.equal(scene.children.length,1)
})
test('Triggered shields and revival leave a moving pulse, then dispose it',()=>{
 const {actor:a,scene}=fixture()
 for(const e of [{reborn:true},{guard:'absorb'},{guard:'spellGuard'},{guard:'wall'}]){
  swordResponse([a],[{id:0,...e}])
  aura(a,.1,2)
  const mesh=a.boonPulses[0].mesh
  assert.equal(mesh.parent,scene)
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
  a.group.position.x+=2
  aura(a,.1,2.1)
  assert.equal(mesh.position.x,a.group.position.x)
  aura(a,.6,2.7)
  assert.equal(mesh.parent,null)
  assert.equal(a.boonPulses.length,0)
 }
})
test('Positive statuses can share a PAL rig with elemental effects and retire independently',()=>{
 const {actor:a,material,scene}=fixture()
 for(const key of ['rage','might','haste','flame','fortify','coldSword','rebirth','reflect','hide','wall','spellGuard','absorb','inspire','sleep','expose','sunder','seal','forbid','bind','mad','confuse','weaken','slow','jinx','fortune','dull','focus']){
  a.unit.status={[key]:2}
  aura(a,.12,1)
  assert.ok(a.aura.pool.count>0)
  if(key==='hide')assert.equal(a.rig.mesh.material.opacity,.43)
  else assert.equal(a.rig.mesh.material,material)
  a.unit.elements.states=[{id:'wet'}]
  aura(a,.12,2)
  assert.equal(a.aura.key,'wet,'+key)
  a.unit.elements.states=[];a.unit.status={}
  aura(a,.12,3)
  assert.equal(a.rig.mesh.material,material)
  assert.equal(scene.children.length,1)
 }
})
