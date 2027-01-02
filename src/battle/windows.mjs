import {skills,abilities} from './battle.mjs'
import {restriction,venom} from './affinities.mjs'
import {glyph,skillIcon} from './art.mjs'
import {items,incense,throws,folders,schools,traits,statNames,allocate,remember,wear,transfer,craft,recipes,socket,
 entries,texts,bookKey,changeRank,maxRank,assignSpirit,studyDetails,studyError,study} from './party.mjs'

const $=id=>document.getElementById(id)
import {market,purchase,forge,targets,consignment,exchange,passGear,compareGear} from './expedition.mjs'
const keys=['Escape','i','k','g','m','l','x']
const labels=['暂停菜单','角色与物品栏','技能书','合成','地图','日志','行囊']
const palette=['#1dcbdb','#ff551f','#bc72ff','#95d534','#e7b043','#ea9271']
const at=(x,y,w,h)=>'left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;'
const box=(cls,x,y,w,h,html='',style='')=>'<div class="'+cls+'" style="'+at(x,y,w,h)+style+'">'+html+'</div>'
const btn=(action,title,x,y,w,h,html='',cls='',style='')=>'<button class="'+cls+'" style="'+at(x,y,w,h)+style+'" data-do="'+action+'" aria-label="'+title+'" data-tip="'+title+'">'+html+'</button>'

const face=(pics,u)=>'<img class="face" alt="'+u.name+'" src="'+pics[u.model]+'">'
const silver=i=>'<span class="silver">'+glyph('silver',i)+'</span>'
const heading=(title,x,badge)=>box('panelHeading',x+48,4,580,26,title)+box('cornerBadge',x+7,7,46,46,silver(badge))
const itemPic=k=>bookKey(k)?'<span class="tome">'+icon(bookKey(k))+'</span>':/^309[4-9]$|^3100$/.test(k)?'<span style="display:contents"><span style="display:block;width:100%;height:100%;filter:hue-rotate('+((+k-3094)*48)+'deg)">'+glyph('items',3)+'</span></span>':glyph('items',items[k][1])
const icon=k=>skillIcon(skills[k].id??k)
const sourceByKey=new Map(entries.map(e=>[e.key,e.source]))
export function sourceCost(key){
 const s=sourceByKey.get(key)
 return s?.rage?s.rage+' 气':s?.mp?s.mp+' 神':''
}
function tipSkill(k,describe,book=false,stock=''){
 const s=describe(k)
 const heading=book?'<header><strong>'+s.title+'技能书</strong><span>'+('● '.repeat(s.ap))+'</span></header><div class="bookSpell">'+icon(k)+'<div>学到技能<br><b>'+s.title+'</b></div></div>':'<header>'+icon(k)+'<strong>'+s.title+'</strong><span>'+('● '.repeat(s.ap))+'</span></header>'
 return heading+'<section>'+
 (s.formula!=null?(s.formula?'<b>'+s.formula+'</b><br>':''):s.power?'<b>'+s.power+({phy:' 物理伤害',mag:' 法术伤害',heal:' 治疗'})[s.type]+'</b><br>':'')+s.desc+
 (s.qi?'<br>消耗 '+s.qi+' 气':'')+
 (s.mp?'<br>消耗 '+s.mp+' 神':'')+
 (s.beats?'<br>共 '+s.beats+' 段 · 伤害为整招合计':'')+
 (stock?'<br>'+stock:'')+
 (s.range?'<br>距离 '+s.range+' 米':'')+(s.radius?'　半径 '+s.radius+' 米':'')+
 (s.cooldown?'<br>冷却 '+s.cooldown+' 回合':'')+
 (s.terrainText?'<div class="reaction">'+s.terrainText+'</div>':'')+'</section><small>'+(schools[s.school]||'战术')+(s.school<5?'灵仙术':'')+'</small>'
}
// Silver command silhouettes are drawn at their final 24px size. Keep the
// painted commands sheet for large game art outside the toolbar.
const dockArt=[
 '<path d="M6 4h12v2H6zm0 5h12v2H6zm0 5h12v2H6zm0 5h12v2H6z"/>',
 '<path d="M8 7V5a4 3 0 0 1 8 0v2M5 7Q2 9 2 18l2 2h16l2-2Q22 9 19 7Z"/><path d="M6 6q6-3 12 0l1 12q0 4-14 1Z"/><path d="M5 7q6 12 14 0Z"/><path d="M11 10h2v5h-2z" fill="#dfdbcd"/>',
 '<g transform="rotate(25 12 12)"><path d="M5 4h14v17H5q-2 0-2-2V6Z"/><path fill="#453e3b" d="M6 3h13v15H6z"/><path d="M4 19h14v2H4Z"/><path stroke="#aa9b84" d="M6 4v13"/></g>',
 '<path d="M10 6h4v15h-4Z"/><path d="M3 3h17l1 9h-5V9H8v3H3Z"/><path d="M5 5h13" stroke="#cfcbc4"/>',
 '<path d="M1 12 12 2l11 10-11 10Z"/><path fill="#443b35" d="M12 4v16l-3-8Zm-9 8h18l-9-3Z"/><path fill="#ceb988" d="M12 1 9 10l3-2 3 2Z"/>',
 '<path d="M6 3h13q3 0 2 5h-5l3 10q0 3-3 3H4q-3 0-2-5h7L5 7Z"/><path d="M6 4h13M9 8h5m-4 3h4m-3 3h4M5 17h10" stroke="#443938" fill="none"/>',
 '<path d="m12 1 3 7 7 4-7 3-3 8-3-8-7-3 7-4Z"/><path d="M12 2v19l-3-9Z" fill="#f4ede7"/><path d="m13 4 2 8-2 8Z" fill="#665856"/>'
]
const dockIcon=i=>'<svg class="dockIcon" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="dock'+i+'" x2="0" y2="1"><stop stop-color="#dedbd6"/><stop offset=".5" stop-color="#736e6c"/><stop offset="1" stop-color="#c4bfbb"/></linearGradient></defs><g stroke="#1b1614" stroke-width=".95" stroke-linejoin="round" fill="url(#dock'+i+')">'+(dockArt[i]||'<path fill="none" stroke="#aba6a1" stroke-width="2.6" d="M6 13V9a6 6 0 1 1 12 0'+(i===7?'v4':'')+'"/><path d="M4 11h16v11H4Z"/><path fill="#130e0c" d="M10 16a2 2 0 1 1 4 0l-1 1v3h-2v-3Z"/>')+'</g></svg>'
let locked=false,dragSlot=null
export function drawBar(u,current,busy,portraits,select,system){
 const bar=abilities(u),start=u.formal&&u.page===2?29:0
 const tool=(k,label,body,cls='')=>'<button data-do="'+k+'" aria-label="'+label+'" data-tip="'+label+'" class="'+cls+'">'+body+'</button>'
 $('tools').innerHTML=tool('i',u.name,face(portraits,u),'leader')+
  keys.map((k,i)=>tool(k,labels[i],dockIcon(i)+'<span>'+(i?k.toUpperCase():'Esc')+'</span>','dock')).join('')+
  tool('lock',locked?'解锁快捷栏':'锁定快捷栏',dockIcon(locked?7:8),locked?'lit':'')+
  tool('page',u.page===1?'切换至技能':u.formal&&!u.page&&bar.length>29?'更多招式':'切换至消耗品',(u.page||0)+1,'page')
 if(u.page===1){
  $('skills').innerHTML=(u.formal?['tonic','3006','fruit']:['tonic','dew','fruit']).map((k,j)=>{
   const denied=u.turn?.item||u.status.seal||u.status.forbid||(k==='tonic'||k==='fruit')&&venom(u)===7
   const n=u.bag.reduce((sum,s)=>sum+(s.key===k?s.n:0),0)
   return '<button data-do="quick/'+k+'" data-tip="'+items[k][0]+' · '+items[k][3]+'" class="slot" '+(denied||!n||busy||!u.ap?'disabled':'')+'>'+itemPic(k)+'<sub>'+(j+1)+'</sub><small>'+n+'</small></button>'
  }).join('')+'<button data-do="page" class="slot">返回</button>'
  return
 }
 $('skills').innerHTML=Array.from({length:29},(_,j)=>{
  const k=bar[start+j],s=system?.skill(u,skills[k])??skills[k],cd=u.cooldowns[k]
  const sword=s?.effect==='sword',needs=sword&&!u.status.sword
  const stock=incense(u,s)
  const blocked=s?restriction(u,s):''
  const off=blocked||stock?.missing||busy||u.enemy||!s||u.ap<s.ap||!u.ap||u.used.has(k)||cd||needs
  return '<button data-stock="'+(blocked||stock?.text||'')+'" data-slot="'+(start+j)+'" draggable="'+!!(k&&!locked&&!busy&&!u.enemy)+'" class="slot '+(k===current?'chosen ':'')+(off?'off':sword?'swordReady':'')+'" aria-disabled="'+!!off+'" '+(k?'aria-label="'+s.title+(needs?' · 需五灵归宗':'')+'" data-key="'+k+'"':'')+'>'+
   (k?icon(k):'')+'<sub>'+('1234567890-'[j]||'')+'</sub>'+(cd?'<strong>'+cd+'</strong>':'')+'</button>'
 }).join('')
 for(const node of $('skills').children){
  const k=node.dataset.key,i=+node.dataset.slot
  node.onclick=()=>{if(node.getAttribute('aria-disabled')==='false')select(k)}
  node.ondragstart=e=>{dragSlot=i;e.dataTransfer.setData('text/plain',String(i));hideTip()}
  node.ondragover=e=>e.preventDefault()
  node.ondragend=()=>{dragSlot=null}
  node.ondrop=e=>{
   e.preventDefault()
   if(locked||busy||u.enemy||dragSlot==null)return
   ;[bar[i],bar[dragSlot]]=[bar[dragSlot]||null,bar[i]||null];dragSlot=null
   drawBar(u,current,busy,portraits,select,system)
  }
 }
}
function hideTip(){$('tooltip').hidden=true}
function tooltips(e,describe){
 const node=e.target.closest('[data-key],[data-tip]'),t=$('tooltip')
 if(!node||dragSlot!=null)return hideTip()
 if(node.closest('.bookMenu')||document.querySelector('.bookMenu'))return hideTip()
 if(node.dataset.book){
  t.innerHTML=tipSkill(node.dataset.book,describe,true)+'<div class="studyFacts"></div>'
  const facts=t.querySelector('.studyFacts'),state=document.createElement('b')
  facts.append(document.createTextNode(node.dataset.tip),document.createElement('br'))
  state.className=node.dataset.blocked?'unavailable':'available'
  state.textContent=node.dataset.reader
  facts.append(state)
 }
 else if(node.dataset.key)t.innerHTML=tipSkill(node.dataset.key,describe,false,node.dataset.stock)
 else t.textContent=node.dataset.tip
 t.hidden=false
 const b=node.getBoundingClientRect()
 const x=Math.min(innerWidth-t.offsetWidth-6,Math.max(5,b.left+b.width/2-t.offsetWidth/2))
 const beside=node.dataset.book&&b.left>t.offsetWidth+18
 t.style.left=(beside?b.left-t.offsetWidth-12:x)+'px'
 const top=beside?b.top-t.offsetHeight*.35:b.top>t.offsetHeight+8?b.top-t.offsetHeight-5:b.bottom+5
 t.style.top=Math.max(4,Math.min(innerHeight-t.offsetHeight-4,top))+'px'
}
// Keep original arts on the wooden rail. Only connected nodes spend insight.
function insightMap(game,u,portraits,pending){
 const sys=game.system,focus=pending?.hero===u?pending:null
 const node=(i,j)=>sys.insight(u,i,j)
 const selection=focus?.name&&node(focus.i,focus.n)
 const art=u.artInfo.find(a=>a.id===focus?.art)
 const emblems={
  101:[5501,5500,5502,5019,5503,5504,5506,5013,5505],
  103:[5508,5023,5019,5512,5508,5512,5507,5511,5008],
  106:[5513,5022,5516,5514,5515,5005,5518,5517,5014],
  105:[5520,5028,5025,5521,5523,5524,5519,5522,5523]
 }
 const rail=u.artInfo.map(a=>'<button data-do="artDetail/'+a.id+'" class="sourceArt '+(a.missing.length?'sealed ':'')+(a===art?'picked':'')+'" aria-label="'+a.name+'" data-tip="'+a.name+'">'+skillIcon(a.id)+'</button>')
 const mid=Math.ceil(rail.length/2)
 const header='<header><span>'+rail.slice(0,mid).join('')+'</span><span class="pathRoot portraitCell reader">'+face(portraits,u)+'</span><span>'+rail.slice(mid).join('')+'</span></header>'
 // Centre each rank on its branch. Leave a gap under the illustration for its
 // caption, so the engraved spine never needs to bend around the text.
 const origin=326,pitch=196,start=249,step=128
 const locate=(x,y)=>'style="left:'+x+'px;top:'+y+'px"'
 let ink='',nodes=''
 function link(d,x,y,state){
  ink+='<g class="branchLine '+state+'"><path d="'+d+'"/><path class="inlay" d="'+d+'"/>'+
   '<use href="#pathStud" x="'+x+'" y="'+y+'"/></g>'
 }
 for(const [i,branch] of sys.trees[u.model].entries()){
  const side=i-1,x=origin+side*pitch
  const active=selection&&focus.i===i
  const mark=rank=>u.paths[i]>=rank?'lit':active&&focus.n>=rank?'preview':''
  const fork=side?'M326 127H'+(x-side*10)+'l'+(side*10)+' 10V164':'M326 100V164'
  link(fork,(x+origin)/2,127,mark(1))
  nodes+='<strong class="pathTitle" '+locate(x,166)+'>'+branch[0]+'</strong>'
  for(let j=1;j<=3;j++){
   const {name,done,reason}=node(i,j)
   const picked=active&&focus.n===j,cy=start+(j-1)*step
   const top=j===1?184:cy-step+66
   link('M'+x+' '+top+'V'+(cy-34),x,(top+cy-34)/2,mark(j))
   const state=done?'已悟':reason?'未解锁':'可领悟'
   const badge=done?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12L10 19 22 5"/></svg>':j
   nodes+='<button data-do="path/'+i+'/'+j+'" class="insightNode '+(done?'learned':reason?'sealed':'available')+(picked?' picked':'')+'" aria-label="'+name+' · '+state+' · '+j+' 点" aria-pressed="'+!!picked+'" '+locate(x,cy)+'>'+
    skillIcon(emblems[u.model][i*3+j-1])+'<em>'+badge+'</em><span class="pathName">'+name+'</span></button>'
  }
 }
 const lines='<svg class="branchSpines" aria-hidden="true" viewBox="0 0 652 770"><defs><g id="pathStud">'+
  '<path d="M0 -8L6 0 0 8 -6 0Z" fill="currentColor" stroke="#45362c" stroke-width="1.5"/>'+
  '<path d="M0 -6L-4 0H0Z" fill="#fff3cc"/></g></defs>'+ink+'</svg>'
 const reset=focus?.reset,canReset=game.explore&&(sys.safe||sys.trial)&&u.paths.some(Boolean)
 const ok=reset?canReset:selection&&!selection.done&&!selection.reason
 let title='感悟修行',detail='三条分支可分别修习，每支依次消耗 1、2、3 点。选择感悟查看效果，点上方特技查看解锁条件。'
 if(selection){
  title=selection.name+'　·　'+(selection.done?'已领悟':selection.n+' 点')
  detail=selection.hint+(selection.reason?'<br><span class="pathLock">'+selection.reason+'</span>':'')
 }else if(art){
  const k=Object.keys(skills).find(k=>skills[k].id===art.id)
  title=art.name+'　·　'+(art.passive?'被动':'专属特技')
  detail=(art.passive?'对兽类物理伤害提高 10%':sys.skill(u,skills[k]).desc)+'<br>'+(art.missing.join(' · ')||'已解锁')
 }else if(reset){
  title='重置感悟'
  detail='退回'+u.name+'已投入的 '+(u.insights-u.available)+' 点感悟。已学招式保留。'
 }
 const action=(cmd,label)=>'<button class="insightConfirm" data-do="'+cmd+'">'+label+'</button>'
 return '<section class="insightMap">'+lines+header+nodes+
  '<article><strong>'+title+'</strong>'+(ok?action('confirmPath',reset?'确认重置':'领悟「'+selection.name+'」'):canReset?action('refundPath','重置感悟'):'')+
  '<p>'+detail+'</p></article></section>'
}

