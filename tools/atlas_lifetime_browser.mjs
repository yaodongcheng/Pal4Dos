import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const out=new URL('../docs/.local/stunts/lifetime/',import.meta.url)
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1280,height:780},offline:true})
await page.goto(new URL('../dist/atlas/index.html#skills/5502',import.meta.url).href)
await page.waitForFunction(()=>document.body.dataset.ready==='skills/5502')
const button=name=>page.getByRole('button',{name,exact:true})
await button('消散 4.18s').click()
await button('全景').click()
await button('录像机位').click()
await button('衰减 3.45s').click()
await page.waitForFunction(()=>document.querySelector('#time').value==='3.45')
await page.screenshot({path:fileURLToPath(new URL('atlas.png',out))})
const frames=await page.evaluate(async()=>{
 const T=await import('three'),{plan,all}=await import('library'),{cast,referenceView}=await import('stage'),{character}=await import('assets'),{effectLayer}=await import('fx')
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,4/3,.1,3000)
 const renderer=new T.WebGLRenderer({antialias:true})
 renderer.setSize(480,360)
 const key=new T.DirectionalLight(0xfff1df,1.75);key.position.set(3,5,4)
 const rim=new T.DirectionalLight(0xb1e3ff,1.5);rim.position.set(-3,4,-5)
 scene.background=new T.Color(0x173232)
 scene.add(key,rim,new T.HemisphereLight(0xf2faff,0xe1d5ca,1.8))
 const {c,layers,stunt}=plan(all.get('skills/5502'))
 const actor=await character(scene,c)
 const stage=await cast(scene,stunt,actor,c,layers)
 const fx=await Promise.all(layers.map(l=>effectLayer(scene,l,actor,stage)))
 const target=new T.Vector3(),controls={target,update:()=>cam.lookAt(target)}
 const shots=[]
 if(layers[0].e.name!=='H_TY02.1')throw Error('Expected the bow layer first')
 const gl=renderer.getContext()
 const capture=()=>{
  renderer.render(scene,cam)
  const pixels=new Uint8Array(480*360*4)
  gl.readPixels(0,0,480,360,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  return pixels
 }
 for(const t of [1.68,1.74,2.42,2.6,3.13,3.19,3.22,3.25,3.28,3.35,3.45,3.55,3.8,4,4.18,4.4,5.1,5.6,3.45]){
  stage.tick(t)
  for(const f of fx)f.tick(t)
  referenceView(cam,controls,t)
  const pixels=capture()
  const url=renderer.domElement.toDataURL('image/jpeg',.96)
  fx[0].anchor.visible=false
  const noBow=capture()
  let sum=0,bright=0
  for(let y=0;y<360;y++)for(let x=0;x<480;x++){
   const i=4*((359-y)*480+x)
   for(let ch=i;ch<i+3;ch++)sum+=Math.abs(pixels[ch]-noBow[ch])
   if(x>=148&&x<258&&y>=32&&y<152&&pixels[i]>238&&pixels[i+1]>202&&pixels[i+2]>90)bright++
  }
  shots.push({t,sum,bright,url})
 }
 return shots
})
const stats=frames.map(({url,...s})=>{
 writeFileSync(new URL(s.t.toFixed(2)+'.jpg',out),Buffer.from(url.split(',')[1],'base64'))
 return s
})
console.table(stats)
writeFileSync(new URL('samples.json',out),JSON.stringify(stats,null,2))
const at=t=>stats.find(f=>f.t===t)
assert.equal(at(1.68).sum,0)
assert.ok(at(1.74).sum>0)
assert.ok(at(3.25).bright>at(3.19).bright)
assert.ok(at(3.35).bright>at(3.45).bright&&at(3.35).bright<at(3.25).bright*.5)
assert.ok(at(3.45).bright<at(3.25).bright*.12)
assert.ok(at(3.8).sum>0&&at(3.8).sum<at(3.25).sum*.08)
assert.equal(at(4.18).sum,0)
assert.equal(at(4.4).sum,0)
assert.ok(at(5.6).bright>0&&at(5.6).sum===0)
assert.deepEqual(at(3.45),stats.at(-1))
}finally{await browser.close()}
