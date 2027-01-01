// Sample the real M01 cast library independently from player progression.
// The normal learn / cancel / hit path is covered by test:cave-casting.
import assert from 'node:assert/strict'
import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'

const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
 headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
 await page.goto(new URL('../dist/QingLuanFeng.html',import.meta.url).href,{timeout:120000})
 await page.waitForFunction(()=>window.openingView,null,{timeout:120000})
 const rows=await page.evaluate(async()=>{
  const load=name=>import(window.localBattle[name])
  const {Actor,library}=await load('actors.mjs'),{createCasting}=await load('casting.mjs')
  const {skills}=await load('battle.mjs'),{Scene,Vector3}=await load('three/build/three.module.js')
  const data=await (await fetch(window.localBattle['opening-data.json'])).json()
  const models=['101','103']
  // Discard unrelated story actors to avoid loading the whole campaign twice.
  const events=Object.fromEntries(models.map(m=>[m,data.events[m]]))
  const weapons={WTA:data.weapons.WTA,WL01:data.weapons.WL01}
  const subset=URL.createObjectURL(new Blob([JSON.stringify({events,weapons,portraits:{}})],{type:'application/json'}))
  window.localBattle['cast-fixture.json']=subset
  const lib=await library(()=>{},'cast-fixture.json')
  delete window.localBattle['cast-fixture.json']
  URL.revokeObjectURL(subset)
  const stage=new Scene(),run=await createCasting(stage,(p,h)=>new Vector3(p.x,h,p.z))
  const rows=[]
  for(const [id,model] of models.entries()){
   const unit={id,model,hp:100,x:-3,z:0,yaw:0,floor:()=>0,equipment:id?{LH:'WL01',RH:'WL01'}:{LH:'WTA'}}
   const a=new Actor(lib,unit,new Scene())
   for(const s of Object.values(skills).filter(s=>s.id>=5000&&s.id<=5029)){
    const goal=s.type==='heal'?unit:{x:3,z:1}
    run.aim(a,s)
    while(!run.state?.ready){
     if(!run.state)throw Error('aim '+model+'/'+s.id)
     await new Promise(r=>setTimeout(r,0))
    }
    run.point(goal);run.tick(10)
    if(a.clip.name!=='Z07'||run.state.hits||run.state.layers.length)throw Error('hold '+model+'/'+s.id)
    let payments=0,hits=0,visible=false
    await run.fire(a,s,goal,[goal],async(seconds,step)=>{
     for(let i=0;i<=48;i++){
      step(i/48,seconds/48)
      if(run.state.layers.length)visible=true
      if(!a.group.position.toArray().every(Number.isFinite))throw Error('pose '+model+'/'+s.id)
     }
    },1.6,()=>hits++,()=>payments++)
    run.tick(60)
    if(stage.children.length||run.state||a.clip.name!=='Z01')throw Error('cleanup '+model+'/'+s.id)
    rows.push({model,id:s.id,payments,hits,visible})
   }
  }
  return rows
 })
 assert.equal(rows.length,60)
 assert.deepEqual(rows.filter(r=>r.payments!==1||!r.hits||!r.visible),[])
 assert.deepEqual(errors,[])
 console.log('M01 sampled',rows.length,'actor/spell combinations with release, hit and cleanup')
}finally{await browser.close()}
