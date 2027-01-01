// Sample the actual offline arena with the same camera and spell clocks on each run.
import {launchArenaBrowser} from './enemy_arena_launch.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir=new URL('../docs/.local/arena/'+(process.argv[2]||'review')+'/',import.meta.url)
mkdirSync(dir,{recursive:true})
const browser=await launchArenaBrowser()
try{
 const p=await browser.newPage({viewport:{width:800,height:480},offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,580))}})
 await p.addInitScript(()=>{
  const raf=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=fn=>fn.name==='render'?(window.drawArena=fn,0):window.sampleClock?(window.nextStep=fn,0):raf(fn)
 })
 await p.goto(new URL('../dist/EnemyArena.html',import.meta.url).href,{timeout:90000})
 await p.waitForFunction(()=>window.arena&&window.drawArena)
 await p.evaluate(()=>{document.querySelector('#wide').click();document.querySelector('#sound').click()})
 for(const [key,id,times] of [
  ['frostBlade',2598,[1.5,4.7,5.63,5.96,6.41]],
  ['xihe',2599,[1.5,4.7,5.63,5.96,6.41]],
  ['snow',2598,[3.5,5.85,6.3,7.8,8.25]],
  ['burn',2599,[3.5,5.85,6.3,7.8,8.25]],
  ['skySword',2598,[4,8.6,9.9,10.45,11.6]],
  ['solarFlame',2599,[4,8.6,9.9,10.45,11.6]],
  ['restore',2599,[3.5,6.0,7.4]]
 ]){
  if(process.argv.length>3&&!process.argv.slice(3).includes(key))continue
  await p.evaluate(id=>document.querySelector('[data-id="'+id+'"]').click(),id)
  await p.waitForFunction(id=>arena.current?.caster.monsterId===id,id)
  await p.evaluate(key=>document.querySelector('[data-key="'+key+'"]').click(),key)
  await p.waitForFunction(key=>arena.current?.key===key,key)
  const photos=await p.evaluate(async times=>{
   const frames=[]
   window.sampleClock=true
   document.querySelector('#go').click()
   let stamp=performance.now()
   const until=stamp+18000
   while(!window.nextStep){
    if(performance.now()>until)throw Error('cast did not start')
    await new Promise(r=>setTimeout(r,5))
   }
   for(const t of times){
    while(arena.state.playing&&arena.state.cast?.elapsed<t-.0001){
     if(!window.nextStep)throw Error('missing animation tick')
     const next=window.nextStep
     window.nextStep=null
     stamp+=Math.min(100,(t-arena.state.cast.elapsed)*1000)
     next(stamp)
     await Promise.resolve()
    }
    drawArena(10000+t*1000)
    frames.push([t,document.querySelector('#stage canvas').toDataURL('image/jpeg',.94).split(',')[1]])
   }
   window.sampleClock=false
   // Finish the cast before selection of the following skill.
   for(let j=0;j<200&&window.nextStep;j++){
    const next=window.nextStep
    window.nextStep=null;window.sampleClock=true
    next(stamp+=100);await Promise.resolve()
   }
   window.sampleClock=false
   if(arena.state.commits!==1)throw Error('invalid commit count')
   return frames
  },times)
  for(const [t,bytes] of photos)writeFileSync(new URL(key+'-'+t+'.jpg',dir),Buffer.from(bytes,'base64'))
  console.log(key,photos.length)
  assert.ok(photos.length)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
