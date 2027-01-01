import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const out=fileURLToPath(new URL('../docs/.local/q01/',import.meta.url))
mkdirSync(out,{recursive:true})
const full=process.argv.includes('--full')
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,
 args:['--autoplay-policy=user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1280,height:800},offline:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message.slice(0,400))})
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log('CONSOLE',m.text().slice(0,300))}})
p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
const shot=async name=>{await p.screenshot({path:out+name+'.png'});console.log(name)}
const wait=(fn,arg,ms=60000)=>p.waitForFunction(fn,arg,{timeout:ms})
const click=q=>p.locator(q).first().click({timeout:40000})
const line=()=>p.evaluate(()=>document.querySelector('#sceneTalk').dataset.line)
const state=()=>p.evaluate(()=>({s:openingView.state,actors:openingView.actors,view:openingView.view,ready:openingView.ready,line:document.querySelector('#sceneTalk').dataset.line}))
const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))

async function enterFromM19(){
 await p.goto(new URL('../dist/Pal4Dos.html',import.meta.url).href,{timeout:120000})
 await wait(()=>window.battleView,null,120000)
 await p.click('#playStory',{timeout:90000})
 await p.waitForSelector('#BtnOpening',{timeout:60000})
 assert.equal(await p.locator('#BtnOpening').innerText(),'青鸾峰 · 新游戏开场')
 await shot('m19-title-with-opening-entry')
 await p.evaluate(()=>document.querySelector('#BtnOpening').click())
 await wait(()=>window.openingView,null,120000)
 console.log('entered opening through M19 title')
}
async function startToFirst(){
 await wait(()=>window.openingView?.started===false,null,30000)
 await wait(()=>!document.querySelector('#startNew').disabled,null,30000)
 await shot('title')
 await click('#startNew')
 await wait(()=>!document.querySelector('#missingMovie').hidden,null,20000)
 assert.equal(await p.locator('#movieName').innerText(),'1A.bik')
 await shot('missing-movie')
 await click('#movieContinue')
 await wait(()=>!document.querySelector('#missingMovie').hidden&&document.querySelector('#movieName').textContent==='Pal4A.bik',null,20000)
 await click('#movieContinue')
 await wait(()=>openingView.ready,null,60000)
}
try{
 await enterFromM19()
 await startToFirst()
 assert.equal(await line(),'40001')
 assert.equal(await p.locator('#speechName').innerText(),'小山猪')
 assert.ok((await p.locator('#speechText').innerText()).includes('哦咿～哦咿～'))
 let s=await state()
 assert.equal(s.s.scene,'N01');assert.equal(s.s.story,10100)
 assert.equal(s.actors['101'].clip,'J08');assert.equal(s.actors['101'].holding,true)
 assert.ok(Math.abs(s.actors['101'].time-2.4482760429382324)<1e-5)
 assert.equal(s.view.reel,'MC001')
 assert.deepEqual(await p.evaluate(()=>openingView.loaded),['N01'])
 await shot('first-line')
 assert.equal(await p.evaluate(()=>document.querySelector('#voice').dataset.track??null),null)
 await p.keyboard.press('c')
 await wait(()=>openingView.overhead===true,null,5000)
 await shot('first-line-overhead')
 await p.keyboard.press('c')
 await wait(()=>openingView.overhead===false,null,5000)

 // Automatic playback advances a silent line and starts the next real voice.
 await click('#playTalk')
 assert.equal(await p.locator('#playTalk').getAttribute('aria-pressed'),'true')
 await wait(()=>document.querySelector('#sceneTalk').dataset.line!=='40001',null,15000)
 await click('#playTalk')
 assert.equal(await p.locator('#playTalk').getAttribute('aria-pressed'),'false')
 let autoLine=await line();assert.ok(['40002','40003'].includes(autoLine))
 if(autoLine==='40002'){
  await wait(()=>document.querySelector('#voice').dataset.track==='40002',null,5000)
  assert.ok(await p.locator('#speechFace canvas').count()>0)
 }
 console.log('auto advanced to',autoLine)

 // Walk forward with the dialogue to the 20-second camera pan.
 const advanceTo=async target=>{
  const guard=Date.now()+90000
  while(await line()!==target){
   assert.ok(Date.now()<guard,'timeout advancing to '+target)
   const old=await line()
   await click('#forward')
   await wait(t=>document.querySelector('#sceneTalk').dataset.line!==t||openingView.state.finished,old,90000)
   await wait(()=>openingView.ready||openingView.state.finished,null,90000)
  }
  await settle()
 }
 await advanceTo('40004')
 s=await state()
 assert.equal(s.view.playing,true);assert.equal(s.view.duration,20)
 assert.equal(s.view.from,'N01/MC003/002');assert.equal(s.view.to,'N01/MC003/003')
 const t0=s.view.time
 await p.waitForFunction(t=>openingView.view.time>t+0.12,t0,{timeout:15000})
 s=await state();assert.equal(s.view.playing,true)
 await shot('line-40004')
 await click('#prior');await wait(()=>openingView.ready&&document.querySelector('#sceneTalk').dataset.line==='40003',null,10000)
 s=await state();assert.equal(s.view.playing,false);assert.equal(s.view.reel,'MC001');assert.equal(s.actors['101'].clip,'J08');assert.equal(s.actors['101'].holding,true)
 await click('#forward');await wait(()=>openingView.ready&&document.querySelector('#sceneTalk').dataset.line==='40004',null,30000)
 s=await state();assert.equal(s.view.playing,true);assert.equal(s.view.to,'N01/MC003/003')
 await advanceTo('40005')
 s=await state();assert.equal(s.view.playing,true)
 await p.locator('.lineBox').dispatchEvent('wheel',{deltaY:-120,bubbles:true,cancelable:true});await wait(()=>!document.querySelector('#transcript').hidden)
 assert.equal(await p.locator('#linesRead p').count(),5)
 assert.ok((await p.locator('#linesRead p').last().innerText()).includes('山猪叫太凶'))
 await shot('history')
 await click('#latest');await wait(()=>document.querySelector('#transcript').hidden)

 await p.setViewportSize({width:390,height:844});await settle();await shot('narrow')
 assert.ok(await p.locator('#sceneTalk').isVisible())
 await p.setViewportSize({width:1280,height:800});await settle()

 // Skipping from a mid-opening line still lands at the authored end state.
 await click('#omit');await wait(()=>openingView.state.finished,null,15000)
 s=await state();assert.equal(s.s.story,10201);assert.equal(s.s.scene,'Q01');assert.equal(s.s.unlocked,true)
 assert.deepEqual([s.actors['101'].x,s.actors['101'].z,s.actors['101'].yaw],[-579,-421,174])
 assert.deepEqual(s.actors['101'].clip,'C01')
 assert.equal(await p.evaluate(()=>document.querySelector('#fade').style.opacity),'0')
 assert.equal(await p.locator('#tutorial').evaluate(d=>d.open),true)
 await shot('tutorial')
 await click('#tutorialClose');await wait(()=>!document.querySelector('#exploreHud').hidden)
 await shot('explore')
 const before=await p.evaluate(()=>({x:openingView.actors['101'].x,z:openingView.actors['101'].z}))
 await p.keyboard.down('w');await p.waitForTimeout(650);await p.keyboard.up('w');await settle()
 const after=await p.evaluate(()=>({x:openingView.actors['101'].x,z:openingView.actors['101'].z,clip:openingView.actors['101'].clip}))
 const dir=await p.evaluate(()=>openingView.direction)
 assert.ok((after.x-before.x)*dir[0]+(after.z-before.z)*dir[2]>1,'W follows the camera')
 await p.keyboard.press('c');await wait(()=>openingView.overhead===true);await shot('explore-overhead');await p.keyboard.press('c')
 console.log('skip/camera history movement passed')

 if(full){
  // Reopen through the same page and advance every line with real frames.
  await p.reload({timeout:120000})
  await wait(()=>window.openingView,null,120000)
  await startToFirst()
  await p.evaluate(()=>{
   window.minPlayerY=Infinity
   function sample(){
    const v=openingView
    if(v.state.scene==='Q01'&&v.actors['101'].visible)window.minPlayerY=Math.min(minPlayerY,v.actors['101'].y)
    if(!v.state.finished)requestAnimationFrame(sample)
   }
   sample()
  })
  const seen=[]
  for(let i=0;i<25;i++){
   const id=await line();seen.push(id)
   assert.equal(id,String(40001+i))
   if(i===3){
    await wait(()=>!openingView.view.playing,null,60000)
   }
   if(i===4)assert.equal(await p.evaluate(()=>openingView.view.playing),false,'a finished pan never restarts')
   if(i===20)assert.ok(await p.evaluate(()=>minPlayerY>=52),'outdoor run stays above ground')
   if([0,3,13,20,24].includes(i))await shot('play-'+id)
   await click('#forward')
   if(i<24){
    await wait(n=>openingView.ready&&document.querySelector('#sceneTalk').dataset.line===n,String(40002+i),120000)
   }else await wait(()=>openingView.state.finished,null,30000)
  }
  assert.deepEqual(seen,Array.from({length:25},(_,i)=>String(40001+i)))
  await wait(()=>openingView.ready===false,null,2000).catch(()=>{})
  s=await state();assert.equal(s.s.story,10201);assert.equal(s.s.finished,true)
  assert.deepEqual([s.actors['101'].x,s.actors['101'].z,s.actors['101'].yaw],[-579,-421,174])
  assert.equal(await p.locator('#tutorial').evaluate(d=>d.open),true)
  await shot('full-finished')
  console.log('all 25 lines reached story 10201 and control')
 }
 assert.deepEqual(errors,[])
 console.log('Q01 opening browser passed'+(full?' (full 25 lines)':''))
}catch(e){
 console.log(await p.evaluate(()=>({status:document.querySelector('#status')?.textContent,state:window.openingView?.state,ready:openingView?.ready,line:document.querySelector('#sceneTalk')?.dataset.line,view:openingView?.view,actors:openingView?.actors})).catch(()=>null))
 await shot('failed');throw e
}finally{await browser.close()}
