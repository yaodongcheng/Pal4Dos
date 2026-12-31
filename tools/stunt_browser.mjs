import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import {stunts,clock} from '../src/atlas/stunts.mjs'
import {footage} from '../src/atlas/direction.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const out=fileURLToPath(new URL('../docs/.local/stunts/',import.meta.url))
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1000,height:570},offline:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e);console.log(e.stack?.slice(0,420))})
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,350))}})
const moments=[
 [.98,1.45,1.65],[2.9,3.4,5.6],[1.94,2.32,2.62],[3.5,5.63,6.9],[1.7,3.86,4.7],[6.62,7.58,8.2],
 [.54,1.1,1.48],[.55,1.08,1.51],[.46,1.16,2.02],[1.67,3.22,3.53],[2.9,3.48,4.95],[.62,2.4,4.14],
 [1.5,3.1,4.5],[.9,2.9,4.2],[1.8,3,4.9],[1.2,2.3,3.85],[1.3,2.6,4.21],[2.1,6.5,11.4],
 [1.7,2.5,2.84],[1.4,2.7,3.94],[1.8,3.65,4.3],[.7,2.7,4],[1.2,5.6,7.1],[2.1,5.27,5.38]
]
const seek=t=>p.locator('#time').evaluate(async (slider,t)=>{
 slider.value=t;slider.dispatchEvent(new Event('input'))
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
},t)
const shot=()=>p.locator('canvas').first().screenshot({type:'jpeg',quality:88})
const sheets=await browser.newPage({viewport:{width:990,height:1048},offline:true})
try{
 await p.goto(new URL('../dist/atlas/index.html',import.meta.url).href)
 const motion=await p.evaluate(async()=>{
  const {timeline}=await import('fx')
  const sample=result=>timeline({kind:'EffectObject',a:{EffectObject_Position_y:500,EffectObject_Rotate_y:180,EffectObject_Scale_x:.7},
   tasks:[{type:'PositionTask',start:1,end:3,a:{Task_Position_Result:result,Task_Position_y:-200}}]})
  const end=sample(1),speed=sample(0)
  return [end(3).pos[1],end(2).pos[1],speed(2).pos[1],speed(3).pos[1],end(0).scale[0],end(0).rot[1]]
 })
 assert.deepEqual(motion,[-200,150,300,100,.7,Math.PI])
 const list=process.argv.slice(2).filter(k=>!k.startsWith('--'))
 let html='',idx=0
 for(const [id,s] of stunts){
  if(list.length&&!list.includes(id))continue
  await p.evaluate(k=>location.hash='skills/'+k,id)
  await p.waitForFunction(k=>[k,'error'].includes(document.body.dataset.ready),'skills/'+id,{timeout:30000})
  assert.equal(await p.getAttribute('body','data-ready'),'skills/'+id)
  const title=await p.locator('h1').innerText()
  const camera=p.getByRole('button',{name:'录像机位',exact:true})
  const free=p.getByRole('button',{name:'自由镜头',exact:true})
  assert.equal(await camera.getAttribute('class'),'on')
  await free.click()
  assert.equal(await free.getAttribute('class'),'on')
  await camera.click()
  assert.equal(await camera.getAttribute('class'),'on')
  const release=p.getByRole('button',{name:'出手',exact:true})
  await release.click()
  await p.waitForFunction(t=>Math.abs(Number(document.querySelector('#time').value)-t)<.001,clock(id,s.release),{timeout:5000})
  if(process.argv.includes('--reference')){
   const [t,n]=footage(s.id).phases[1]
   if(id==='5504'){
    await p.getByRole('button',{name:'展翼 2.88s',exact:true}).click()
    assert.equal(n,614)
   }else await seek(t)
   await p.waitForFunction(n=>{
    const img=document.querySelector('.recording img')
    return img.complete&&img.naturalWidth===320&&!img.hidden&&img.nextSibling.textContent.endsWith('第 '+n+' 帧')
   },n,{timeout:10000})
   if(id==='5504'){
    await p.setViewportSize({width:1280,height:800})
    await p.locator('#info').evaluate(el=>el.scrollTop=0)
    await p.waitForFunction(()=>Number(document.querySelector('#time').value)===2.88)
    await p.screenshot({path:out+'wing-614.jpg',quality:94})
    await p.setViewportSize({width:1000,height:570})
   }
  }
  if(id==='5503'){
   await p.getByRole('button',{name:'飞行',exact:true}).click()
   await p.waitForFunction(()=>Number(document.querySelector('#time').value)===2.35,null,{timeout:5000})
  }
  if(id==='5506'&&process.argv.includes('--reference')){
   await p.setViewportSize({width:1310,height:810})
   await p.getByRole('button',{name:'收尾 12.33s',exact:true}).click()
   await p.waitForFunction(()=>document.querySelector('.recording small').textContent.endsWith('第 1457 帧'))
   await p.locator('#info').evaluate(el=>el.scrollTop=0)
   const canvas=p.locator('canvas').first()
   await canvas.click()
   assert.equal(await camera.getAttribute('class'),'on')
   await p.screenshot({path:out+'sun-1457.jpg',quality:94})
   await p.mouse.down();await p.mouse.move(702,404,{steps:4});await p.mouse.up()
   assert.equal(await free.getAttribute('class'),'on')
   await p.getByRole('button',{name:'全景',exact:true}).click()
   await p.screenshot({path:out+'sun-wide.jpg',quality:94})
   await camera.click()
   await p.setViewportSize({width:1000,height:570})
  }
  console.log(id,title)
  for(const t of moments[id-5501]){
   const pos=clock(id,t)
   await seek(pos)
   const frame=await shot()
   writeFileSync(out+id+'-'+t+'.jpg',frame)
   html+='<figure><img src="data:image/jpeg;base64,'+frame.toString('base64')+'"><figcaption>'+title+' '+pos.toFixed(2)+'s</figcaption></figure>'
   assert.equal(errors.length,0)
  }
  if(++idx%4===0||idx===(list.length||24)){
   await sheets.setContent('<style>body{margin:0;background:#123;color:white;display:grid;grid-template-columns:repeat(3,330px);align-content:start}figure{margin:0;border:1px solid #456;position:relative}img{width:100%;height:260px;object-fit:contain;display:block}figcaption{position:absolute;top:4px;left:8px;background:#123b;font:14px sans-serif}</style>'+html)
   await sheets.screenshot({path:out+'sheet-'+id+'.jpg',quality:92});html=''
  }
 }
 console.log('checks passed',idx)
}finally{await browser.close()}
