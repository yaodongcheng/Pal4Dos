import * as T from 'three'
import {cast,framing,referenceView} from 'stage'
import {clock,arrows} from './stunts.mjs'
import {OrbitControls} from 'orbit'
import {db,names,filters,all,key,defaults,matches,plan,visual,cameraOnly} from 'library'
import {load,bytes,platform,dispose,character,world} from 'assets'
import {SkillAudio,soundTrack} from 'sound'
import {footage,frameNumber,phaseNames} from 'direction'
import {effectLayer} from 'fx'

const $=s=>document.querySelector(s)
const el=(tag,parent,text,cls)=>{
 const n=document.createElement(tag);parent.append(n)
 if(text!=null)n.textContent=text
 if(cls)n.className=cls
 return n
}
const canvas=$('canvas'),info=$('#info'),transport=$('#transport'),scenes=$('#sceneTools')
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),controls=new OrbitControls(camera,canvas)
// Composite additive effects over an opaque background, including black-key DDS files.
const backdrop=document.createElement('canvas')
backdrop.width=backdrop.height=512
const ctx=backdrop.getContext('2d'),sky=ctx.createRadialGradient(245,240,0,245,240,340)
sky.addColorStop(0,'#355652');sky.addColorStop(.65,'#152d2e');sky.addColorStop(1,'#091719')
ctx.fillStyle=sky;ctx.fillRect(0,0,512,512)
scene.background=new T.CanvasTexture(backdrop)
scene.background.colorSpace=T.SRGBColorSpace
const keyLight=new T.DirectionalLight(0xfff1df,1.75)
keyLight.position.set(3,5,4)
const rim=new T.DirectionalLight(0xb1e3ff,1.5);rim.position.set(-3,4,-5)
scene.add(keyLight,rim,new T.HemisphereLight(0xf2faff,0xe1d5ca,1.8))
let current,group,shown=[],active,serial=0,playing=true,time=0,stamp=0,dirty=true
const tabs={}
const saved={}
for(const [name,label] of Object.entries(names)){
 const a=el('a',$('nav'),label)
 el('small',a,(name==='worlds'?254:db[name].length).toLocaleString())
 a.href='#'+key(defaults[name]);tabs[name]=a
 a.onclick=ev=>{ev.preventDefault();go(saved[name]||defaults[name])}
}
function go(o){
 if(o===current)openItem(o)
 else location.hash=key(o)
}
const btn=(p,label,fn)=>{const b=el('button',p,label);b.onclick=fn;return b}
function row(p,o,cls='link',title=o.title,code=o.code){
 const a=el('a',p,null,cls)
 a.href='#'+key(o);a.title=title+' · '+code
 el('span',a,title);el('small',a,code)
 if(o===current)a.classList.add('on')
 return a
}
function showList(scroll=false){
 const list=$('#list'),f=$('#filters'),tab=current.tab
 f.replaceChildren()
 for(const s of filters[tab])btn(f,s,()=>{group=s;showList()}).classList.toggle('on',s===group)
 shown=db[tab].filter(o=>(group==='全部'||(group==='地图'?o.group!=='分区':o.group===group))&&matches(o,$('#q').value))
 $('#count').textContent=shown.length.toLocaleString()+' 项'+(tab==='worlds'&&group==='地图'?'  ·  另有 328 个分区':'')
 const frag=document.createDocumentFragment()
 for(const o of shown)row(frag,o,'row')
 if(!shown.length)el('p',frag,'　未找到匹配的资源')
 const top=list.scrollTop
 list.replaceChildren(frag)
 list.scrollTop=scroll?top:0
 if(scroll)list.querySelector('.on')?.scrollIntoView({block:'nearest'})
}
$('#q').oninput=()=>showList()
const step=n=>{if(shown.length)go(shown[(shown.indexOf(current)+n+shown.length)%shown.length])}
$('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1)
const audio=new SkillAudio(async(file,ctx)=>ctx.decodeAudioData(bytes(await load('sounds/'+file+'.js')).buffer))
const soundButton=$('#sound')
function soundStatus(error){
 soundButton.textContent=error?'音效重试':audio.enabled?'音效 开':'音效 关'
 soundButton.title=error?'音效加载失败，请检查 sounds 目录':audio.enabled?'关闭技能音效':'开启原版音效，播放中开启会从头开始'
 soundButton.setAttribute('aria-pressed',String(audio.enabled))
}
function soundError(error){
 audio.enabled=false;audio.stop();soundStatus(error);console.warn(error)
}
function syncSound(){
 if(!playing||!audio.enabled||!active?.cues.length||document.hidden){audio.stop();return}
 const owner=active
 audio.start(owner.cues,time,Number($('#speed').value)).catch(e=>{
  if(active===owner&&audio.enabled&&playing)soundError(e)
 })
}
soundButton.onclick=async()=>{
 if(audio.enabled){audio.enabled=false;audio.stop();soundStatus();return}
 try{
  const owner=active
  await audio.unlock()
  if(active!==owner)return
  audio.enabled=true
  if(playing){time=0;dirty=true}
  soundStatus();syncSound()
 }catch(e){soundError(e)}
}
$('#speed').onchange=syncSound
document.addEventListener('visibilitychange',syncSound)
function play(value){
 playing=value;$('#pause').textContent=value?'Ⅱ':'▶'
 syncSound()
}
$('#pause').onclick=()=>play(!playing)
$('#time').oninput=()=>{play(false);time=Number($('#time').value);dirty=true}
function expand(force){
 document.body.classList.toggle('big',force)
 $('#expand').textContent=document.body.classList.contains('big')?'收起':'放大'
}
$('#expand').onclick=()=>expand(!document.body.classList.contains('big'))
$('#close').onclick=()=>$('dialog').close()
function modal(data){
 const p=$('#modal');p.replaceChildren()
 if(data instanceof Element)p.append(data)
 else el('pre',p,JSON.stringify(data,null,2))
 $('dialog').showModal()
}
function thumbnails(images){
 const p=el('div',info,null,'thumbs')
 for(const img of images){
  const item=el('img',p)
  if(img.src)item.src=img.src
  else{
   const c=document.createElement('canvas');c.width=img.width;c.height=img.height
   c.getContext('2d').drawImage(img,0,0);item.src=c.toDataURL()
  }
  item.onclick=()=>modal(item.cloneNode())
 }
}
const head=t=>el('h2',info,t)
const note=(s,cls)=>el('p',info,s,cls)
function pair(k,v){
 const p=el('div',info,null,'pair');el('span',p,k);el('b',p,v)
}
function focusPoint(p,distance=1){
 controls.target.fromArray(p);controls.target.y+=38
 camera.position.set(100,62,172).multiplyScalar(distance).add(controls.target)
 controls.update();dirty=true
}
function focusEffects(v){
 freeView()
 const bounds=new T.Box3()
 for(const layer of v.fx){
  layer.anchor.updateMatrixWorld(true)
  layer.anchor.traverseVisible(node=>{
   if(!node.geometry)return
   const {center,shape}=node.geometry.attributes
   if(center&&shape){
    let extent=0
    for(let i=0;i<shape.count;i++)extent=Math.max(extent,Math.hypot(shape.getX(i),shape.getY(i))*.5)
    node.geometry.boundingBox=new T.Box3().setFromBufferAttribute(center).expandByScalar(extent)
   }
   if(!node.geometry.boundingBox)node.geometry.computeBoundingBox()
   if(node.geometry.boundingBox)bounds.union(node.geometry.boundingBox.clone().applyMatrix4(node.matrixWorld))
  })
 }
 if(bounds.isEmpty())return
 const radius=bounds.getSize(new T.Vector3()).length()/2
 const distance=Math.max(10,1.15*radius/Math.sin(Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.min(camera.aspect,1))))
 const offset=camera.position.clone().sub(controls.target).setLength(distance)
 bounds.getCenter(controls.target);camera.position.copy(controls.target).add(offset)
 camera.far=Math.max(20000,distance*4);camera.updateProjectionMatrix();controls.update();dirty=true
}
async function placeNpc(v,record,button){
 const [id,,pos,rot]=record
 const a=all.get('actors/'+id)
 const ticket=Symbol()
 v.pending=ticket
 if(v.guest){v.root.remove(v.guest.root);dispose(v.guest.root);v.guest=null}
 for(const b of info.querySelectorAll('.npc'))b.classList.remove('on')
 button.classList.add('on')
 focusPoint(pos)
 if(!a)return
 const root=new T.Group(),c=a.clips.find(c=>c.name==='C01')||a.clips[0]
 try{
  const npc=await character(root,c)
  if(active!==v||v.pending!==ticket){dispose(root);return}
  // Preserve game-space units. The standalone actor view normalizes body height.
  root.scale.setScalar(1/npc.rig.scale.x)
  root.position.fromArray(pos);root.rotation.y=rot[1]*Math.PI/180
  v.root.add(root);v.guest={root,npc,c}
 }catch(err){dispose(root);button.textContent=id+' 载入失败';console.error(err)}
}
// Stream silent two-second chunks. Old loads may finish after a seek.
function originalFrames(v){
 const record=v.stunt.magic?v.stunt:footage(v.stunt.id)
 const slot=el('div',info,null,'recording')
 if(record.magic)slot.style.aspectRatio='8/5'
 let still=el('img',slot),last=-1,holding=false
 still.hidden=true
 const label=el('small',slot,'原片对照')
 // Cache promises per selected skill. A seek back across a 60-frame
 // boundary reuses the same pack, even when its first read is pending.
 const packs=new Map(),decoded=new Map()
 const folder=record.magic?'reference/magic/':'reference/'
 const pack=k=>{
  if(!packs.has(k))packs.set(k,load(folder+k+'.js').catch(()=>{
   packs.delete(k)
   return null
  }))
  return packs.get(k)
 }
 const frame=n=>{
  if(!decoded.has(n)){
   decoded.set(n,pack(Math.floor(n/60)).then(async data=>{
    if(!data||active!==v)return null
    const img=new Image()
    img.alt='原片对照';img.src=data[n%60]
    await img.decode()
    return img
   }).catch(()=>null))
  }
  return decoded.get(n)
 }
 v.compare=async t=>{
  const source=frameNumber(record,t)
  const hold=record.magic&&source==null&&t>record.duration
  const n=hold?record.hi:source
  if(last===n&&hold===holding)return
  const direction=n<last?-1:1
  last=n;holding=hold
  if(n==null){still.hidden=true;label.textContent='超出录像片段 · 按脚本演示';return}
  for(const i of decoded.keys())if(Math.abs(i-n)>9)decoded.delete(i)
  const pending=frame(n)
  const next=Math.floor(n/60)+direction
  if(next>=Math.floor(record.lo/60)&&next<=Math.floor(record.hi/60))pack(next)
  for(let i=1;i<=5;i++){
   const j=n+direction*i
   if(j>=record.lo&&j<=record.hi)frame(j)
  }
  const img=await pending
  if(active!==v||last!==n||hold!==holding)return
  if(!img){label.textContent='未能读取本地录像对照';return}
  img.hidden=false
  still.replaceWith(img);still=img
  label.textContent=hold?'原片已结束 · 音效尾声':'原片 '+(n/30).toFixed(2)+'s · 第 '+n+' 帧'
 }
}
function details(v){
 const {o,c,layers,actor,map,w,l,fx,stunt,stage}=v
 info.replaceChildren();info.scrollTop=0
 const sec=t=>clock(stunt?.id,t)
 const jump=t=>{play(false);time=Math.min(sec(t),v.duration);dirty=true}
 if(stage){
  head('动作对照 · '+stunt.ref)
  note(stunt.description,'text')
  v.cameraButton=btn(info,'录像机位',()=>{v.reference=true;view()})
  v.freeButton=btn(info,'自由镜头',freeView)
  btn(info,'全景',()=>{freeView();view()})
  cameraStatus(v)
  if(stunt.magic?window.magicReference:window.atlasReference)originalFrames(v)
  btn(info,'起手',()=>jump(0))
  const shot=arrows[stunt.id]?.[0]
  if(shot)btn(info,'蓄力',()=>jump((shot[0]+shot[1])*.5))
  btn(info,'出手',()=>jump(stunt.release))
  if(shot)btn(info,'飞行',()=>jump(stunt.id===5504?shot[1]+.07:(shot[1]+shot[2])*.5))
  if(stunt.id===5504)btn(info,'落箭',()=>jump(shot[2]-.08))
  if(stunt.id===5502){
   head('弓光对照')
   for(const [label,t] of [['初亮',1.74],['拉满',2.42],['峰值',stunt.release],['衰减',3.45],['余光',3.80],['消散',4.18]]){
    btn(info,label+' '+t.toFixed(2)+'s',()=>jump(t))
   }
   note('对应录像约 4.93 至 7.47 秒。拖动可自由观察，点「录像机位」恢复切镜。')
  }else{
   head('特效对照')
   const record=stunt.magic?stunt:footage(stunt.id)
   record.phases.forEach(([at,n],i)=>{
    const label=(phaseNames[stunt.id]||['起光','强光','衰减','收尾'])[i]
    btn(info,label+(n==null?' · 脚本':'')+' '+at.toFixed(2)+'s',()=>jump(clock(stunt.id,at,true)))
   })
  }
  head(stage.enemy?'目标事件':'生效时点')
  for(const [i,t] of [...new Set(stage.hits)].sort((a,b)=>a-b).entries()){
   btn(info,(stage.enemy?'命中':'生效')+(stage.hits.length>1?i+1:'')+' '+sec(t).toFixed(2)+'s',()=>jump(t))
  }
  note('按钮使用本段播放时间。参照录像估算位置和节奏，陪演角色及站位仅供对照。')
 }
 if(v.cues.length){
  head('原版音效 · '+v.cues.length+' 次')
  const volume=el('input',info)
  volume.id='volume';volume.type='range';volume.min=0;volume.max=100;volume.value=100*audio.volume
  volume.setAttribute('aria-label','音效音量')
  volume.oninput=()=>audio.setVolume(Number(volume.value)/100)
  const list=el('details',info)
  el('summary',list,'触发时间与文件')
  for(const cue of v.cues){
   btn(list,cue.at.toFixed(2)+'s · '+cue.file+(cue.loop?' ↻':''),()=>{
    play(false);time=cue.at;dirty=true
   })
  }
 }
 if(o.tab==='skills'){
  head(o.group+' · '+o.id)
  const r=o.r
  if(r.DESCRIPTION)note(r.DESCRIPTION,'text')
  if(r.PROP)note(r.PROP)
  if(r.FUNCTION!=null)pair('函数',r.FUNCTION)
  if(r.ANIMATION)pair('动作字段',r.ANIMATION)
  if(r.TARGET_EF)pair('目标特效',r.TARGET_EF)
  if(r.TARGET_BIND)pair('目标挂点',r.TARGET_BIND)
  if(r.MODEL)pair('模型字段',r.MODEL)
  btn(info,'查看数据库原值',()=>modal(r))
  if(o.actions.length>1)o.actions.forEach((a,i)=>btn(info,a.asset,()=>openItem(o,i)).classList.toggle('on',a===c))
 }
 if(c){
  const a=c.actor
  head('动作 · '+c.name)
  pair('模型',a.id);pair('片长',c.duration.toFixed(2)+' 秒');pair('骨骼 / 三角面',a.joints+' / '+a.faces.toLocaleString())
  if(c.marks.length){
   for(const m of c.marks)btn(info,sec(m.t).toFixed(2)+'s '+(m.ef||m.tag),()=>jump(m.t))
  }
  for(const n of a.notes)note(n)
  if(actor.textures.length)thumbnails(actor.textures)
 }
 if(layers.length){
  head(o.tab==='effects'?o.kind+' · 脚本':'特效时间轴')
  if(layers.some(l=>visual(l.e))){
   btn(info,'聚焦当前特效',()=>focusEffects(v))
   if(c){
    const switcher=btn(info,'隐藏特效',()=>{
     v.mute=!v.mute;switcher.textContent=v.mute?'显示特效':'隐藏特效';dirty=true
    })
   }
  }
  layers.forEach(({e,start,target,bind},i)=>{
   if(e===o){
    pair('对象 / 任务',e.objects+' / '+e.tasks)
    pair('引用贴图 / 模型',e.textures.length+' / '+e.models.length)
    if(e.atk.length)pair('ATK',e.atk.map(t=>t.toFixed(2)+'s').join(' · '))
    btn(info,'查看脚本节点',async()=>modal(await load(e.asset.replace('/e','/raw'))))
    note(e.kinds.join(' · '))
   }else{
    row(info,e,'link',e.name,sec(start).toFixed(2)+'s')
    if(bind)note((target?(stage?'受效位置 × '+fx[i].places:'目标示意位'):fx[i].hook?'已挂接':'使用根节点')+' · '+bind)
   }
   if(e.textures.length)thumbnails(e.textures.map(p=>fx[i].images[p].image))
   for(const warning of e.notes||[])note(warning)
  })
  if(!actor&&layers.some(l=>cameraOnly(l.e)))note('金色标记表示相机位置，青色标记表示注视点。轨迹按脚本近似计算，未应用震动及跟踪。')
  else note('按脚本近似播放。粒子、轨迹和挂点可能有偏差。')
  const missing=[...new Set(fx.flatMap(f=>f.missing))]
  if(missing.length)btn(info,'未加载模型 '+missing.length,()=>modal(missing))
 }
 if(o.tab==='worlds'){
  head(o.group+' · '+o.code)
  if(w){
   note(w.path);pair('三角面',w.triangles.toLocaleString());pair('贴图',w.alpha.length)
   if(w.missing.length)btn(info,'缺少贴图 '+w.missing.length,()=>modal(w.missing))
   if(w.light)pair('光照增益',(1+w.light[3]).toFixed(2))
  }
  if(l){
   if(!l.world_bsp)note(l.world?'借用候选父地图，分区对应关系待核实。':'无对应地图，仅有分区数据。')
   pair('NPC / 物件',l.npcs+' / '+l.gobs);pair('路径 / 事件',l.paths+' / '+l.events)
   if(l.npcs+l.gobs>0){
    btn(info,'查看全部点位',async()=>modal(map?.pop||await load(l.asset)))
    if(map)note('金色为 NPC，青色为物件。点位来自分区文件。')
   }
  }
  note('静态地图预览。未运行场景脚本、碰撞和动态物件。')
  if(map?.pop?.npcs.length){
   head('NPC 定位')
   note('点选一处预览单个模型，朝向和待机动作仅作示意。无对应模型时只定位。')
   for(const record of map.pop.npcs){
    const [id,label]=record
    const b=btn(info,label+' · '+id,()=>placeNpc(v,record,b))
    b.className='npc'
   }
  }
 }
 for(const tab of ['skills','effects','actors','clips','worlds']){
  const items=o.related.filter(x=>x.tab===tab&&!layers.some(y=>y.e===x))
  if(!items.length)continue
  head('关联'+names[tab]+' · '+items.length)
  for(const x of items)row(info,x,'link',x.tab==='clips'&&o.tab==='actors'?x.name:x.title,x.tab==='clips'?x.duration.toFixed(2)+'s':x.code)
 }
}
function cameraStatus(v){
 v.cameraButton?.classList.toggle('on',v.reference)
 v.freeButton?.classList.toggle('on',!v.reference)
}
function freeView(){
 if(active?.reference){active.reference=false;cameraStatus(active);dirty=true}
}
function view(mode){
 if(!active)return
 const {map,w,actor,layers}=active
 controls.minDistance=.5;controls.maxDistance=1000000
 camera.near=.2;camera.far=20000
 if(map){
  const box=map.bounds,center=box.getCenter(new T.Vector3()),radius=box.getSize(new T.Vector3()).length()/2
  camera.fov=58;camera.far=Math.max(12000,radius*12);camera.near=1
  if(!mode&&w.path.toLowerCase()==='world/q01/q01/q01.bsp'){
   controls.target.set(-340,-40,500);camera.position.set(190,195,1220)
  }else if(mode==='near'||(!mode&&w.combat)){
   if(w.combat){
    camera.position.set(125,135,295);controls.target.set(-35,75,-240)
   }else{
    const p=map.pop?.npcs[0]?.[2]
    if(p)center.fromArray(p)
    controls.target.copy(center).add(new T.Vector3(0,70,0))
    camera.position.copy(center).add(new T.Vector3(150,180,420))
   }
  }else{
   const distance=radius*1.02/Math.sin(Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.min(camera.aspect,1)))
   controls.target.copy(center);camera.position.set(.32,.85,1).setLength(distance).add(center)
  }
 }else{
  if(active.stage){
   cameraStatus(active)
   if(active.reference){referenceView(camera,controls,time,active.stunt);dirty=true;return}
   framing(camera,controls,active.stage)
   camera.updateProjectionMatrix();controls.update();dirty=true
   return
  }
  const fx=layers.some(l=>visual(l.e))
  const y=actor?actor.height*.5:65
  const size=actor?Math.max(actor.height*1.48,actor.width*1.26/camera.aspect,fx?280:1,layers.some(l=>l.target)?425/camera.aspect:1):Math.max(340,380/camera.aspect)
  camera.fov=32
  controls.target.set(0,y,0)
  camera.position.set(.11,actor&&!fx ? .09 : .28,1).setLength(size/(2*Math.tan(Math.PI*camera.fov/360))).add(controls.target)
  if(!actor&&layers.some(l=>l.e.models.length&&!l.e.textures.length))focusEffects(active)
 }
 camera.updateProjectionMatrix();controls.update();dirty=true
}
$('#reset').onclick=()=>{if(active)active.reference=!!active.stage;view()}
$('#near').onclick=()=>view('near');$('#far').onclick=()=>view('far')
$('#side').onclick=()=>{
 const on=$('#side').classList.toggle('on')
 for(const m of active.map.materials){m.side=on?T.DoubleSide:T.FrontSide;m.needsUpdate=true}
 dirty=true
}
$('#light').onclick=()=>{active.map.enabled.value=$('#light').classList.toggle('on');dirty=true}
$('#pins').onclick=()=>{active.map.pins.visible=$('#pins').classList.toggle('on');dirty=true}
canvas.ondblclick=ev=>{
 if(!active?.map)return
 const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster()
 ray.setFromCamera(new T.Vector2((ev.clientX-rect.left)/rect.width*2-1,1-(ev.clientY-rect.top)/rect.height*2),camera)
 const hit=ray.intersectObjects(active.root.children,false)[0]
 if(hit){
  controls.target.copy(hit.point);controls.target.y+=55
  camera.position.copy(controls.target).add(new T.Vector3(120,170,350))
  controls.update();dirty=true
 }
}
window.addEventListener('keydown',ev=>{
 if($('dialog').open||ev.target.matches('input,select'))return
 if(ev.key==='Escape')expand(false)
 if(ev.code==='Space'&&transport.hidden===false){ev.preventDefault();play(!playing)}
 if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();step(ev.key==='ArrowDown'?1:-1)}
 if(active?.map&&['a','s','d','w'].includes(ev.key.toLowerCase())){
  const k=ev.key.toLowerCase(),vec=camera.getWorldDirection(new T.Vector3())
  vec.y=0;vec.setLength(ev.shiftKey?120:35)
  if(k==='a'||k==='d')vec.cross(camera.up)
  if(k==='a'||k==='s')vec.multiplyScalar(-1)
  controls.target.add(vec);camera.position.add(vec);controls.update();dirty=true
 }
})
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight
 renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix()
 view();dirty=true
}
new ResizeObserver(resize).observe(canvas)
controls.addEventListener('change',()=>dirty=true)
// OrbitControls starts on pointer-down, including a stationary click.
// Leave the recorded shot only when the user actually drags or zooms.
canvas.addEventListener('pointermove',e=>{
 if(e.buttons&&canvas.hasPointerCapture(e.pointerId)&&(e.movementX||e.movementY))freeView()
})
canvas.addEventListener('wheel',e=>{if(e.deltaY)freeView()},{passive:true})
function empty(title,text){
 const p=$('#empty');p.hidden=false;p.replaceChildren();el('b',p,title);el('p',p,text)
}
async function openItem(o,choice=0){
 const ticket=++serial
 audio.stop()
 if(active){scene.remove(active.root);dispose(active.root);active=null}
 const changed=current?.tab!==o.tab
 current=o;saved[o.tab]=o
 if(changed||!shown.includes(o)){
  $('#q').value='';group=o.group==='分区'?'分区':filters[o.tab][0]
 }
 for(const [tab,a] of Object.entries(tabs))a.classList.toggle('on',tab===o.tab)
 showList(true)
 const root=new T.Group(),status=$('#status')
 document.body.dataset.ready='loading'
 status.hidden=false;status.textContent='正在载入 '+o.title+'…'
 $('#empty').hidden=true;info.replaceChildren();transport.hidden=scenes.hidden=true
 $('h1').textContent=o.title;$('#eyebrow').textContent=o.group===o.code?'特效 · '+o.code:o.group+' · '+o.code
 $('#sub').textContent=$('#hint').textContent=''
 dirty=true
 try{
  const {c,layers,duration:visualDuration,stunt}=plan(o,choice)
  const w=o.tab==='worlds'?(o.group==='分区'?o.world:o):null
  const l=o.group==='分区'?o:o.layout
  const map=w?await world(root,w,l):null
  const actor=c?await character(root,c):null
  if(ticket!==serial){dispose(root);return}
  const stage=stunt?await cast(root,stunt,actor,c,layers):null
  if(!stage&&!map&&(actor||layers.some(x=>visual(x.e)))){
   const ground=platform(root)
   if(actor&&layers.some(l=>l.target)){actor.rig.position.x-=95;ground.position.x=-95}
  }
  const fx=await Promise.all(layers.map(l=>effectLayer(root,l,actor,stage)))
  if(ticket!==serial){dispose(root);return}
  const cues=soundTrack(fx.map(f=>f.sounds),visualDuration,window.ATLAS.soundLengths)
  const duration=Math.max(visualDuration,...cues.map(cue=>cue.end))
  active={root,o,c,layers,duration,actor,map,w,l,fx,stage,stunt,cues,reference:!!stage}
  soundButton.hidden=!cues.length;soundStatus()
  scene.add(root);for(const layer of fx)layer.tick(0);view()
  time=0;play(true);$('#time').max=duration
  transport.hidden=!duration;scenes.hidden=!map
  $('#pins').hidden=!l||!(l.npcs+l.gobs);$('#pins').classList.remove('on')
  $('#light').classList.add('on');$('#side').classList.remove('on')
  $('#sub').textContent=map?(l&&!l.world_bsp?'候选父地图 · ':'')+'静态 BSP · '+w.triangles.toLocaleString()+' 三角面':
   [c&&('ANM '+c.name),layers.some(l=>visual(l.e))&&(o.kind==='HEF'?'原贴图 · 轨迹示意':o.group==='镜头'?'相机轨迹示意':'脚本特效 · 近似播放')].filter(Boolean).join('   /   ')
  $('#hint').textContent=map?'双击地面靠近　·　WASD 移动　·　右键平移':duration?'拖动旋转　·　滚轮缩放　·　空格暂停':''
  if(!map&&!duration){
   if(o.tab==='worlds')empty('无对应 BSP',o.code+' 仅保留分区记录及物件坐标')
   else if(o.tab==='effects')empty('仅脚本参数','未解析出可独立显示的贴图或模型。可查阅脚本节点。')
   else empty(o.group,o.r.PROP||o.r.DESCRIPTION||'此记录没有可直接播放的动作或特效。可查阅数据库原值。')
  }
  details(active);status.hidden=true;dirty=true
  document.body.dataset.ready=key(o)
 }catch(err){
  dispose(root)
  if(ticket===serial){console.error(err);status.textContent='载入失败 · '+err.message;document.body.dataset.ready='error'}
 }
}
function frame(now){
 const dt=Math.min(.1,(now-stamp)/1000);stamp=now
 if(active?.guest){
  const {npc,c}=active.guest
  npc.pose((now/1000)%Math.max(.01,c.duration));dirty=true
 }
 if(active?.duration&&playing&&!document.hidden){
  const next=audio.enabled&&active.cues.length?(audio.position()??time):time+dt*Number($('#speed').value)
  time=next%active.duration;dirty=true
  if(next>=active.duration)syncSound()
 }
 if(dirty){
  if(active?.duration){
   const t=clock(active.stunt?.id,time,true)
   if(active.reference)referenceView(camera,controls,time,active.stunt)
   active.compare?.(time)
   if(active.stage)active.stage.tick(t,active.reference)
   else active.actor?.pose(t)
   for(const f of active.fx){
    f.tick(t)
    if(active.mute)f.anchor.visible=false
   }
   $('#time').value=time
   $('output').textContent=time.toFixed(2)+' / '+active.duration.toFixed(2)
  }
  renderer.render(scene,camera);dirty=false
 }
 requestAnimationFrame(frame)
}
function route(){openItem(all.get(decodeURIComponent(location.hash.slice(1)))||defaults.actors)}
window.onhashchange=route
resize();route();requestAnimationFrame(frame)
