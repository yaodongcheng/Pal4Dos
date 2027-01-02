import {launchArenaBrowser} from './enemy_arena_launch.mjs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const browser=await launchArenaBrowser()
const before=process.argv.includes('--before')
const thermal=process.argv.includes('--elements')
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1360,height:800},offline:true})
 p.on('console',m=>{if(m.type()==='error'&&/Shader Error|VALIDATE_STATUS|GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,300))})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,160))})
 const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:160000})
 const shot=name=>p.screenshot({path:fileURLToPath(new URL('../docs/.local/p7-'+(before?'before-':'')+name+'.jpg',import.meta.url)),quality:94})
 const click=s=>p.locator(s).first().click({timeout:50000})
 const pos=(id,h=.9)=>p.evaluate(([id,h])=>battleView.project(battleView.spot(battleView.game.units[id],h)),[id,h])
 const hover=async(pt)=>{await p.mouse.move(pt.x,pt.y);await p.waitForTimeout(470)}
 for(const stage of thermal||process.argv.includes('--summit')?[1]:[-1,1]){
  await p.goto(new URL('../dist/Pal4Dos.html',import.meta.url).href,{timeout:150000})
  await wait(()=>window.battleView)
  await click('#playStory')
  await p.evaluate(i=>{document.querySelector('#BtnLoadGame').click();document.querySelectorAll('#chapters button')[i].click()},stage===1?2:1)
  await click('#omit')
  await wait(n=>battleView.game.stage===n&&!battleView.state.busy&&!battleView.state.entering&&!battleView.game.explore&&document.querySelector('#sceneTalk').hidden,stage)
  if(thermal){
   // Isolated surface probe, not a cast or a campaign save.
   for(const [name,key,expected] of [['freeze','ice',4],['melt','fire',1],['steam','fire',7],['wind','wind',0]]){
    const sample=await p.evaluate(async key=>{
     const g=battleView.game
     const {point}=await import(window.localBattle['battle.mjs'])
     const cells=Array.from(g.base.keys()).filter(i=>g.base[i]&&Math.hypot(point(i).x+.5,point(i).z-.65)<=2.55)
     g.paint(key,cells)
     for(let i=0;i<10;i++)await new Promise(requestAnimationFrame)
     return [cells.length,[...new Set(cells.map(i=>g.surface.kind[i]))]]
    },key)
    console.log(name,sample)
    assert.ok(sample[0]>10)
    assert.deepEqual(sample[1],[expected])
    await shot(name)
   }
   continue
  }
  const setup=await p.evaluate(()=>{
   const g=battleView.game
   return {stage:g.stage,actor:g.actor.id,ap:g.actor.ap,units:g.living.map(v=>{
    let r=g.plan('hit',v,v,true)
    return [v.id,v.name,v.x,v.z,r.error,r.cost,r.moveCost]
   })}
  })
  console.log('stage',JSON.stringify(setup))
  const target=stage===1?1:7
  await hover(await pos(target))
  await shot('target'+stage)
  const intent=await p.evaluate(id=>{
   const g=battleView.game,u=g.actor,v=g.units[id],plan=g.plan('hit',v,v,true)
   return {cost:plan.cost,walk:plan.moveCost,ap:u.ap,id:u.id,hp:v.hp,cut:v.resolve,text:document.querySelector('#fieldNote').textContent,
    mark:document.querySelectorAll('#intentRoute .head').length,keys:[...document.querySelectorAll('#skills [data-key]')].map(n=>n.dataset.key)}
  },target)
  console.log('intent',JSON.stringify(intent))
  if(!before){
   assert.equal(intent.mark,1);assert.match(intent.text,/移动 2 AP.*普攻 2 AP/)
   assert.equal(intent.cost,4)
   const bars=await p.evaluate(()=>{
    const {actor}=battleView.game,ap=document.querySelector('#ap')
    return [document.querySelectorAll('#meter .resolve,#target .resolve').length,
     document.querySelectorAll('#meter .armor,#meter .ward,#target .armor,#target .ward').length,
     ap.dataset.qi==='气 '+actor.qi,ap.dataset.spirit==='神 '+actor.mp,
     document.querySelector('#meter .resolve').textContent.includes(actor.resolve+'/'+actor.resolveMax)]
   })
   assert.deepEqual(bars,[2,0,true,true,true])
  }
  const overlap=await p.evaluate(id=>{
   const box=document.getElementById('fieldNote').getBoundingClientRect(),tag=document.querySelectorAll('#marks .tag')[id].getBoundingClientRect()
   return Math.min(tag.right,box.right)>Math.max(tag.left,box.left)&&Math.min(tag.bottom,box.bottom)>Math.max(tag.top,box.top)
  },target)
  if(!before)assert.equal(overlap,false)
  await p.keyboard.down('Alt');await p.waitForTimeout(330);await shot('all'+stage);await p.keyboard.up('Alt')
  if(!before){
   const key=intent.keys.find(k=>['5509','5511','5508','fire','ice'].includes(k))
   if(key){
    await click('#skills [data-key="'+key+'"]')
    await hover(await pos(target))
    await shot('aim'+stage)
    await p.keyboard.press('Escape')
    await wait(()=>battleView.state.selected==='move')
    assert.equal(await p.evaluate(()=>battleView.game.actor.ap),intent.ap)
   }
   if(stage===1&&key){
    await click('#skills [data-key="'+key+'"]')
    await hover(await pos(target))
   }
   const preview=await p.evaluate(([id,key])=>{
    const g=battleView.game,t=g.units[id],r=g.plan(key,t,t,true)
    return {ap:r.cost,damage:r.hits[id],cut:r.cuts[id]}
   },[target,stage===1&&key?key:'hit'])
   const pt=await pos(target)
   await hover(pt)
   await p.mouse.click(pt.x,pt.y)
   await wait(([id,hp])=>battleView.game.units[id].hp<hp,[target,intent.hp])
   const result=await p.evaluate(([id,target])=>{
    const g=battleView.game
    return [g.units[id].ap,g.units[target].hp,g.units[target].resolve]
   },[intent.id,target])
   console.log('hit',result)
   assert.equal(result[0],intent.ap-preview.ap)
   assert.equal(result[1],intent.hp-preview.damage)
   assert.equal(result[2],intent.cut-preview.cut)
   await shot('hit'+stage)
   if(result[0]>0){
    await wait(()=>!battleView.state.busy)
    await click('#end')
   }
   const warning=await wait(()=>{
    const {state,game}=battleView
    if(!game.actor.enemy||!state.threatened.length)return false
    const marked=s=>[...document.querySelectorAll(s+' .threatened')].map(n=>+n.dataset.id).sort()
    return {hp:game.units.map(v=>v.hp),caster:game.actor.name,title:document.querySelector('#turn').textContent,
     targets:state.threatened.sort(),party:marked('#party'),order:marked('#order')}
   })
   const seen=await warning.jsonValue()
   console.log('incoming',JSON.stringify(seen))
   assert.deepEqual(seen.party,seen.targets)
   assert.deepEqual(seen.order,seen.targets)
   assert.ok(seen.title&&seen.title!=='敌方行动')
   if(stage===1)assert.equal(seen.title,'剑啸九天')
   if(stage===1)await p.evaluate(()=>{
    const sample=window.rainSample={points:{},error:0,frames:0,peak:0,ms:[]}
    function observe(){
     const cast=battleView.casting
     if(!cast||cast.id!==5833)return
     if(cast.blades.length){
      const now=performance.now()
      if(sample.frames)sample.ms.push(Math.round(now-sample.last))
      sample.last=now
      sample.frames++
      sample.peak=Math.max(sample.peak,cast.blades.length)
      for(const {name,x,y,z} of cast.blades){
       const error=Math.min(...cast.impacts.map(q=>Math.hypot(q.x-x,q.z-z)))
       sample.error=Math.max(sample.error,error)
       const prev=sample.points[name]
       sample.points[name]={x,z,min:Math.min(y,prev?.min??Infinity),max:Math.max(y,prev?.max??-Infinity)}
      }
     }
     requestAnimationFrame(observe)
    }
    observe()
   })
   await shot('warn'+stage)
   await wait(()=>!battleView.state.threatened.length&&!document.querySelector('.threatened'))
   if(stage===1){
    await shot('impact'+stage)
    await wait(()=>Object.keys(window.rainSample.points).length===33||!battleView.casting)
    await shot('volley'+stage)
   }
   await wait(()=>!battleView.game.actor.enemy&&!battleView.state.busy)
   const hurt=await p.evaluate(before=>battleView.game.units.filter(v=>!v.enemy&&v.hp<before[v.id]).map(v=>v.id).sort(),seen.hp)
   console.log('hurt',hurt)
   assert.deepEqual(hurt,seen.targets)
   if(stage===1){
    const rain=await p.evaluate(()=>window.rainSample)
    console.log('rain timing',rain.frames,rain.peak,rain.ms.sort((a,b)=>a-b)[Math.floor(rain.ms.length/2)])
    console.log('sword rain',JSON.stringify(rain))
    const nodes=Object.values(rain.points)
    assert.equal(nodes.length,33)
    assert.ok(rain.peak>=17)
    assert.equal(new Set(nodes.map(v=>[v.x.toFixed(2),v.z.toFixed(2)].join())).size,33)
    assert.ok(rain.error<.01)
    for(const axis of ['x','z']){
     const coords=nodes.map(v=>v[axis])
     assert.ok(Math.max(...coords)-Math.min(...coords)>3.5)
    }
    assert.ok(nodes.some(v=>v.max-v.min>1))
   }
   await shot('after'+stage)
  }
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
