import {chromium} from '../.local/browser-test/node_modules/playwright-core/index.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const dir=fileURLToPath(new URL('../.local/ui/v1/',import.meta.url))
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const p=await b.newPage({viewport:{width:1500,height:950},offline:true})
 const errs=[]
 p.on('pageerror',e=>{errs.push(e.message);if(errs.length<4)console.log(e.stack?.slice(0,360))})
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,150))})
 await p.goto(new URL('../.local/V1-UI.html',import.meta.url).href,{timeout:60000})
 await p.waitForFunction(()=>document.querySelector('iframe').contentDocument?.querySelector('.parchment'),null,{timeout:9000})
 const shots=['hero0','talent2','study','shock','gear','short','skill5502','control0','manual','history','status0','warn','skill5744','talent3-1','arts0','hero3','confirm','ledger','skill5003']
 shots.push('picked','gift','won','bag2','study2')
 const data=await p.evaluate(()=>cases.map(c=>[c.id,c.name,c.group,c.chapter,c.shot?'留档':'样稿',c.note]))
 console.log(data.length,'cases',data.filter(t=>t[0].startsWith('skill')).length,'skills')
 assert.equal(new Set(data.map(t=>t[0])).size,data.length)
 const findings=[]
 for(const [id] of data){
  const result=await p.evaluate(async id=>{
   const c=cases.find(q=>q.id===id)
   const d=fr.contentDocument
   fr.contentWindow.draw(c)
   await Promise.all([...d.images].map(im=>im.decode()))
   const issues=[...d.querySelectorAll('.chapter,.volume,.tabHeader,.parchment,.parchment div,.academy aside,.academy aside p,#tooltip,#tip,.contents')].filter(el=>el.scrollWidth>el.clientWidth+4||el.scrollHeight>el.clientHeight+5).map(e=>[e.className||e.id,e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight])
   for(const el of d.querySelectorAll('[data-go]'))if(!cases.some(x=>x.id===el.dataset.go))issues.push(el.dataset.go)
   for(const key of c.links)if(!cases.some(x=>x.id===key))issues.push(key)
   if(!c.shot&&!d.documentElement.style.getPropertyValue('--clasp').startsWith('url(blob:'))issues.push('missing portrait frame')
   return issues
  },id)
  if(result.length)findings.push([id,result])
  if(shots.includes(id)){
    await p.evaluate(id=>go(id),id)
    await p.waitForTimeout(160)
    await p.locator('#view').screenshot({path:dir+id+'.jpg',quality:91})
  }
 }
 console.log('findings',findings.length,JSON.stringify(findings.slice(0,9)))
 fs.writeFileSync(dir+'findings.json',JSON.stringify(findings))
 await p.evaluate(()=>go('hero0'))
 await p.frameLocator('iframe').locator('[data-do="tab/1"]').click()
 await p.waitForURL(/#talent0$/)
 const ui=p.frameLocator('iframe')
 await ui.locator('.portraitCell').nth(2).click()
 await ui.locator('[data-do="tab/2"]').click()
 await p.waitForURL(/#bag2$/)
 await ui.locator('[data-book="5000"]').click({button:'right'})
 await ui.locator('.bookMenu button').first().click()
 assert.match(await ui.locator('#notice').textContent(),/柳梦璃习得/)
 assert.equal(await ui.locator('[data-book="5000"]').count(),0)
 await p.evaluate(()=>go('gift'))
 await ui.locator('.lootGrid button').first().click()
 await p.waitForURL(/#picked$/)
 const choose=key=>ui.locator('[data-book="'+key+'"]').click({button:'right'})
 await choose(5001)
 assert.ok(await ui.locator('.bookMenu button').first().isDisabled())
 await ui.locator('.bookMenu button').last().click()
 for(const id of [5000,5001]){
  await choose(id)
  await ui.locator('.bookMenu button').first().click()
 }
 assert.match(await ui.locator('.tabHeader').first().textContent(),/仙灵点 0/)
 await p.fill('#query','燃冰焚炎')
 await p.locator('nav button').filter({hasText:'5744'}).click()
 await p.waitForURL(/#skill5744$/)
 await p.fill('#query','')
 await p.evaluate(()=>go('hero0'))
 await p.waitForTimeout(500)
 await p.screenshot({path:dir+'overview.jpg',quality:94})
 assert.deepEqual(errs,[])
 assert.deepEqual(findings,[])
 fs.writeFileSync(new URL('V1-INDEX.md',import.meta.url),'# 界面索引 · V1.0\n\n[打开图册](../.local/V1-UI.html)　·　[阅读说明](../COMBAT-UI.md)\n\n| 画面 | 总纲 | 类型 | 交互与验收 |\n|---|---|---|---|\n'+data.map(([id,n,g,ch,k,t])=>'| ['+g+' ／ '+n+'](../.local/V1-UI.html#'+id+') | '+ch+' | '+k+' | '+t+' |').join('\n')+'\n')
}finally{await b.close()}
