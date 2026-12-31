import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const out=new URL('../docs/.local/stunts/sound/',import.meta.url)
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1260,height:730}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.addInitScript(()=>{
  const starts=window.starts=[]
  const original=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(when,offset){
   starts.push({when,offset,rate:this.playbackRate.value,loop:this.loop})
   return original.apply(this,arguments)
  }
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(dest){
   if(dest===this.context.destination&&!window.meter){
    window.meter=this.context.createAnalyser()
    connect.call(this,window.meter)
    window.peak=()=>{
     const data=new Float32Array(window.meter.fftSize)
     window.meter.getFloatTimeDomainData(data)
     return Math.max(...data.map(Math.abs))
    }
   }
   return connect.apply(this,arguments)
  }
 })
 const ready=k=>p.waitForFunction(k=>document.body.dataset.ready===k,k)
 await p.goto(new URL('../dist/atlas/index.html#skills/5502',import.meta.url).href)
 await ready('skills/5502')
 const sound=p.locator('#sound')
 assert.equal(await sound.getAttribute('aria-pressed'),'false')
 await sound.click()
 await p.waitForFunction(()=>window.starts.length>=26&&window.peak()>.001)
 const starts=await p.evaluate(()=>window.starts.slice(0,26))
 assert.ok(Math.abs(starts[4].when-starts[0].when-2.9)<.001)
 await p.locator('#pause').click()
 await p.waitForFunction(()=>window.peak()===0)
 const seek=t=>p.locator('#time').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))},t)
 await seek(3.25)
 await p.locator('#speed').selectOption('.5')
 await p.locator('#pause').click()
 await p.waitForFunction(()=>window.starts.length>26&&window.peak()>.001)
 assert.ok(await p.evaluate(()=>window.starts.slice(26).some(s=>s.rate===.5&&Math.abs(s.offset-.05)<.001)))
 await seek(5.45)
 await p.waitForFunction(()=>window.peak()===0)
 await p.locator('#pause').click()
 await p.waitForFunction(()=>window.peak()>.001)
 await sound.click()
 await p.waitForFunction(()=>window.peak()===0)
 await p.locator('#pause').click()
 await p.locator('#info details summary').click()
 await p.screenshot({path:fileURLToPath(new URL('atlas.png',out))})
 await p.setViewportSize({width:360,height:740})
 assert.ok(await p.locator('#transport').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
 await p.screenshot({path:fileURLToPath(new URL('mobile.png',out))})
 await p.setViewportSize({width:1120,height:720})
 await p.evaluate(()=>location.hash='effects/H_083.eft')
 await ready('effects/H_083.eft')
 await sound.click()
 await p.waitForFunction(()=>window.starts.some(s=>s.loop)&&window.peak()>.001)
 await p.evaluate(()=>location.hash='actors/101')
 await ready('actors/101')
 await p.waitForFunction(()=>window.peak()===0)
 const decoded=await p.evaluate(async()=>{
  const {bytes,load}=await import('assets')
  const ctx=new OfflineAudioContext(1,128,44100)
  const names=Object.keys(window.ATLAS.soundLengths)
  const bad=[],silent=[]
  for(const file of names){
   const b=await ctx.decodeAudioData(bytes(await load('sounds/'+file+'.js')).buffer)
   if(Math.abs(b.duration-window.ATLAS.soundLengths[file])>.001)bad.push(file)
   if(!b.getChannelData(0).some(s=>s!==0))silent.push(file)
  }
  return {total:names.length,bad,silent}
 })
 console.log(decoded)
 // The supplied WE217 in H_113 has 87,277 zero-valued PCM samples.
 assert.deepEqual(decoded,{total:188,bad:[],silent:['WE217.wav']})
 assert.deepEqual(errors,[])
 console.log('Audio output, timing, pause, seek, rate, loop, mute, switch and mobile checks passed')
}finally{await browser.close()}
