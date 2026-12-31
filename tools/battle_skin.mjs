import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const dest=fileURLToPath(new URL('../docs/.local/battle/',import.meta.url))
mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,
 args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1360,height:820},offline:true})
const errors=[],requests=[]
page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack?.slice(0,500))})
page.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.error(msg.text().slice(0,750))}})
page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
const snap=async name=>page.screenshot({path:dest+name+'.jpg',quality:93})
const ready=async()=>{
 await page.waitForFunction(()=>window.battleView||document.querySelector('#status')?.innerText.includes('失败'),null,{timeout:50000})
 assert.ok(await page.evaluate(()=>!!window.battleView))
}
try{
 await page.goto(new URL('../dist/Pal4Dos.html?battle',import.meta.url).href,{timeout:50000})
 await ready()
 for(const [width,height] of [[1105,898],[390,844],[1536,864]]){
  await page.setViewportSize({width,height})
  await page.mouse.move(width*.48,height*.44)
  await page.keyboard.down('Alt')
  await page.waitForFunction(()=>document.querySelectorAll('.tag:not([hidden])').length===battleView.game.living.length && document.querySelector('#ap .spent'))
  const readout=await page.evaluate(()=>{
   const rect=el=>el.getBoundingClientRect()
   const tags=[...document.querySelectorAll('.tag:not([hidden])')].map(rect)
   const buttons=[...document.querySelectorAll('#tools button,#skills button')]
   const cost=Number(document.querySelector('#tip b').innerText.match(/(\d+) AP/)[1])
   return {
    notes:tags.every(t=>t.left>=0&&t.right<=innerWidth&&t.top>=0&&t.bottom<innerHeight),
    slots:buttons.every(el=>rect(el).bottom<=innerHeight+.5&&rect(el).width>0&&(innerWidth<=840||rect(el).right<=innerWidth+1)),
    ap:cost===document.querySelectorAll('#ap .spent').length,
    independent:!['pack','talk','sack','folio','codex','bench','chartFrame','split'].some(k=>localBattle[k+'.png'])
   }
  })
  assert.deepEqual(readout,{notes:true,slots:true,ap:true,independent:true},'HUD at '+width+'px '+JSON.stringify(readout))
  await snap('silk-'+width)
  await page.keyboard.up('Alt')
  await page.mouse.move(2,1)
  await page.waitForFunction(()=>!document.querySelector('#ap .spent'))
 }
 assert.deepEqual(errors,[])
 assert.deepEqual(requests,[])
 console.log('HUD, AP preview and offline artwork passed')
}finally{await browser.close()}
