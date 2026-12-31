import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const out=fileURLToPath(new URL('../docs/.local/m19/',import.meta.url))
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--autoplay-policy=user-gesture-required','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1060,height:790},offline:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))})
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,1200))}})
p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
const shot=async name=>{await p.screenshot({path:out+name+'.jpg',quality:92});console.log(name)}
const click=q=>p.locator(q).first().click({timeout:40000})
const wait=(fn,n=40000)=>p.waitForFunction(fn,null,{timeout:n})

const settle=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
try{
 await p.goto(new URL('../dist/Pal4Dos.html',import.meta.url).href,{timeout:120000})
 await wait(()=>window.battleView,120000)
 console.log('boot')
 await p.evaluate(()=>{
  document.querySelector('#BtnLoadGame').click()
  document.querySelectorAll('#chapters button')[2].click()
  document.querySelector('#omit').click()
 })
 console.log('chapter')
 await wait(()=>!battleView.state.entering&&!battleView.game.storyCast&&!battleView.state.busy)
 await settle()
 const point=async id=>p.evaluate(id=>{const b=battleView;return b.project(b.spot(b.game.units[id],.85))},id)
 const bar=await p.locator('#skills [data-key]').evaluateAll(nodes=>nodes.map(x=>x.getAttribute('aria-label')))
 console.log(bar)
 assert.equal(bar.length,8)
 assert.ok(!bar.some(x=>['守势','震退','岩障','润泽'].includes(x)))
 await p.locator('#skills [data-key=arrow]').hover()
 await wait(()=>document.querySelector('#tooltip .reaction'))
 await shot('surface-card')
 await p.keyboard.press('3')
 const enemy=await point(1)
 await p.keyboard.down('Alt');await p.mouse.move(enemy.x,enemy.y)
 await wait(()=>document.querySelector('#target').innerText.includes('玄霄')&&!document.querySelector('#target').hidden)
 await settle()
 const overlap=await p.evaluate(()=>{
  const card=document.querySelector('#target').getBoundingClientRect()
  const name=document.querySelector('.tag.active').getBoundingClientRect()
  return name.top<card.bottom&&name.bottom>card.top&&name.left<card.right&&name.right>card.left
 })
 assert.ok(!overlap)
 await shot('surface-aim')
 assert.ok(await p.evaluate(()=>document.querySelector('#target .armor').style.getPropertyValue('--next')!== '100%'))
 await p.keyboard.up('Alt');await p.keyboard.press('Escape')
 await p.mouse.move(820,380)
 await p.evaluate(async()=>{
  const b=battleView.game,{cell}=await import(window.localBattle['battle.mjs'])
  const patch=(kind,x,z,r)=>{const ids=[]
   for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(i*i+j*j<=r*r)ids.push(cell(x+i*.5,z+j*.5))
   b.paint(kind,ids)}
  patch('poison',-3,-3,2);patch('sand',-2,-3,2);patch('fire',3,-3,2)
  patch('rubble',-2,2,2);patch('water',2.5,3,2);patch('bolt',2.5,3,1)
 })
 await settle();await shot('surface-mix')
 await p.evaluate(async()=>{
  const b=battleView.game,{study}=await import(window.localBattle['party.mjs'])
  const before=b.explore;b.explore=true
  if(!study(b,b.actor,'fire').equipped)throw Error('Missing fire book')
  b.explore=before
 })
 await p.keyboard.press('9');await settle()
 assert.equal(await p.evaluate(()=>battleView.state.selected),'fire')
 const pt=await p.evaluate(()=>battleView.project(battleView.spot({x:.5,z:-1},.03)))
 await p.mouse.move(pt.x,pt.y);await settle();await shot('surface-preview')
 const snapshot=()=>p.evaluate(()=>Array.from(battleView.game.surface.kind))
 const before=await snapshot()
 assert.ok(before.includes(1)&&before.includes(4))
 await p.mouse.click(pt.x,pt.y)
 await wait(()=>battleView.state.busy)
 await wait(()=>!battleView.state.busy)
 await settle()
 const after=await snapshot()
 assert.ok(after.some((v,i)=>before[i]===4&&v===1))
 assert.ok(after.some((v,i)=>before[i]===1&&v===7))
 await shot('surface-hit')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
