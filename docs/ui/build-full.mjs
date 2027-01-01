// Adapt the existing Taikou3d review component in the ignored local build.
// No Taikou artwork, records, receiver credentials or storage keys are reused.
import {groups, families, controlMap} from './full-pages.mjs'
import {readFileSync,writeFileSync,mkdirSync,existsSync,copyFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {createHash,randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const here=fileURLToPath(new URL('.',import.meta.url))
const local=join(here,'../.local'), dir=join(local,'ui/full')
const base=process.env.TAIKOU_REVIEW||join(here,'../../../Taikou3d/docs/.local/ui-atlas')
const native=name=>readFileSync(join(base,name),'utf8').replaceAll('\r\n','\n')
const emit=(name,s)=>writeFileSync(join(dir,name),s)
const library=[],leads=[],familyOf={},fingerprints={}
const changes={
 '9e5c0115764f':'将镜头移到「自动」左边。显示仙剑镜头或俯视镜头，点击切换。',
 'f74c6a6a0361':'左下角使用对话原图中的白色钱袋、红底和四角包边，保留背包操作。',
 '324b6fc68418':'右下只留记录按钮，打开后查看战斗记录。',
 '7d1a9d015d76':'移除行动头像下方姓名的底纹。',
 '0f45b248a28a':'常态只强调行动者，改用渐隐光带。',
 '7798f89d819b':'收窄目标框，降低高度，移除姓名两侧装饰线，保留条内预扣。',
 '95a7afb89fe1':'按双脚中点和步幅定位光带，瞄准时不再叠加多个圈。',
 'fea2652c77de':'额外预测文案为项目自加，已移除。误伤和无效目标仍有提示。',
 'c7d296cdba22':'战斗中右键队员头像，直接打开角色面板。',
 'c3ff956f6326':'接回属性、感悟、五灵、特技、状态。十级试算与战斗实值分开。',
 '5fd75d715776':'右键仙术书时左栏显示仙灵点、同系投入、门槛和前置。',
 'cb049c01b0ff':'移除技能书的基本操作分组，走位和近击仍可在快捷栏使用。',
 '07c48828490f':'按书籍参考图调整书页大小、位置和文字，左页保留日志导航。',
 '285280051e92':'改为回看对白，滚轮也可查看历史。',
 '6918576067d7':'系统设置移入 Esc 菜单，沿用竖排按钮。战法说明不再混排。',
 'e638cabae2cc':'主菜单恢复四个原版用词，章节入口下移一层。',
 'e570e5b77f58':'只保留指定的六项，快速存档和手动存档分开。',
 '881d58bc6637':'恢复全宽上下栏、居中提示和进度条，壁纸随机铺满。'
}
const feedback=join(dir,'feedback/latest.json')
const followUps={
 P20:['2b021228776f','五系只显示已投入的点数，保留加减按钮。'],
 P37:['886671c189d7','按原录屏日志和教程页重做双页窗口、分栏、目录和底栏，可直接切换原片帧。'],
 P40:['a835a9fe46f4','移除对白工具栏上的回看按钮。上滚进入历史，滚到底再下滚返回。']
}
const revisions=[]
// Match the exact original note and plate, never infer a vote from a recapture.
if(existsSync(feedback))for(const page of JSON.parse(readFileSync(feedback,'utf8')).list){
 for(const note of page.notes){
  const result=changes[createHash('sha256').update(note.text).digest('hex').slice(0,12)]
  if(result&&/^P\d{2}$/.test(page.id)&&/^[a-f0-9]{64}$/.test(note.hash)){
   const next=page.id==='P40'&&note.hash.startsWith('1ad9e1353b1a')?['1ad9e1353b1a',result]:followUps[page.id]
   const compare=next&&existsSync(join(dir,'plates',page.id+'-'+next[0]+'.jpg'))&&createHash('sha256').update(readFileSync(join(dir,'plates',page.id+'-'+next[0]+'.jpg'))).digest('hex')
   const extra=compare?{compare,amendment:note.review?.revision===compare?note.review.reason:'',result:next[1]}:{}
   const accepted=note.review?.choice==='通过'&&page.id==='P40'&&note.hash.startsWith('dd5a54f708d9')&&note.review.revision?.startsWith('1ad9e1353b1a')?note.review.revision:undefined
   revisions.push({id:page.id,text:note.text,source:note.hash,result,...extra,acceptedRevision:accepted,number:revisions.length+1,status:'待复看'})
  }
 }
}
mkdirSync(join(dir,'plates'),{recursive:true})
for(const [group,id,title,source,ref,focus,states=[]] of families){
 const available=states.filter(([k])=>k!=='P07'||existsSync(join(local,'ui/review/battle-context.jpg')))
 const family=[id,...available.map(s=>s[0])]
 leads.push(id)
 for(const [k,name,path,guide] of [[id,title,source,ref],...available]){
  const img=join(local,(path.startsWith('+')?'ui/review/battle-'+path.slice(1):'dos/'+path)+'.jpg')
  const buffer=readFileSync(img)
  const hash=createHash('sha256').update(buffer).digest('hex')
  const url='plates/'+k+'-'+hash.slice(0,12)+'.jpg'
  if(!existsSync(join(dir,url)))copyFileSync(img,join(dir,url))
  const versions=[['当前画面',url]]
  if(k==='P20'&&existsSync(join(local,'dos/five-schools.jpg')))versions.push(['加点 · 右键前','../../dos/five-schools.jpg'])
  if(['日志','教程'].includes(guide)){
   const file=guide==='日志'?'journal':'codex'
   versions.push(['录屏 · '+guide,'../../../../dist/battle/'+file+'.png'])
  }else if(guide){
   const common=['P43','P45','P48','P49','P50','P51','P52','P53','P54','P55'].includes(k)
   const f='../../../../input/神界原罪2系统复刻/'+(common?'通用界面/':'')+'神界原罪2'+guide+'.png'
   assert.ok(existsSync(join(dir,f)),f)
   versions.push(['参考 · '+guide,f])
  }
  if(k==='P48'&&existsSync(join(local,'menu-before/ice-reference.png'))){
   versions.push(['仙剑四 · 冰封玄霄原机位','../../menu-before/ice-reference.png'])
  }
  if(k==='P55'){
   for(const [id,role] of [[22105,'四人'],[7217,'云天河'],[7216,'韩菱纱'],[7215,'柳梦璃'],[7218,'慕容紫英'],[22113,'琼华']]){
    const file='battle-loading-'+id+'.jpg'
    if(existsSync(join(local,'ui/review',file)))versions.push(['壁纸 · '+role,'../review/'+file])
   }
  }
  if(k!=='P55'&&path.startsWith('+')&&existsSync(join(local,'menu-before',path.slice(1)+'.jpg'))){
   versions.push(['改前 · '+name,'../../menu-before/'+path.slice(1)+'.jpg'])
  }
  if(k==='P45'){
   if(existsSync(join(local,'qh-reference/title-seams.jpg')))versions.push(['改前 · 按钮接缝','../../qh-reference/title-seams.jpg'])
   for(const [label,file] of [['原版琼华前山 · 建筑','facade.png'],['改前 · 晴天版','bright-v1.jpg'],['备选 · 阴云版','cloud-v2.jpg']]){
    if(existsSync(join(local,'qh-reference',file)))versions.push([label,'../../qh-reference/'+file])
   }
  }
  for(const rev of revisions.filter(r=>r.id===k&&r.source!==hash)){
   const old='plates/'+k+'-'+(rev.compare||rev.source).slice(0,12)+'.jpg'
   if(!existsSync(join(dir,old)))continue
   rev.revision=hash
   if(!versions.some(([,v])=>v===old))versions.push(['批注时的画面',old])
  }
  assert.ok(!fingerprints[k])
  fingerprints[k]=hash
  familyOf[k]=family
  const controls=controlMap.flatMap((v,i)=>v===k?[String(i+1).padStart(2,'0')]:[])
  library.push({id:k,title:name,group,versions,focus,back:controls.length?'相关控件 '+controls.join('、')+'。':'',before:[],edges:[],controls})
 }
}
assert.ok(controlMap.every(id=>fingerprints[id]))
emit('data.js',`window.warVolume=true;window.reviewImages={};
const showCatalogue=!location.hash||location.hash==='#review'
const {groups,library,leads,familyOf,fingerprints}=${JSON.stringify({groups,library,leads,familyOf,fingerprints})};
const index=Object.fromEntries(library.map(e=>[e.id,e])),historyIds=[]
const revisions=${JSON.stringify(revisions.filter(r=>r.revision))}
const review12Ids=leads.filter(id=>revisions.some(r=>r.id===id&&['2b021228776f','1ad9e1353b1a'].includes(r.compare?.slice(0,12))))
const here=k=>fingerprints[k],treated=(id,n)=>revisions.find(r=>r.id===id&&r.source===n.hash&&r.text===n.text),reelFor=()=>false,reelLink=()=>'',previewName=()=>'',versionFor=(k,hash)=>hash?'plates/'+k+'-'+(revisions.find(r=>r.id===k&&r.source===hash)?.compare||hash).slice(0,12)+'.jpg':index[k].versions[0][1]
const ledger={edition:0,sheets16:{},records:revisions}
for(const k of 'earlier previous third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth'.split(' '))ledger[k]={}
for(const r of revisions){
 ledger.previous[r.id]??=r.source
 if(r.compare&&r.compare!==ledger.previous[r.id]){
  if(!ledger.earlier[r.id])ledger.earlier[r.id]=r.compare
  else ledger.third[r.id]=r.compare
 }
}
`)
const namespace=s=>s.replaceAll('taikou.ui02.','pal4dos.full.').replaceAll('taikou.ui01.','pal4dos.unused.').replaceAll('taikou-ui02-references','pal4dos-full-references').replaceAll('taikou-ui01-references','pal4dos-unused-references').replaceAll('taikou-ui-review-1','pal4dos-full-review-1')
let ui=namespace(native('batch.js'))
 .replace('const rec=ledger.records.find(t=>t.id===k)', 'const rec=ledger.records.find(t=>t.id===k&&!t.acceptedRevision)||ledger.records.find(t=>t.id===k)')
 .replace('scope===review12?r.versions[1][1]:versionFor(k,rec.source)','versionFor(k,rec.source)')
 .replace("['只看主图',leads]","['按功能去重',leads]")
 .replace("window.warVolume?'太阁世界 · 第二册':'太阁世界 · 第一册'","'仙剑四 · 全屏界面'")
 .replace("window.warVolume?'太阁世界-UI02-反馈-':'太阁世界-UI01-反馈-'","'仙剑四-界面批注-'")
 .replace("$('atlas').href='index.html#'+id","$('atlas').href='../../UI-CONTROLS.html'+(r.controls.length?'#c'+r.controls[0]:'')")
 .replace("$('details').open=false","$('details').open=true")
 .replace("if(location.hash)history.replaceState(null,'',location.href.split('#')[0])","history.replaceState(null,'','#'+k)")
 .replace("if($('studyPlayer').open||","if($('gallery')?.open||$('studyPlayer').open||")
 .replace("$('picture').src=r.versions[0][1]","$('picture').src=r.versions[0][1];$('picture').alt=label(k)")
 .replace("if(!reading)mirror.start()","if(!reading)mirror.start()")
 .replace("return {id:k,title:index[k].title,hash:q.hash,status:status(q),notes}","return {id:k,title:index[k].title,image:index[k].versions[0][1],hash:q.hash,status:status(q),notes}")
 .replace('含历史与其他状态','含其他状态')
assert.ok(ui.includes('pal4dos.full.feedback.1')&&ui.includes('UI-CONTROLS.html'))
emit('batch.js',ui)
emit('archive-ui.js',namespace(native('archive-ui.js')).replaceAll('启动连续评阅.cmd','启动全屏评阅.cmd'))
emit('references.js',namespace(native('references.js')))
emit('batch.css',native('batch.css').replace(/^@font-face.*\n/,'')+'\n'+readFileSync(join(here,'full.css'),'utf8'))
copyFileSync(join(here,'full.mjs'),join(dir,'full.js'))
let html=native('batch.html').split('<script src="catalog.js">')[0]
 .replace('连续评阅 · 太阁世界','仙剑四 · 全屏界面评阅')
 .replace('href="index.html" class="logo">太阁世界','href="../../UI-CONTROLS.html" class="logo">仙剑四')
 .replace(/<a href="motion.html".*?<button id="total">/,'<button id="total">')
 .replace('查图鉴 ↗','控件局部 ↗').replace('设计说明与待确认项','画面检查点')
 .replace('<button id="zoom">','<button id="wide">全屏标注</button><button id="zoom">')
 .replace('按章节或路径查看','按功能查看').replace('开卷动效','')
assert.ok(!html.includes('catalog.js')&&html.includes('id="wide"'))
html+='<div id="wideNav" hidden><button id="widePrev">←</button><span id="wideName"></span><button id="wideNext">→</button><button id="wideNotes">批注</button><button id="exitWide">退出全屏</button></div>'
for(const test of [false,true]){
 const out=test?'feedback/check':'feedback',port=test?37482:37483
 mkdirSync(join(dir,out),{recursive:true})
 const receiver=join(dir,out,'receiver.js')
 if(!existsSync(receiver))writeFileSync(receiver,'window.reviewReceiver='+JSON.stringify({port,key:randomBytes(24).toString('hex')})+';',{flag:'wx'})
 else {
  const config=JSON.parse(readFileSync(receiver,'utf8').split('=')[1].slice(0,-1))
  if(config.port!==port)writeFileSync(receiver,'window.reviewReceiver='+JSON.stringify({...config,port})+';')
 }
 const scripts=['data.js',out+'/receiver.js','references.js','archive-ui.js','batch.js','full.js']
 emit(test?'test.html':'index.html',html+scripts.map(src=>'<script src="'+src+'"></script>').join('')+'</body></html>')
}
let archive=namespace(native('archive.cjs'))
 .replace(/port=base===.*\n/,"port=base==='feedback'?37483:37482\n")
 .replace("const hashes=new Map()", "const hashes=new Map(),seenPlates=new Set()\nfunction updatePlates(){")
 .replace("const check=x=>", "}\nupdatePlates()\nconst check=x=>")
 .replace("function validate(a){","function validate(a){\n updatePlates()")
 .replace(/for\(const dir of warVolume[\s\S]*?let k=name.slice/, "for(const dir of ['plates'])for(const name of fs.readdirSync(dir).filter(n=>/^P[0-9]{2}-[a-f0-9]{12}[.]jpg$/.test(n))){\n let k=name.slice")
 .replace("let k=name.slice(0,3)", "if(seenPlates.has(name))continue\n seenPlates.add(name)\n let k=name.slice(0,3)")
assert.ok(archive.includes('37483')&&archive.includes('P[0-9]')&&archive.includes('pal4dos-full-review-1')&&archive.includes('seenPlates.add(name)'))
emit('archive.cjs',archive)
emit('启动全屏评阅.cmd','@echo off\r\ncd /d "%~dp0"\r\npowershell.exe -NoProfile -Command "Start-Process -FilePath node.exe -ArgumentList archive.cjs -WorkingDirectory (Get-Location).Path -WindowStyle Hidden"\r\nstart "" "%~dp0index.html"\r\n')
console.log(leads.length+' primary, '+library.length+' total views')
