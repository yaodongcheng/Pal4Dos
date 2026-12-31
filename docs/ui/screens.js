const {DB,ART,TPL,cases,go,names,models,party}=parent,$=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const {icons,faces}=ART
const sk=id=>DB.skills.find(a=>a[1]===id)
const look=id=>icons[id]||icons[({13041:5012,13043:5022,5742:5001,5744:5011,5745:5004,5831:5000,5833:5519,5834:5008,5837:5003,5839:5026,15100:5521,15086:5524})[id]]
const put=(html)=>document.body.insertAdjacentHTML('beforeend',html)
const wrap=(s,m='i')=>put('<div id="veil" class="mode-'+m+'">'+s+'</div>')
const box=(cl,x,y,w,h,txt='')=>`<div class="${cl}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${txt}</div>`
const link=(el,key)=>{if(el&&key){el.dataset.go=key;el.style.cursor='pointer'}}
const tabs=['属性','感悟','五灵','特技','状态']
const yaw=[0,0,0,0]
const sid=(t,h)=>['hero'+h,'talent'+h,'bag'+(h||''),'arts'+h,'status'+h][t]
for(const [name,img] of Object.entries(DB.assets)){
 const [mime,data]=img.split(',')
 const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),s=>s.charCodeAt(0))
 const src=URL.createObjectURL(new Blob([bytes],{type:mime.slice(5,-7)}))
 document.documentElement.style.setProperty('--'+name,'url('+src+')')
}
const artStyle=document.createElement('style')
artStyle.textContent='body{width:1920px;height:1080px;background-size:cover}#desk .paperLink{cursor:pointer}#desk .paperLink:hover{background:#5a230e13}#desk .parchment .sigil{width:24px;height:24px;display:inline-block;vertical-align:middle;padding:0;margin-right:7px}#desk .parchment .sigil .art{margin:0}#desk .chapter p{margin:12px 0}#desk .chapter button{font-size:22px}#desk .volume .sigil{display:block}#meter .armor{--fill:linear-gradient(90deg,#855729,#e1ac53)}.frame .armor,.tag .armor,.hero .armor{--fill:linear-gradient(90deg,#396653,#98d7bf);grid-column:1/-1}#desk .academy aside p{font-size:20px}#desk .academy aside small{display:block}#tooltip{pointer-events:auto}#desk .parchment button{margin-left:5px}#desk .parchment .art{vertical-align:middle}#desk .parchment span{white-space:nowrap}.contents span.sigil{display:inline-block;width:48px;height:48px;vertical-align:middle}.chapter span.sigil{display:inline-block;width:70px;height:70px;vertical-align:middle;margin-right:16px}'
document.head.append(artStyle)
function equip(c){
 wrap(TPL.desk)
 const h=c.hero,r=party[h],tab=c.tab
 const role=names[h],id=c.id
 all('.portraitCell').forEach((el,i)=>{el.classList.toggle('current',i===h);link(el,sid(tab,i))})
 $('.nameplate').textContent=role+'　·　'+(tab===1?'三十级':'十级')
 all('[data-do^="tab/"]').forEach((b,i)=>{b.classList.toggle('lit',i===tab);link(b,sid(i,h));b.title=tabs[i]})
 $('.tabHeader').textContent=tabs[tab]+['','　·　余 6 点','　·　仙灵点 5','　·　专属','　·　本回合'][tab]
 $('.equipment').innerHTML='<img alt="装备模型" style="top:60px"><p>♥　精　　　 '+r[0]+' / '+r[0]+'<br>●　气　　　 30 / 100<br>◈　神　　　 '+r[1]+' / '+r[1]+'</p>'
 const m=$('.equipment img'),drag=$('[data-do=illustration]')
 function spin(){m.src=ART.models[h][yaw[h]]}
 spin()
 let start
 drag.onpointerdown=e=>{start=[yaw[h],e.clientX];drag.setPointerCapture(e.pointerId)}
 drag.onpointermove=e=>{if(start){yaw[h]=((start[0]+Math.round((e.clientX-start[1])/16))%24+24)%24;spin()}}
 drag.onlostpointercapture=()=>start=null
 drag.ondblclick=()=>{yaw[h]=0;spin()}
 drag.title='横拖旋转，双击复位'
 const row=(n,v,action='',a='')=>`<div ${action?'class="paperLink" data-go="'+action+'"':''}><span>${a}${n}</span><b>${v}</b></div>`
 const first=all('.parchment div > span').map(s=>s.firstElementChild?.outerHTML||'')
 const gear=[['武','防','速','运','灵'],['精上限','神上限','气上限','定力上限']]
 const attrs=gear[0].map((n,i)=>row(n,id==='origin'&&!i?198:r[i+2],!i?'origin':'status'+h,first[i])).join('')+'<br>'+gear[1].map((n,i)=>row(n,[r[0],r[1],100,60][i],'status'+h,first[i+5])).join('')+
 row('平地移动','2.5 米 / AP','move')+row('高地增伤','25%','high')+row('行动上限','6 AP','end')+'<br>'+row('感悟点','2','talent'+h)+row('仙灵点','5','bag')+row('下次感悟','15 级','up')+row('专属特技','查看 ›','arts'+h)
 const tree=DB.trees.slice(h*3,h*3+3).map(([n,...steps],j)=>row(n,'◇','talent'+h+'-'+j,first[j])+steps.map(([name],i)=>row('　'+name,i?'需前级':'1 点　＋','talent'+h+'-'+j)).join('')).join('<br>')+row('重置感悟','存盘点 ›','reset')+row('首招对照','查看 ›',h?'talent'+h+'-0':'try')
 const spirit=[...('水火雷风土')].map((n,i)=>row(n+'灵　已投','0 / 36','elements',look(5000+i*6))).join('')+'<br>'+row('已学仙术','查看 ›','manual')+row('五灵相克','查看 ›','elements')
 const arts=DB.skills.filter(s=>s[0]===role).map(s=>row(s[2],s[1]===5500?'被动':s[3].split(' · ')[0],'skill'+s[1],look(s[1]))).join('')+'<p>点招式查看等级、武器与施放条件。</p>'+row('全部快捷方式','查看 ›','manual')
 const st=row('定力','60 / 60','ledger')+row('借机攻击','可用','threat')+row('地面','浅水','land')+row('湿身','离水后 1 回合','control0')+row('伤势','查看 ›','ledger')+'<br>'+row('五灵克制','查看 ›','elements')+row('控制与解除','查看 ›','control1')+row('反应与反制','查看 ›','control10')
 $('.parchment').innerHTML=[attrs,tree,spirit,arts,st][tab]
 if(tab===1){$('.equipment p').innerHTML='◇　感悟点　　 6 / 6<br>◇　一阶　　　 1 点<br>◇　二阶 / 三阶　2 / 3 点'}
 all('.socket').forEach(b=>link(b,'gear'))
 all('[data-go="bag"]').forEach(b=>link(b,sid(2,h)))
 library(c,h)
 if(c.tip)tooltip(c.name,c.tip)
}
function tooltip(name,lines,icon='',foot=''){
 put(`<div id="tooltip" style="left:760px;top:268px;width:400px;max-width:400px"><header>${icon}<strong>${name}</strong></header><section>${lines.join('<br><br>')}</section>${foot}</div>`)
}
function library(c,h){
 const {id}=c,focus=5000+(c.study||0),grid=$('.bags .bagGrid')

 const rest={picked:10,points:3,short:7,mana:7,learned:0,bookfull:0,parent:6}[id]??5
 const learnt=['learned','bookfull'].includes(id)

 const missing=id==='missing'
 const flagged={parent:'还需雨润 · 水系尚差 5 点',short:'水系尚差 6 点',points:'仙灵点尚差 2 点',locked:'战斗中无法学习',mana:'神不足，学会后暂不能施放'}
 const known=new Set([5000,5001,5002,5003].slice(0,({learned:1,parent:1,points:1,short:3,mana:4,bookfull:1})[id]||0))
 grid.querySelectorAll('[data-book],:scope > i').forEach(b=>b.remove())
 const stock=[5000,5006,5012,5018,5024].filter(k=>!known.has(k)&&!(missing&&k===5000))
 if(id==='picked')stock.push(5001,5019)
 if(!stock.includes(focus)&&!missing&&!learnt)stock.unshift(focus)
 function counts(){all('.bags .bagGrid').forEach(g=>g.previousElementSibling.querySelector('small').textContent=(21+g.querySelectorAll('[data-book]').length)+' 件　▾')}

 const clear=()=>all('.bookMenu,#tooltip').forEach(b=>b.remove())
 function feedback(text){$('#notice')?.remove();$('#desk').insertAdjacentHTML('beforeend','<div id="notice">'+text+'</div>')}
 let points=rest
 const detail=k=>spellStudy(k,known,points,DB.raw)
 function sync(){
  counts()
  if(c.tab!==2)return
  $('.tabHeader').textContent='五灵　·　仙灵点 '+points
  const vals=all('.parchment div b')
  detail(focus).spent.forEach((v,i)=>vals[i].textContent=v+' / 36')
 }
 for(const k of stock){
  const b=document.createElement('button'),s=sk(k),d=DB.raw[k]
  b.dataset.book=k;b.ariaLabel=s[2]+'技能书';b.innerHTML='<span class="tome">'+look(k)+'</span>'
  grid.querySelector(':scope > i')?.remove();grid.append(b)
  function reason(){return id==='locked'?'战斗中无法学习':detail(k).missing.join(' · ')}
  function info(){
   if($('.bookMenu'))return
   clear()
   const facts=detail(k),note=reason()||(d.mp>party[h][1]?'神不足，学会后暂不能施放':'可以学习')
   const school='水火雷风土'[d.element]
   const required='仙灵点　'+points+' / 需要 '+facts.price+(facts.threshold?'<br>'+school+'系投入　'+facts.invested+' / '+facts.threshold:'')+(facts.parent?'<br>前置仙术　'+facts.parent:'')
   put('<div id="tooltip" style="left:891px;top:275px;pointer-events:none"><header><strong>'+s[2]+'技能书</strong><span>'+'● '.repeat(parseInt(s[4]))+'</span></header><div class="bookSpell">'+look(k)+'<div>学到技能<br><b>'+s[2]+'</b></div></div><section>'+s[5]+'<br>消耗　'+d.mp+' 神</section><small>'+school+'灵仙术</small><div class="studyFacts">'+required+'<br><b class="'+(note==='可以学习'?'available':'unavailable')+'">'+names[h]+'　'+note+'</b></div></div>')
  }
  function openMenu(e){
   e?.preventDefault();clear()
   const menu=document.createElement('div')
   menu.className='bookMenu'
   const rect=b.getBoundingClientRect(),x=Math.min(1654,rect.left+12),y=rect.bottom+4
   menu.style='left:'+x+'px;top:'+Math.min(818,y)+'px;width:250px;height:206px'
   const option=(label,callback,locked=false)=>{
    const el=document.createElement('button');el.textContent=label;el.disabled=locked;el.onclick=()=>{clear();callback()};menu.append(el)
   }
   option('学习技能',()=>{
    points-=d.points;known.add(k);b.remove();sync()
    const slot=$('#skills .slot.off')
    if(slot){slot.classList.remove('off');slot.insertAdjacentHTML('afterbegin',look(k));link(slot,'skill'+k);slot.title=s[2]}
    feedback(names[h]+'习得「'+s[2]+'」')
   },!!reason())
   const who=document.createElement('small');who.textContent=names[h];menu.firstElementChild.append(who)
   all('.bags .bagGrid').forEach((dest,i)=>{if(dest!==b.parentElement)option('交给'+names[i],()=>{
    const source=b.parentElement;source.append(document.createElement('i'));dest.querySelector(':scope > i')?.replaceWith(b)
    counts()
   })})
   option('取消',()=>{})
   if(reason()){menu.style.height='266px';menu.insertAdjacentHTML('beforeend','<div class="learnBlock">'+reason()+'</div>')}
   $('#desk').append(menu)
  }
  b.onmouseenter=info;b.onmouseleave=()=>$('#tooltip')?.remove()
  b.oncontextmenu=b.onclick=openMenu
  if(c.study!=null&&k===focus){if(id==='confirm')openMenu();else info()}
 }
 while(grid.children.length<22)grid.append(document.createElement('i'))
 sync()
 const filter=$('[data-do="cat/5"]')
 filter.onclick=()=>{clear();filter.classList.add('lit');all('.bagGrid button:not([data-book])').forEach(b=>b.remove());all('.bagGrid').forEach(g=>{while(g.children.length<22)g.append(document.createElement('i'))})}
 link($('[data-do="cat/-1"]'),sid(2,h))
 if(id==='picked')feedback('获得「雨润」「仙风云体」技能书各一册')
 if(learnt)feedback(names[h]+'习得「冰咒」'+(id==='bookfull'?'　快捷栏已满':''))
}
function chest(){
 const loot=[5001,5019].map(k=>'<button title="'+sk(k)[2]+'技能书" data-go="picked"><span class="tome">'+look(k)+'</span></button>').join('')
 wrap('<div id="desk" style="transform:translate(-50%,-50%)">'+box('sheet satchel',409,236,636,602)+box('lootGrid',582,356,286,229,loot+'<i></i>'.repeat(18))+'<button class="plainSeal" data-go="picked" style="left:549px;top:672px;width:354px;height:48px">全部拾取　·　云天河</button></div>','x')
}
function book(){
 wrap(TPL.book,'k')
 all('.glyph,.empty,.gifts,.memoryCount,.resetSeal,.passive').forEach(b=>b.remove())
 all('.note')[0].textContent='点选招式查看消耗与适用条件'
 all('.note')[1].textContent='快捷栏　第一页　·　移除不失传'
 all('.sectionTitle')[1].textContent='快捷方式'
 const learned=[5501,5502,5503,5504,5505,5506,5000,5001,5002,5012,5013,5024]
 ;[learned,learned.slice(0,8)].forEach((lib,j)=>{
 for(let i=0;i<(j?29:lib.length);i++){
 const k=lib[i]
 $('#desk').insertAdjacentHTML('beforeend',`<button class="${k?'glyph':'empty'}" style="left:${(j?1036:447)+i%6*74}px;top:${350+74*Math.floor(i/6)}px;width:68px;height:68px" ${k?'data-go="skill'+k+'" title="'+sk(k)[2]+'"':''}>${k?look(k):'◇'}</button>`)
 }
 })
 $('#desk').insertAdjacentHTML('beforeend',box('note',450,588,442,140,'猎兽　·　被动<br><br>已学招式保留在左页。<br>快捷栏已满时可切换下一页。'))
}
function promptBox(c,actions){

 const buttons=actions.map(([label,key],i)=>'<button class="plainSeal '+(i===actions.length-1?'confirmSeal':'resetSeal')+'" data-go="'+key+'" style="left:'+(960-100*actions.length+i*200)+'px;top:682px;width:192px;height:42px">'+label+'</button>').join('')
 let body=c.lines.map((t,i)=>box('splitLabel',660,398+i*49,600,36,t)).join('')
 wrap('<div id="desk" style="transform:translate(-50%,-50%)">'+box('modalShade',0,0,1920,1080)+box('sheet coffer pile',616,298,688,484)+box('headline',672,318,576,43,c.name)+body+buttons+'</div>','l')
}
function leaf(c){
 const actions={
  won:[['查看成长','up'],['继续剧情','ending']],loss:[['读取存档','save'],['重新挑战','idle']],
  escape:[['取消','idle'],['确认撤离','ending']],interrupted:[['继续剧情','ending']],
  save:[['返回','menu'],['继续游戏','qstory']]
 }[c.id]
 if(actions)return promptBox(c,actions)
 const topics=cases.filter(t=>t.group===c.group&&t.lines&&(t.group.slice(0,2)!=='05'||t.id.startsWith('control')===c.id.startsWith('control')))
 const title=c.name
 const list=topics.map(t=>`<button data-go="${t.id}" class="${c===t?'reading':''}">◆　${t.name}</button>`).join('')
 const lines=c.lines.map(t=>'<p>'+t+'</p>').join('')
 wrap('<div id="desk" style="transform:translate(-50%,-50%)">'+box('sheet codex',284,4,1352,1009)+box('headline',688,69,544,49,c.group.slice(4))+box('leaves',291,151,1338,857)+box('contents',360,190,505,740,list)+box('chapter',1005,202,548,700,'<h2>'+title+'</h2>'+lines+'<hr>'+c.links.slice(0,3).map(l=>'<button data-go="'+l+'">› '+cases.find(t=>t.id===l).name+'　</button>').join(''))+'</div>','l')
}
function arts(c){
 c={...c,cost:c.cost.replace('Magic ','仙术 · ').replace('Stunt','特技').replace('待核','消耗待核')}
 const family=DB.skills.filter(t=>t[0]===c.family)
 const pages=family.map(t=>`<button class="${t[1]===c.skill?'reading':''}" data-go="skill${t[1]}">${look(t[1])}　${t[2]}</button>`).join('')
 const char=names.indexOf(c.family)
 const desc=c.rule.replace(/([点区敌群友线])([0-9.]+)(?:\/([0-9.]+))?/g,(_,k,v,r)=>'　'+({点:'落点',区:'区域',敌:'对敌',群:'群体',友:'对友',线:'直线'}[k])+' '+v+' 米'+(r?'　半径 '+r+' 米':'')).replace(/ 定(\d+)/g,'　削定 $1').replace(/ (术|物|疗)([\d.]+)/g,(_,k,v)=>'　'+({术:'仙术',物:'物理',疗:'治疗'}[k])+' × '+v)
 wrap('<div id="desk" style="transform:translate(-50%,-50%)">'+box('sheet codex',284,4,1352,1009)+box('headline',690,65,540,49,(c.skill>=5700?'敌情记录':'招式详解')+'　·　'+c.family)+box('leaves',291,151,1338,857)+box('contents',360,190,508,745,pages)+box('chapter',1001,195,568,722,'<h2>'+look(c.skill)+c.title+'</h2><p>'+c.cost+'</p><p style="color:#235468">'+desc+'</p><hr><p>'+c.description+'</p><p style="font-size:20px;color:#723822">辨识要点</p><p>'+c.note+'</p><hr><button data-go="'+c.links[0]+'">‹ '+(char>=0?'本人特技':c.skill>=5700?'敌方预警':'背包选书')+'</button>')+'</div>','l')
 const active=$('.contents .reading');active.parentElement.scrollTop=Math.max(0,active.offsetTop-active.parentElement.offsetTop-480)
}


