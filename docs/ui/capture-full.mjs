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
 p.on('pageerror',e=>errors.push(e.message))
 const key=k=>p.keyboard.press(k), click=s=>p.locator(s).first().click(), act=k=>click('[data-do="'+k+'"]')
 const snap=async (id,stay=false)=>{
  if(!stay)await p.mouse.move(955,780)
  await p.waitForTimeout(200)
  await p.screenshot({path:out+'battle-'+id+'.jpg',quality:95})
  console.log(id)
 }
 await p.goto(new URL('../../dist/Pal4Dos.html',import.meta.url).href,{timeout:240000})
 await p.waitForFunction(()=>window.battleView&&Array.from(document.querySelectorAll('#menuBoard img')).every(i=>i.naturalWidth>0))
 await snap('title')
 await click('#BtnLoadGame');await snap('choose');await key('Escape')
 await click('#BtnInfomation');await snap('info');await key('Escape')
 await click('#playStory');await click('#BtnNewGame')
 await p.waitForSelector('#forward')
 await snap('response')
 for(let i=0;i<3;i++){await click('#forward');await p.waitForTimeout(200)}
 await p.locator('.lineBox').dispatchEvent('wheel',{deltaY:-120,bubbles:true,cancelable:true});await p.waitForSelector('#linesRead');await snap('transcript')
 await p.goto(new URL('../../dist/Pal4Dos.html?battle',import.meta.url).href,{timeout:240000})
 await p.waitForFunction(()=>window.battleView)
 await p.locator('#party .hero').first().click({button:'right'});await snap('inspect');await act('hideLeft')
 const target=await p.evaluate(()=>battleView.project(battleView.spot(battleView.game.units[1],1)))
 await p.waitForTimeout(500)
 for(const dy of [0,15,-12,28]){
  await p.mouse.click(target.x,target.y+dy,{button:'right'})
  await p.waitForTimeout(180)
  if(await p.locator('#sceneMenu').isVisible()){await snap('context',true);break}
 }
 await key('Escape')
 await key('i')
 await act('cat/5');await snap('books')
 await p.locator('[data-book="ice"]').click({button:'right'});await snap('disabled',true)
 await key('Escape');await act('cat/-1');await act('fold/0');await snap('folded')
 if(errors.length)throw Error(errors.join(' | '))
}finally{await browser.close()}
