import {skills,abilities} from './battle.mjs'
import {glyph,skillIcon} from './art.mjs'
import {items,folders,schools,traits,statNames,allocate,remember,wear,transfer,craft,recipes,socket,
 texts,bookKey,changeRank,maxRank,studyDetails,studyError,study} from './party.mjs'

const $=id=>document.getElementById(id)
const keys=['Escape','i','k','g','m','l','x']
const labels=['战法与设置','角色与物品栏','技能书','合成','地图','日志','行囊']
const palette=['#1dcbdb','#ff551f','#bc72ff','#95d534','#e7b043','#ea9271']
const at=(x,y,w,h)=>'left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;'
const box=(cls,x,y,w,h,html='',style='')=>'<div class="'+cls+'" style="'+at(x,y,w,h)+style+'">'+html+'</div>'
const btn=(action,title,x,y,w,h,html='',cls='',style='')=>'<button class="'+cls+'" style="'+at(x,y,w,h)+style+'" data-do="'+action+'" aria-label="'+title+'" data-tip="'+title+'">'+html+'</button>'

const face=(pics,u)=>'<img class="face" alt="'+u.name+'" src="'+pics[u.model]+'">'
const silver=i=>'<span class="silver">'+glyph('silver',i)+'</span>'
const heading=(title,x,badge)=>box('panelHeading',x+48,4,580,26,title)+box('cornerBadge',x+7,7,46,46,silver(badge))
const itemPic=k=>bookKey(k)?'<span class="tome">'+icon(bookKey(k))+'</span>':glyph('items',items[k][1])
const icon=k=>skillIcon(skills[k].id??k)
function tipSkill(k,book=false){
 const s=skills[k]
 const heading=book?'<header><strong>'+s.title+'技能书</strong><span>'+('● '.repeat(s.ap))+'</span></header><div class="bookSpell">'+icon(k)+'<div>学到技能<br><b>'+s.title+'</b></div></div>':'<header>'+icon(k)+'<strong>'+s.title+'</strong><span>'+('● '.repeat(s.ap))+'</span></header>'
 return heading+'<section>'+
 (s.power?'<b>'+s.power+({phy:' 物理伤害',mag:' 法术伤害',heal:' 治疗'})[s.type]+'</b><br>':'')+s.desc+
 (s.range?'<br>距离 '+s.range+' 米':'')+(s.radius?'　半径 '+s.radius+' 米':'')+
 (s.cooldown?'<br>冷却 '+s.cooldown+' 回合':'')+
 (s.terrainText?'<div class="reaction">'+s.terrainText+'</div>':'')+'</section><small>'+(schools[s.school]||'战术')+(s.school<5?'灵仙术':'')+'</small>'
}
let locked=false,dragSlot=null
export function drawBar(u,current,busy,portraits,select){
 const bar=abilities(u),start=(u.page||0)*29
 const tool=(k,label,body,cls='')=>'<button data-do="'+k+'" aria-label="'+label+'" data-tip="'+label+'" class="'+cls+'">'+body+'</button>'
 const art=i=>glyph('commands',i)
 $('tools').innerHTML=tool('i',u.name,face(portraits,u),'leader')+
  keys.map((k,i)=>tool(k,labels[i],art(i)+'<span>'+(i?k.toUpperCase():'Esc')+'</span>','dock')).join('')+
  tool('lock',locked?'解锁快捷栏':'锁定快捷栏',art(locked?7:8),locked?'lit':'')+
  tool('page',u.page?'切换至技能':'切换至消耗品',(u.page||0)+1,'page')
 if(u.page){
  $('skills').innerHTML=['tonic','dew','fruit'].map((k,j)=>{
   const n=u.bag.reduce((sum,s)=>sum+(s.key===k?s.n:0),0)
   return '<button data-do="quick/'+k+'" data-tip="'+items[k][0]+' · '+items[k][3]+'" class="slot" '+(!n||busy||!u.ap?'disabled':'')+'>'+itemPic(k)+'<sub>'+(j+1)+'</sub><small>'+n+'</small></button>'
  }).join('')+'<button data-do="page" class="slot">返回</button>'
  return
 }
 $('skills').innerHTML=Array.from({length:29},(_,j)=>{
  const k=bar[start+j],s=skills[k],cd=u.cooldowns[k]
  const off=busy||u.enemy||!s||u.ap<s.ap||!u.ap||u.used.has(k)||cd
  return '<button data-slot="'+(start+j)+'" draggable="'+!!(k&&!locked&&!busy&&!u.enemy)+'" class="slot '+(k===current?'chosen ':'')+(off?'off':'')+'" aria-disabled="'+!!off+'" '+(k?'aria-label="'+s.title+'" data-key="'+k+'"':'')+'>'+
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
   drawBar(u,current,busy,portraits,select)
  }
 }
}
function hideTip(){$('tooltip').hidden=true}
function tooltips(e){
 const node=e.target.closest('[data-key],[data-tip]'),t=$('tooltip')
 if(!node||dragSlot!=null)return hideTip()
 if(node.closest('.bookMenu')||document.querySelector('.bookMenu'))return hideTip()
 if(node.dataset.book){
  t.innerHTML=tipSkill(node.dataset.book,true)+'<div class="studyFacts"></div>'
  const facts=t.querySelector('.studyFacts'),state=document.createElement('b')
  facts.append(document.createTextNode(node.dataset.tip),document.createElement('br'))
  state.className=node.dataset.blocked?'unavailable':'available'
  state.textContent=node.dataset.reader
  facts.append(state)
 }
 else if(node.dataset.key)t.innerHTML=tipSkill(node.dataset.key)
 else t.textContent=node.dataset.tip
 t.hidden=false
 const b=node.getBoundingClientRect()
 const x=Math.min(innerWidth-t.offsetWidth-6,Math.max(5,b.left+b.width/2-t.offsetWidth/2))
 const beside=node.dataset.book&&b.left>t.offsetWidth+18
 t.style.left=(beside?b.left-t.offsetWidth-12:x)+'px'
 const top=beside?b.top-t.offsetHeight*.35:b.top>t.offsetHeight+8?b.top-t.offsetHeight-5:b.bottom+5
 t.style.top=Math.max(4,Math.min(innerHeight-t.offsetHeight-4,top))+'px'
}
export function windows({game,portraits,illustrations,mountModel,locate,atlas,panel,redraw,lock,pause,resume,replay}){
 const desk=$('desk'),veil=$('veil'),team=game.units.filter(u=>!u.enemy)
 document.documentElement.style.setProperty('--vitals','url("'+(window.localBattle?.['vitals.svg']||'./vitals.svg')+'")')
 document.documentElement.style.setProperty('--target','url("'+(window.localBattle?.['target.svg']||'./target.svg')+'")')
 for(const name of ['items','techniques','spells','emblems','commands','walnut','paper','clasp','compass','silver','satchel','enamel']){
  const url=window.localBattle?.[name+'.png']||'./'+name+'.png'
  document.documentElement.style.setProperty('--'+name,'url("'+url+'")')
  new Image().src=url
 }
 function size(){
  const scale=Math.min(innerWidth/1920,innerHeight/1080)
  desk.style.transform='translate(-50%,-50%) scale('+scale+')'
 }
 size();window.addEventListener('resize',size)
 let view='',u=team[0],tab=0,school=-1,category=-1,all=true,sort=false,min=false,left=true,right=true,split=null,illustrated=false,
  jump=0,zoom=1,offset=[0,0],marker=null,notice='',noticeTimer,ingredients=[],craftTab=1,craftCat=-1,companion=false
 let reading=null
 function dismiss(){reading=null;desk.querySelector('.bookMenu')?.remove()}
 function menu(from,stack,node,event){
  dismiss();hideTip()
  const k=bookKey(stack.key),error=studyError(game,u,k)
  reading={from,stack,k,reader:u}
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
  if(!view)return
  dismiss();hideTip();view='';veil.hidden=true;desk.innerHTML='';split=null;pause(false);resume()
 }
 function open(k){
  if(reading&&k==='Escape')return dismiss()
  dismiss();hideTip()
  if(k==='j'){if(!$('sceneTalk').hidden||lock()||game.actor.enemy||game.result)return;if(view)close();return replay()}
  if(k==='Escape'){if(view)close();else panel();return}
  if(k==='lock'){locked=!locked;redraw();return}
  if(k==='page'){if(game.actor.enemy||lock())return;game.actor.page=game.actor.page?0:1;redraw();return}
  if(view===k)return close()
  if(!view){
   if(lock()||game.result||game.actor.enemy)return
   u=game.actor;pause(true)
  }
  if(k==='i'){left=right=true;min=false}
  if(k==='g'){companion=view==='k';ingredients=[]}
  split=null;notice='';view=k;jump=0;veil.hidden=false;render()
 }
 function memory(){
  const learned=u.known.filter(k=>school===-1||skills[k].school===school)
  function cell(k,side,i){
   const a=side==='add',x=(a?447:1036)+i%6*74,y=350+Math.floor(i/6)*74
   if(!k)return box('empty',x+6,y+6,56,56,'◈')
   const checked=a&&u.memory.includes(k)
   return btn(side+'/'+k,skills[k].title,x,y,68,68,icon(k)+(checked?'<em>✔</em>':''),'glyph')
    .replace('data-tip=', 'data-key="'+k+'" data-tip=')
  }
  return box('sheet silkBook',283,0,1354,1013)+
   box('leaves',302,244,1316,713,'<div></div><div></div>')+
   box('tabHeader',320,40,518,39,'五灵与特技')+
   btn('close','关闭',1587,9,40,48,'×','seal')+btn('prev','上一人',891,59,25,71,'‹','seal')+btn('next','下一人',1004,59,25,71,'›','seal')+
   box('portraitCell reader',917,38,86,111,face(portraits,u))+
   box('bookName',813,160,294,32,u.name)+
   box('inscription',1089,49,405,50,'仙 术 书')+
   box('sectionTitle',292,196,668,54,'已习招式')+
   box('sectionTitle',960,196,668,54,'出战招式')+
   box('school',420,85,320,50,schools.map((s,i)=>'<button data-do="filter/'+i+'" data-tip="'+s+'" aria-label="'+s+'" style="--color:'+palette[i]+'" class="'+(school===i?'lit':'')+'">'+glyph('emblems',i)+'</button>').join(''))+
   btn('filter/-1','全部',538,143,83,34,'全部','plainSeal '+(school<0?'lit':''))+
   box('note',450,308,434,32,'每招占用一格记忆')+box('note',1036,308,420,32,'记忆槽')+
   box('memoryCount',1230,260,303,38,'占用记忆槽　'+u.memory.length+' / '+u.capacity)+
   (learned.length?learned.map((k,i)=>cell(k,'add',i)).join(''):box('noneLearned',437,391,452,60,'尚未习得此系仙术'))+
   Array.from({length:u.capacity},(_,i)=>cell(u.memory[i],'remove',i)).join('')+
   box('gifts',1037,350+74*Math.ceil(u.capacity/6),456,164,
    '<p>基本操作</p>'+['move','hit'].map(k=>'<span data-key="'+k+'">'+icon(k)+'</span>').join('')+
    (u.model==='101'?'<div class="passive" data-tip="猎兽 · 提高对野兽的伤害（被动）">'+skillIcon(5500)+'猎兽　·　被动</div>':'<p>'+u.name+'</p>'))+
   btn('reset','清空全部记忆',1172,950,226,34,'清空全部记忆','plainSeal resetSeal')
 }
 function spiritRows(h){
  if(h.studyByBook){
   const {spent}=studyDetails(h,'ice')
   const lines=spent.map((n,i)=>'<div><span>'+glyph('emblems',i)+schools[i]+'灵</span><b>'+n+' / 36</b></div>').join('')
   const learned=texts.filter(t=>h.known.includes(t.key)).map(t=>'<div data-key="'+t.key+'"><span>'+icon(t.key)+t.name+'</span></div>').join('')
   return '<div>仙灵点<b>'+h.spirit+'</b></div><br>'+lines+'<br><p>已学仙术</p>'+(learned||'<p>尚未习得</p>')
  }
  return schools.slice(0,5).map((name,i)=>{
   const rank=h.ranks[i]
   const step=(cmd,label,ok)=>'<button data-do="'+cmd+'/'+i+'" '+(ok?'':'disabled')+'>'+label+'</button>'
   return '<div><span>'+glyph('emblems',i)+name+'灵</span><b>'+rank+' 阶</b>'+step('refund','−',rank>0&&!texts.some(t=>t.school===i&&t.rank===rank&&h.known.includes(t.key)))+step('invest','+',h.spirit&&rank<maxRank)+'</div>'
  }).join('')+'<p>可分配 '+h.spirit+' 点</p>'
 }
 function stats(){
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
   '<h3>'+u.name+'</h3><p>主角团　·　'+game.chapter.area+'</p>'+u.known.filter(k=>skills[k].school===5).map(k=>'<p>'+skills[k].title+'　'+skills[k].desc+'</p>').join('')
  ]
  const slots=[['头盔',470,237],['衣甲',343,400],['戒指',598,472],['武器',435,758]]
  return box('sheet cabinet',0,0,676,1013)+heading('角色界面',0,13)+
   btn('hideLeft','关闭角色界面',626,6,44,45,'×','seal')+team.map((h,i)=>btn('who/'+i,h.name,159+i*92,37,84,104,face(portraits,h),'portraitCell '+(h===u?'current':''))).join('')+
   box('nameplate nameRail',10,155,656,28,u.name+'　·　'+game.chapter.area)+
   tabs.map((s,i)=>btn('tab/'+i,s,6+i*67,185,65,46,silver(i+8),'tabIcon '+(tab===i?'lit':''))).join('')+
   box('tabHeader',5,232,332,40,tab===0?'可用　'+u.points:tabs[tab])+box('tabHeader',338,184,331,48,'装备')+
   box('parchment',19,272,318,734,values[tab])+
   box('equipment',338,233,331,769,(illustrated?'<img class="bust" alt="'+u.name+'" src="'+illustrations[u.model]+'">':'')+'<p>♥　生命值　　 '+u.hp+'/'+u.max+'<br>●　行动点　　 '+u.ap+'<br>◈　记忆槽　　 '+u.memory.length+'/'+u.capacity+'</p>')+
   btn('illustration',illustrated?'查看全身模型':'左右拖动旋转 · 点击查看立绘',413,333,182,374)+
   slots.map(([slot,x,y],i)=>{const k=u.equip[slot];return btn('unequip/'+slot,k?items[k][0]+'　卸下 · '+items[k][3]:slot,x,y,67,67,k?itemPic(k):silver([13,14,15,0][i]),'socket '+(k?'worn':'vacant'))}).join('')
 }
 const folded=new Set()
 function inventory(){
  const people=all?[u,...team.filter(v=>v!==u)]:[u]
  return box('sheet cabinet',1244,0,676,min?185:1013)+heading('物品栏',1244,7)+
   box('controlRail',1253,154,658,30)+
   btn('hideRight','关闭物品栏',1872,5,40,46,'×','seal')+btn('min','收起或展开',1827,6,41,45,min?'＋':'−','seal')+
   box('money',1594,31,226,29,'总金钱　◉ '+game.gold)+
   folders.map((s,i)=>btn('cat/'+i,s,1409+i*51,64,41,41,silver(i),'tabIcon '+(i===category?'lit':''))).join('')+
   btn('cat/-1','全部',1542,115,82,32,'全部','plainSeal '+(category<0?'lit':''))+
   btn('team','显示全队物品',1368,154,206,28,'<i>'+(all?'✔':'')+'</i>显示全队物品','checkTeam')+
   btn('arrange','自动整理',1609,154,129,28,'自动整理','plainSeal')+btn('sort','排序',1751,154,126,28,'排序','plainSeal '+(sort?'lit':''))+
   (min?'':box('bags',1257,188,640,818,people.map(v=>{
    const a=v.bag.filter(s=>category<0||items[s.key][2]===category)
    if(sort)a.sort((x,y)=>items[x.key][0].localeCompare(items[y.key][0],'zh'))
    return '<h3><button data-do="fold/'+v.id+'" aria-expanded="'+!folded.has(v.id)+'">'+silver(7)+v.name+'的背包 <small>'+v.bag.reduce((t,s)=>t+s.n,0)+' 件　'+(folded.has(v.id)?'▸':'▾')+'</small></button></h3><div class="bagGrid" '+(folded.has(v.id)?'hidden':'')+'>'+
     Array.from({length:Math.max(22,Math.ceil(a.length/11)*11)},(_,i)=>{
      const s=a[i]
      if(s&&bookKey(s.key)){
       const key=bookKey(s.key),error=studyError(game,u,key)
       const d=studyDetails(u,key)
       const cost=u.studyByBook?'仙灵点　'+u.spirit+' / 需要 '+d.price+(d.threshold?'<br>'+schools[skills[key].school]+'系投入　'+d.invested+' / '+d.threshold:'')+(d.parent?'<br>前置仙术　'+d.parent:''):items[s.key][3]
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
   btn('takeAll','全部拾取',549,672,354,48,'全部拾取　·　'+u.name,'plainSeal')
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
 function bench(){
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
 function journal(){
  const tabs=[['l','日志'],['m','地图'],['d','对话'],['h','教程']]
  const base=box('sheet codex',284,4,1352,1009)+
   tabs.map(([k,t],i)=>btn('read/'+k,t,401+313*i,45,186,46,t,'plainSeal '+(view===k?'lit':''))).join('')+

   btn('close','关闭',1586,8,42,46,'×','seal')+box('headline',780,104,360,43,game.chapter.area)
  if(view==='m')return base+
   box('mapPage',291,151,1338,857,'<canvas id="atlasMap" width="1340" height="858"></canvas><div class="legend">✧　图例<hr><b>●</b>　同伴<br><b style="color:tomato">◆</b>　敌人<br>⚑　自订标记</div><span class="mapHint">双击定位　·　拖动地图　·　右键标记　·　滚轮缩放</span>')+
   btn('plus','放大',1514,950,42,42,'+','zoom')+btn('minus','缩小',1565,950,42,42,'−','zoom')
  const topics=view==='l'?[
   [game.chapter.area,game.objective,'第 '+game.round+' 回合。'+game.actor.name+' 正在行动。',...game.log.slice(0,5)],
   ['战斗记录',...game.log],
   ['同行侠客',...team.map(v=>v.name+'　生命 '+v.hp+'/'+v.max+'　物甲 '+v.armor+'　法甲 '+v.ward)]
  ]:view==='d'?[[game.chapter.name,'<button data-do="j">重温本场对白</button>']]:[
   ['回合与位置','每回合恢复 4 点行动点，最多持有 6 点。空格结束回合。','左键点地走位，右键取消选招。背刺增伤 50%，高地远攻增伤 25%。'],
   ['五灵与地表','浅水导电，油脂助燃，寒气冻结浅水。法甲耗尽后，湿身的目标会被冰雷控制。','火焰遇水产生蒸汽，可阻断视线。风卷尘生驱散蒸汽。'],
   ['准备技能','按 I 进入背包。点左侧头像选人，右键任一队友背包的书册，选择「学习技能」。成功时扣除仙灵点，五灵页记录各系投入。每学一招消耗一本，其他角色需单独学习。','按 K 管理记忆。左页添加或取消，右页移除。只有已记忆的招式可以出战。六项专属特技仅所属角色可用。'],
   ['物品栏','I 管理装备与药剂。右键拆分一叠物品，拖到角色头像上转交。','X 检查行囊，G 合成。M 打开地图，L 查看战斗记录。']
  ]
  const [topic,...paragraphs]=topics[jump]
  return base+box('leaves',291,151,1338,857)+box('contents',360,202,505,650,topics.map(([t],i)=>'<button class="'+(jump===i?'reading':'')+'" data-do="jump/'+i+'">◆　'+t+'</button>').join(''))+
   box('chapter',1005,202,548,700,'<h2>'+topic+'</h2>'+paragraphs.map(t=>'<p>'+t+'</p>').join(''))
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
  const top=desk.querySelector('.bags')?.scrollTop||0
  dismiss();hideTip()
  veil.className='mode-'+view
  desk.innerHTML=(view==='k'?memory():view==='g'?bench():view==='i'?(left?stats():'')+(right?inventory():''):view==='x'?loot():journal())+
   (split?splitView():'')+(notice?'<div id="notice">'+notice+'</div>':'')
  if(desk.querySelector('.bags'))desk.querySelector('.bags').scrollTop=top
  if(view==='i'&&left&&!illustrated)mountModel(desk.querySelector('.equipment'),desk.querySelector('[data-do=illustration]'),u)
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
  if(keys.includes(cmd)||['j','h','lock','page'].includes(cmd))return open(cmd)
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
  if(cmd==='next'||cmd==='prev'){ingredients=[];u=team[(team.indexOf(u)+(cmd==='next'?1:3))%4]}
  if(cmd==='filter')school=school===i?-1:i
  if(cmd==='add'||cmd==='remove'){
   if(!remember(u,k,cmd==='add'&&!u.memory.includes(k)))status('记忆槽已满，请先移除一招')
  }
  if(cmd==='reset')for(const key of [...u.memory])remember(u,key,false)
  if(cmd==='tab')tab=i
  if(cmd==='stat')allocate(u,i)
  if(cmd==='hideLeft')left=false
  if(cmd==='hideRight')right=false
  if(view==='i'&&!left&&!right)return close()
  if(cmd==='min')min=!min
  if(cmd==='fold'){if(folded.has(i))folded.delete(i);else folded.add(i)}
  if(cmd==='cat')category=i
  if(cmd==='sort')sort=!sort
  if(cmd==='team')all=!all
  if(cmd==='unequip')wear(u,k,false)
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
   else if(items[stack.key][4]){
    if(!wear(from,stack.key,true))status('请先卸下同部位装备')
   }else if(game.consume(from,stack)){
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
   if(transfer(carry.from,to,carry.stack,carry.stack.n))status('已转交给'+to.name)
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
  if(reading&&!e.target.closest('.bookMenu')){e.stopPropagation();dismiss();return}
  if(a?.startsWith('item/')&&!split){
   const {from,stack}=stackAt(a.split('/'))
   if(bookKey(stack.key))return menu(from,stack,e.target.closest('[data-do]'),e)
  }
  if(a)action(a)
 }
 veil.onclick=e=>{if(e.target===veil||e.target===desk)reading?dismiss():close()}
 document.addEventListener('pointerover',tooltips)
 document.addEventListener('pointerout',e=>{if(!e.relatedTarget?.closest?.('[data-key],[data-tip]'))hideTip()})
 window.addEventListener('keydown',e=>{
  if((!$('sceneTalk').hidden&&veil.hidden)||!$('titleScreen').hidden||e.repeat||e.altKey||e.metaKey||e.ctrlKey||$('panel').open)return
  const k=e.key==='Escape'?'Escape':e.key.toLowerCase()
  if(split){if(k==='Escape'||k==='enter'){e.preventDefault();action(k==='enter'?'confirm':'cancel')}return}
  if(k==='Escape'&&!view)return
  if(keys.includes(k)||k==='j'){e.preventDefault();open(k)}
 },true)
 return open
}
