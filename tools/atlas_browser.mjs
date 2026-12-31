import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const dest=fileURLToPath(new URL('../docs/.local/atlas/',import.meta.url))
mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1420,height:870},offline:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e);console.log(e.stack?.slice(0,450))})
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());if(errors.length<3)console.log(m.text().slice(0,900))}})
p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
async function check(key,t,snap=true){
 await p.evaluate(k=>location.hash=k,key)
 await p.waitForFunction(k=>[k,'error'].includes(document.body.dataset.ready),key,{timeout:15000})
 assert.equal(await p.getAttribute('body','data-ready'),key)
 if(t!=null)await p.locator('#time').evaluate((s,t)=>{s.value=t;s.dispatchEvent(new Event('input'))},t)
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 if(snap)await p.screenshot({path:dest+key.replace('/','-')+'.jpg',quality:91})
 if(snap)console.log(key,await p.locator('h1').textContent())
 assert.equal(errors.length,0)
}
try{
 await p.goto(new URL('../dist/atlas/index.html',import.meta.url).href)
 await check('actors/101',.4)
 await p.locator('#info a[href="#skills/5501"]').click()
 await p.waitForFunction(()=>document.body.dataset.ready==='skills/5501')
 await p.getByText('隐藏特效',{exact:true}).click()
 await p.getByText('显示特效',{exact:true}).click()
 await check('skills/5501',1.63)
 await p.locator('#info a[href="#effects/H_TY01_2.eft"]').click()
 await p.waitForFunction(()=>document.body.dataset.ready==='effects/H_TY01_2.eft')
 await check('effects/H_TY01_2.eft',.15)
 await p.getByText('聚焦当前特效',{exact:true}).click()
 await p.getByText('查看脚本节点',{exact:true}).click()
 await p.locator('dialog[open] #modal pre').waitFor({timeout:5000})
 assert.ok((await p.locator('#modal').textContent()).includes('ShowobjTask'))
 await p.click('#close')
 await check('skills/5000',1.3)
 await check('worlds/w000')
 await check('worlds/w007')
 await check('worlds/l0')
 await p.click('#pins');await p.click('#light');await p.click('#side')
 await check('worlds/l11')
 assert.ok((await p.locator('#sub').innerText()).includes('候选父地图'))
 await check('worlds/w099')
 await p.locator('.npc').nth(1).click()
 await p.waitForTimeout(1000)
 await p.screenshot({path:dest+'npc.jpg',quality:92})
 await check('clips/101T01~T01',.88)
 await check('effects/DG-01.hef',.5)
 await check('effects/CA1.eft')
 await check('effects/H_213.eft',.2)
 await check('effects/H_215.eft')
 assert.ok(await p.isVisible('#empty'))
 if(process.argv.includes('--cameras')){
  const keys=await p.evaluate(()=>ATLAS.effects.filter(e=>e.group==='镜头').map(e=>e.id))
  assert.equal(keys.length,38)
  for(const key of keys)await check('effects/'+key,.4,false)
  console.log(keys.length,'camera scripts checked')
 }
 await check('skills/7000')
 await check('actors/493',.05)
 await p.setViewportSize({width:480,height:810})
 await check('actors/103',.5)
 await p.fill('#q','云天河')
 assert.ok(await p.locator('#list .row').count()>1)
 if(process.argv.includes('--all')){
  await p.setViewportSize({width:1024,height:660})
  for(const tab of ['actors','effects','worlds']){
   const ids=await p.evaluate(tab=>ATLAS[tab].map(x=>x.id),tab)
   for(const [i,id] of ids.entries()){
    await check(tab+'/'+id,tab==='worlds'?null:.2,false)
    if(i%40===0)console.log(tab,i+1,'/',ids.length)
   }
  }
 }
 console.log('offline checks passed')
}finally{await browser.close()}
