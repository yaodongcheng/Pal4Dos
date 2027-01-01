// The batch editor owns rectangles, notes, comparisons and persistence.
// Keep its 1920 x 1080 sheet centred when moving the side panel.
const fullMode=on=>{
 document.body.classList.toggle('wide',on)
 document.body.classList.remove('writing')
 $('wideNav').hidden=!on
 if(on){
  if(pair||zoomed){pair=zoomed=false;layout()}
  document.documentElement.requestFullscreen?.().catch(()=>{})
 }else if(document.fullscreenElement) document.exitFullscreen().catch(()=>{})
 requestAnimationFrame(fit)
}
$('wide').onclick=()=>fullMode(true)
$('exitWide').onclick=()=>fullMode(false)
$('widePrev').onclick=()=>$('prev').click()
$('wideNext').onclick=()=>$('next').click()
$('wideNotes').onclick=()=>{
 if(document.body.classList.toggle('writing'))$('memo').focus({preventScroll:true})
}
function syncWide(){
 $('wideName').textContent=$('heading').textContent
 $('widePrev').disabled=$('prev').disabled
 $('wideNext').textContent=$('next').textContent.includes('汇总')?'汇总':'→'
 document.body.classList.remove('writing')
}
new MutationObserver(syncWide).observe($('heading'),{childList:true})
syncWide()
$('sheet').addEventListener('pointerdown',()=>document.body.classList.remove('writing'))
$('sheet').addEventListener('pointerup',()=>{
 if(document.body.classList.contains('wide')&&p.draft?.rect){
  const {x,width}=p.draft.rect
  document.body.classList.toggle('notesLeft',x+width/2>960)
  document.body.classList.add('writing')
 }
})
$('memo').addEventListener('focus',()=>{if(document.body.classList.contains('wide'))document.body.classList.add('writing')})
for(const el of ['add','reset'])$(el).addEventListener('click',()=>document.body.classList.remove('writing'))
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)fullMode(false)})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&document.body.classList.contains('wide'))fullMode(false)
})
// Do not hide the note form by removing it from the focus order.
$('wideNav').addEventListener('dblclick',e=>{if(e.target===$('wideName'))$('wideNav').classList.toggle('lower')})
$('wideName').title='双击可把工具条移到另一侧'

// Keep a single review ledger. Opening a preview never records a decision.
const catalogue=document.createElement('dialog')
catalogue.id='gallery'
catalogue.setAttribute('aria-label','全套界面审阅')
document.body.append(catalogue)
function openCatalogue(){
 const [noted,passed,skipped,unseen]=stats(active)
 const bar=make('div','','galleryBar')
 bar.append(make('strong','全套界面审阅'),make('span',leads.length+' 组 · '+active.length+' 个状态'),
   make('span','未评 '+unseen+'　有意见 '+noted+'　跳过 '+skipped+'　通过 '+passed,'galleryCount'))
 function inspect(k,scope){
  catalogue.close()
  go(k,scope)
  requestAnimationFrame(fit)
 }
 const modes=button('',()=>setOverview(!catalogue.classList.contains('overview')))
 function setOverview(on){
  catalogue.classList.toggle('overview',on)
  modes.textContent=on?'展开 '+active.length+' 个状态':'只看 '+leads.length+' 组主图'
  catalogue.scrollTop=0
 }
 setOverview(true)
 bar.append(modes)
 if(review12Ids.length)bar.append(button('复看改稿 · '+review12Ids.length+' 组',()=>inspect(review12Ids[0],review12)))
 const pending=active.find(k=>status(data.pages[k])==='未评')
 if(pending)bar.append(button('从未评画面开始',()=>inspect(pending,expanded),'red'))
 bar.append(button('关闭',()=>catalogue.close()))
 catalogue.replaceChildren(bar,make('p','点主图按功能浏览。展开全部状态后可逐张检查，翻页不会标记通过。'))
 const grid=make('div','','galleryGrid')
 for(const k of leads){
  const family=familyOf[k], count=family.filter(t=>status(data.pages[t])==='通过').length
  const card=make('section')
  const thumb=button('',()=>inspect(k,0),'galleryThumb')
  const img=new Image()
  img.alt=index[k].title
  img.src=index[k].versions[0][1]
  thumb.append(img)
  const title=make('h3',label(k))
  title.append(make('small',count+' / '+family.length+' 通过'))
  card.append(thumb,title)
  for(const t of family){
   const row=button(label(t),()=>inspect(t,expanded),'galleryItem')
   row.dataset.page=t
   row.dataset.status=status(data.pages[t])
   row.append(make('span',row.dataset.status))
   card.append(row)
  }
  grid.append(card)
 }
 catalogue.append(grid)
 catalogue.showModal()
 catalogue.scrollTop=0
}
const browseAll=button('全套总览',openCatalogue)
browseAll.id='browseAll'
$('scope').before(browseAll)
if(showCatalogue)openCatalogue()
window.addEventListener('hashchange',()=>{if(location.hash==='#review'&&!catalogue.open)openCatalogue()},{capture:true})
