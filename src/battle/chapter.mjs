import {createMediaPair} from '@astra/engine/audio'
import {chapters} from './battle.mjs'

const $=id=>document.getElementById(id)
const asset=name=>window.localBattle?.[name]||'./'+name
const direct=new URLSearchParams(location.search).has('battle')
const order=[-2,-1,1,2]
const speakers={'云天河':'101','韩菱纱':'103','柳梦璃':'106','慕容紫英':'105','夙瑶':'B19','玄霄':'B20','虚凉':'485Z','九天玄女':'237','？？':'237'}
export async function campaign(game,faces,stageReady,stage){
 const {title,lines,cues}=await (await fetch(asset('chapter.json'))).json()
 const root=$('titleScreen'),speech=$('sceneTalk')
 const theme=new Audio(),voice=new Audio()
 const sound=document.createElement('button')
 sound.id='scoreToggle'
 theme.id='score';voice.id='voice'
 const media=createMediaPair(theme,voice,{level:.47,duck:.17})
 document.body.append(theme,voice)
 let overhead=false,unlock=false
 try{overhead=localStorage.getItem('qionghua.camera')==='top'}catch{}
 function label(){
  sound.dataset.locked=String(unlock)
  sound.textContent=theme.muted?'♪　开启音乐':unlock?'▶　点击播放《回梦游仙》':'♫　回梦游仙'
  sound.title=theme.muted||unlock?'播放标题音乐':'关闭音乐'
 }
 function music(track){
  if(direct)return
  theme.dataset.track=track
  media.score(asset(track+'.mp3')).then(state=>{
   if(state==='superseded')return
   unlock=state==='blocked';label()
  }).catch(()=>{unlock=true;label();sound.textContent='音乐载入失败 · 点击重试'})
 }
 function toggleMusic(){
  if(theme.muted||unlock||theme.paused){
   theme.muted=false;music(theme.dataset.track||'p01-1')
  }else theme.muted=true
  label()
 }
 sound.onclick=toggleMusic
 function stopVoice(){
  media.stopSpeech()
  delete voice.dataset.track
 }
 function speak(id){
  if(!id)return stopVoice()
  voice.dataset.track=id
  const retry=()=>{if(voice.dataset.track===id&&$('replayVoice'))$('replayVoice').title='点击重播语音'}
  media.speak(asset(id+'.mp3')).then(state=>{if(state==='blocked')retry()}).catch(retry)
 }
 const board=document.createElement('div');board.id='menuBoard'
 label();root.append(board,sound)
 for(const [key,[bounds,...frames]] of Object.entries(title)){
  const actions={BtnNewGame:['新的开始',()=>start(-2)],BtnLoadGame:['旧的回忆',choose],
   BtnInfomation:['游戏讯息',help],BtnExit:['离开游戏',rest]}
  const cmd=actions[key]
  if(key.startsWith('Btn')&&!cmd)continue
  const node=document.createElement(cmd?'button':'span')
  node.id=key
  const [x,y,r,b]=bounds
  node.style.cssText='left:'+x/8+'%;top:'+y/6+'%;width:'+(r-x)/8+'%;height:'+(b-y)/6+'%'
  for(const [sheet,l,t,w,h] of frames){
   const img=new Image()
   img.src=asset(sheet+'.png');img.alt=''
   img.style.cssText='position:absolute;width:'+102400/w+'%;height:'+102400/h+'%;left:'+-100*l/w+'%;top:'+-100*t/h+'%'
   node.append(img)
  }
  if(cmd){node.setAttribute('aria-label',cmd[0]);node.onclick=cmd[1]}
  board.append(node)
 }
 // The true NewGame opening lives in its own chapter package so M19's single
 // file and regression entry stay intact. This is an explicit optional entry.
 if(!direct){
  const opening=document.createElement('button')
  opening.id='BtnOpening';opening.textContent='青鸾峰 · 新游戏开场'
  opening.title='从 script.csb 的 NewGame 进入青鸾峰开场'
  opening.onclick=()=>{
   const href=new URL(location.pathname.includes('/battle/')?'../QingLuanFeng.html':'./QingLuanFeng.html',location.href).href
   location.href=href
  }
  board.append(opening)
 }
 const dialog=document.createElement('div');dialog.id='chapters';dialog.hidden=true;root.append(dialog)
 function card(head,info,buttons){
  dialog.hidden=false;dialog.innerHTML='<h2>'+head+'</h2><p>'+info+'</p>'
  for(const [label,run] of buttons){
   const b=document.createElement('button');b.textContent=label;b.onclick=run;dialog.append(b)
  }
  const back=document.createElement('button')
  back.textContent='返回';back.onclick=()=>dialog.hidden=true;dialog.append(back)
 }
 function rest(){
  theme.pause()
  card('暂别琼华','可关闭本页退出游戏。',[['回到标题',()=>{dialog.hidden=true;music('p01-1')}]])
 }
 function choose(){
  card('旧的回忆','从指定战斗开始，使用初始装备和五灵点数。',order.map(i=>[chapters[i].area+'　·　'+chapters[i].name,()=>start(i)]))
 }
 function help(){
  card('琼华终战','新的开始从前山进入。旧的回忆可选战。<br>点接话或空格前进，向上滚动查看记录，Esc 跳过剧情。<br>战前点头像切换主控，右键分队。按 I 学仙术，按 K 记忆。对白中按 C 切换镜头，V 重播语音。',[['镜头 · '+cameraLabel(),()=>{switchCamera();help()}]])
 }
 let advance=null,skip=null,back=null,speaker=null,cue=null,autoplay=false
 function cameraLabel(){return overhead?'俯视镜头':'仙剑镜头'}
 function switchCamera(){
  overhead=!overhead
  try{localStorage.setItem('qionghua.camera',overhead?'top':'pal')}catch{}
  if($('camMode')){$('camMode').title=cameraLabel()+' · 切换镜头 (C)';$('camMode').textContent=overhead?'俯':'仙'}
  if($('cameraOption'))$('cameraOption').textContent=cameraLabel()+' · 切换'
 }
 function playSequence(tag,done,opening=false){
  const rows=lines[tag]
  let cursor=0,ready=false,timer,started=0
  speech.hidden=false;document.body.classList.add('story')
  speech.innerHTML=`<div class="lineBox" role="dialog" aria-label="剧情对话">
   <div class="inlay left"></div><div class="inlay right"></div>
   <div class="lineText"><div class="speaker"></div><p aria-live="polite"><b></b><span></span></p></div>
   <div class="answer"><div class="speaker reply"></div><button id="forward"></button></div>
   <button id="talkInventory" title="背包 (I)" aria-label="背包"><span>Ⅰ</span></button>
   <button id="replayVoice" title="重播语音 (V)" aria-label="重播语音">♪</button>
   <nav><button id="prior" title="上一句 (←)" aria-label="上一句">◂</button><button id="camMode" aria-label="切换镜头"></button></nav>
   <div class="talkTools"><button id="historyTalk" aria-expanded="false" aria-controls="transcript">记录</button><button id="playTalk">自动</button><button id="omit" title="跳过本段 (Esc)"></button></div>
   <div id="transcript" hidden><div class="logHead">对话记录<button id="latest">返回当前 ↓</button></div><div id="linesRead" tabindex="0"></div></div>
  </div><span class="talkMark">•••</span><span class="talkMark">•••</span>`
  const markers=speech.querySelectorAll('.talkMark')
  $('talkInventory').disabled=!!game.result||game.actor.enemy
  $('talkInventory').onclick=stage.inventory
  const history=$('transcript'),log=$('linesRead')
  const hero=who=>['101','103','105','106'].includes(speakers[who])
  const auto=$('playTalk')
  $('omit').textContent=opening?'跳过剧情  ››':tag==='finale'?'跳过尾声  ››':'返回战斗  ››'
  function showLog(open){
   history.hidden=!open
   $('historyTalk').setAttribute('aria-expanded',String(open))
   if(!open)return
   log.replaceChildren()
   for(const [,who,said] of rows.slice(0,cursor+1)){
    const row=document.createElement('p'),label=document.createElement('b')
    label.textContent=who;row.classList.toggle('ally',hero(who))
    row.append(label,'　'+said);log.append(row)
   }
   log.scrollTop=log.scrollHeight
  }
  $('historyTalk').onclick=()=>showLog(history.hidden)
  $('latest').onclick=()=>showLog(false)
  speech.querySelector('.lineBox').onwheel=e=>{
   const area=e.target.closest('.lineText p,#forward')
   if(area&&area.scrollHeight>area.clientHeight&&
     (e.deltaY<0?area.scrollTop>1:area.scrollTop+area.clientHeight<area.scrollHeight-1))return
   if(history.hidden){
    if(e.deltaY>=0||!cursor||!ready)return
    showLog(true)
   }else if(log.contains(e.target)&&!(e.deltaY>0&&log.scrollTop+log.clientHeight>=log.scrollHeight-1))return
   e.preventDefault()
   if(e.deltaY>0&&log.scrollTop+log.clientHeight>=log.scrollHeight-1)showLog(false)
   else log.scrollTop+=e.deltaY
  }
  function schedule(){
   clearTimeout(timer)
   auto.setAttribute('aria-pressed',String(autoplay))
   auto.textContent=autoplay?'暂停':'自动'
   if(!autoplay||!ready)return
   const fallback=Math.min(15000,Math.max(2100,rows[cursor][2].length*175))
   const check=()=>{
    if(!ready||!autoplay)return
    const voiced=cue.voice&&voice.dataset.track===cue.voice
    const finished=voiced&&voice.ended
    const silent=(!voiced||voice.error||voice.paused&&voice.currentTime===0)&&performance.now()-started>=fallback
    if(history.hidden&&$('veil').hidden&&!document.hidden&&(finished||silent))timer=setTimeout(()=>{
     if(history.hidden&&$('veil').hidden&&!document.hidden)advance()
     else check()
    },420)
    else timer=setTimeout(check,160)
   }
   check()
  }
  auto.onclick=()=>{autoplay=!autoplay;schedule()}
  function finish(jump=false){
   if(!skip)return
   clearTimeout(timer);ready=false
   if(opening&&jump&&game.explore)game.engage()
   stopVoice();stage.end(opening?cues[rows.at(-1)[0]]:null)
   speaker=cue=null;speech.hidden=true;speech.replaceChildren();document.body.classList.remove('story');advance=skip=back=null
   done()
  }
  function face(node,key,name){
   if(!faces[key]){node.textContent=name[0];return}
   const img=new Image();img.src=faces[key];img.alt=name;node.replaceChildren(img)
  }
  function draw(){
   clearTimeout(timer);ready=false;showLog(false)
   const [n,name,text]=rows[cursor]
   const model=name==='玄霄'&&n>=385?'B21':speakers[name]
   speaker=name==='玄霄'?'B21':model
   cue=cues[n]
   const track=tag==='gate'?'p40':tag==='after'?'p40':n>=561?'p53':n>=455?'p13':n>=403?'p47':n>=284?'p30':n>=188?'p29':'p28'
   music(track);stopVoice()
   const next=rows[cursor+1]
   const reply=next&&hero(next[1])?next:null
   const lead=reply?speakers[reply[1]]:speaker
   // The original script waits for EndMove before the next spoken line.
   $('replayVoice').disabled=true
   stage.line(tag,speaker,lead,cue,markers,opening,()=>{
    face(speech.querySelector('.lineText .speaker'),model,name)
    const portrait=speech.querySelector('.reply')
    portrait.hidden=!reply
    if(reply)face(portrait,lead,reply[1])
    const button=$('forward')
    button.replaceChildren()
    if(reply){
     const title=document.createElement('b')
     title.textContent=reply[1]
     button.append('1.　',title,'　'+reply[2])
    }else button.textContent=next?'1. （继续）':opening&&tag!=='after'?'1. （进入战斗）':'1. （结束）'
    button.scrollTop=0
    $('historyTalk').disabled=cursor===0
    speech.querySelector('.lineText b').textContent=name
    speech.querySelector('.lineText p span').textContent=' – '+text
    speech.querySelector('.lineText p').scrollTop=0
    speech.dataset.line=n
    $('replayVoice').disabled=!cue.voice
    speak(cue.voice);started=performance.now();ready=true;schedule()
   })
   $('prior').disabled=!cursor
   $('replayVoice').title=cue.voice?'重播语音 (V)':'静默'
   $('replayVoice').onclick=()=>{speak(cue.voice);started=performance.now();schedule()}
   $('camMode').title=cameraLabel()+' · 切换镜头 (C)'
   $('camMode').textContent=overhead?'俯':'仙'
   $('camMode').onclick=switchCamera
   $('prior').onclick=back;$('forward').onclick=advance;$('omit').onclick=skip
   speech.querySelector('.lineText').onclick=advance
  }
  advance=()=>{if(++cursor>=rows.length)finish();else draw()}
  back=()=>{if(cursor>0){cursor--;draw()}}
  skip=()=>finish(true)
  draw()
 }
 function present(){
  stageReady(!direct)
  if(direct)return
  playSequence(game.chapter.dialog,()=>music(game.chapter.music),true)
 }
 function start(stage){
  root.hidden=true
  game.start(stage,stage!==2&&stage!==-2)
  present()
 }
 function titleMenu(){
  root.style.backgroundImage='url("'+asset('title-yun.png')+'")'
  root.style.setProperty('--peaks','url("'+asset('title-yj01.png')+'")')
  root.hidden=false
  root.addEventListener('pointerdown',e=>{
   if(e.target!==sound&&theme.paused&&!theme.muted)music('p01-1')
  })
  root.addEventListener('click',e=>{
   if(e.target!==sound&&theme.paused&&!theme.muted&&!root.hidden)music('p01-1')
  })
  music('p01-1')
 }
 window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||(speech.hidden&&root.hidden)||!$('veil').hidden)return
  e.stopImmediatePropagation()
  if(e.repeat)return
  if(!speech.hidden){
   if(e.code==='Escape'&&!$('transcript').hidden){$('latest').click();return}
   if(e.code==='KeyC'){switchCamera();return}
   if(e.code==='KeyI'){$('talkInventory').click();return}
   if(e.code==='KeyV'){$('replayVoice').click();return}
   if(e.key==='Enter'&&e.target instanceof HTMLButtonElement&&speech.contains(e.target))return
   if(['Enter',' ','ArrowRight','1'].includes(e.key)){e.preventDefault();advance()}
   else if(e.key==='ArrowLeft')back()
   else if(e.key==='Escape')skip()
  }else if(e.key==='Escape')dialog.hidden=true
  else if(e.code==='KeyM')toggleMusic()
  else if(e.key==='Enter'&&dialog.hidden&&document.activeElement===document.body)start(-2)
 },true)
 if(!direct)titleMenu()
 return {direct,present,theme,playSequence,replay:()=>playSequence(game.chapter.dialog,()=>music(game.chapter.music)),switchCamera,cameraLabel,toggleMusic,get overhead(){return overhead},get camera(){return cue?.camera},get speaker(){return speaker},get blocked(){return !root.hidden||!speech.hidden}}
}