function combat(c){
 const pos=ART.positions[c.safe?1:0],ap=c.ap??4,cost=c.cost??(c.damage||c.wire||c.ground?2:0)
 const paid=c.paid,loss=c.damage||0,pre=c.resolve??12,post=loss&&!c.block?Math.max(0,pre-12):pre
 const bar=(cls,p,t='',n=p)=>`<i class="${cls}" style="--w:${p}%;--next:${n}%">${t}</i>`
 const hp=(v,cap,n,full=true)=>bar('hp',100*v/cap,full?'精 '+v+' / '+cap:'',100*n/cap)
 const resolve=bar('armor',paid?post:pre,(paid?'定力 '+post:'定力 '+pre+(pre!==post?' → '+post:'')),post)
 const qi=c.qi??30
 $('#meter').innerHTML='<span class="bars">'+bar('armor',qi,'气 '+qi+' / 100')+bar('ward',100,'神 59 / 59')+hp(705,705,705)+'</span>'
 $('#meter').title='精 705　气 '+qi+'　神 59　定力 60'
 $('#ap').innerHTML=Array.from({length:6},(_,j)=>'<i class="'+(j<ap?'on':'')+(j<ap&&j>=ap-cost?' spent':'')+'"></i>').join('')
 $('#ap').title=ap+' AP'
 $('#turn').textContent=c.turn||'我方回合'
 $('#tip').innerHTML=c.fight?c.tip||'':''
 $('#target').hidden=!c.target||!!c.ground
 $('#target').innerHTML='<strong>玄霄</strong><div class="frame"><span class="bars">'+resolve+hp(1250-(paid?loss:0),1500,1250-loss)+'</span></div><small>'+(c.target||'')+'</small>'
 $('#round').textContent='第 3 回合'
 $('#last').textContent=c.wire?'同一水面有队友。':paid?'飞羽箭命中　玄霄破定。':'天河领战。'
 $('#map').outerHTML='<img id="map" alt="卷云台">'
 $('#map').src=ART.map
 link($('#chart'),'map');link($('#help'),'assist');link($('#history'),'history');link($('#end'),'end')
 all('#order button,#party button').forEach(b=>{
  const h=models.indexOf(+b.dataset.id)
  b.title=h<0?'玄霄 · 首领':names[h]+'　精 '+party[h][0]+'　定力 60'
  link(b,h<0?'warn':'hero'+h)
  if(b.matches('.hero'))b.querySelector('.bars').innerHTML=bar('armor',100)+hp(party[h][0],party[h][0],party[h][0]-(c.wire&&h===1?48:0),false)
 })
 const owner=c.hero??c.pupil??(c.id==='missing'?1:0)
 const leader=$('.leader')
 leader.dataset.tip=leader.ariaLabel=leader.querySelector('img').alt=names[owner]
 link(leader,'hero'+owner)
 const quick=[[5501],[5507,5508],[],[]][owner]
 const roster=c.hero!=null||c.study!=null?[...quick,...[5000,5001,5002,5003].slice(0,({learned:1,parent:1,points:1,short:3,mana:4})[c.id]||0)]:[5501,5502,5503,5504,5505,5506,5000,5012,5024,5001]
 all('#skills .slot').forEach((b,i)=>{
  const id=roster[i-2]
  if(i<2){link(b,i?'arrow':'move');return}
  b.removeAttribute('data-key');b.removeAttribute('data-tip')
  b.ariaLabel=id?sk(id)[2]:'空位'
  b.title=b.ariaLabel
  b.innerHTML=(id?look(id):'')+'<sub>'+('1234567890-'[i]||'')+'</sub>'
  b.className='slot '+(id&&sk(id)[2]===c.turn?'chosen ':'')+((paid&&id===5501||!id||c.id==='cost'&&id===5504)?'off':'')
  if(id){b.title=sk(id)[2];link(b,({5501:'arrow',5000:'ice',5012:'shock',5024:'mud'})[id]||'skill'+id)}
 })
 if(!c.fight)return
 $('#order').style.animation='none'
 const next=$('#order button').cloneNode(true)
 next.classList.remove('active')
 next.querySelector('b').textContent='下轮'
 next.style.marginLeft='24em'
 $('#order').append(next)
 $('#meter').insertAdjacentHTML('beforeend','<span style="position:absolute;bottom:110%;left:5%;font-size:13em;color:#fae4b3">定力 60</span>')
 let overlay=''
 const ring=(x,y,warning)=>`<ellipse cx="${x}" cy="${y}" rx="61" ry="39" stroke="${warning?'#ff9469':'#ffe597'}" stroke-width="3" stroke-dasharray="${warning?'10 6':'none'}" fill="none"/>`
 if(c.path)overlay+='<path d="M762 515 Q825 604 955 654" stroke="#fff2bd" stroke-width="3" fill="none"/><circle cx="876" cy="615" r="6" fill="#fff2bd"/>'+ring(955,654,false)
 if(c.zone)overlay+='<ellipse cx="865" cy="591" rx="222" ry="139" stroke="#ff954d" stroke-dasharray="16 5" stroke-width="4" fill="#b3320b" fill-opacity=".18"/>'
 if(c.wire)overlay+='<path d="M1074 522 Q1076 576 984 637" stroke="#432759" fill="none" stroke-width="9"/><path d="M1074 522 Q1076 576 984 637" stroke="#f7e0ff" fill="none" stroke-width="4"/>'+ring(984,637,true)
 if(c.ground)overlay+=ring(1030,605,false)
 if(c.target&&!c.ground)overlay+=ring(1074,522,false)
 put('<svg width="1920" height="1080" style="position:absolute;top:0;left:0;pointer-events:none">'+overlay+'</svg>')
 for(const id of [0,1,2,4,6]){
  if(![0,1].includes(id)&&!(id===2&&c.wire))continue
  const [x,y]=pos[id][1]
  const n=id===1?'玄霄':names[models.indexOf(id)]
  put(`<div class="tag ${id===1?'enemy focus':''}" style="left:${x*1.2-(id===2?70:0)}px;top:${y*1.2-8}px"><b>${n}${id===2?' −48':''}</b><span class="bars">${bar('armor',id===1?pre:100)}${bar('hp',id===1?83:100)}</span></div>`)
 }
}
function draw(c){
 document.body.replaceChildren()
 document.body.style.backgroundImage='url('+DB.assets[c.safe?'safe':'field']+')'
 if(c.shot){
  document.body.style.background='#050505'
  const img=document.createElement('img');img.style='width:100%;height:100%;object-fit:contain';img.src=DB.shots[c.shot];img.alt=c.name;document.body.append(img)
  return
 }
 document.body.style.backgroundSize='cover'
 put(TPL.hud)
 combat(c)
 if(c.hero!=null)equip(c)
 if(c.study!=null)equip({...c,hero:c.pupil??(c.id==='missing'?1:0),tab:2})
 if(c.chest)chest()
 if(c.book)book()
 if(c.skill)arts(c)
 if(c.lines)leaf(c)
 for(const im of all('img:not([src])')){
  const id=im.closest('[data-id]')?.dataset.id
  im.src=faces[id??models[names.indexOf(im.alt)]??0]
 }
 const actions={close:'idle',i:'hero0',k:'manual',study:'study',m:'map',g:'equip',l:'journal',x:'loot',hideRight:'idle',hideLeft:'idle',Escape:'assist',page:'item'}
 for(const el of all('[data-do]'))if(!el.dataset.go)link(el,actions[el.dataset.do])
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.bookMenu'))$('.bookMenu')?.remove()})
document.onclick=e=>{const el=e.target.closest('[data-go]');if(el)go(el.dataset.go)}
document.onkeydown=e=>{if(e.key==='Escape'&&$('.bookMenu'))$('.bookMenu').remove();else parent.key(e)}
