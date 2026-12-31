// Run after building both local frame banks. No server or network required.
import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const out=new URL('../docs/.local/magic/',import.meta.url)
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1150,height:715}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await p.addInitScript(()=>{
  window.packs=[]
  const append=Element.prototype.append
  Element.prototype.append=function(...nodes){
   for(const el of nodes)if(el.tagName==='SCRIPT'&&el.src.includes('/reference/'))packs.push(el.src)
   return append.apply(this,nodes)
  }
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(dest){
   if(dest===this.context.destination&&!window.meter){
    window.meter=this.context.createAnalyser()
    connect.call(this,window.meter)
   }
   return connect.apply(this,arguments)
  }
 })
 const ready=id=>p.waitForFunction(id=>document.body.dataset.ready==='skills/'+id,id)
 const seek=sec=>p.locator('#time').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))},sec)
 const still=(n,width)=>p.waitForFunction(([n,w])=>{
  const img=document.querySelector('.recording img')
  return img?.complete&&!img.hidden&&img.naturalWidth===w&&img.nextSibling.textContent.endsWith('第 '+n+' 帧')
 },[n,width],{timeout:8000})
 const camera=p.getByRole('button',{name:'录像机位',exact:true})
 const free=p.getByRole('button',{name:'自由镜头',exact:true})
 await p.goto(new URL('../dist/atlas/index.html#skills/5504',import.meta.url).href)
 await ready(5504)
 await seek(8);await still(761,320)
 await p.evaluate(()=>{
  window.flashes=[]
  const slot=document.querySelector('.recording')
  const observer=new MutationObserver(()=>{
   if(slot.querySelector('img')?.hidden||slot.textContent.includes('读取'))flashes.push(slot.textContent)
  })
  observer.observe(slot,{subtree:true,childList:true,attributes:true})
 })
 await seek(8.55)
 await p.locator('#pause').click()
 await p.waitForFunction(()=>Number(document.querySelector('#time').value)>8.86)
 await p.locator('#pause').click()
 for(const [t,n] of [[8.7,782],[8,761],[8.7,782],[6.8,725],[8.3,770],[9.1,794]]){
  await seek(t);await still(n,320)
 }
 const {packs,flashes}=await p.evaluate(()=>({packs:window.packs,flashes:window.flashes}))
 assert.deepEqual(flashes,[])
 assert.equal(new Set(packs).size,packs.length)
 console.log('逐月式 · cross-pack seeks',packs.length,'unique reads, no hidden frames')
 const ids=process.argv.slice(2).map(Number)
 for(const id of ids.length?ids:Array.from({length:30},(_,i)=>5000+i)){
  await p.evaluate(id=>location.hash='skills/'+id,id)
  await ready(id)
  const [first,peak,fade,end]=await p.evaluate(async id=>(await import('library')).all.get('skills/'+id).spell.phases,id)
  assert.equal(await camera.getAttribute('class'),'on')
  assert.ok(await p.locator('#sound').isVisible())
  await seek(fade[0]);await still(fade[1],384)
  await free.click()
  assert.equal(await free.getAttribute('class'),'on')
  await camera.click()
  assert.equal(await camera.getAttribute('class'),'on')
  await seek(first[0]);await still(first[1],384)
  await seek(peak[0]);await still(peak[1],384)
  if([5004,5017,5029].includes(id)){
   await p.screenshot({path:fileURLToPath(new URL(id+'.jpg',out)),quality:90})
   await p.locator('#sound').click()
   await seek(first[0])
   await p.locator('#pause').click()
   await p.waitForFunction(()=>{
    const buf=new Float32Array(meter.fftSize)
    meter.getFloatTimeDomainData(buf)
    return buf.some(v=>Math.abs(v)>.001)
   },null,{timeout:8000})
   await p.locator('#sound').click()
  }
  await seek(end[0]);await still(end[1],384)
  if(id===5004){
   await seek(end[0]+.35)
   await p.waitForFunction(()=>document.querySelector('.recording small').textContent.includes('音效尾声'))
   assert.ok(await p.locator('.recording img').isVisible())
   await seek(end[0]);await still(end[1],384)
  }
  if(id===5029){
   await p.setViewportSize({width:360,height:740})
   assert.ok(await p.locator('#transport').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  }
  assert.deepEqual(errors,[])
  console.log(id,'ok')
 }
}finally{await browser.close()}
