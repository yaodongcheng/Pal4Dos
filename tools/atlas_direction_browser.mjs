import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const magic=process.argv.includes('--magic')
const out=new URL('../docs/.local/'+(magic?'magic':'stunts')+'/direction/',import.meta.url)
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(new URL('../dist/atlas/index.html',import.meta.url).href)
 await page.waitForFunction(()=>document.body.dataset.ready==='actors/101')
 const ids=process.argv.slice(2).filter(x=>x!=='--magic').map(Number)
 for(const id of ids.length?ids:Array.from({length:magic?30:24},(_,i)=>(magic?5000:5501)+i)){
 const frames=await page.evaluate(async id=>{
 const {footage}=await import('direction'),{clock}=await import('stunts')
 const T=await import('three'),{plan,all}=await import('library'),{cast,referenceView}=await import('stage'),{character}=await import('assets'),{effectLayer}=await import('fx')
 const width=id<5500?384:320
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,width/240,.1,3000)
 const renderer=new T.WebGLRenderer({antialias:true})
 renderer.setSize(width,240)
 const key=new T.DirectionalLight(0xfff1df,1.75);key.position.set(3,5,4)
 const rim=new T.DirectionalLight(0xb1e3ff,1.5);rim.position.set(-3,4,-5)
 scene.background=new T.Color(0x173232)
 scene.add(key,rim,new T.HemisphereLight(0xf2faff,0xe1d5ca,1.8))
 const {c,layers,stunt}=plan(all.get('skills/'+id))
 const actor=await character(scene,c)
 const stage=await cast(scene,stunt,actor,c,layers)
 const fx=await Promise.all(layers.map(l=>effectLayer(scene,l,actor,stage)))
 const target=new T.Vector3(),controls={target,update:()=>cam.lookAt(target)}
 const shots=[]
 const gl=renderer.getContext()
 const capture=()=>{
  renderer.render(scene,cam)
  const pixels=new Uint8Array(width*240*4)
  gl.readPixels(0,0,width,240,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  return pixels
 }

 const record=stunt.magic?stunt:footage(id)
 for(const [sec,n] of [...record.phases,...record.anchors.filter(a=>!record.phases.includes(a))]){
  const t=clock(id,sec,true)
  stage.tick(t,true)
  for(const f of fx)f.tick(t)
  referenceView(cam,controls,sec,stunt)
  const pixels=capture()
  const url=renderer.domElement.toDataURL('image/jpeg',.94)
  for(const f of fx)f.anchor.visible=false
  const base=capture()
  let sum=0,lit=0
  for(let i=0;i<pixels.length;i+=4){
   const d=Math.abs(pixels[i]-base[i])+Math.abs(pixels[i+1]-base[i+1])+Math.abs(pixels[i+2]-base[i+2])
   sum+=d
   if(d>120)lit++
  }
  shots.push({sec,n,sum,lit,url})
 }
 const {dispose}=await import('assets')
 dispose(scene);renderer.dispose();renderer.forceContextLoss()
 return shots
 },id)
 const stats=frames.map(({url,...row},i)=>{
  writeFileSync(new URL(id+'-'+i+'.jpg',out),Buffer.from(url.split(',')[1],'base64'))
  return row
 })
 console.log(id,stats.slice(0,4).map(a=>Math.round(a.sum/1000)).join(' '))
 writeFileSync(new URL(id+'.json',out),JSON.stringify(stats))
 assert.equal(errors.length,0)
 }
}finally{await browser.close()}
