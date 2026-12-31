import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {stunts,arrows,placement,hitTimes,travel,clock,releaseAt,releaseLight} from '../src/atlas/stunts.mjs'
import * as T from 'three'
import {angles,binding,frameAt,layerTime,emissionPoint,particleAge,straightStrip,rotationPhase} from '../src/atlas/pal4-frame.mjs'
test('paired wing rotation takes 1.5s per leg and supports pauses and reverse seeks',()=>{
 assert.deepEqual([0,.75,1.5,2.25,3,3.75,.75].map(t=>rotationPhase(t,1.5,{})),[0,.5,1,.5,0,.5,.5])
 assert.deepEqual([1,2,3,3.5,4,4.5,5.5].map(t=>rotationPhase(t,1,{Time_Interval:2,Time_Interval2:1})),[1,1,1,.5,0,0,.5])
 assert.equal(frameNumber(footage(5504),2.88),614)
})
test('PAL4 straight strips use top-left UVs, optional axis swap and bottom pivot',()=>{
 for(const Center of [undefined,1,0])for(const Strip_FlipUV of [0,1]){
  const geo=straightStrip({Strip_Wdith:80,Strip_Height:50,Center,Strip_FlipUV})
  const {uv,position}=geo.attributes
  for(let i=0;i<position.count;i++){
   const top=Center===0?50:25
   const u=(position.getX(i)+40)/80,v=(top-position.getY(i))/50
   assert.ok([0,1].includes(v))
   assert.deepEqual([uv.getX(i),uv.getY(i)],Strip_FlipUV?[v,u]:[u,v])
  }
  geo.dispose()
 }
})
import {soundEvents,soundTrack} from '../src/atlas/sound.mjs'
import {footage,frameNumber,shotAt,layerLight} from '../src/atlas/direction.mjs'
import {moonFlight} from '../src/atlas/stunts.mjs'
import {spells,spellShot,formation} from '../src/atlas/magic.mjs'
test('逐月式 separates the outgoing and incoming shots, preserving the hit clock',()=>{
 const track=footage(5504)
 for(const [i,[,launch,hit]] of arrows[5504].entries()){
  assert.ok(moonFlight(launch+.05,launch,hit).outgoing)
  assert.equal(moonFlight(launch+.32,launch,hit),null)
  assert.equal(moonFlight(hit-.31,launch,hit),null)
  assert.equal(moonFlight(hit-.29,launch,hit).outgoing,false)
  assert.ok(Math.abs(moonFlight(hit-.01,launch,hit).age-.29)<1e-6)
  assert.equal(moonFlight(hit,launch,hit),null)
  assert.equal(frameNumber(track,clock(5504,hit)),770+6*i)
 }
})
test('24 film tracks are monotone, seekable and bounded by actual footage',()=>{
 let prior=-1
 for(const {id} of stunts.values()){
  const record=footage(id)
  assert.ok(prior<record.lo&&record.hi<5478)
  prior=record.hi
  assert.equal(record.phases.length,4)
  assert.equal(frameNumber(record,0),record.lo)
  for(const [t,n] of record.phases)assert.equal(frameNumber(record,t),n)
  for(const [i,[t,n]] of record.anchors.entries()){
   if(i)assert.ok(t>record.anchors[i-1][0]&&n>record.anchors[i-1][1])
   assert.equal(frameNumber(record,t),n)
  }
  assert.equal(frameNumber(record,record.anchors.at(-1)[0]+.1),null)
  for(let i=0;i<510;i++){
   const t=i/30
   if(id!==5502){
    const pose=shotAt(id,t)
    assert.ok(pose.every(Number.isFinite)&&pose[2]>0)
   }
   for(const target of [true,false]){
    const gain=layerLight(id,'test',target,t)
    assert.ok(gain>=0&&Number.isFinite(gain))
   }
  }
 }
 assert.equal(frameNumber(footage(5509),1.64),null)
 assert.equal(layerLight(5520,'H_TM03.2',false,4.4),1)
 assert.equal(layerLight(5520,'H_TM03.1',false,4.4),0)
 assert.equal(layerLight(5517,'H_TL05',true,6),0)
})
test('EFT audio uses child play times, parent stops, slow motion and independent tails',()=>{
 const effect={kind:'EffectObject',tasks:[{type:'PlayEffectTask',start:1},{type:'StopEffectTask',start:2}],children:[
  {kind:'Sound3DObject',a:{Sound3D_SoundFile:'WE010.wav'},children:[],tasks:[
   {type:'PlaySound3DTask',start:.5,a:{Task_PlaySound3D_Loop:1}},
   {type:'PlaySound3DTask',start:1.1,a:{Task_PlaySound3D_Loop:0}}]}
 ]}
 const events=soundEvents([effect],{start:3,e:{duration:6},stop:4.9},5504)
 assert.deepEqual(events,[{file:'WE010.wav',at:clock(5504,4.5),end:clock(5504,4.9),loop:true}])
 const hit={file:'WE011.wav',at:6.8,loop:false}
 const track=soundTrack([events,events,[hit,hit]],7,{'WE011.wav':2})
 assert.equal(track.length,2)
 assert.equal(track[1].end,8.8)
})
test('expired particles wait for a new batch, drain on retirement and scrub backward',()=>{
 assert.equal(particleAge(.1,.2,.4),-1)
 assert.equal(particleAge(.75,0,.6,Infinity,2),-1)
 assert.equal(particleAge(2,0,.6,Infinity,2),0)
 assert.equal(particleAge(.75,0,.5,.6),.25)
 assert.equal(particleAge(1,0,.5,.6),-1)
 assert.equal(particleAge(1,0,.5,1),-1)
 assert.equal(particleAge(.25,0,.5,.6),.25)
})
test('all nine arrows retire independently, with short cores and longer spark tails',()=>{
 for(const [id,shots] of Object.entries(arrows))for(const [start,launch] of shots){
  assert.equal(releaseAt(id,start+1e-6),launch)
  for(const kind of ['BillBordObject','StripObject','RtkPrtStdAtomicObject','DynamicStripObject']){
   let last=1
   for(let frame=0;frame<=30;frame++){
    const gain=releaseLight(kind,frame/30,50)
    assert.ok(gain<=last&&gain>=0)
    last=gain
   }
   assert.equal(last,0)
  }
 }
 assert.ok(releaseLight('BillBordObject',.2)<.2)
 assert.equal(releaseLight('RtkPrtStdAtomicObject',.35,5),0)
 assert.ok(releaseLight('RtkPrtStdAtomicObject',.6,50)>0)
 assert.equal(releaseLight('StripObject',-.1),1)
})
const out=new URL('../dist/atlas/',import.meta.url)
const built=existsSync(new URL('catalog.js',out))
const suite=(name,fn)=>test(name,{skip:!built},fn)
if(built){
 const js=readFileSync(new URL('catalog.js',out),'utf8')
 globalThis.window={ATLAS:JSON.parse(js.slice('window.ATLAS='.length,-1))}
}
const lib=built?await import('../src/atlas/library.mjs'):null
test('EFT box height, cylinder radii and sphere diameter use the PAL4 field layout',()=>{
 assert.deepEqual(emissionPoint('长方体',[2,4,6],1,1,1),[1,3,2])
 assert.deepEqual(emissionPoint('圆柱体',[10,30,60],0,.5,1),[0,30,10])
 assert.ok(Math.abs(Math.hypot(...emissionPoint('圆球体',[150,10,60],.4,.3,.125))-37.5)<1e-6)
})
test('EFT applies fixed X, Y, Z in that order, with the same basis at nested times',()=>{
 const rot=[.52,-.93,.67],v=new T.Vector3(2,3,7)
 const expected=v.clone().applyAxisAngle(new T.Vector3(1,0,0),rot[0])
  .applyAxisAngle(new T.Vector3(0,1,0),rot[1]).applyAxisAngle(new T.Vector3(0,0,1),rot[2])
 assert.ok(v.clone().applyEuler(angles(rot)).distanceTo(expected)<1e-6)
 const root=new T.Group(),outer=new T.Group(),inner=new T.Group()
 root.add(outer);outer.add(inner)
 outer.userData={zero:.5,sample:t=>({pos:[t,0,0],scale:[1,1,1],rot,age:t-.5})}
 inner.userData={zero:.25,sample:t=>({pos:[t,3,7],scale:[1,1,1],rot:[0,0,0],age:t-.25})}
 const time=layerTime(inner,1.75)
 assert.equal(time,2.5)
 assert.ok(new T.Vector3().setFromMatrixPosition(frameAt(inner,time)).distanceTo(expected.add(new T.Vector3(time,0,0)))<1e-6)
})
test('named attachments inherit the full parent pose with X correction exactly once',()=>{
 const root=new T.Group(),rig=new T.Group(),body=new T.Group(),hook=new T.Group(),anchor=new T.Group(),fx=new T.Group()
 root.add(rig,anchor);rig.add(body);body.add(hook);anchor.add(fx)
 rig.rotation.y=1.1;rig.scale.set(2,3,4);body.position.set(2,-3,4)
 hook.name='hook_RHWeapon';hook.rotation.set(.2,.3,-.6);hook.position.y=5
 anchor.rotation.z=.5;anchor.position.x=10
 const actor={rig,body}
 for(const name of ['hook_rhweapon','hook_ef_pos','hook_area','unknown']){
  const attachment=binding(actor,name)
  attachment.apply(fx);attachment.apply(fx)
  const ref=attachment.bone?hook.localToWorld(new T.Vector3(0,0,1)):rig.localToWorld(new T.Vector3(0,1,0))
  assert.ok(fx.localToWorld(new T.Vector3(0,1,0)).distanceTo(ref)<1e-6)
  assert.equal(attachment.found,name!=='unknown')
 }
})
test('slow motion preserves source events across forward and reverse seeks',()=>{
 for(const id of [5501,5504,5506,5512]){
  for(const t of [0,.28,.31,4.08,4.14,4.18,4.2,4.5,5.4,7.57,7.63,7.67,12]){
   assert.ok(Math.abs(clock(id,clock(id,t),true)-t)<1e-7)
  }
 }
 assert.ok(Math.abs(clock(5506,7.67)-10.07)<1e-7)
 assert.ok(Math.abs(clock(5504,5.4)-7)<1e-7)
})
test('恸天贯日式 frame 1457 looks past two teammates towards five disciples',()=>{
 const s=stunts.get('5506'),layout=placement(s)
 const {companions,targets,opponents,receivers}=layout
 assert.deepEqual(companions.map(a=>a.id),['103','106'])
 assert.equal(targets.length,5)
 assert.equal(opponents.length,5)
 assert.deepEqual(receivers,[layout.center])
 const track=footage(s.id),[sec,n]=track.phases[3]
 assert.equal(n,1457)
 assert.equal(frameNumber(track,sec),1457)
 const [yaw,pitch,span,y,z,x]=shotAt(s.id,sec)
 const camera=new T.PerspectiveCamera(36,4/3,.1,3000),aim=new T.Vector3(x,y,z)
 camera.position.setFromSphericalCoords(span/(2*Math.tan(Math.PI/10)),(90-pitch)*Math.PI/180,yaw*Math.PI/180).add(aim)
 camera.lookAt(aim);camera.updateMatrixWorld()
 const project=([x,,z],height)=>new T.Vector3(x,height,z).project(camera)
 const [han,liu]=companions.map(a=>project(a.pos,77))
 assert.ok(project([0,0,-26],77).x < -1)
 for(const [p,refX] of [[han,126/830],[liu,345/830]]){
  assert.ok(Math.abs((1+p.x)/2-refX)<.05)
  assert.ok(Math.abs((1-p.y)/2-.61)<.06)
 }
 for(const pos of targets){
  const p=project(pos,72)
  assert.ok(Math.abs(p.x)<1&&p.y>han.y&&p.z>liu.z)
 }
})
test('ally buffs, area strikes, separate enemy emitters and rushes have distinct placements',()=>{
 const layout=id=>placement(stunts.get(String(id)))
 assert.equal(layout(5513).receivers.length,3)
 assert.equal(layout(5516).receivers.length,1)
 assert.equal(layout(5511).receivers.length,6)
 assert.equal(layout(5523).targets.length,3)
 assert.equal(layout(5523).receivers.length,1)
 const dash=stunts.get('5512')
 assert.ok(travel(dash,2)<travel(dash,0))
 assert.equal(Math.abs(travel(dash,7.17)),0)
})
suite('30 spells use Z07, a single target script, independent receivers and synchronized frames',()=>{
 assert.equal(spells.size,30)
 const tracks=[]
 let prior=-1
 for(const spell of [...spells.values()].sort((a,b)=>a.lo-b.lo)){
  const o=lib.all.get('skills/'+spell.id)
  const {stunt:s,c,layers,duration}=lib.plan(o)
  assert.equal(c.id,s.caster+'~Z07')
  assert.equal(lib.plan(c).stunt,undefined)
  assert.equal(layers.length,1)
  const [layer]=layers
  assert.equal(layer.e.name,o.r.TARGET_EF)
  assert.equal(layer.start,c.marks.find(m=>m.tag==='ATK').t)
  assert.ok(hitTimes(s,c,layers).every(t=>t<=duration))
  const layout=formation(s)
  assert.ok([...layout.team,...layout.foes].every(a=>lib.all.has('actors/'+a.id)))
  assert.ok(layout.receivers.length>0)
  if(o.r.TARGET_BIND==='hook_area')assert.deepEqual(layout.receivers,[layout.center])
  if(s.receiver==='team')assert.equal(layout.receivers.length,3)
  assert.ok(s.lo>prior&&s.hi<=5052)
  prior=s.hi
  for(const [i,[t,n]] of s.anchors.entries()){
   if(i)assert.ok(n>s.anchors[i-1][1]&&t>s.anchors[i-1][0])
   assert.equal(frameNumber(s,t),n)
   assert.ok(spellShot(s,t).every(Number.isFinite))
  }
  assert.equal(layerLight(s.id,layer.e.name,true,s.phases.at(-1)[0],s.light),0)
  const text=readFileSync(new URL(layer.e.asset,out),'utf8')
  const events=soundEvents(JSON.parse(text.slice(text.indexOf(',')+1,-2)),layer,s.id)
  const cues=soundTrack([events],duration,window.ATLAS.soundLengths)
  assert.ok(cues.length&&cues.every(q=>q.at>=s.release&&q.at<duration&&window.ATLAS.soundLengths[q.file]>0))
  tracks.push(...cues)
 }
 assert.equal(tracks.length,85)
 assert.equal(new Set(tracks.map(c=>c.file)).size,45)
})
suite('24 signature actions resolve from all three entry points with reachable hit times',()=>{
 assert.equal(stunts.size,24)
 for(const [id,s] of stunts){
  const {c,layers,stunt,duration}=lib.plan(lib.all.get('skills/'+id))
  assert.equal(stunt,s)
  assert.equal(lib.plan(c).stunt,s)
  const actor=lib.all.get('actors/'+c.asset)
  assert.equal(lib.plan(actor,actor.clips.indexOf(c)).stunt,s)
  const hits=hitTimes(stunt,c,layers)
  assert.ok(hits.length&&hits.every(t=>t>=0&&clock(id,t)<duration),id)
  for(const [i,[charge,launch,impact]] of (arrows[id]||[]).entries()){
   assert.ok(charge<launch&&launch<impact&&impact<=hits[i]+1e-5,id)
  }
 }
})
suite('left-hand stop, simultaneous blades and delayed attack tracks are retained',()=>{
 const plan=id=>lib.plan(lib.all.get('skills/'+id))
 const times=id=>{const {stunt,c,layers}=plan(id);return hitTimes(stunt,c,layers).map(t=>+t.toFixed(2))}
 const hand=plan(5508).layers.filter(l=>l.bind==='hook_ef_lhand')
 assert.equal(hand.length,1)
 assert.equal(+hand[0].stop.toFixed(2),1.38)
 assert.deepEqual(plan(5512).layers.filter(l=>l.e.name==='H_TH06.1').map(l=>l.bind).sort(),['hook_LHWeapon','hook_RHWeapon'])
 assert.equal(times(5512).length,8)
 assert.deepEqual(times(5502),[5.5,6.5,6.8,7,7.2])
 assert.deepEqual(times(5504),[6.7,6.9,7.1,7.3,7.5])
 assert.deepEqual(times(5511),[4.98])
 assert.deepEqual(times(5524),[5.3,5.4,5.8])
})
suite('all catalog IDs round trip, relationships resolve and event times are finite',()=>{
 const {db,key,all,plan}=lib
 for(const rows of Object.values(db))for(const item of rows){
  assert.equal(all.get(key(item)),item)
  assert.ok(Number.isFinite(plan(item).duration))
  for(const other of item.related)assert.ok(other.related.includes(item))
 }
 assert.equal(db.actors.length,302)
 assert.equal(db.clips.length,1614)
 assert.equal(db.effects.length,599)
 assert.equal(db.skills.length,1061)
 assert.equal(db.worlds.length,254+328)
 assert.equal(db.worlds.filter(o=>o.group==='分区'&&!o.world).length,2)
})
suite('each actor GLB contains all declared animation tracks',()=>{
 for(const actor of lib.db.actors){
  assert.ok(!actor.error)
  const body=readFileSync(new URL('actors/'+actor.id+'.js',out),'utf8')
  const glb=Buffer.from(JSON.parse(body.slice(body.indexOf(',')+1,-2)),'base64')
  assert.equal(glb.readUInt32LE(8),glb.byteLength)
  const doc=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
  assert.deepEqual(doc.animations.map(a=>a.name).sort(),actor.clips.map(c=>c.name).sort())
  for(const a of doc.animations)assert.ok(a.channels.length&&a.samplers.length)
 }
})
suite('all signature skills have local audio with separate bow and impact events',()=>{
 const lengths=window.ATLAS.soundLengths
 const cues=id=>{
  const {layers,duration,stunt}=lib.plan(lib.all.get('skills/'+id))
  return soundTrack(layers.map(l=>{
   const text=readFileSync(new URL(l.e.asset,out),'utf8')
   const items=JSON.parse(text.slice(text.indexOf(',')+1,-2))
   return soundEvents(items,l,stunt.id)
  }),duration,lengths)
 }
 const tracks=[...stunts.keys()].map(cues)
 assert.equal(tracks.length,24)
 assert.ok(tracks.every(list=>list.length))
 assert.equal(tracks.flat().length,174)
 for(const {file,at,end} of tracks.flat()){
  assert.ok(lengths[file]>0&&existsSync(new URL('sounds/'+file+'.js',out)))
  assert.ok(at<end&&file!=='WE217.wav')
 }
 const bow=cues(5502)
 assert.equal(bow.length,26)
 assert.equal(bow.filter(c=>c.file==='WE187.wav').length,10)
 assert.ok(bow.some(c=>c.file==='WE177.wav'&&Math.abs(c.at-3.2)<.001))
})
suite('scripts and world payloads exist locally',()=>{
 const files=new Set()
 for(const e of lib.db.effects){
  for(const f of [e.asset,e.asset.replace('/e','/raw'),...e.models,...e.textures])files.add(f)
 }
 for(const w of lib.db.worlds){
  if(w.asset)files.add(w.asset)
  else for(const end of ['.js','-tex.js'])files.add('worlds/'+w.id+end)
 }
 for(const f of files)assert.ok(existsSync(new URL(f,out)),f)
})
suite('飞羽箭 uses the T01 variant, launch trigger and separate impact',()=>{
 const p=lib.plan(lib.all.get('skills/5501'))
 assert.equal(p.c.asset,'101T01')
 assert.deepEqual(p.layers.map(l=>[l.e.name,l.start,l.target]),[['H_TY01.1',0,false],['H_TY01_2',1.5,true]])
 assert.equal(lib.plan(lib.all.get('skills/5000')).layers.length,1)
 assert.equal(lib.plan(lib.all.get('skills/5500')).duration,0)
})
if(built){
 const {db,plan,cameraOnly,visual}=lib
 console.log('Camera diagrams',db.effects.filter(cameraOnly).length,'Parameter only',db.effects.filter(e=>!visual(e)).map(e=>e.id))
 for(const key of ['Magic','Stunt','Skill']){
  const rows=db.skills.filter(s=>s.kind===key)
  console.log(key,rows.length,'timelines',rows.filter(s=>plan(s).duration).length,'ANM',rows.filter(s=>plan(s).c).length,'scripted',rows.filter(s=>plan(s).layers.length).length)
 }
 console.log('Animated clips with resolved effects',db.clips.filter(c=>plan(c).layers.length).length)
}
