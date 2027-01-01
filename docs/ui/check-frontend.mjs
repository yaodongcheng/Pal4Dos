import {chromium} from '../.local/browser-test/node_modules/playwright-core/index.mjs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',timeout:210000,args:['--disable-gpu-compositing','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1920,height:1080},offline:true})
p.setDefaultTimeout(90000)
const errors=[]
p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)})
p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,240))})
const click=id=>p.click('#'+id),esc=()=>p.keyboard.press('Escape')
// Read the packed, unlabelled buttons. A hard cut across the material is easy
// to miss once the translated text is drawn over it and the rail is scaled.
async function checkButtonFaces(){
 const scores=await p.evaluate(async()=>{
  const atlas=new Image()
  atlas.src=window.localBattle['menu-atlas.png']
  await atlas.decode()
  const scratch=document.createElement('canvas')
  scratch.width=146;scratch.height=70
  const ctx=scratch.getContext('2d',{willReadFrequently:true})
  return [[840,0,70],[802,72,42],[840,610,70],[1186,610,44],[832,1160,70]].map(([cx,y,h])=>{
   ctx.drawImage(atlas,cx-73,y,146,h,0,0,146,h)
   const {data}=ctx.getImageData(0,0,146,h)
   let peak=0
   for(let x=1;x<146;x++){
    let diff=0
    for(let i=x*4;i<data.length;i+=146*4){
     for(let c=0;c<3;c++)diff+=Math.abs(data[i+c]-data[i+c-4])
    }
    peak=Math.max(peak,diff/(3*h))
   }
   return +peak.toFixed(2)
  })
 })
 console.log('Button column differences',scores)
 assert.ok(scores.every(v=>v<4),'Unexpected vertical seam in button atlas')
}
async function checkTitleLayout(selector){
 for(const [width,height] of [[1366,768],[1100,900],[1024,768],[1280,800],[1680,720],[390,844],[1920,1080]]){
  await p.setViewportSize({width,height})
  await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
  const issues=await p.locator(selector).evaluate(rail=>{
   const frame=rail.getBoundingClientRect(),bad=[]
   const rows=[...rail.querySelectorAll('button')]
   let last=rail.querySelector('.palMark,h2')?.getBoundingClientRect().bottom??0
   for(const b of rows){
    const box=b.getBoundingClientRect(),cx=(box.left+box.right)/2
    const label=document.createRange()
    label.selectNodeContents(b)
    const text=label.getBoundingClientRect()
    if(box.left<0||box.right>innerWidth||box.top<last+1||box.bottom>innerHeight||
       Math.abs(cx-(frame.left+frame.right)/2)>1||
       Math.abs(cx-(text.left+text.right)/2)>2||text.top<box.top||text.bottom>box.bottom||
       text.width>box.width*.82||document.elementFromPoint(cx,box.bottom-1)!==b)
     bad.push([b.textContent,box.toJSON(),text.toJSON(),last])
    last=box.bottom
   }
   return rows.length?bad:['no controls']
  })
  assert.deepEqual(issues,[],selector+' '+width+'x'+height+' '+JSON.stringify(issues))
  if(selector==='#menuBoard'&&[1100,1366].includes(width))
   await p.screenshot({path:fileURLToPath(new URL('../.local/ui/title-'+width+'.jpg',import.meta.url)),quality:95})
 }
}
const snap=async id=>{
 if(process.env.PAL_REVIEW_DELTA&&id==='save')return
 await p.mouse.move(43,360)
 await p.waitForTimeout(350)
 await p.screenshot({path:fileURLToPath(new URL('../.local/ui/review/battle-'+id+'.jpg',import.meta.url)),quality:95})
 console.log(id)
}
try{
 await p.goto(new URL('../../dist/Pal4Dos.html',import.meta.url).href,{timeout:250000})
 await p.waitForFunction(()=>window.battleView)
 const activeWallpaper=()=>p.locator('#loading').getAttribute('data-wallpaper')
 const initialWallpaper=await activeWallpaper()
 const choices=await p.evaluate(async()=> (await import('battle/loading.mjs')).default)
 assert.equal(new Set(choices).size,6)
 assert.ok(choices.includes(Number(initialWallpaper)))
 assert.equal(await p.locator('#loading .palMark').count(),0)
 assert.equal(await p.locator('#menuBoard .palMark').getAttribute('aria-label'),'仙剑奇侠传四')
 await checkButtonFaces()
 await checkTitleLayout('#menuBoard');await snap('title')
 await click('playStory');await checkTitleLayout('#storyBoard');await snap('frozen')
 await click('storyLoad')
 assert.equal(await p.isVisible('#storyBoard'),false)
 await esc()
 assert.equal(await p.isVisible('#storyBoard'),true)
 await esc()
 await click('BtnLoadGame');await checkTitleLayout('#chapters');await snap('choose');await esc()
 await click('BtnInfomation');await checkTitleLayout('#chapters');await snap('info');await esc()
 await click('BtnLoadGame');await p.getByRole('button',{name:'载入游戏',exact:true}).click();await snap('empty')
 assert.equal(await p.isVisible('#menuBoard'),false)
 await esc()
 assert.equal(await p.isVisible('#menuBoard'),true)
 await click('playStory');await click('BtnNewGame')
 await p.waitForSelector('#forward')
 await click('omit')
 await p.waitForFunction(()=>!battleView.state.busy&&!battleView.state.entering&&document.getElementById('sceneTalk').hidden)
 await esc();await p.waitForSelector('#quickSave',{timeout:12000});await snap('pause')
 assert.deepEqual(await p.locator('.pauseRail button').allTextContents(),['快速存档','快速载入','保存游戏','载入游戏','回主菜单','系统设置'])
 assert.ok(await p.isDisabled('#quickLoad'))
 await click('pauseOptions');await snap('settings')
 assert.ok(await p.isVisible('.preferences'));await click('close')
 await click('history');await snap('history');await click('close')
 await esc();await click('toTitle');await snap('confirm');await esc()
 await click('pauseSave');await click('newSlot');await snap('naming')
 assert.ok(await p.locator('#acceptFront').evaluate(el=>getComputedStyle(el).backgroundPosition==='-600px -610px'))
 await click('acceptFront');await p.waitForSelector('.slotRows button');await snap('save')
 await esc();await esc()
 const initial=await p.evaluate(()=>{const g=battleView.game,n=g.actor.hp;g.actor.hp=1;return n})
 await esc();await click('pauseLoad');await snap('load');await click('useSlot');await click('acceptFront')
 assert.equal(await p.evaluate(()=>battleView.game.actor.hp),initial)
 assert.equal(await p.isVisible('#frontDialog'),false)
 await esc();await click('quickSave');await click('quickSave')
 assert.equal(await p.isDisabled('#quickLoad'),false)
 await esc()
 await p.evaluate(()=>{battleView.game.actor.hp=1})
 await esc();await click('quickLoad');await click('acceptFront')
 assert.equal(await p.evaluate(()=>battleView.game.actor.hp),initial)
 await p.evaluate(()=>{document.querySelector('#loading').hidden=false;document.querySelector('#loading progress').value=7;document.getElementById('status').textContent='装配角色　7 / 10'})
 await snap('loading')
 assert.equal(await activeWallpaper(),initialWallpaper)
 for(const [width,height] of [[1280,800],[1680,720],[1024,768],[1920,1080]]){
  await p.setViewportSize({width,height})
  const layout=await p.locator('#loading').evaluate(el=>{
   const style=getComputedStyle(el)
   const bar=el.querySelector('progress').getBoundingClientRect()
   return [el.offsetWidth,el.offsetHeight,style.backgroundSize,style.filter,
    style.backgroundImage.startsWith('url("blob:'),Math.abs(bar.left+bar.right-innerWidth)<3&&bar.left>=0&&bar.right<=innerWidth&&bar.bottom<=innerHeight]
  })
  assert.deepEqual(layout,[width,height,'cover','none',true,true])
  assert.equal(await activeWallpaper(),initialWallpaper)
 }
 for(const id of choices){
  const size=await p.evaluate(async id=>{
   const photo=new Image()
   photo.src=window.localBattle['loading-'+id+'.jpg']
   await photo.decode()
   const layer=document.getElementById('loading')
   layer.dataset.wallpaper=id
   layer.style.setProperty('--wallpaper','url("'+photo.src+'")')
   return photo.naturalWidth/photo.naturalHeight
  },id)
  assert.equal(size,1.6)
  await snap('loading-'+id)
 }
 await p.reload({timeout:210000})
 await p.waitForFunction(()=>window.battleView)
 assert.notEqual(await activeWallpaper(),initialWallpaper)
 await click('playStory');await click('storyLoad')
 assert.equal(await p.locator('.slotRows button').count(),2)
 await click('useSlot')
 assert.equal(await p.evaluate(()=>battleView.game.actor.hp),initial)
 assert.equal(await p.evaluate(()=>[...battleView.game.sceneActors.values()].filter(a=>a.shade?.visible&&a.group.visible).length),2)
 assert.deepEqual(errors,[])
 console.log('frontend OK')
} catch(e){await snap('front-error');throw e}finally{await browser.close()}
