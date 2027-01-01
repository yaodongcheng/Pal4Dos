// Menu coordinates use the native 2560 × 1440 reference sheets.
import wallpapers from './loading.mjs'
const $=id=>document.getElementById(id)
const storage='pal4dos.m19.slots.1'
const make=(tag,parent,cls,text)=>{
 const n=document.createElement(tag)
 n.className=cls||''
 if(text!=null)n.textContent=text
 parent.append(n)
 return n
}
function action(parent,id,title,fn,top,cls=''){
 const b=make('button',parent,cls,title)
 if(id)b.id=id
 if(top!=null)b.style.top=top+'px'
 b.onclick=fn
 return b
}
function logo(parent){
 const mark=make('div',parent,'palMark')
 mark.setAttribute('role','img')
 mark.setAttribute('aria-label','仙剑奇侠传四')
}
function pickWallpaper(){
 const key='pal4dos.loading.last'
 let last
 try{last=sessionStorage.getItem(key)}catch{}
 const choices=wallpapers.filter(id=>String(id)!==last)
 const id=choices[Math.floor(Math.random()*choices.length)]??wallpapers[0]
 try{sessionStorage.setItem(key,String(id))}catch{}
 return id
}
export function loadingArt(){
 const style=document.documentElement.style
 for(const k of ['qionghua','q06-gate','frozen','menu-atlas']){
  const file=k+'.png'
  style.setProperty('--'+k,'url("'+(window.localBattle?.[file]||'./'+file)+'")')
 }
 const fit=()=>{
  style.setProperty('--ui-scale',Math.min(innerWidth/2560,innerHeight/1440))
  style.setProperty('--gate-scale',Math.max(innerWidth/1672,innerHeight/941))
  // The title rail is independent of the 16:9 battlefield and loading overlay.
  style.setProperty('--title-scale',Math.min(innerHeight/1440,innerWidth/720))
 }
 fit();window.addEventListener('resize',fit)
 // These original 16:10 wallpapers already carry the game's calligraphic mark.
 const id=pickWallpaper(),file='loading-'+id+'.jpg'
 $('loading').dataset.wallpaper=id
 $('loading').style.setProperty('--wallpaper','url("'+(window.localBattle?.[file]||'./'+file)+'")')
}
function slots(){
 try{return JSON.parse(localStorage.getItem(storage)||'[]').filter(s=>s.v===1)}catch{return []}
}
// Serialize the tactical state only. Keep live meshes, bound getters, terrain
// methods and the original actor/unit references owned by their runtimes.
const fields=['round','index','explore','spurs','gold','loot','log','cask','spectators','sceneEffects']
export function snapshot(game){
 const f=game.surface
 return JSON.parse(JSON.stringify({
  stage:game.stage,site:!!game.site,order:game.order.map(u=>u.id),
  state:Object.fromEntries(fields.map(k=>[k,game[k]])),
  units:game.units,detached:[...game.detached],rewardIds:[...game.rewardIds],
  observers:[...(game.sceneActors||[])].filter(([,a])=>a.group.visible&&a.shade?.visible)
   .map(([key,a])=>[key,a.group.position.toArray(),a.group.rotation.y,a.clip.name]),
  ground:[...f.active].map(i=>[i,f.kind[i],f.ttl[i],f.amount[i],f.sources.get(i)])
 },(_,v)=>v instanceof Set?{setValues:[...v]}:v))
}
export function restoreSnapshot(game,raw,prepare){
 const s=JSON.parse(JSON.stringify(raw),(_,v)=>Array.isArray(v?.setValues)?new Set(v.setValues):v)
 if(![-2,-1,1,2].includes(s.stage)||s.units.length!==game.units.length||
    s.units.some((u,i)=>u.model!==game.units[i].model||u.id!==i)||!game.units[s.order[s.state.index]]||
    s.order.some(i=>!game.units[i]))throw Error('存档版本不匹配')
 game.start(s.stage)
 if(s.site)prepare()
 else {delete game.site;game.sceneActors=new Map()}
 for(const k of fields)game[k]=s.state[k]
 for(const u of s.units)Object.assign(game.units[u.id],u)
 game.order=s.order.map(i=>game.units[i])
 game.detached=new Set(s.detached);game.rewardIds=new Set(s.rewardIds)
 const f=game.surface
 for(const i of [...f.active])f.set(i,0)
 for(const [i,k,duration,depth,source] of s.ground)f.set(i,k,{duration,depth,source:source??undefined})
}
export function frontend({root,sound,game,choose,help,start,rest,restore}){
 const main=make('div',root,'menuRail');main.id='menuBoard'
 const story=make('div',root,'menuRail');story.hidden=true;story.id='storyBoard'
 const overlay=make('dialog',document.body,'frontDialog');overlay.id='frontDialog'
 const screen=make('div',overlay,'frontPage')
 let back,paused=false,release,pauseItems,shot='',prompting=false
 function close(){
  overlay.close();screen.replaceChildren();prompting=false
  if(paused){paused=false;release()}
 }
 function show(fn){
  back=fn;screen.replaceChildren()
  if(!overlay.open)overlay.showModal()
 }
 function prompt(head,msg,yes,initial){
  if(prompting)return
  prompting=true
  if(!overlay.open)overlay.showModal()
  const previous=back
  const mask=make('div',screen,'frontMask')
  const box=make('div',mask,initial==null?'question':'question naming')
  const cancel=()=>{
   prompting=false;mask.remove();back=previous
   if(!screen.childElementCount)close()
  }
  back=cancel
  make('strong',box,'',head)
  let input
  if(initial!=null){
   input=make('input',box);input.maxLength=36;input.value=initial
   input.setAttribute('aria-label','存档名称')
   input.focus();input.select()
   input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('acceptFront').click()}}
  }else make('p',box,'',msg)
  action(box,'acceptFront',input?'确认':'是',()=>{
   if(input&&!input.value.trim())return input.focus()
   cancel();yes(input?.value.trim())
  },290,'affirm')
  action(box,'cancelFront',input?'取消':'否',cancel,363,'decline')
 }
 overlay.oncancel=e=>{e.preventDefault();back?.()}
 window.addEventListener('keydown',e=>{
  if(!overlay.open)return
  e.stopImmediatePropagation()
  if(e.key==='Escape'){e.preventDefault();if(!e.repeat)back?.()}
 },true)
 function load(s){
  if(!s)return
  const run=()=>{close();root.hidden=true;restore(s.data)}
  if(paused)prompt('载入游戏','放弃当前进度并载入存档？',run)
  else run()
 }
 function store(name,list,replace,quick=false){
  const record={v:1,name,quick,time:Date.now(),shot,area:game.chapter.area,chapter:game.chapter.name,data:snapshot(game)}
  localStorage.setItem(storage,JSON.stringify([record,...list.filter(r=>r!==replace)]))
 }
 function quickSave(){
  const list=slots()
  try{store('快速存档',list,list.find(s=>s.quick),true)}
  catch{return prompt('无法存档','本地空间不足，请检查浏览器存储设置。',()=>{})}
  pauseMenu()
  make('p',screen.querySelector('.pauseRail'),'saved','快速存档已保存')
 }
 function shelf(save=false){
  show(paused?pauseMenu:close)
  const win=make('section',screen,'saveShelf')
  const list=slots()
  let current=list[0]
  make('strong',win,'shelfTitle',save?'保存':'载入游戏')
  action(win,'closeShelf','',back,9,'closeShelf').setAttribute('aria-label','关闭')
  function write(name,replace){
   try{
    store(name,list,replace,!!replace?.quick)
    shelf(true)
   }catch{notice.textContent='本地空间不足，未写入存档。请检查浏览器存储设置。'}
  }
  if(save)action(win,'newSlot','',()=>prompt('新存档','',name=>write(name),game.chapter.area+' － 第'+game.round+'回合'),80,'newSlot').setAttribute('aria-label','新存档')
  const rows=make('div',win,'slotRows')
  rows.style.top=save?'190px':'66px'
  const preview=make('div',win,'slotPreview')
  const info=make('div',win,'slotInfo')
  const notice=make('div',win,'shelfNotice',list.length?'共 '+list.length+' 个本地存档':'暂无本地存档')
  const submit=action(win,'useSlot',save?'覆盖':'载入游戏',()=>{
   if(!save)load(current)
   else prompt('覆盖存档','确定覆盖所选存档？',()=>write(current.name,current))
  },1279,'useSlot')
  submit.disabled=!current
  const time=s=>{
   const d=new Date(s.time)
   return d.toLocaleTimeString('en-GB')+' '+d.toLocaleDateString('en-GB')
  }
  function select(s){
   current=s
   ;[...rows.children].forEach((r,i)=>r.classList.toggle('sel',list[i]===s))
   info.replaceChildren()
   make('b',info,'',s.name)
   for(const [key,val] of [['所在地点',s.area],['战斗关卡',s.chapter],['当前回合',s.data.state.round],['时间和日期',time(s)]]){
    make('span',info,'',key);make('span',info,'',val)
   }
   if(s.shot?.startsWith('data:image/jpeg;base64,'))preview.style.backgroundImage='url("'+s.shot+'")'
   else preview.removeAttribute('style')
  }
  for(const s of list){
   const row=action(rows,null,'',()=>select(s))
   make('span',row,'','♦  '+s.name);make('time',row,'',time(s))
   row.ondblclick=()=>{if(!save)load(s)}
  }
  if(current)select(current)
  else make('b',info,'','暂无存档')
 }
 function pauseMenu(){
  show(close)
  const rail=make('div',screen,'menuRail pauseRail')
  logo(rail)
  for(const [i,[id,name,fn]] of pauseItems.entries()){
   const b=action(rail,id,name,fn,391+91*i)
   if(id==='quickLoad')b.disabled=!slots().some(s=>s.quick)
  }
 }
 function pause(options,done,preview){
  if(overlay.open)return
  paused=true;release=done;shot=preview
  pauseItems=[
   ['quickSave','快速存档',quickSave],
   ['quickLoad','快速载入',()=>load(slots().find(s=>s.quick))],
   ['pauseSave','保存游戏',()=>shelf(true)],
   ['pauseLoad','载入游戏',()=>shelf()],
   ['toTitle','回主菜单',()=>prompt('回主菜单','你确定要回到主菜单？',()=>location.assign(location.pathname))],
   ['pauseOptions','系统设置',()=>{close();options()}]
  ]
  pauseMenu()
 }
 function mode(on){
  root.classList.toggle('inStory',on);main.hidden=on;story.hidden=!on
 }
 function opening(){
  location.href=new URL(location.pathname.includes('/battle/')?'../QingLuanFeng.html':'./QingLuanFeng.html',location.href).href
 }
 logo(main);logo(story)
 action(main,'playStory','新的开始',()=>mode(true))
 action(main,'BtnLoadGame','旧的回忆',choose)
 action(main,'BtnInfomation','游戏讯息',help)
 action(main,'BtnExit','离开游戏',()=>prompt('离开游戏','你确定要离开游戏？',rest))
 main.append(sound);sound.className='song short'
 action(story,'BtnOpening','青鸾峰 · 新游戏开场',opening)
 action(story,'BtnNewGame','琼华终战',()=>start(-2))
 action(story,'chapSelect','选择关卡',choose)
 action(story,'storyLoad','载入游戏',()=>shelf())
 action(story,'storyBack','返回',()=>mode(false))
 return {pause,loadSlots:()=>shelf(),escape:()=>mode(false),get modal(){return overlay.open}}
}
