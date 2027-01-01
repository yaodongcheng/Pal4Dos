import {chromium} from '../.local/browser-test/node_modules/playwright-core/index.mjs'
import {spawn} from 'node:child_process'
import {readFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const file=name=>new URL('../.local/ui/full/'+name,import.meta.url)
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',timeout:180000,args:['--disable-gpu']})
const proc=spawn(process.execPath,[fileURLToPath(file('archive.cjs')),'--test'],{windowsHide:true,stdio:'inherit'})
const p=await b.newPage({viewport:{width:1500,height:900}})
const issues=[]
p.on('pageerror',e=>{console.error(e.stack);issues.push(e.message)})
p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,140))})
p.setDefaultTimeout(40000)
const snap=name=>p.screenshot({path:fileURLToPath(file('../'+name+'.jpg')),quality:86})
try{
 await p.goto(file('test.html').href+'#review')
 assert.deepEqual(issues,[])
 const decode=()=>p.locator('#picture').evaluate(async el=>{await el.decode();return [el.naturalWidth,el.naturalHeight]})
 const ids=await p.evaluate(()=>library.map(r=>[r.id,r.versions.length]))
 await p.waitForSelector('#state[data-sync=idle]')
 await p.waitForSelector('#gallery[open]')
 assert.equal(await p.locator('#gallery .galleryThumb').count(),16)
 assert.equal(await p.locator('#gallery .galleryItem').count(),ids.length)
 const before=await p.evaluate(()=>stats(active))
 const updated=await p.evaluate(()=>review12Ids)
 const saved=file('feedback/latest.json')
 if(existsSync(saved)){
  const original=JSON.parse(readFileSync(saved,'utf8')).list
  const audit=await p.evaluate(rows=>rows.map(({id,hash,notes})=>({
   id,changed:hash!==here(id),choices:notes.map(n=>verdict(id,n))
  })),original)
  for(const [i,r] of audit.entries()){
   if(original[i].status==='通过'&&!updated.includes(r.id))assert.ok(!r.changed,r.id)
   if(updated.includes(r.id)&&r.changed)assert.ok(r.choices.includes('待复看'),r.id)
  }
  console.log('review scope',updated.join(','),'changed since export',audit.filter(r=>r.changed).map(r=>r.id))
 }
 if(updated.length){
  await p.getByRole('button',{name:'复看改稿 · '+updated.length+' 组'}).click()
  assert.deepEqual(await p.evaluate(()=>seq),updated)
  assert.ok(await p.evaluate(()=>revisions.every(r=>{
   const note={hash:r.source,text:r.text}
   return verdict(r.id,note)==='待复看'&&verdict(r.id,{...note,text:note.text+'?'})==='待处理'&&
    index[r.id].versions.some(([,file])=>file===versionFor(r.id,r.source))
  })))
  await p.click('#browseAll')
 }
 await p.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('#gallery img'),img=>img.decode())))
 await snap('full-catalogue')
 await p.setViewportSize({width:1640,height:1320})
 // The shareable contact sheet must not include test account decisions.
 const hideCounts=await p.addStyleTag({content:'.galleryGrid small{visibility:hidden}'})
 await p.locator('.galleryGrid').screenshot({path:fileURLToPath(file('../overview.jpg')),quality:93})
 await hideCounts.evaluate(el=>el.remove())
 await p.setViewportSize({width:1500,height:900})
 await p.getByRole('button',{name:'展开 '+ids.length+' 个状态'}).click()
 assert.equal(await p.locator('#gallery .galleryItem:visible').count(),ids.length)
 await p.locator('#gallery [data-page="P48"]').click()
 assert.deepEqual(await p.evaluate(()=>[id,seq.length]),['P48',ids.length])
 await p.click('#browseAll')
 await p.locator('#gallery .galleryThumb').first().click()
 assert.deepEqual(await p.evaluate(()=>[id,seq.length]),['P01',16])
 assert.deepEqual(await p.evaluate(()=>stats(active)),before)
 await decode()
 await snap('full-review')
 assert.equal(await p.locator('#rail button').count(),16)
 let compared=0
 for(const [key,n] of ids){
  await p.evaluate(k=>go(k),key)
  assert.deepEqual(await decode(),[1920,1080],key)
  for(let v=0;v<n-1;v++){
   await p.selectOption('#vers',String(v))
   await p.locator('#ref').evaluate(img=>img.decode())
   compared++
  }
 }
 console.log(ids.length,'screens',compared,'comparisons')
 await p.selectOption('#jump','P10')
 await p.selectOption('#variant','P18')
 assert.equal(await p.evaluate(()=>id),'P18')
 await p.selectOption('#jump','P01')
 await decode()
 await p.click('#wide')
 await p.waitForTimeout(500)
 const r=await p.locator('#sheet').boundingBox()
 console.log('sheet',r)
 assert.ok(r.width>=1450)
 await p.mouse.move(r.x+r.width*.2,r.y+r.height*.3)
 await p.mouse.down()
 await p.mouse.move(r.x+r.width*.4,r.y+r.height*.5,{steps:6})
 await p.mouse.up()
 const msg='回写检查 '+Date.now()
 await p.fill('#memo',msg)
 await p.click('#imageNew')
 const img=await p.screenshot({clip:{x:50,y:50,width:160,height:90}})
 await p.locator('#imageFiles').setInputFiles({name:'test.png',mimeType:'image/png',buffer:img})
 await p.waitForSelector('#draftPics img')
 await snap('full-mark')
 await p.click('#add')
 await p.mouse.click(r.x+r.width*.9,r.y+r.height*.6)
 assert.equal((await p.locator('aside').boundingBox()).x,0)
 await p.click('#reset')
 await p.click('#exitWide')
 await p.waitForFunction(()=>document.getElementById('state').dataset.sync==='done')
 const read=()=>JSON.parse(readFileSync(file('feedback/check/latest.json'))).list.find(e=>e.id==='P01').notes
 const note=read()[0]
 assert.equal(note.text,msg)
 for(const [k,v] of Object.entries({x:384,y:324,width:384,height:216}))assert.ok(Math.abs(note.rect[k]-v)<=3)
 assert.ok(existsSync(file('feedback/check/references/'+note.references[0])))
 await p.locator('#sheet').click({position:{x:65,y:50}})
 await p.fill('#memo','第二条')
 await p.press('#memo','Enter')
 await p.waitForFunction(()=>document.getElementById('state').dataset.sync==='done')
 assert.equal(read().length,2)
 await p.click('#total')
 await p.waitForSelector('#summary[open]')
 await p.click('#close')
 await p.reload()
 await p.selectOption('#jump','P01')
 assert.ok((await p.innerText('#notes')).includes(msg))
 assert.deepEqual(issues,[])
 console.log('OK',note.rect)
} catch(e){console.error('state',await p.innerText('#state'));await snap('full-error');throw e}
finally{proc.kill();await b.close()}