export function windows({game,portraits,illustrations,mountModel,locate,atlas,panel,redraw,lock,pause,resume,replay,aimItem,allow=()=>true,signal}){
 const desk=$('desk'),veil=$('veil'),team=game.units.filter(u=>!u.enemy)
 document.documentElement.style.setProperty('--vitals','url("'+(window.localBattle?.['vitals.svg']||'./vitals.svg')+'")')
 document.documentElement.style.setProperty('--target','url("'+(window.localBattle?.['target.svg']||'./target.svg')+'")')
 for(const name of ['journal','codex','items','techniques','spells','emblems','commands','walnut','paper','clasp','compass','silver','satchel','enamel']){
  if((name==='journal'||name==='codex')&&!allow('l'))continue
  const url=window.localBattle?.[name+'.png']||'./'+name+'.png'
  document.documentElement.style.setProperty('--'+name,'url("'+url+'")')
  new Image().src=url
 }
 function size(){
  const scale=Math.min(innerWidth/1920,innerHeight/1080)
  desk.style.transform='translate(-50%,-50%) scale('+scale+')'
 }
 size();window.addEventListener('resize',size,{signal})
 let view='',u=team[0],tab=0,school=-1,category=-1,all=true,sort=false,min=false,left=true,right=true,split=null,illustrated=false,
  jump=0,zoom=1,offset=[0,0],marker=null,notice='',noticeTimer,ingredients=[],craftTab=1,craftCat=-1,companion=false
 let reading=null
 function dismiss(){
  if(reading?.paper){
   const {paper,markup,heading,title}=reading
   paper.innerHTML=markup;heading.textContent=title
  }
  reading=null;desk.querySelector('.bookMenu')?.remove()
 }
 function menu(from,stack,node,event){
  dismiss();hideTip()
  const k=bookKey(stack.key),error=studyError(game,u,k)
  reading={from,stack,k,reader:u,event:{clientX:event.clientX,clientY:event.clientY}}
  const paper=desk.querySelector('.parchment'),heading=desk.querySelector('.tabHeader')
  if(paper&&heading&&u.studyByBook){
   Object.assign(reading,{paper,heading,markup:paper.innerHTML,title:heading.textContent})
   const d=studyDetails(u,k)
   const row=(a,b)=>'<div><span>'+a+'</span><b>'+b+'</b></div>'
   heading.textContent='五灵　·　'+u.name
   paper.innerHTML=spiritRows(u,k)+'<br>'+row(skills[k].title,'需 '+d.price+' 点')+
    row('同系抵扣',d.credit+' 点')+row('另付仙灵点',d.due+' 点')+
    row('同系已学',d.threshold?d.invested+' / '+d.threshold:'无要求')+row('前置仙术',d.parent||'无')+
    '<p>'+(error||'耗书一册，余 '+(u.spirit-d.due)+' 仙灵点。')+'</p>'
  }
  const rect=desk.getBoundingClientRect(),b=node.getBoundingClientRect(),scale=rect.width/1920
  const x=Math.max(0,Math.min(1660,((event.clientX||b.right)-rect.left)/scale))
  const list=[['learn','学习技能',error],...team.filter(v=>v!==from).map(v=>['send/'+v.id,'交给'+v.name]),...(stack.n>1?[['divide','拆分']]:[]),['dismiss','取消']]
  const y=Math.max(0,Math.min(1050-list.length*38,((event.clientY||b.bottom)-rect.top)/scale))
  const buttons=list.map(([cmd,label,disabled])=>'<button data-do="'+cmd+'" '+(disabled?'disabled':'')+'>'+label+(cmd==='learn'?'<small>'+u.name+'</small>':'')+'</button>').join('')
  const reason=error?'<div class="learnBlock">'+error+'</div>':''
  const height=list.length*38+16+(error?60:0)
  desk.insertAdjacentHTML('beforeend',box('bookMenu',x,Math.min(1068-height,y),250,height,buttons+reason))
 }
 function status(text){
  notice=text;clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>{notice='';$('notice')?.remove()},1900)
 }
 function close(){
  pending=null
  if(!view)return
  dismiss();hideTip();view='';veil.hidden=true;desk.innerHTML='';split=null;pause(false);resume()
 }
 function open(k,inspect){
  if(!allow(k))return
  if(reading&&k==='Escape')return dismiss()
  dismiss();hideTip()
  if(k==='j'){if(!$('sceneTalk').hidden||lock()||game.actor.enemy||game.result)return;if(view)close();return replay()}
  if(k==='Escape'){if(view)close();else panel();return}
  if(k==='lock'){locked=!locked;redraw();return}
  if(k==='page'){if(game.actor.enemy||lock())return;game.actor.page=game.actor.page===1?0:!game.actor.page&&game.actor.formal&&game.actor.bar.length>29?2:1;redraw();return}
  if(view===k)return close()
  if(!view){
   if(lock()||game.result||game.actor.enemy)return
   u=game.actor;pause(true)
  }
  if(k==='i'){left=true;right=!inspect;min=false;if(inspect){u=inspect;tab=0}}
  if(k==='g'){companion=view==='k';ingredients=[];selection=gearChoice=0}
  split=null;notice='';view=k;jump=0;veil.hidden=false;render()
 }
 function memory(){
  const slots=u.formal?36:u.capacity
  const learned=u.known.filter(k=>school===-1||skills[k].school===school)
  function cell(k,side,i){
   const a=side==='add',x=(a?447:1036)+i%6*74,y=350+Math.floor(i/6)*74
   if(!k)return box('empty',x+6,y+6,56,56)
   const checked=a&&u.memory.includes(k)
   return btn(side+'/'+k,skills[k].title,x,y,68,68,icon(k)+(checked?'<em aria-label="已记忆"></em>':''),'glyph')
    .replace('data-tip=', 'data-key="'+k+'" data-tip=')
  }
  return box('sheet silkBook',283,0,1354,1013)+
   box('leaves',302,244,1316,713,'<div></div><div></div>')+
   box('cornerBadge',290,7,46,46,silver(5))+
   box('tabHeader',320,40,518,39,'五灵与特技')+
   btn('close','关闭',1586,7,44,44,'','seal')+btn('prev','上一人',891,59,25,71,'','seal')+btn('next','下一人',1004,59,25,71,'','seal')+
   box('portraitCell reader',917,38,86,111,face(portraits,u))+
   box('bookName',1089,40,405,39,u.name)+
   box('sectionTitle',292,196,668,54,'已习招式')+
   box('sectionTitle',960,196,668,54,'出战招式')+
   box('school',420,85,320,50,schools.map((s,i)=>'<button data-do="filter/'+i+'" data-tip="'+s+'" aria-label="'+s+'" style="--color:'+palette[i]+'" class="'+(school===i?'lit':'')+'">'+glyph('emblems',i)+'</button>').join(''))+
   btn('filter/-1','全部',538,143,83,34,'全部','plainSeal '+(school<0?'lit':''))+
   box('note memoryCost',450,308,434,32,u.formal?'点击已学招式加入快捷栏':'技能消耗 <b>1 记忆</b>')+box('note',1036,308,420,32,u.formal?'点击移出快捷栏':'记忆槽')+
   box('memoryCount',1230,260,303,38,u.formal?'已配置 '+u.memory.length+' 招':'占用记忆槽　'+u.memory.length+' / '+u.capacity)+
   (learned.length?learned.map((k,i)=>cell(k,'add',i)).join(''):box('noneLearned',437,391,452,60,'尚未习得此系仙术'))+
   Array.from({length:slots},(_,i)=>cell(u.memory[i],'remove',i)).join('')+
   box('gifts',1037,350+74*Math.ceil(slots/6),456,164,
    (u.model==='101'?'<div class="passive" data-tip="猎兽 · 2 级起对兽类物伤提高 10%（被动）">'+skillIcon(5500)+'猎兽　·　被动</div>':''))+
   btn('reset',u.formal?'清空快捷栏':'清空全部记忆',1138,946,292,34,u.formal?'清空快捷栏':'清空全部记忆','plainSeal resetSeal')
 }
 function spiritRows(h,book){
  if(h.studyByBook){
   const {spent,reserved,allocated}=studyDetails(h,'ice')
   const canEdit=game.explore&&!game.result&&h.hp
   const lines=allocated.map((n,i)=>{
    const name=schools[i]+'灵'
    const step=(delta,label,ok)=>{
     const tip=(delta>0?'投入':'退还')+' 1 点'+name
     return '<button data-do="spirit/'+i+'/'+delta+'" data-tip="'+tip+'" aria-label="'+tip+'" '+(canEdit&&ok?'':'disabled')+'>'+label+'</button>'
    }
    return '<div class="elementRow'+(book&&skills[book].school===i?' raised':'')+'"><span data-tip="'+name+'已学 '+spent[i]+' 点，可退 '+reserved[i]+' 点">'+glyph('emblems',i)+name+'</span>'+
     '<b>'+n+'</b>'+step(-1,'−',reserved[i]>0)+step(1,'+',h.spirit>0&&n<36)+'</div>'
   }).join('')
   const learned=texts.filter(t=>h.known.includes(t.key)).map(t=>'<div data-key="'+t.key+'"><span>'+icon(t.key)+t.name+'</span></div>').join('')
   return '<div>可用仙灵点<b>'+h.spirit+'</b></div><br>'+lines+
    '<p class="spiritRule">'+(canEdit?'学书先用同系投入，差额从可用点补足。已用于学书的点数不可退。':'战斗中无法分配仙灵点。')+'</p>'+
    (book?'':'<p>已学仙术</p>'+(learned||'<p>尚未习得</p>'))
  }
  return schools.slice(0,5).map((name,i)=>{
   const rank=h.ranks[i]
   const step=(cmd,label,ok)=>'<button data-do="'+cmd+'/'+i+'" '+(ok?'':'disabled')+'>'+label+'</button>'
   return '<div><span>'+glyph('emblems',i)+name+'灵</span><b>'+rank+' 阶</b>'+step('refund','−',rank>0&&!texts.some(t=>t.school===i&&t.rank===rank&&h.known.includes(t.key)))+step('invest','+',h.spirit&&rank<maxRank)+'</div>'
  }).join('')+'<p>可分配 '+h.spirit+' 点</p>'
 }
 const base=[[705,59,110,77,101,100,68],[607,73,39,66,133,74,79],[552,201,52,62,74,82,101],[631,87,81,83,112,86,85]]
 const nodes=[
  [['猎手','定射','主动移动前，首次弓技伤害提高 10%。'],['游猎','游射','弓技命中后，下一点行动可在平地移动 3.75 米。'],['勇武','协攻','弓技命中本轮已被队友击中的目标，回 3 气。']],
  [['身法','轻足','移动的第一点行动忽略泥砂的额外消耗。'],['奇袭','绕背','近战背击额外削减 4 点定力。'],['机巧','巧取','搜囊成功后可查看敌人剩余消耗品。']],
  [['仁心','扶危','为精低于三成的目标治疗时，疗效提高 15%。'],['灵音','余韵','首次有效群体增益返还最多 5 神，特技则返还最多 2 气。'],['幻梦','察隙','攻击已有弱化的目标，额外削减 3 点定力。']],
  [['守心','固守','未移动时，回合结束恢复 5 定力。破定时无效。'],['剑诀','识隙','近击防御降低的敌人，额外削减 4 点定力。'],['御剑','剑围','三才朝元可缩小半径 0.5 米以避免破冰。']]
 ]

 // Level 10 from UpgradeData (101, 103, 106, 105). Preview never changes combat stats.
 const pages=['属性','感悟','五灵','特技','状态']
 let pending=null
 function sheetCopy(member,tab){
  const h=['101','103','106','105'].indexOf(member.model),r=base[h],learned=new Set(member.insightPreview)
  const insight=nodes[h]
  const row=(name,value,tip='',mark='',action='')=>'<div'+(tip?' data-tip="'+tip+'"':'')+'><span>'+mark+name+'</span><b>'+value+'</b>'+action+'</div>'
  const group=rows=>rows.join('')
  if(member.formal){
   const a=member,sys=game.system
   const line=(name,key)=>{const v=a.breakdown[key]
    return row(name,v.value,'基础 '+v.base+'　装备 '+v.gear+'　修习 '+v.learned+'　状态 '+v.rate+'%')}
   const action=(key,name,tip,disabled=false)=>'<button data-do="'+key+'" data-tip="'+tip+'" aria-label="'+tip+'" '+(disabled?'disabled':'')+'>'+name+'</button>'
   const titles=['等级 '+a.level+'　·　'+a.name,'感悟　余 '+a.available+' 点','五灵　·　'+a.name,'特技　·　'+a.name,'状态　·　本场']
   let content=''
   if(tab===0){
    content=row('全队经验',a.nextXp?a.xp+' / '+a.nextXp:'已满级')+row('精',a.hp+' / '+a.max)+row('气',a.qi+' / 100')+
     row('神',a.mp+' / '+a.maxMp)+row('定力',a.resolve+' / '+a.resolveMax)+
     group(['wu','defense','speed','luck','ling'].map((key,i)=>line('武防速运灵'[i],key)))+
     row('感悟点',a.available,'分支强化','',action('preview/1','›','查看感悟'))+
     row('仙灵点',a.spirit,'背包右键书册学习','',action('preview/2','›','查看五灵'))+
     '<p class="spiritRule">悬停属性可查看等级、装备与状态的加成。</p>'
    if(a.nextXp){
     const next=sys.party.panel(a.model).next
     content+='<p class="spiritRule">下一级基础属性<br>'+['wu','defense','speed','luck','ling'].map((k,i)=>'武防速运灵'[i]+next[k].base).join('　')+'</p>'
    }
   }else if(tab===1){
    content=insightMap(game,a,portraits,pending)
   }else if(tab===2){
    content=group(['water','fire','thunder','wind','earth'].map((k,i)=>line(schools[i]+'灵',k)))+'<br>'+spiritRows(a)
   }else if(tab===3){
    content=group(a.artInfo.map(t=>row(t.name,t.missing.length?'未满足':t.passive?'被动':sourceCost(Object.keys(skills).find(k=>skills[k].id===t.id)),
     t.missing.join('、')||'条件已满足',t.passive?skillIcon(5500):glyph('techniques',t.id-5501))))+
     '<p class="spiritRule">等级或剧情解锁本人的特技。悬停查看所需武器与状态。</p>'
   }else{
    content=row('精',a.hp+' / '+a.max)+row('气',a.qi)+row('神',a.mp)+row('定力',a.resolve+' / '+a.resolveMax)+row('借机攻击',a.react?'可用':'已用')+
     group(Object.entries(a.status).map(([k,n])=>row(traits[k]||k,n+' 回合')))+group(a.talents.map(k=>row(k,'已领悟')))
   }
   return {title:titles[tab],paper:content}
  }
  const weapon=member.equip['武器']
  const scores=r.slice(2)
  const captions=['影响普攻和物理特技','影响受到的物理伤害','影响下轮出手次序','与对手的运共同决定暴击率','影响仙术伤害和治疗量']
  const statLabels=['武','防','速','运','灵']
  const art=member.known.filter(k=>skills[k]?.school===5)
  const title=['属性　·　十级试算','感悟试算　余 '+(2-learned.size)+' 点','五灵　·　'+member.name,'特技　·　'+member.name,'状态　·　本场'][tab]
  let paper=''
  if(tab===0){
   paper=group(statLabels.map((name,i)=>row(name,scores[i],captions[i]+'。十级基础 '+scores[i]+'，未计装备与增益。',silver([9,13,10,11,4][i]))))+
    '<br>'+row('精上限',r[0],'十级基础精，当前战斗数值见状态页。',silver(8))+
    row('神上限',r[1],'施展仙术消耗神。',silver(5))+
    row('气上限',100,'施展特技消耗气。',silver(2))+
    row('定力上限',60,'战术设计值。定力保护强控制，受伤直接扣精。',silver(14))+
    row('平地移动','2.5 米 / AP')+row('高地增伤','25%')+row('行动上限','6 AP')+
    '<br>'+row('感悟点',2-learned.size,'打开感悟页试算。',silver(11),'<button data-do="preview/1" aria-label="分配感悟点">›</button>')+row('仙灵点',member.spirit,'在背包内右键仙术书学习。',silver(5),'<button data-do="preview/2" aria-label="查看五灵投入">›</button>')+
    row('专属特技',art.length+(h===0?1:0))+
    row('已习仙术',texts.filter(t=>member.known.includes(t.key)).length)
  }else if(tab===1){
   paper=group(insight.map(([path,name,tip],i)=>{
    const done=learned.has(i)
    const toggle='<button data-do="insight/'+i+'" aria-label="'+(done?'退回':'领悟')+name+'" data-tip="'+tip+'" '+(!done&&learned.size>=2?'disabled':'')+'>'+(done?'−':'+')+'</button>'
    return row(path+' · '+name,done?'已悟':'1 点',tip,silver([9,10,11][i]),toggle)
   }))+'<br>'+insight.map(([,name,tip])=>'<p>'+name+'　'+tip+'</p>').join('')
   if(h===0)paper+=row('飞羽箭',learned.has(0)?'132 → 145':'132','十级武 110，对手防 70。平地首发，不计装备和暴击。')
   paper+='<p>试算可退点，不影响本场结算。</p>'
  }else if(tab===2){
   paper=spiritRows(member)
  }else if(tab===3){
   paper=(h===0?row('猎兽','被动','2 级起对兽类物伤提高 10%。',glyph('emblems',6)):'')+
    group(art.map(k=>row(skills[k].title,sourceCost(k),skills[k].desc+'　'+skills[k].ap+' AP',glyph('techniques',skills[k].id-5501))))+
    '<p>气耗取自原招。本场按行动点结算。</p>'
  }else{
   paper=row('精',member.hp+' / '+member.max)+row('行动点',member.ap+' / 6')+
    row('物理护甲',member.armor+' / '+member.capA,'本场规则',glyph('emblems',7))+
    row('魔法护甲',member.ward+' / '+member.capW,'本场规则',glyph('emblems',8))+
    row('武器',weapon?items[weapon][0]:'未装备')+row('借机攻击',member.react?'可用':'已用')+
    row('受控',member.stun+' 回合')+group(Object.entries(member.status).map(([k,n])=>row(traits[k]||k,n+' 回合')))
  }
  return {title,paper}
 }

 function legacyStats(){
  const tabs=['属性','五灵','生存能力','天赋','标签']
  const rows=(pairs)=>pairs.map(([a,b])=>{
   const badge={'物理护甲':7,'魔法护甲':8,'猎兽':6}[a]
   return '<div><span>'+(badge===undefined?'':glyph('emblems',badge))+a+'</span><b>'+b+'</b></div>'
  }).join('')
  const list=statNames.map((k,i)=>'<div><span>'+silver([9,10,4,8,5,11][i])+k+'</span><b>'+u.stats[i]+'</b><button data-do="stat/'+i+'" data-tip="'+['近战伤害 +3','远程物伤 +3','法伤与治疗 +3','生命上限 +8','记忆槽 +1','法甲上限 +4'][i]+'" '+(u.points?'':'disabled')+'>+</button></div>').join('')
  const values=[
   list+'<br>'+rows([['近击伤害',32+3*(u.stats[0]-10)+(u.equip['武器']?6:0)],['高地加成','25%'],['背刺加成','50%'],['物理护甲',u.armor+'/'+u.capA],['魔法护甲',u.ward+'/'+u.capW],['移动','2.5 m/AP'],['生命值',u.hp+'/'+u.max],['行动点',u.ap+'/6'],['记忆槽',u.memory.length+'/'+u.capacity]]),
   spiritRows(u),
   rows([['借机攻击',u.react?'可用':'已用'],['免受控制',u.ward?'法甲保护':'无'],['受控',u.stun+' 回合'],...Object.entries(u.status).map(([k,n])=>[traits[k],n+' 回合'])]),
   rows([[u.model==='101'?'猎兽':'专属特技',u.title],['借机攻击','每轮一次']])+'<p>敌人离开近战范围时，自动发动一次攻击。</p>',
   [[u.name,'主角团　·　'+game.chapter.area],...u.known.filter(k=>skills[k].school===5).map(k=>[skills[k].title,skills[k].desc])]
    .map(([name,text])=>'<section class="tagEntry"><h3>'+name+'</h3><p>'+text+'</p></section>').join('')
  ]
  return {title:tab===0?'可用　'+u.points:tabs[tab],paper:values[tab],tabs}
 }
 function stats(){
  const pal=u.formal||game.growth==='qionghua'
  const {title,paper,tabs=pages}=pal?sheetCopy(u,tab):legacyStats()
  const slots=u.formal?[['头部',470,237],['身体',343,400],['饰品',598,472],['武器',407,758],['足部',539,758]]:[['头盔',470,237],['衣甲',343,400],['戒指',598,472],['武器',435,758]]
  const frame=box('sheet cabinet',0,0,676,1013)+heading('角色界面',0,13)+
   btn('hideLeft','关闭角色界面',626,6,44,44,'','seal')+team.map((h,i)=>btn('who/'+i,h.name,159+i*92,37,84,104,face(portraits,h),'portraitCell '+(h===u?'current':''))).join('')+
   box('nameplate nameRail',10,155,656,28,u.name+'　·　'+(game.locationName||game.chapter.area))+
   tabs.map((s,i)=>btn('tab/'+i,s,6+i*67,185,65,46,silver(i+8),'tabIcon '+(tab===i?'lit':''))).join('')+
   (u.formal&&tab===1?box('tabHeader',338,184,331,48,title):'')
  if(u.formal&&tab===1)return frame+box('parchment insightSheet',12,233,652,770,paper)
  return frame+box('tabHeader',5,232,332,40,title)+box('tabHeader',338,184,331,48,'装备')+
   box('parchment',19,272,318,734,paper)+
   box('equipment',338,233,331,769,(illustrated?'<img class="bust" alt="'+u.name+'" src="'+illustrations[u.model]+'">':'')+
    '<p><span>'+(pal?'本场精':'生命值')+'<b>'+u.hp+'/'+u.max+'</b></span><span>行动点<b>'+u.ap+'</b></span><span>'+(u.formal?'定力<b>'+u.resolve+'/'+u.resolveMax:'记忆槽<b>'+u.memory.length+'/'+u.capacity)+'</b></span></p>')+
   btn('illustration',illustrated?'查看全身模型':'左右拖动旋转 · 点击查看立绘',413,333,182,374)+
   slots.map(([slot,x,y],i)=>{const k=u.equip[slot];return btn('unequip/'+slot,k?items[k][0]+'　卸下 · '+items[k][3]:slot,x,y,67,67,k?itemPic(k):silver([13,14,15,0,8][i]),'socket '+(k?'worn':'vacant'))}).join('')
 }
 const folded=new Set()
 function bagHeading(v){
  const open=!folded.has(v.id)
  // Money is pooled. Filtering a bag or changing the leader never reallocates it.
  const burden=v.burden
  const measured=Number.isFinite(burden?.current)&&Number.isFinite(burden?.limit)
  const load=measured?burden.current+'/'+burden.limit:'—/—'
  const hint=measured?'负重　'+load:'尚无物品重量和负重上限'
  return '<h3><button data-do="fold/'+v.id+'" aria-expanded="'+open+'">'+silver(7)+
   '<span class="bagOwner">'+v.name+'的背包</span>'+
   '<span class="purse" data-tip="全队共享金钱，切换背包不会改变余额" aria-label="全队共享金钱 '+game.gold+'">'+game.gold+'</span>'+
   '<span class="burden" data-tip="'+hint+'" aria-label="'+hint+'">'+load+'</span>'+
   '<i class="foldArrow" aria-hidden="true"></i></button></h3>'
 }
 function inventory(){
  const people=all?[u,...team.filter(v=>v!==u)]:[u]
  return box('sheet cabinet',1244,0,676,min?185:1013)+heading('物品栏',1244,7)+
   box('controlRail',1253,154,658,30)+
   btn('hideRight','关闭物品栏',1870,6,44,44,'','seal')+btn('min',min?'展开物品栏':'收起物品栏',1826,6,44,44,'',min?'seal minimized':'seal')+
   box('money',1584,28,225,26,'<span>总金钱</span><span class="purse">'+game.gold+'</span>')+
   folders.map((s,i)=>btn('cat/'+i,s,1409+i*51,64,41,41,silver(i),'tabIcon '+(i===category?'lit':''))).join('')+
   btn('cat/-1','全部',1542,115,82,32,'全部','plainSeal '+(category<0?'lit':''))+
   btn('team','显示全队物品',1368,154,206,28,'<i>'+(all?'✔':'')+'</i>显示全队物品','checkTeam')+
   btn('arrange','自动整理',1609,154,129,28,'自动整理','plainSeal')+btn('sort','排序',1751,154,126,28,'排序','plainSeal '+(sort?'lit':''))+
   (min?'':box('bags',1257,188,640,818,people.map(v=>{
    const a=v.bag.filter(s=>category<0||items[s.key][2]===category)
    if(sort)a.sort((x,y)=>items[x.key][0].localeCompare(items[y.key][0],'zh'))
    return bagHeading(v)+'<div class="bagGrid" '+(folded.has(v.id)?'hidden':'')+'>'+
     Array.from({length:Math.max(22,Math.ceil(a.length/11)*11)},(_,i)=>{
      const s=a[i]
      if(s&&bookKey(s.key)){
       const key=bookKey(s.key),error=studyError(game,u,key)
       const d=studyDetails(u,key)
       const cost=u.studyByBook?'仙灵点　'+u.spirit+' / 另付 '+d.due+(d.credit?'　同系抵扣 '+d.credit:'')+(d.threshold?'<br>'+schools[skills[key].school]+'系投入　'+d.invested+' / '+d.threshold:'')+(d.parent?'<br>前置仙术　'+d.parent:''):items[s.key][3]
       const note=u.name+'　'+(error==='已学会'?'已掌握此技能':error||'可以学习')
       return '<button data-do="item/'+v.id+'/'+v.bag.indexOf(s)+'" data-book="'+key+'" aria-label="'+items[s.key][0]+'" data-tip="'+cost.replaceAll('<br>','\n')+'" data-reader="'+note+'" data-blocked="'+(error?'1':'')+'" draggable="true">'+itemPic(s.key)+(s.n>1?'<strong>'+s.n+'</strong>':'')+'</button>'
      }
      return s?'<button data-do="item/'+v.id+'/'+v.bag.indexOf(s)+'" data-tip="'+items[s.key][0]+'　'+items[s.key][3]+' · 点击使用或装备，右键拆分，拖至头像转交" draggable="true">'+itemPic(s.key)+(s.n>1?'<strong>'+s.n+'</strong>':'')+'</button>':'<i></i>'
     }).join('')+'</div>'
   }).join('')))
 }
 function loot(){
  return box('sheet satchel',409,236,636,602)+
   box('lootGrid',582,356,286,229,Array.from({length:20},(_,i)=>{
    const s=game.loot.bag[i]
    return s?'<button data-do="take/'+i+'" data-tip="'+items[s.key][0]+' · 点击拾取，右键拆分">'+itemPic(s.key)+(s.n>1?'<strong>'+s.n+'</strong>':'')+'</button>':'<i></i>'
   }).join(''))+btn('close','关闭',687,592,81,39,'×','plainSeal resetSeal')+
   btn('takeAll','全部拾取 · '+u.name,661,311,128,39,'全部拾取','plainSeal')
 }
 function splitView(){
  const s=split.stack
  return box('modalShade',0,0,1920,1080)+box('sheet coffer pile',728,377,464,278)+
   box('splitLabel',774,385,372,27,'拆分　·　'+items[s.key][0])+
   box('splitItem',923,414,74,74,itemPic(s.key))+box('count',1083,497,56,23,'1')+
   box('slider',766,524,389,31,'<input aria-label="拆分数量" type="range" min="1" max="'+(s.n-(split.from===game.loot?0:1))+'" value="1">')+
   btn('cancel','取消',805,578,153,35,'取消','plainSeal resetSeal')+btn('confirm','确认',959,578,153,35,'确认','plainSeal confirmSeal')
 }
 function matchRecipe(){
  return Object.keys(recipes).find(k=>{
   const cost=Object.entries(recipes[k])
   return cost.reduce((n,[,count])=>n+count,0)===ingredients.length&&
    cost.every(([id,n])=>ingredients.filter(v=>v===id).length===n)
  })
 }
 let deskTab=0,selection=0,stockKind=0,gearChoice=0
 const categories=['装备','材料','图谱','仙术书']
 function offers(){
  const d=game.system.data,t=game.treasury
  if(deskTab===3)return consignment(game,u,stockKind===1)
  if(deskTab===0)return market(game).filter(r=>r.kind===stockKind&&(r.kind!==0||d.gear[r.id].limits[u.model]>0))
  if(deskTab===1)return t.plans.map(id=>({...d.recipes[id],id})).filter(r=>r.kind===['制作','锻冶','注灵'][stockKind])
  if(stockKind===0)return Object.entries(t.materials).map(([id,n])=>({name:d.propsCatalog[id].name,price:'× '+n}))
  return t.ledger.map(r=>({name:r.label,price:r.amount,zone:r.kind}))
 }
 function workshop(){
  const d=game.system.data,t=game.treasury,rows=offers()
  const r=rows[selection],choices=deskTab===1&&r?targets(game,u,r.id):[],current=choices[gearChoice]
  const labels=deskTab===0?categories:deskTab===1?['制作','锻冶','注灵']:deskTab===3?['出售','回购']:['材料','收支']
  const tabButtons=(list,cmd,y,active)=>list.map((label,i)=>btn(cmd+'/'+i,label,662+Math.floor(588/list.length)*i,y,Math.floor(588/list.length)-6,44,label,'plainSeal '+(active===i?'lit':''))).join('')
  let hint=deskTab===0?'到访城镇后可订购该地商品。':deskTab===1?'购入图谱后可在此查看。':'暂无记录'
  if(r&&deskTab===0){
   const a=d.gear[r.id]
   hint=r.kind===0?a.slot+' · 需要 '+a.limits[u.model]+' 级　'+Object.entries(a.stats).map(([k,v])=>({wu:'武',defense:'防',ling:'灵',speed:'速',luck:'运',mp:'神',hp:'精',water:'水',fire:'火',thunder:'雷',wind:'风',earth:'土'})[k]+' '+v).join('　'):
    r.kind===2?d.recipes[r.id].kind+'　'+d.recipes[r.id].text:r.kind===3?'收入背包，右键书册选择学习者。':'材料存入全队共享仓，消耗品收入个人背包。'
  }
  if(r&&deskTab===0&&r.kind===0)hint+='<br>'+compareGear(game,u,r.id)
  if(deskTab===3)hint=r?(stockKind?'按售出价格取回原物，强化保持不变。':'出售一件，物品将保留在回购栏。'):'暂无可交易的个人物资。剧情装备与已穿戴装备保留。'
  if(r&&deskTab===1){
   hint=(game.smith?r.text:'尚未取得锻冶许可')+'　工费 80<br>'+r.materials.map(m=>m.name+' '+(t.materials[m.id]??u.gear.filter(a=>a.id===m.id&&!u.equipped.includes(a.uid)).length)+' / '+m.count).join('　')
  }
  return box('sheet cabinet',622,0,677,1014)+
   btn('close','关闭',1249,6,42,44,'×','seal')+
   box('nameplate',670,43,540,40,u.name+'　·　'+game.gold+' 钱','line-height:40px')+
   btn('prev','上一人',665,40,38,42,'‹','seal')+btn('next','下一人',1200,40,38,42,'›','seal')+
   (tabButtons(['商铺','锻造','行囊','交易'], 'p5tab',106,deskTab)+tabButtons(labels,'p5kind',163,stockKind))+
   box('p5Stock',666,228,587,470,rows.map((s,i)=>'<button class="'+(i===selection?'lit':'')+'" data-do="p5row/'+i+'"><small>'+(s.zone||s.kind||'')+'</small><span>'+s.name+'</span><b>'+(deskTab===1?'工费 80':deskTab===0||deskTab===3?s.price+' 钱':(stockKind===1&&s.price>0?'+':'')+s.price)+'</b></button>').join(''))+
   box('p5Hint',680,724,556,112,'<b>'+(r?.name||'')+'</b>　'+hint)+
   (r&&deskTab===1&&!r.product?btn('p5cycle','切换装备',685,842,530,45,current?d.gear[current.id].name+'　'+(u.equipped.includes(current.uid)?'已装备':'背包')+'　'+(gearChoice+1)+' / '+choices.length+'　›':'没有适用装备','plainSeal'):'')+
   (r&&deskTab!==2?btn('p5accept',deskTab===3?labels[stockKind]:deskTab?'开始锻造':'购入',837,904,228,50,deskTab===3?labels[stockKind]+' · '+r.price+' 钱':deskTab?'开始锻造':'购入 · '+r.price+' 钱','plainSeal lit'):'')
 }
 function bench(){
  if(game.system?.data.stores&&game.explore)return workshop()
  const result=matchRecipe()
  const available=new Map()
  for(const {key,n} of u.bag)available.set(key,(available.get(key)||0)+n)
  for(const k of ingredients)available.set(k,available.get(k)-1)
  const stocks=[...available].filter(([k,n])=>n>0&&(craftCat<0||items[k][2]===craftCat))
  return (companion?memory():'')+
   box('sheet cabinet',1243,0,677,1014)+
   btn('exitBench','关闭合成',1872,6,42,44,'×','seal')+
   btn('recipes','配方',1308,34,148,55,'配方','plainSeal '+(craftTab===0?'lit':''))+
   btn('combine','组合',1502,34,156,55,'组合','plainSeal '+(craftTab===1?'lit':''))+
   btn('inscribe','符文',1700,34,162,55,'符文','plainSeal '+(craftTab===2?'lit':''))+
   box('nameplate',1282,108,214,38,u.name,'line-height:38px')+
   btn('prev','上一人',1515,104,22,46,'‹','seal')+btn('next','下一人',1623,104,23,46,'›','seal')+box('portraitCell',1548,100,61,66,face(portraits,u))+
   Array.from({length:5},(_,i)=>{const k=ingredients[i],x=1378+i*88;return k?btn('unmix/'+i,items[k][0]+' · 移出',x,231,51,52,itemPic(k)):box('empty',x,231,51,52,'＋')}).join('')+
   box('empty',1553,335,54,55,result?itemPic(result):'◇')+
   btn('mix','组合',1504,407,150,38,'组合','plainSeal '+(result?'lit':''))+
   [-1,0,1,2,3,4].map((k,i)=>btn('stock/'+k,folders[k]||'全部',1277+i*103,469,94,40,folders[k]||'全部','plainSeal '+(k===craftCat?'lit':''))).join('')+
   box('bagGrid stock',1260,522,641,468,Array.from({length:88},(_,i)=>{
    if(!stocks[i])return '<i></i>'
    const [k,n]=stocks[i]
    return '<button data-do="mixIn/'+k+'" data-tip="'+items[k][0]+' · 添加到组合">'+itemPic(k)+'<strong>'+n+'</strong></button>'
   }).join(''))+
   (craftTab===2?box('recipes',1256,158,646,293,'<h3>凝神戒　·　符文孔</h3><button data-do="socket">'+itemPic('rune')+
    (u.rune?'取下雷纹石':'镶嵌雷纹石')+'　·　雷系伤害 +5</button>'):craftTab===0?box('recipes',1256,158,646,293,Object.entries(recipes).map(([k,c])=>
    '<button data-do="make/'+k+'">'+itemPic(k)+items[k][0]+'　'+Object.entries(c).map(([id,n])=>items[id][0]+' × '+n).join(' ＋ ')+'</button>').join('')):'')
 }
 let archived=false,showDeferred=true,deferred=false
 function journal(){
  const tabs=[['l','日志'],['m','地图'],['d','对话'],['h','教程']]
  const base=box('sheet codex',284,4,1352,1009)+
   tabs.map(([k,t],i)=>btn('read/'+k,t,401+313*i,45,186,46,t,'plainSeal '+(view===k?'lit':''))).join('')+

   btn('close','关闭',1586,8,42,46,'×','seal')+box('headline',780,104,360,43,game.chapter.area)
  if(view==='m')return base+
   box('mapPage',291,151,1338,857,'<canvas id="atlasMap" width="1340" height="858"></canvas><div class="legend">✧　图例<hr><b>●</b>　同伴<br><b style="color:tomato">◆</b>　敌人<br>⚑　自订标记</div><span class="mapHint">双击定位　·　拖动地图　·　右键标记　·　滚轮缩放</span>')+
   btn('plus','放大',1514,950,42,42,'+','zoom')+btn('minus','缩小',1565,950,42,42,'−','zoom')
  const topics=view==='l'?[
   [game.chapter.name,game.objective,'第 '+game.round+' 回合。'+game.actor.name+' 正在行动。',...game.log.slice(0,5)],
   ['战斗记录',...game.log],
   ['同行侠客',...team.map(v=>v.name+'　精 '+v.hp+'/'+v.max+(v.formal?'　气 '+v.qi+'　神 '+v.mp:'　物甲 '+v.armor+'　法甲 '+v.ward))]
  ]:view==='d'?[[game.chapter.name,'<button data-do="j">重温本场对白</button>']]:[
   ...(game.system?[
    ['回合与位置','每回合恢复 4 AP，上限 6。空格结束回合。连续走位累计计费。','近战背击增伤 30%，高地远攻增伤 25%。右键取消选招。'],
    ['定力与地表','伤害直接扣精。破定时可施加强控，控制结束后恢复定力并获得清醒。','水面可冻结或导电，毒液和油砂可点燃。'],
    ['准备技能','战前按 I 选人，右键技能书学习仙术。每次消耗一本并扣除所需仙灵点。','感悟按分支依次投入。K 管理快捷栏，已学技能不受记忆槽限制。']
   ]:[
   ['回合与位置','每回合恢复 4 点行动点，最多持有 6 点。空格结束回合。','左键点地走位，右键取消选招。背刺增伤 50%，高地远攻增伤 25%。'],
   ['五灵与地表','浅水导电，油脂助燃，寒气冻结浅水。法甲耗尽后，湿身的目标会被冰雷控制。','火焰遇水产生蒸汽，可阻断视线。风卷尘生驱散蒸汽。'],
   ['准备技能','非战斗时按 I 选择角色。在五灵页用 ＋ 和 − 分配仙灵点。右键队伍里的技能书，选择「学习技能」。先抵扣本系投入，差额从可用点补足。每学一招消耗一本，其他角色需单独学习。','按 K 管理记忆。左页添加或取消，右页移除。只有已记忆的招式可以出战。六项专属特技仅所属角色可用。']]),
   ['物品栏','I 管理装备与药剂。右键拆分一叠物品，拖到角色头像上转交。','X 检查行囊，G 合成。M 打开地图，L 查看战斗记录。']
  ]
  const log=view==='l'
  const hidden=i=>log&&i===0&&deferred&&!showDeferred
  if(hidden(jump))jump=1
  const [topic,...paragraphs]=topics[jump]
  const empty=log&&archived
  const list=empty?'':topics.map(([t],i)=>hidden(i)?'':(log&&i===1?'<h3>队伍记录</h3>':'')+
   '<button class="'+(jump===i?'reading':'')+'" data-do="jump/'+i+'">'+t+(log&&!i&&deferred?'（已搁置）':'')+'</button>').join('')
  const content=empty?'':('<h2>'+topic+'</h2>'+paragraphs.map(t=>'<p>'+t+'</p>').join(''))
  return box('journalBook',283,4,1354,1009)+
   box('journalRail '+view,283,4,1354,99)+
   tabs.map(([k,t],i)=>btn('read/'+k,t,342+311*i,33,304,65,'','journalTab '+(view===k?'lit '+k:''))).join('')+
   btn('close','关闭',1585,9,43,48,'','journalTab')+
   (log?btn('archive/0','当前',657,117,303,47,'当前','recordTab '+(!empty?'lit':''))+
    btn('archive/1','已归档',960,117,303,47,'已归档','recordTab '+(empty?'lit':''))+
    btn('deferred','显示搁置任务',319,955,418,40,'<i>'+(showDeferred?'✔':'')+'</i> 显示搁置任务','recordToggle')+
    (empty?'':btn('read/m','地图',918,958,261,36,'地图','recordAction')+
     (jump===0?btn('shelve',deferred?'追踪':'搁置',1179,958,261,36,deferred?'追踪':'搁置','recordAction'):'')):'')+
   box('contents',343,210,386,680,'<h3>'+(log?(empty?'暂无归档':game.chapter.area):view==='h'?'基础操作':'剧情对白')+'</h3>'+list)+
   box('chapter '+(log?'quest':''),813,log?174:210,741,730,content)
 }
 function mapPage(){
  const c=$('atlasMap'),ctx=c.getContext('2d')
  function draw(){
   const d=1340*zoom
   offset=offset.map((x,i)=>Math.max(-d/2+c[i?'height':'width']/2,Math.min(d/2-c[i?'height':'width']/2,x)))
   const x=670+offset[0]-d/2,y=429+offset[1]-d/2
   ctx.shadowBlur=0;atlas(ctx,x,y,d)
   ctx.font='bold 32px KaiTi';ctx.fillStyle='white';ctx.shadowBlur=6;ctx.shadowColor='black'
   ctx.fillText('◆ 阵心',x+d/2-40,y+d/2-28)
   if(marker){ctx.fillStyle='#ffc448';ctx.fillText('⚑',x+d*marker[0],y+d*marker[1])}
  }
  const pos=e=>{const b=c.getBoundingClientRect();return [(e.clientX-b.x)*1340/b.width,(e.clientY-b.y)*858/b.height]}
  const norm=e=>pos(e).map((x,i)=>.5+(x-[670,429][i]-offset[i])/(1340*zoom))
  let drag=null
  c.onpointerdown=e=>{if(e.button)return;drag=pos(e);c.setPointerCapture(e.pointerId)}
  c.onpointermove=e=>{if(!drag)return;const p=pos(e);offset=offset.map((n,i)=>n+p[i]-drag[i]);drag=p;draw()}
  c.onpointerup=c.onpointercancel=()=>drag=null
  c.onwheel=e=>{zoom=Math.max(1,Math.min(3,zoom-e.deltaY*.002));draw()}
  c.ondblclick=e=>{const [x,y]=norm(e);close();locate(Math.max(-11,Math.min(11,(x-.5)*400/14)),Math.max(-8,Math.min(8,(y-.5)*400/14)))}
  c.oncontextmenu=e=>{e.preventDefault();marker=norm(e);draw()}
  draw()
 }
 function render(){
  const shopTop=desk.querySelector('.p5Stock')?.scrollTop||0
  const top=desk.querySelector('.bags')?.scrollTop||0
  dismiss();hideTip()
  veil.className='mode-'+view
  if(view==='i'||view==='x')veil.dataset.inspect=u.id
  else delete veil.dataset.inspect
  desk.innerHTML=(view==='k'?memory():view==='g'?bench():view==='i'?(left?stats():'')+(right?inventory():''):view==='x'?loot():journal())+
   (split?splitView():'')+(notice?'<div id="notice">'+notice+'</div>':'')
  if(desk.querySelector('.bags'))desk.querySelector('.bags').scrollTop=top
  if(desk.querySelector('.p5Stock'))desk.querySelector('.p5Stock').scrollTop=shopTop
  if(view==='i'&&left&&!illustrated&&desk.querySelector('.equipment'))mountModel(desk.querySelector('.equipment'),desk.querySelector('[data-do=illustration]'),u)
  if(split)desk.querySelector('input').oninput=e=>desk.querySelector('.count').textContent=e.target.value
  if(view==='m')mapPage()
  redraw()
 }
 function take(s,n){
  if(s.key==='gold'){game.gold+=n;s.n-=n;if(!s.n)game.loot.bag.splice(game.loot.bag.indexOf(s),1)}
  else transfer(game.loot,u,s,n)
 }
 function stackAt([action,i,j]){
  const from=action==='take'?game.loot:game.units[+i]
  return {from,stack:from.bag[+(action==='take'?i:j)]}
 }
 function action(code,context=false){
  const parts=code.split('/'),[cmd,k]=parts,i=+k
  hideTip();notice=''
  if(split){
   if(cmd==='confirm'){
    const n=+desk.querySelector('input').value,{from,stack}=split
    if(from===game.loot)take(stack,n)
    else if(n>0&&n<stack.n){stack.n-=n;from.bag.push({key:stack.key,n})}
   }
   split=null;return render()
  }
  if(cmd.startsWith('p5')){
   const row=offers()[selection]
   if(cmd==='p5accept'&&row){
    try{
     if(deskTab===0)purchase(game,u,row.kind,row.id)
     else if(deskTab===3)exchange(game,u,row,stockKind===1)
     else forge(game,u,row.id,targets(game,u,row.id)[gearChoice]?.uid)
     status((deskTab===3?(stockKind?'已回购 ':'已出售 '):deskTab?'已完成 ':'已购入 ')+row.name)
     gearChoice=0;selection=Math.max(0,Math.min(selection,offers().length-1))
    }catch(e){status(e.message)}
   }
   if(cmd==='p5cycle'&&row)gearChoice=(gearChoice+1)%Math.max(1,targets(game,u,row.id).length)
   if(cmd==='p5row'){selection=i;gearChoice=0}
   if(cmd==='p5tab'||cmd==='p5kind'){
    if(cmd==='p5tab'){deskTab=i;stockKind=0}else stockKind=i
    selection=gearChoice=0
    desk.querySelector('.p5Stock').scrollTop=0
   }
   return render()
  }
  if(keys.includes(cmd)||['j','h','lock','page'].includes(cmd))return open(cmd)
  if(cmd==='confirmPath'&&u.formal&&pending?.hero===u&&tab===1){
   if(pending.reset)game.system.reset(u)
   else if(pending.name)game.system.invest(u,pending.i,pending.name)
   pending=null
   return render()
  }
  pending=null
  if(u.formal&&tab===1){
   if(cmd==='path'){
    const n=game.system.insight(u,i,+parts[2])
    if(n)pending={hero:u,i,n:n.n,name:n.name}
    return render()
   }
   if(cmd==='artDetail'){pending={hero:u,art:i};return render()}
   if(cmd==='refundPath'){pending={hero:u,reset:true};return render()}
  }
  if(cmd==='spirit'){
   if(!assignSpirit(game,u,i,Number(parts[2])))return
   game.system?.refresh(u)
   const previous=reading
   render()
   if(previous){
    const {from,stack,event}=previous
    const slot=[...desk.querySelectorAll('[data-book]')].find(el=>stackAt(el.dataset.do.split('/')).stack===stack)
    if(slot)menu(from,stack,slot,event)
   }
   return
  }
  if(reading){
   const {reader,from,stack,k:key}=reading
   dismiss()
   if(reader!==u||!from.bag.includes(stack))return render()
   if(cmd==='learn'){
    const r=study(game,u,key,from,stack)
    status(r.error||u.name+'习得「'+skills[key].title+'」'+(r.equipped?'':'，记忆槽已满'))
   }
   if(cmd==='send'&&team.includes(game.units[i])&&transfer(from,game.units[i],stack,stack.n))status('已转交给'+game.units[i].name)
   if(cmd==='divide'&&stack.n>1)split={from,stack}
   return render()
  }
  if((cmd==='invest'||cmd==='refund')&&(game.explore||game.growth!=='qionghua'))changeRank(u,i,cmd==='invest'?1:-1)
  if(cmd==='quick'){
   const a=game.actor
   if(!view&&!lock()&&game.consume(a,a.bag.find(s=>s.key===k)))resume()
   return
  }
  if(cmd==='archive'){archived=!!i;jump=0;return render()}
  if(cmd==='shelve'){deferred=!deferred;return render()}
  if(cmd==='deferred'){showDeferred=!showDeferred;return render()}
  if(cmd==='read'){view=k;jump=0;return render()}
  if(cmd==='jump')jump=i
  if(cmd==='exitBench')return companion?open('k'):close()
  if(cmd==='recipes'){ingredients=[];craftTab=0}
  if(cmd==='combine')craftTab=1
  if(cmd==='inscribe'){ingredients=[];craftTab=2}
  if(cmd==='socket'&&!socket(u))status('需要装备凝神戒并持有雷纹石')
  if(cmd==='stock')craftCat=i
  if(cmd==='mixIn'&&ingredients.length<5){craftTab=1;ingredients.push(k)}
  if(cmd==='unmix')ingredients.splice(i,1)
  if(cmd==='mix'){
   const result=matchRecipe()
   if(result&&craft(u,result)){status('已合成 '+items[result][0]);ingredients=[]}
   else status('没有匹配的配方')
  }
  if(cmd==='close')return close()
  if(cmd==='who'){u=team[i];left=true;desk.querySelector('.bags')?.scrollTo(0,0)}
  if(cmd==='illustration')illustrated=!illustrated
  if(cmd==='next'||cmd==='prev'){selection=gearChoice=0;ingredients=[];u=team[(team.indexOf(u)+(cmd==='next'?1:team.length-1))%team.length]}
  if(cmd==='filter')school=school===i?-1:i
  if(cmd==='add'||cmd==='remove'){
   if(!remember(u,k,cmd==='add'&&!u.memory.includes(k)))status('记忆槽已满，请先移除一招')
  }
  if(cmd==='reset')for(const key of [...u.memory])remember(u,key,false)
  if(cmd==='tab'||cmd==='preview')tab=i
  if(cmd==='stat'&&game.growth!=='qionghua')allocate(u,i)
  if(cmd==='insight'&&game.growth==='qionghua'&&Number.isInteger(i)&&i>=0&&i<3){
   const set=new Set(u.insightPreview)
   if(set.has(i))set.delete(i)
   else if(set.size<2)set.add(i)
   u.insightPreview=[...set]
  }
  if(cmd==='hideLeft')left=false
  if(cmd==='hideRight')right=false
  if(view==='i'&&!left&&!right)return close()
  if(cmd==='min')min=!min
  if(cmd==='fold'){if(folded.has(i))folded.delete(i);else folded.add(i)}
  if(cmd==='cat')category=i
  if(cmd==='sort')sort=!sort
  if(cmd==='team')all=!all
  if(cmd==='unequip'){
   if(u.formal){
    if(u.equip[k]&&!game.system.equip(u,u.equip[k],false))status('战斗中只能消耗 1 AP 更换武器')
    if(!u.ap&&u===game.actor)return close()
   }else wear(u,k,false)
  }
  if(cmd==='arrange')for(const h of all?team:[u]){
   const merged=new Map()
   for(const s of h.bag)merged.set(s.key,(merged.get(s.key)||0)+s.n)
   h.bag=Array.from(merged,([key,n])=>({key,n})).sort((a,b)=>items[a.key][2]-items[b.key][2])
  }
  if(cmd==='takeAll'){for(const s of [...game.loot.bag])take(s,s.n);return close()}
  if(cmd==='item'||cmd==='take'){
   const {from,stack}=stackAt(parts)
   if(context&&stack.n>1)split={from,stack}
   else if(context)status('只有一件，无法拆分')
   else if(cmd==='take')take(stack,stack.n)
   else if(throws[stack.key]){
    if(!aimItem||from!==game.actor)return status('请在该角色回合使用')
    const key='item'+stack.key,denied=restriction(from,skills[key])
    if(denied)return status(denied)
    close();aimItem(key);return
   }
   else if(items[stack.key][4]){
    if(from.formal){
     if(!game.system.equip(from,stack.key,true))status('请检查等级和行动点，战斗中只能更换武器')
     if(!from.ap&&from===game.actor)return close()
    }else if(!wear(from,stack.key,true))status('请先卸下同部位装备')
   }else if(from.status.seal||from.status.forbid)status('封或禁期间不能使用物品')
   else if(venom(from)===7&&['tonic','fruit'].includes(stack.key))status('水毒 · 无法恢复精')
   else if(venom(from)===11&&stack.key==='3006')status('土毒 · 药物无法恢复神')
   else if(game.consume(from,stack)){
    status('已使用 '+items[stack.key][0]);if(!from.ap)return close()
   }else status(from!==game.actor?'请在该角色回合使用':items[stack.key][3]+' · 当前无法使用')
  }
  if(cmd==='make')status(craft(u,k)?'已合成 '+items[k][0]:'材料不足')
  if(cmd==='plus'||cmd==='minus')zoom=Math.min(3,Math.max(1,zoom+(cmd==='plus'?.25:-.25)))
  render()
 }
 let carry=null
 desk.ondragstart=e=>{
  const a=e.target.closest('[data-do]')?.dataset.do
  if(!a?.startsWith('item/'))return e.preventDefault()
  carry=stackAt(a.split('/'));e.dataTransfer.setData('text/plain',a);hideTip()
 }
 desk.ondragend=()=>carry=null
 desk.ondragover=e=>{if(carry)e.preventDefault()}
 desk.ondrop=e=>{
  e.preventDefault()
  const a=e.target.closest('[data-do]')?.dataset.do
  if(carry&&a?.startsWith('who/')){
   const to=team[+a.split('/')[1]]
   if((game.system&&passGear(game,carry.from,to,carry.stack))||transfer(carry.from,to,carry.stack,carry.stack.n))status('已转交给'+to.name)
   render()
  }
  carry=null
 }
 desk.oncontextmenu=e=>{
  e.preventDefault()
  const a=e.target.closest('[data-do]')?.dataset.do
  if(a?.startsWith('item/')&&!split){
   const {from,stack}=stackAt(a.split('/'))
   if(bookKey(stack.key))return menu(from,stack,e.target.closest('[data-do]'),e)
  }
  if(reading)return dismiss()
  if(a&&/^(item|take)\//.test(a))action(a,true)
 }
 desk.onclick=$('tools').onclick=$('skills').onclick=e=>{
  const a=e.target.closest('[data-do]')?.dataset.do
  if(reading&&!a?.startsWith('spirit/')&&!e.target.closest('.bookMenu')){e.stopPropagation();dismiss();return}
  if(a?.startsWith('item/')&&!split){
   const {from,stack}=stackAt(a.split('/'))
   if(bookKey(stack.key))return menu(from,stack,e.target.closest('[data-do]'),e)
  }
  if(a)action(a)
 }
 veil.onclick=e=>{if(e.target===veil||e.target===desk)reading?dismiss():close()}
 document.addEventListener('pointerover',e=>tooltips(e,k=>game.system?.skill(view?u:game.actor,skills[k])??skills[k]),{signal})
 document.addEventListener('pointerout',e=>{if(!e.relatedTarget?.closest?.('[data-key],[data-tip]'))hideTip()},{signal})
 window.addEventListener('keydown',e=>{
  if((!$('sceneTalk').hidden&&veil.hidden)||!$('titleScreen').hidden||e.repeat||e.altKey||e.metaKey||e.ctrlKey||$('panel').open)return
  const k=e.key==='Escape'?'Escape':e.key.toLowerCase()
  if(!allow(k))return
  if(split){if(k==='Escape'||k==='enter'){e.preventDefault();action(k==='enter'?'confirm':'cancel')}return}
  if(k==='Escape'&&!view)return
  if(keys.includes(k)||k==='j'){e.preventDefault();open(k)}
 },{capture:true,signal})
 return open
}
