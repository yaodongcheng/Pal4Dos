// Sample the real offline tracks without waiting through 233 animations.
// An offscreen scene validates bindings and clocks, not visual fidelity.
import {launchArenaBrowser} from './enemy_arena_launch.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await launchArenaBrowser()
const p=await browser.newPage({viewport:{width:960,height:660},offline:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,260));if(m.text().startsWith('audit '))console.log(m.text())})
try{
 console.log('opening file')
 await p.goto(new URL('../dist/EnemyArena.html',import.meta.url).href,{timeout:90000})
 await p.waitForFunction(()=>window.arena,null,{timeout:40000})
 const result=await p.evaluate(async()=>{
  const {entries,scenario}=await import('battle/scenario.mjs')
  const {createCasting}=await import('battle/casting.mjs')
  const T=await import('three')
  const scene=new T.Scene(),caster=await createCasting(scene,(p,h=0)=>new T.Vector3(p.x,.56+h,p.z))
  caster.setSound(false)
  const {bytes}=await import('battle/assets.mjs')
  const plans=await (await fetch(window.localBattle['skill-plans.json'])).json()
  const files=new Set(Object.values(plans).flatMap(plan=>plan.cues.map(c=>c.file)))
  const audio=new OfflineAudioContext(1,1,44100)
  const rows=[],failures=[]
  for(const file of files){
   try{
    const wave=await audio.decodeAudioData(bytes(await window.battleAssets('sounds/'+file+'.js')).buffer)
    if(!(wave.duration>0))throw Error('empty audio')
   }catch(e){failures.push([file,e.message])}
  }
  let basics=0
  for(const m of entries){
   try{
    const before=arena.current
    document.querySelector('[data-id="'+m.id+'"]').click()
    const start=performance.now()
    while(!arena.current||arena.current===before){
     await new Promise(r=>setTimeout(r,16))
     if(performance.now()-start>12000||!document.getElementById('notice').hidden&&!document.getElementById('notice').innerText.startsWith('正在'))throw Error(document.getElementById('notice').innerText)
    }
    const actor=arena.actors[1]
    if(actor.unit.monsterId!==m.id)throw Error('owner')
    actor.main.asset.bake('Z03')
    basics++
    for(const key of m.keys){
     const {game,caster:u,target:v,plan,s}=scenario(m.id,key)
     const a=new actor.constructor(actor.lib,u,scene)
     let hits=0,commits=0
     try{
      caster.aim(a,s)
      caster.point(v)
      const until=performance.now()+12000
      while(caster.state&&!caster.state.ready&&performance.now()<until)await new Promise(r=>setTimeout(r,8))
      if(!caster.state?.ready||!caster.state.aiming)throw Error('charge')
      caster.tick(.15)
      if(caster.state.hits||commits)throw Error('early hit')
      await caster.fire(a,s,plan.p,plan.targets,async(seconds,step)=>{
       const points=new Set(),steps=s.blades?180:12
       for(let j=0;j<=steps;j++){
        step(j/steps,seconds/steps)
        if(s.blades)for(const {x,z} of caster.state.blades){
         if(!plan.impacts.some(q=>Math.hypot(x-q.x,z-q.z)<.01))throw Error('sword outside planned impact')
         points.add([x.toFixed(2),z.toFixed(2)].join())
        }
       }
       if(s.blades&&points.size!==s.blades)throw Error('incomplete rain '+points.size)
      },1,()=>hits++,()=>{
       const applied=game.apply(key,v,v)
       if(applied.error)throw Error(applied.error)
       commits++
      },plan)
      if(!hits||commits!==1||caster.state||a.clip.name!=='Z01')throw Error('recovery')
      rows.push([m.id,s.source,hits])
     }catch(e){failures.push([m.id,key,e.message])}
     finally{caster.clear();a.group.removeFromParent()}
    }
    if(basics%20===0)console.log('audit '+basics+' / '+rows.length)
   }catch(e){failures.push([m.id,e.message])}
  }
  return {basics,rows,failures,soundFiles:files.size}
 })
 const out=new URL('../docs/.local/arena/',import.meta.url)
 mkdirSync(out,{recursive:true})
 writeFileSync(new URL('tracks.json',out),JSON.stringify({...result,errors},null,2))
 console.log(result.basics,result.rows.length,result.soundFiles,result.failures,errors.slice(0,4))
 assert.ok(result.soundFiles>0)
 assert.equal(result.basics,126)
 assert.equal(result.rows.length,233)
 assert.deepEqual(result.failures,[])
 assert.deepEqual(errors,[])
}catch(e){console.log('failed',e.message.slice(0,450));throw e}finally{await browser.close()}
