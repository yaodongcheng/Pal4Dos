import {chromium} from '../.local/browser-test/node_modules/playwright-core/index.mjs'
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
const out=fileURLToPath(new URL('../.local/ui/review/',import.meta.url))
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',timeout:150000,args:['--disable-gpu-compositing','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1920,height:1080},offline:true})
 p.setDefaultTimeout(150000)
 const errors=[]
 p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)})
 const key=k=>p.keyboard.press(k), click=s=>p.locator(s).first().click(), act=k=>click('[data-do="'+k+'"]')
 const snap=async (id,stay=false)=>{
  if(!stay)await p.mouse.move(955,780)
  await p.waitForTimeout(200)
  await p.screenshot({path:out+'battle-'+id+'.jpg',quality:95})
  console.log(id)
 }
 await p.goto(new URL('../../dist/Pal4Dos.html?battle',import.meta.url).href,{timeout:240000})
 await p.waitForFunction(()=>window.battleView)
 await key('i')
 await act('tab/0');await snap('stats')
 await act('tab/1');await snap('talents')
 await act('tab/0');await act('team');await snap('private')
 await act('min');await snap('roll')
 await key('Escape')
 await key('g');await act('recipes');await snap('recipes')
 await act('inscribe');await snap('inscribe')
 await key('Escape')
 await key('l');await act('read/d');await snap('diary')
 await key('Escape')
 // Settings and history are captured via Esc in check-frontend.mjs.
 await act('page');await snap('quick');await act('page')
 const skill=p.locator('#skills [data-key="5502"]')
 await skill.hover();await p.waitForTimeout(500);await snap('hint',true)
 await click('#skills [data-key="5502"]')
 const target=await p.evaluate(()=>battleView.project(battleView.spot(battleView.game.units[1],1)))
 await p.mouse.move(target.x,target.y)
 await p.waitForSelector('#target:not([hidden])')
 await p.waitForFunction(()=>String(battleView.state.selected)==='5502'&&document.querySelector('#tip').textContent==='')
 await p.waitForTimeout(650)
 await snap('aim',true)
 await key('Escape')
 await p.mouse.move(835,640);await snap('walk',true)
 if(errors.length)throw Error(errors.join(' | '))
}finally{await browser.close()}
