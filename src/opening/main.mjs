import {options,nearby,commitEvent,sameFlags} from './story.mjs'
import * as T from 'three'
import {effectLayer} from './fx.mjs'
import {dispose} from './assets.mjs'
import {orbitCamera} from '@astra/engine/core'
import {createMediaPair} from '@astra/engine/audio'
import {createMeshQuery} from '@astra/engine/mesh-query'
import {library,Actor} from './actors.mjs'

const $=id=>document.getElementById(id)
const asset=name=>window.localBattle?.[name]||'./'+name
const U=.025
const DEG=Math.PI/180
const TAU=Math.PI*2
const ABORT=Symbol('aborted')
const V=T.Vector3

const renderer=new T.WebGLRenderer({antialias:true,alpha:false})
renderer.setPixelRatio(Math.min(1.5,devicePixelRatio))
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.07
document.body.prepend(renderer.domElement)
renderer.domElement.id='world'
const scene=new T.Scene()
const camera=new T.PerspectiveCamera(52,1,.03,1800)

let data,lib,state,theme,voice,media
let worlds={},actors={},current=0,ready=false,overhead=false,autoplay=false,started=false
let epoch=0,timer=null,startedAt=0,sfx=[]
const moves=new Map()
const effects=new Set()
function retire(fx){
 fx.root.removeFromParent();dispose(fx.root);effects.delete(fx)
}
function clearEffects(){for(const fx of effects)retire(fx)}
async function actorEffect(args,e){
 const root=new T.Group(),actor=player(args[1]),layer=pack.layers[args[0]]
 root.scale.setScalar(U)
 const effect=await effectLayer(root,{e:layer,start:0,target:false},null,null)
 if(e!==epoch){dispose(root);throw ABORT}
 scene.add(root)
 effects.add({effect,actor,root,time:0,duration:layer.duration})
}
function tickEffects(dt){
 for(const fx of effects){
  fx.root.position.copy(fx.actor.group.position)
  fx.root.rotation.y=fx.actor.group.rotation.y-Math.PI
  fx.time+=dt
  if(fx.time>=fx.duration)retire(fx)
  else fx.effect.tick(fx.time)
 }
}
let pack,available=[],historyFrames=[],origin,skipping=false,fadeVersion=0
const keys=new Set()
const view={record:null,from:null,to:null,time:0,duration:0,playing:false,
 reel:null,mode:'story',exploreYaw:0,explorePitch:.36,exploreRadius:8.5,cueCamera:null}
let last=performance.now()

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function until(check,e=epoch,timeout=60000){
 const deadline=performance.now()+timeout
 while(!check()){
  if(e!==epoch)throw ABORT
  if(performance.now()>deadline)throw Error('剧情等待超时')
  await sleep(25)
 }
 if(e!==epoch)throw ABORT
}
async function pause(seconds,e=epoch,scale=1){
 const until=performance.now()+seconds*1000*scale
 while(performance.now()<until){
  if(e!==epoch)throw ABORT
  await sleep(Math.min(60,Math.max(1,until-performance.now())))
 }
 if(e!==epoch)throw ABORT
}

function decode(encoded,type){
 const text=typeof encoded==='string'?encoded:encoded
 const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(text):Uint8Array.from(atob(text),c=>c.charCodeAt(0))
 return new type(bytes.buffer,bytes.byteOffset,Math.floor(bytes.byteLength/type.BYTES_PER_ELEMENT))
}

async function loadWorld(id,file){
 const json=await (await fetch(asset(file))).json()
 const info=Object.values(json)
 const root=new T.Group();root.name='world-'+id;root.visible=false;root.scale.setScalar(U);scene.add(root)
 const loader=new T.TextureLoader(),texMap=new Map()
 const keys=[...new Set(info.flatMap(g=>[g.tex,g.lm]).filter(Boolean))]
 await Promise.all(keys.map(async key=>{
  const tex=await loader.loadAsync(asset(key))
  tex.flipY=false;tex.wrapS=tex.wrapT=T.RepeatWrapping
  if(/LightingMap/i.test(key))tex.channel=1
  else{tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8}
  texMap.set(key,tex)
 }))
 const allP=[],allI=[];let vertexBase=0
 for(const g of info){
  const pos=decode(g.p,Float32Array),uv=decode(g.uv,Float32Array),uv1=decode(g.uv1,Float32Array),idx=decode(g.idx,Uint32Array),rgb=decode(g.rgb,Float32Array)
  allP.push(pos);for(const i of idx)allI.push(i+vertexBase);vertexBase+=pos.length/3
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  geo.setAttribute('uv1',new T.BufferAttribute(uv1,2))
  geo.setAttribute('color',new T.BufferAttribute(rgb,3))
  geo.setIndex(new T.BufferAttribute(idx,1))
  geo.computeVertexNormals()
  const map=texMap.get(g.tex),light=texMap.get(g.lm)
  const alpha=/bai_1|pb0[34]|yun|bai\.|fog/i.test(g.tex||'')
  const mat=new T.MeshStandardMaterial({
   map,vertexColors:true,side:T.DoubleSide,metalness:0,roughness:alpha?.68:.93,
   transparent:alpha,alphaTest:alpha?.035:.12,depthWrite:!alpha,
   aoMap:light||null,aoMapIntensity:light?.74:0,
   emissiveMap:map||null,emissive:map?new T.Color(0x30343a):new T.Color(0x000000)
  })
  const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;mesh.castShadow=false
  root.add(mesh)
 }
 let query=null
 try{
  let total=0;const p=new Float32Array(allP.reduce((s,a)=>s+a.length,0));for(const a of allP){p.set(a,total);total+=a.length}
  query=createMeshQuery(p,new Uint32Array(allI))
 }catch(error){console.warn('Q01 floor query unavailable',error)}
 function floor(x,z,hint=0){
  if(!query)return hint
  const rx=x/U,rz=z/U,top=hint/U+17
  const hit=query.cast([rx,top,rz],[rx,top-8000,rz])
  return hit?(top-hit.t*8000)*U:NaN
 }
 return {id,root,floor,hasFloor:!!query,triangles:allI.length/3,groups:info.length}
}

function applyWorldLook(){
 const environment=pack.scenes[state?.scene]?.environment
 const inside=environment==='inside',cave=environment==='cave'
 for(const w of Object.values(worlds))w.root.visible=w.id===state?.scene
 scene.background=new T.Color(cave?'#101819':inside?'#171b1f':'#9bc4e8')
 sky.fog.color.set(cave?'#101819':inside?'#171b1f':'#b6d5ef')
 sky.fog.near=cave?8:inside?80:1100;sky.fog.far=cave?42:inside?380:4200
 sky.hemi.color.set(inside?0xffe2bb:0xd7e7ff);sky.hemi.groundColor.set(inside?0x2d2420:0x514737)
 sky.hemi.intensity=cave?1.8:inside?2.4:2.5
 sky.sun.color.set(inside?0xffd6a5:0xffefcf);sky.sun.intensity=cave?1.35:inside?1.8:2.25
 sky.fill.intensity=inside?.25:.38
}
const sky={}
function makeLights(){
 sky.hemi=new T.HemisphereLight(0xd7e7ff,0x514737,2.5);scene.add(sky.hemi)
 sky.sun=new T.DirectionalLight(0xffefcf,2.25);sky.sun.position.set(-9,15,7);scene.add(sky.sun)
 sky.fill=new T.AmbientLight(0xffffff,.35);scene.add(sky.fill)
 sky.fog=new T.Fog(0xb6d5ef,1100,4200);scene.fog=sky.fog
}

const loadingWorlds=new Map()
function ensureWorld(id){
 if(worlds[id])return Promise.resolve()
 if(loadingWorlds.has(id))return loadingWorlds.get(id)
 const pending=loadWorld(id,pack.worlds[id]).then(w=>{
  const zone=pack.scenes[id]
  w.props=new Map()
  for(const o of zone.objects)if(o.asset){
   const mesh=lib.prop(o.asset)
   mesh.position.fromArray(o.position)
   mesh.rotation.set(...o.rotation.map(v=>v*DEG),'YXZ')
   w.root.add(mesh)
   w.props.set(o.name,{mesh,visible:!!o.flags[0]})
  }
  worlds[id]=w
 }).finally(()=>loadingWorlds.delete(id))
 loadingWorlds.set(id,pending)
 return pending
}
function makeActors(){
 const floor=(x,z)=>{
  const hint=(state?.y||0)*U,y=worlds[state?.scene]?.floor(x,z,hint)
  return Number.isFinite(y)?y:hint
 }
 function add(key,model){
  if(actors[key])return
  const a=new Actor(lib,{id:Object.keys(actors).length,model,enemy:false,x:0,z:0,yaw:0,floor,
   equipment:model==='101'?{LH:'WTA'}:{}},scene)
  a.stageKey=key;a.holdAt=null;a.group.visible=false
  a.idle=['C01','Z01','J01'].find(k=>a.main.asset.tracks.has(k))||a.clip.name
  actors[key]=a
 }
 for(const model of Object.values(pack.players))if(pack.models.includes(model))add(model,model)
 for(const [zone,meta] of Object.entries(pack.scenes))for(const n of meta.npcs){
  if(!pack.models.includes(n.model))continue
  n.key=zone+'/'+n.name
  add(n.key,n.model)
 }
}
function npc(name){
 const key=pack.scenes[state.scene].npcs.find(n=>n.name===name)?.key
 return actors[key]
}
function player(index=state.leader){return actors[pack.players[index]]}
function idle(a){
 a.holdAt=null
 a.play(a.idle,true)
}
function syncPlayer(){
 const a=player(),p=a.group.position
 Object.assign(state,{x:p.x/U,y:p.y/U,z:p.z/U,yaw:a.group.rotation.y/DEG})
}
function place(a,xyz){
 moves.delete(a)
 a.group.position.fromArray(xyz).multiplyScalar(U)
 if(a===player())syncPlayer()
}
function setMotion(a,clip,mode){
 a.holdAt=null
 if(!a.main.asset.tracks.has(clip))throw Error('缺少动作 '+a.stageKey+'/'+clip)
 a.play(clip,mode===0)
 if(mode===-1)a.holdAt=a.clip.marks.find(m=>m.tag.toLowerCase()==='hold')?.t??a.clip.duration
}
function checkpoint(){
 const cast={}
 for(const [id,a] of Object.entries(actors))if(a.group.visible){
  cast[id]={pos:a.group.position.toArray(),yaw:a.group.rotation.y,clip:a.clip.name,
   loop:a.loop,speed:a.speed,elapsed:a.elapsed,hold:a.holdAt,move:moves.get(a)}
 }
 return structuredClone({state,view,cast})
}
function restore(saved){
 clearEffects()
 const copy=structuredClone(saved)
 state=copy.state;Object.assign(view,copy.view)
 moves.clear()
 for(const [id,a] of Object.entries(actors)){
  const pose=copy.cast[id]
  a.group.visible=!!pose
  if(!pose)continue
  a.group.position.fromArray(pose.pos);a.group.rotation.y=pose.yaw
  a.play(pose.clip,pose.loop,pose.speed)
  a.prev=null;a.advance(pose.elapsed);a.holdAt=pose.hold
  if(pose.move)moves.set(a,pose.move)
 }
 applyWorldLook()
 if(state.music&&theme.dataset.track!==state.music)playMusic(state.music)
}

function resetExploreCamera(){
 view.exploreYaw=(state.yaw||0)*DEG+Math.PI
 view.explorePitch=.36;view.exploreRadius=8.5
}
function labelCam(){
 const el=$('camMode'),el2=$('exploreCam')
 if(el)el.textContent=overhead?'俯':'仙'
 if(el2)el2.textContent=overhead?'俯视 · C':'仙剑 · C'
}

function recordPose(rec){
 const k=Math.max(1,1.1/camera.aspect)
 return {target:new V(rec.target[0]*U,rec.target[1]*U,rec.target[2]*U),
  yaw:Math.PI+rec.yaw*DEG,pitch:rec.pitch*DEG,radius:rec.distance*U*k}
}
function signed(v){return ((v+180)%360+360)%360-180}
function mixedPose(a,b,f){
 // Records are in degrees and original units. Interpolate the PAL values,
 // then build the same orbit pose as sceneShot.
 const t=a.target.map((v,i)=>v+(b.target[i]-v)*f)
 const yaw=(a.yaw+signed(b.yaw-a.yaw)*f)*DEG
 const pitch=(a.pitch+signed(b.pitch-a.pitch)*f)*DEG
 const radius=(a.distance+(b.distance-a.distance)*f)*U*Math.max(1,1.1/camera.aspect)
 return {target:new V(t[0]*U,t[1]*U,t[2]*U),yaw:Math.PI+yaw,pitch,radius}
}
function overheadPose(){
 const p=player().group.position
 const n01=pack.scenes[state.scene].environment==='inside'
 return {target:new V(p.x+(n01?.35:0),p.y+(n01?1.12:1.25),p.z+(n01?.35:0)),
  yaw:.24,pitch:n01?1.06:1.0,radius:n01?10.5:22}
}
function explorePose(){
 const p=player().group.position
 return {target:new V(p.x,p.y+1.25,p.z),yaw:view.exploreYaw,pitch:view.explorePitch,radius:view.exploreRadius}
}
function setOrbit(pose,fov=52){
 if(camera.aspect!==innerWidth/innerHeight){camera.aspect=innerWidth/innerHeight}
 if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
 const orbit=orbitCamera({center:[pose.target.x,-pose.target.z,pose.target.y],
  yaw:pose.yaw-Math.PI/2,pitch:pose.pitch,radius:pose.radius,
  focal:camera.getFocalLength(),aspect:camera.aspect,near:camera.near,far:camera.far})
 camera.position.set(orbit.position[0],orbit.position[2],-orbit.position[1])
 camera.lookAt(pose.target);camera.updateMatrixWorld()
}
function drawCamera(){
 if(!state?.scene)return
 for(const [name,p] of worlds[state.scene].props)p.mesh.visible=state.objects[name]??p.visible
 let pose
 if(overhead)pose=overheadPose()
 else if(state.finished||view.mode==='explore')pose=explorePose()
 else if(view.playing&&view.from&&view.to){
  const f=view.duration>0?Math.min(1,view.time/view.duration):1
  pose=mixedPose(view.from,view.to,f)
 }else if(view.record){pose=recordPose(view.record)}
 else pose=explorePose()
 setOrbit(pose)
}

function currentCue(){return data.cues[data.rows[current]?.[0]]}

function speak(id){
 if(!id){media.stopSpeech();delete voice.dataset.track;return}
 voice.dataset.track=id
 const retry=()=>{if(voice.dataset.track===id&&$('replayVoice'))$('replayVoice').title='点击重播语音'}
 media.speak(asset(id+'.mp3')).then(s=>{if(s==='blocked')retry()}).catch(retry)
}
function stopSfx(){for(const a of sfx){try{a.pause()}catch{}}sfx=[]}
function sfxPlay(name){
 const a=new Audio(asset(name.toLowerCase()+'.wav'));a.volume=.62
 sfx.push(a)
 a.play().catch(()=>{a.dataset.blocked='1'})
}
function sfxTitle(name){if(name)sfxPlay(name)}

function clearTimers(){clearTimeout(timer);timer=null}

function drawDialogue(){
 const cue=currentCue(),row=data.rows[current]
 if(!cue)return
 $('speechFace').hidden=!cue.portrait?.name
 $('speechName').textContent=row[1]
 $('speechText').textContent=' – '+row[2]
 $('sceneTalk').dataset.line=row[0]
 $('sceneTalk').hidden=false
 document.body.classList.add('story')
 $('forward').disabled=false
 $('forward').textContent='1.　（继续）'
 $('prior').disabled=current===0
 $('replayVoice').disabled=!cue.voiceFile
 $('replayVoice').title=cue.voiceFile?'重播语音 (V)':'原版此句无录音'
 $('talkInventory').disabled=true
 $('historyTalk').disabled=current===0
 const face=$('speechFace');face.replaceChildren()
 if(cue.portrait?.name){
  const key=cue.portrait.name
  const f=pack.faces[key]
  if(f){
   const canvas=document.createElement('canvas');canvas.width=f.head[2];canvas.height=f.head[3]
   const img2=new Image();img2.src=f.sheet;img2.onload=()=>{canvas.getContext('2d').drawImage(img2,f.head[0],f.head[1],f.head[2],f.head[3],0,0,f.head[2],f.head[3])}
   face.append(canvas)
  }
 }
 $('speechFace').title=row[1]
 $('historyTalk').setAttribute('aria-expanded','false');$('transcript').hidden=true
 // Last portrait state can be a different side; retain the original flag for comparison.
 $('sceneTalk').dataset.portraitLeft=String(cue.portrait?.left??true)
}
function showLog(open){
 const history=$('transcript'),log=$('linesRead')
 history.hidden=!open;$('historyTalk').setAttribute('aria-expanded',String(open))
 if(!open)return
 log.replaceChildren()
 for(const [id,who,text] of data.rows.slice(0,current+1)){
  const p=document.createElement('p');const b=document.createElement('b');b.textContent=who
  p.append(b,'　'+text);log.append(p)
 }
 log.scrollTop=log.scrollHeight
}
function scheduleAuto(){
 clearTimers();const auto=$('playTalk');auto.setAttribute('aria-pressed',String(autoplay));auto.textContent=autoplay?'暂停':'自动'
 if(!autoplay||!ready)return
 const cue=currentCue(),row=data.rows[current]
 const fallback=Math.min(16000,Math.max(2200,row[2].length*175))
 const check=()=>{
  if(!ready||!autoplay)return
  const voiced=cue.voice&&voice.dataset.track===cue.voice
  const finished=voiced&&voice.ended
  const silent=(!voiced||voice.error||(voice.paused&&voice.currentTime===0))&&performance.now()-startedAt>=fallback
  if($('transcript').hidden&&!$('tutorial').open&&(finished||silent))timer=setTimeout(()=>{if(ready&&autoplay)advance()},420)
  else timer=setTimeout(check,160)
 }
 check()
}
function present(i){
 current=i
 const cue=currentCue()
 cue.portrait=/^[？?]+$/.test(cue.who)?null:state.portrait
 historyFrames[i]=checkpoint()
 drawDialogue();ready=true
 stopVoiceOnly()
 if(cue.voice)speak(cue.voice)
 startedAt=performance.now()
 scheduleAuto()
}
function stopVoiceOnly(){media.stopSpeech();delete voice.dataset.track}
function closeSpeech(){
 clearTimers();ready=false;stopVoiceOnly()
 $('sceneTalk').hidden=true;document.body.classList.remove('story')
}
function advance(){
 if(!ready||state.finished||!$('transcript').hidden)return
 closeSpeech()
 segment(current+1)
}
function goBack(){
 if(!ready||current<=0||!$('transcript').hidden)return
 clearTimers();ready=false;++epoch
 stopVoiceOnly();stopSfx()
 restore(historyFrames[current-1])
 present(current-1)
}
function skipStory(){
 if(!started||state.finished||skipping)return
 ++epoch;skipping=true
 if(movieAbort)movieAbort()
 closeSpeech();stopSfx()
 restore(origin)
 const e=epoch
 runSegment(0,data.steps.length,e,true).then(()=>{if(epoch===e)finish()}).catch(handleError)
}
function handleError(error){if(error!==ABORT)fatal(error)}
function showTutorial(){
 const id=state.tutorial
 if(!id||state.seen.includes(id))return
 state.seen.push(id)
 $('tutorialHeading').textContent=pack.scenes[state.scene].label
 $('tutorialCopy').textContent=id===10?'回到木屋取弓与剑，再去石沉溪洞追山猪。':'可在下方选择已开放的去处，也可以走近后按 E 交互。'
 if(!$('tutorial').open)$('tutorial').showModal()
}
function renderRoutes(){
 const routes=$('routes');routes.replaceChildren()
 available=options(pack,state)
 for(const edge of available){
  const button=document.createElement('button')
  button.textContent=edge.label
  button.dataset.trigger=edge.targets[0].name
  button.onclick=()=>enter(edge)
  routes.append(button)
 }
 $('zone').textContent=pack.scenes[state.scene].label
 $('inventory').textContent=Object.keys(state.items).map(k=>pack.itemNames[k]||k).join(' · ')||'探索'
 $('routeHint').textContent=available.length?'选择去处或走近后按 E':'本段探索至此'
}
function enter(edge){
 if(!state.finished||$('tutorial').open||!options(pack,state).includes(edge))return
 begin(edge)
}
function begin(event){
 ++epoch;keys.clear();skipping=false
 data=event;ready=false;current=-1
 historyFrames=[]
 state.finished=false;state.tutorial=null;state.portrait=null
 state.event=event.id
 if(player().group.visible)idle(player())
 origin=checkpoint()
 $('exploreHud').hidden=true;document.body.classList.remove('explore')
 $('skipOpening').hidden=false
 segment(0)
}
function segment(i){
 const e=epoch
 const from=i?currentCue().step+1:0
 const to=data.cues[data.rows[i]?.[0]]?.step??data.steps.length
 runSegment(from,to,e,false).then(()=>{
  if(e!==epoch)return
  if(i<data.rows.length)present(i)
  else finish()
 }).catch(handleError)
}
function finish(){
 if(state.finished)return
 ++fadeVersion
 settleMoves()
 commitEvent(state,data)
 idle(player());syncPlayer()
 closeSpeech()
 $('fade').style.opacity='0'
 $('exploreHud').hidden=false;$('skipOpening').hidden=true
 document.body.classList.add('explore')
 view.mode='explore';view.playing=false;resetExploreCamera()
 applyWorldLook();labelCam();renderRoutes();showTutorial()
 if(state.music&&theme.dataset.track!==state.music)playMusic(state.music)
 persist()
}
function playMusic(name){
 theme.dataset.track=name
 return media.score(asset(name+'.mp3')).catch(()=>{})
}
async function runSegment(from,to,e,fast){
 for(let i=from;i<to;i++){
  if(e!==epoch)throw ABORT
  const step=data.steps[i]
  if(step.name!=='giTalk')await execute(step,e,fast)
  if(e!==epoch)throw ABORT
  state.story=step.storyAfter
 }
}

async function execute(step,e,fast){
 const {name,args}=step
 switch(name){
  case 'giFlashOutBlack':case 'giFlashInBlack':
   if(!fast){
    const out=name==='giFlashOutBlack'
    const fading=fadeTo(out?1:0,args[0],e)
    if(args.at(-1))await fading
    else fading.catch(handleError)
   }
   return
  case 'giScriptMusicPause':if(!fast)theme.pause();return
  case 'giScriptMusicResume':if(!fast&&theme.src)await theme.play().catch(()=>{});return
  case 'giScriptMusicPlay':
   state.music=args[0].toLowerCase()
   if(!fast)await playMusic(state.music)
   return
  case 'giScriptMusicStop':
   state.music=null;theme.pause();delete theme.dataset.track;return
  case 'giPlayMovie':if(!fast)await missingMovie(args[0],e);return
  case 'giNewGame':case 'giOpenMovieFlag':return
  case 'giArenaLoad':
   await ensureWorld(step.scene)
   if(e!==epoch)throw ABORT
   arenaLoad(step.scene);return
  case 'giArenaReady':case 'giArenaReadyRestore':case 'giCameraSetCollide':
  case 'giCameraAutoSeek':case 'giGrantMagicSystem':case 'giGrantSystemUi':
  case 'giCameraSetDistOptEnable':case 'giIMMBegin':case 'giIMMEnd':
  case 'giFlushTailYAngle':case 'giHideGASkillObject':case 'giShowSignpost':
  case 'giTimeScript':case 'giTimeScriptTerminate':
   if(!state.approximate.includes(name))state.approximate.push(name)
   return
  case 'giGetPalTestResult':case 'giAddProperty':case 'giAddPlayerEquip':
   // Inputs were bound by the compiler. Rewards commit once at the event boundary.
   return
  case 'giEventVolumeVisible':state.volumes[args[0]]=args[1];return
  case 'giGameObjectSetResearch':state.research[args[0]]=args[1];return
  case 'giPlayerSetLeader':state.leader=args[0];return
  case 'giPlayerLock':state.locked=true;state.unlocked=false;return
  case 'giPlayerUnLock':state.locked=false;state.unlocked=true;return
  case 'giPlayerCurrentSetPos':player().group.visible=true;place(player(),args);return
  case 'giPlayerCurrentSetAng':player().group.rotation.y=args[0]*DEG;syncPlayer();return
  case 'giPlayerSetPos':place(player(args[0]),args.slice(1));return
  case 'giPlayerSetVisible':player(args[0]).group.visible=!!args[1];return
  case 'giPlayerSetAng':case 'giPlayerSetDir':player(args[0]).group.rotation.y=args[1]*DEG;syncPlayer();return
  case 'giNpcSetPos':place(npc(args[0]),args.slice(1));return
  case 'giNpcSetDir':npc(args[0]).group.rotation.y=args[1]*DEG;return
  case 'giNpcDoAction':case 'giPlayerDoAction':{
   const a=name.startsWith('giNpc')?npc(args[0]):player(args[0])
   if(fast)return
   setMotion(a,args[1],args[2])
   if(args[3]&&!a.loop)await until(()=>a.freeze||a.elapsed>=a.holdAt&&a.holdAt!=null,e)
   return
  }
  case 'giNpcUnHoldAct':case 'giPlayerUnHoldAct':{
   const a=name.startsWith('giNpc')?npc(args[0]):player(args[0])
   a.holdAt=null;return
  }
  case 'giNpcEndAction':case 'giPlayerEndAction':{
   const a=name.startsWith('giNpc')?npc(args[0]):player(args[0])
   a.holdAt=null
   if(!fast&&!a.loop&&a.group.visible)await until(()=>a.freeze,e)
   idle(a);return
  }
  case 'giPlayerWalkTo':case 'giNpcWalkTo':case 'giPlayerRunTo':case 'giNpcRunTo':{
   const a=name.startsWith('giNpc')?npc(args[0]):player(args[0])
   const to=args.slice(1,4)
   startMove(a,to,name.endsWith('WalkTo'))
   if(fast)settleMoves()
   else if(args[4])await until(()=>!moves.has(a),e)
   return
  }
  case 'giNpcEndMove':case 'giPlayerEndMove':{
   const a=name.startsWith('giNpc')?npc(args[0]):player(args[0])
   if(!fast)await until(()=>!moves.has(a),e)
   return
  }
  case 'giEffectPlayWithPlayer':if(!fast)await actorEffect(args,e);return
  case 'giMonsterSetHide':npc(args[0]).group.visible=!args[1];return
  case 'giSetNpcVisible':{
   const a=npc(args[0])
   if(a)a.group.visible=!!args[1]
   else if(args[1])throw Error('NPC 未绑定 '+args[0])
   return
  }
  case 'giSetObjectVisible':state.objects[args[0]]=!!args[1];return
  case 'giSetPortrait':state.portrait={name:args[0],left:!!args[1]};return
  case 'gi2DSoundPlay':if(!fast)sfxPlay(args[0]);return
  case 'giWait':if(!fast)await pause(args[0],e);return
  case 'giCameraPrepare':view.reel=args[0];return
  case 'giCameraRunSingle':if(!fast)await cameraRun(args[0],!!args[1],e);return
  case 'giCameraWait':if(!fast)await until(()=>!view.playing,e);return
  case 'giCameraSetMode':case 'giCameraSeekToPlayer':
   view.mode='explore';view.playing=false;resetExploreCamera();return
  case 'giShowTutorial':state.tutorial=args[0];return
  case 'giTalk':throw Error('unexpected dialogue command')
  default:throw Error(step.source+' @'+step.offset+' 未绑定 '+name)
 }
}

async function cameraRun(name,wait,e){
 const rec=pack.cameras[state.scene]?.[view.reel]?.[name]
 if(!rec)throw Error('unknown camera '+state.scene+'/'+view.reel+'/'+name)
 view.playing=false;view.from=view.to=null
 if(!view.record||view.mode!=='story'||rec.cut===1||rec.duration<=0){
  view.record=rec;view.mode='story'
 }else{
  view.from={...view.record};view.to=rec;view.time=0;view.duration=rec.duration;view.playing=true;view.record=rec
 }
 if(wait)await until(()=>!view.playing,e)
}
function arenaLoad(name){
 clearEffects()
 if(!worlds[name])throw Error('unknown scene '+name)
 state.scene=name;state.objects={};state.volumes={};state.research={}
 moves.clear()
 for(const a of Object.values(actors))a.group.visible=false
 view.record=null;view.from=view.to=null;view.playing=false;view.reel=null;view.mode='story'
 for(const n of pack.scenes[name].npcs){
  const a=actors[n.key];if(!a)continue
  place(a,n.position);a.group.rotation.y=n.yaw*DEG
  a.group.visible=!!n.visible;idle(a)
 }
 applyWorldLook()
}

function missingMovie(name,e){
 $('movieName').textContent=name
 $('missingMovie').hidden=false
 return new Promise((resolve,reject)=>{
  const done=()=>{if(e!==epoch){cleanup();reject(ABORT);return}cleanup();resolve()}
  const skip=()=>{cleanup();reject(ABORT)}
  function cleanup(){movieAbort=null;$('missingMovie').hidden=true;$('movieContinue').onclick=null}
  $('movieContinue').onclick=done
  movieAbort=skip
 })
}
let movieAbort=null

async function fadeTo(opacity,seconds,e){
 const version=++fadeVersion
 const el=$('fade'),from=Number(el.style.opacity||0)
 if(seconds<=0){el.style.opacity=String(opacity);return}
 const t0=performance.now()
 while(true){
  if(e!==epoch||version!==fadeVersion)throw ABORT
  const f=Math.min(1,(performance.now()-t0)/(seconds*1000))
  el.style.opacity=String(from+(opacity-from)*f)
  if(f>=1)break
  await sleep(25)
 }
 el.style.opacity=String(opacity)
}

function startMove(a,to,walk){
 const from=a.group.position.toArray().map(x=>x/U)
 const d=Math.hypot(to[0]-from[0],to[2]-from[2])
 moves.set(a,{from,to,t:0,duration:Math.max(.1,d/(walk?65:155))})
 a.holdAt=null
 a.play(!walk&&a.main.asset.tracks.has('C03')?'C03':'C02',true,walk?1:1.12)
}
function settleMoves(){updateMoves(Infinity)}
function updateMoves(dt){
 for(const [a,m] of moves){
  m.t+=dt;const f=Math.min(1,m.t/m.duration)
  a.group.position.fromArray(m.from.map((v,i)=>v+(m.to[i]-v)*f)).multiplyScalar(U)
  a.group.rotation.y=Math.atan2(m.to[0]-m.from[0],m.to[2]-m.from[2])
  if(a===player())syncPlayer()
  if(f>=1){moves.delete(a);idle(a)}
 }
}

function tickActors(dt){
 for(const a of Object.values(actors)){
  if(!a.group.visible&&a.loop)continue
  if(a.holdAt==null)a.advance(dt)
  else if(a.elapsed<a.holdAt)a.advance(Math.min(dt,a.holdAt-a.elapsed))
 }
}
function placeExploreInput(dt){
 if(!state.finished||$('tutorial').open)return
 const a=player()
 const x=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))
 const z=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))
 if(x||z){
  const len=Math.hypot(x,z),forward=camera.getWorldDirection(new V())
  forward.y=0;forward.normalize()
  const dx=(forward.x*x-forward.z*z)/len,dz=(forward.z*x+forward.x*z)/len
  const step=2.5*dt
  const nx=a.group.position.x+dx*step,nz=a.group.position.z+dz*step
  const y=worlds[state.scene].floor(nx,nz,a.group.position.y)
  if(Number.isFinite(y)&&Math.abs(y-a.group.position.y)<.45){
   a.group.position.set(nx,y,nz);a.group.rotation.y=Math.atan2(dx,dz)
   if(a.clip.name!=='C02')a.play('C02',true,1.12)
   syncPlayer()
  }
 }else if(a.clip.name==='C02')idle(a)
 const edge=nearby(available,state)
 $('routeHint').textContent=edge?'E · '+edge.label:'WASD 行走 · 拖动转向'
}
const saveKey='pal4dos.story.v2'
function persist(){
 try{localStorage.setItem(saveKey,JSON.stringify({version:pack.version,frame:checkpoint()}))}
 catch{$('inventory').textContent='本地存档不可用'}
}
function loadSave(){
 let saved
 try{saved=JSON.parse(localStorage.getItem(saveKey))}catch{return}
 const s=saved?.frame?.state
 if(!s?.finished||saved.version!==pack.version||!pack.scenes[s.scene]||
    ![pack,...pack.routes].some(r=>r.id===s.event&&sameFlags(r.after,s.flags)))return
 $('resume').hidden=false
 $('resume').textContent='继续 · '+pack.scenes[s.scene].label
 $('resume').onclick=async()=>{
  if(started)return
  started=true
  try{await ensureWorld(s.scene);restore(saved.frame)}catch(error){fatal(error);return}
  $('titleScreen').hidden=true;$('exploreHud').hidden=false
  document.body.classList.add('explore')
  labelCam();renderRoutes()
 }
}

function onResize(){
 renderer.setSize(innerWidth,innerHeight,false)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
function fatal(error){console.error(error);$('loading').hidden=false;$('status').textContent='开场加载或运行失败 · '+error.message}

function showAudioErrorState(stateName){
 $('audioState').textContent=stateName==='blocked'?'点击开启配乐':'配乐 · 笛声'
}
function buildDialogueDom(){
 const speech=$('sceneTalk')
 speech.innerHTML=`<div class="lineBox" role="dialog" aria-label="剧情对话">
  <div class="inlay left"></div><div class="inlay right"></div>
  <div class="lineText"><div class="speaker" id="speechFace"></div><p aria-live="polite"><b id="speechName"></b><span id="speechText"></span></p></div>
  <div class="answer"><div class="speaker reply" hidden></div><button id="forward"></button></div>
  <button id="talkInventory" title="背包（开场未接入）" aria-label="背包" disabled><span>Ⅰ</span></button>
  <button id="replayVoice" title="重播语音 (V)" aria-label="重播语音">♪</button>
  <nav><button id="prior" title="上一句 (←)" aria-label="上一句">◂</button><button id="camMode" aria-label="切换镜头"></button></nav>
  <div class="talkTools"><button id="historyTalk" aria-expanded="false" aria-controls="transcript">记录</button><button id="playTalk">自动</button><button id="omit" title="跳过本段 (Esc)">跳过本段  ››</button></div>
  <div id="transcript" hidden><div class="logHead">对话记录<button id="latest">返回当前 ↓</button></div><div id="linesRead" tabindex="0"></div></div>
 </div>`
 $('forward').onclick=advance
 $('prior').onclick=goBack
 $('omit').onclick=skipStory
 $('replayVoice').onclick=()=>{const cue=currentCue();if(!cue?.voice)return;speak(cue.voice);startedAt=performance.now();scheduleAuto()}
 $('camMode').onclick=toggleCamera
 $('historyTalk').onclick=()=>showLog($('transcript').hidden)
 $('latest').onclick=()=>showLog(false)
 $('playTalk').onclick=()=>{autoplay=!autoplay;scheduleAuto()}
 speech.querySelector('.lineText').onclick=advance
 speech.querySelector('.lineBox').onwheel=e=>{
  const hist=$('transcript'),log=$('linesRead');if(e.deltaY<0&&hist.hidden&&current>0){showLog(true);e.preventDefault();return}
  if(!hist.hidden){if(e.deltaY>0&&log.scrollTop+log.clientHeight>=log.scrollHeight-1){showLog(false);e.preventDefault()}else{log.scrollTop+=e.deltaY;e.preventDefault()}}
 }
}
function toggleCamera(){overhead=!overhead;try{localStorage.setItem('qionghua.camera',overhead?'top':'pal')}catch{}labelCam()}

function setupInput(){
 const canvas=renderer.domElement
 let drag=null
 canvas.onpointerdown=e=>{if(!state.finished)return;drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{if(!drag||!state.finished)return;view.exploreYaw-=(e.clientX-drag.x)*.005;view.explorePitch=T.MathUtils.clamp(view.explorePitch+(e.clientY-drag.y)*.004,.08,1.3);drag={x:e.clientX,y:e.clientY}}
 canvas.onpointerup=()=>drag=null;canvas.onpointercancel=()=>drag=null
 canvas.onwheel=e=>{if(!state.finished)return;e.preventDefault();view.exploreRadius=T.MathUtils.clamp(view.exploreRadius*Math.exp(e.deltaY*.001),3.5,24)}
 addEventListener('keydown',e=>{
  if(e.repeat||$('tutorial').open)return
  if(e.code==='Escape'&&started){
   e.preventDefault()
   if(!$('transcript').hidden){showLog(false);return}
   if(!state.finished)skipStory()
   return
  }
  if(state?.finished&&e.code==='KeyE'){
   const edge=nearby(available,state)
   if(edge)enter(edge)
   return
  }
  if(state?.finished){
   if(e.code==='KeyC'){toggleCamera();return}
   if(e.code==='KeyW'||e.code==='KeyA'||e.code==='KeyS'||e.code==='KeyD'||e.code.startsWith('Arrow')){keys.add(e.code);e.preventDefault();return}
  }
  if(!started)return
  if($('sceneTalk').hidden||!started)return
  if(e.code==='KeyC'){toggleCamera();return}
  if(e.code==='KeyV'){$('replayVoice').click();return}
  if($('tutorial').open)return
  if(e.key==='Enter'&&e.target instanceof HTMLButtonElement&&$('sceneTalk').contains(e.target))return
  if(['Enter',' ','ArrowRight','1'].includes(e.key)){e.preventDefault();advance()}
  else if(e.key==='ArrowLeft')goBack()
  else if(e.key==='Escape')skipStory()
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('blur',()=>keys.clear())
 for(const id of ['startNew'])if($(id))$(id).onclick=startGame
 $('movieContinue').onclick=null
 $('tutorialClose').onclick=()=>{$('tutorial').close()}
 $('returnTitle').onclick=()=>location.reload()
 $('replayOpening').onclick=()=>location.reload()
 $('exploreCam').onclick=toggleCamera
 $('skipOpening').onclick=()=>{if(started&&state&&!state.finished)skipStory()}
 addEventListener('resize',onResize)
}
function startGame(){
 if(started)return
  started=true
  $('titleScreen').hidden=true
  $('loading').hidden=true
  $('skipOpening').hidden=false
 begin(pack)
}
function loop(now){
 try{
  const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now
  if(started&&state&&!state.finished){
   if(view.playing){view.time+=dt;if(view.time>=view.duration){view.playing=false;view.record=view.to}}
   updateMoves(dt);tickActors(dt)
  }else if(state?.finished){placeExploreInput(dt);tickActors(dt)}
  tickEffects(dt);drawCamera();renderer.render(scene,camera)
  requestAnimationFrame(loop)
 }catch(error){fatal(error)}
}

async function boot(){
 // HTML/CSS variables for the shared dialogue box art.
 for(const name of ['walnut','clasp','satchel','silk'])document.documentElement.style.setProperty('--'+name,'url("'+asset(name+'.png')+'")')
 document.documentElement.style.setProperty('--silk','url("'+asset('silk.png')+'")')
 try{overhead=localStorage.getItem('qionghua.camera')==='top'}catch{}
 $('loading').hidden=false;$('status').textContent='读取青鸾峰原版脚本…'
 pack=await (await fetch(asset('opening.json'))).json()
 data=pack
 window.battleAssets=async key=>pack.bank[key]
 for(const event of [pack,...pack.routes])for(const cue of Object.values(event.cues)){
  cue.voice=cue.voiceFile?cue.voiceId:null
 }

 // Runtime portrait crops (original numbered imagesheets, already copied by the builder).
 for(const [key,f] of Object.entries(data.faces))f.sheet=asset(f.sheet)
 $('titleScreen').style.backgroundImage='url("'+asset('title-yun.png')+'")'
 $('titleScreen').style.setProperty('--peaks','url("'+asset('title-yj01.png')+'")')
 document.title='青鸾峰 · 序章 — 仙剑奇侠传四'
 buildDialogueDom();setupInput()
 theme=new Audio();voice=new Audio();theme.id='score';voice.id='voice';theme.loop=true
 media=createMediaPair(theme,voice,{level:.47,duck:.17})
 document.body.append(theme,voice)
 $('loading').hidden=false
 $('status').textContent='装载角色骨骼 · 0 / '+pack.models.length
 lib=await library((n,total)=>{$('status').textContent='装载角色骨骼 · '+n+' / '+total},'opening-data.json')
 $('status').textContent='装载青鸾峰场景与素材…'
 makeLights()
 makeActors()
 state={scene:null,story:0,unsupported:[],approximate:[],flags:{},items:{},leader:0,seen:[],volumes:{},research:{},locked:true,unlocked:false,finished:false,explore:false,
  x:0,y:0,z:0,yaw:0,portrait:null,objects:{},equip:[],tutorialSeen:false,tutorial:null}
 applyWorldLook();onResize();drawCamera()
 $('loading').hidden=true;$('titleScreen').hidden=false
 $('startNew').disabled=false
 loadSave()
 window.openingView={
  get state(){return state},get current(){return current},get ready(){return ready},get started(){return started},
  get overhead(){return overhead},get cue(){return currentCue()},get camera(){return view?.record},
  get actors(){return Object.fromEntries(Object.entries(actors).map(([k,a])=>[k,{x:a.group.position.x/U,y:a.group.position.y/U,z:a.group.position.z/U,yaw:a.group.rotation.y/DEG,visible:a.group.visible,clip:a.clip?.name,time:a.elapsed,holding:a.holdAt!=null}]))},
  get view(){return {mode:view.mode,playing:view.playing,reel:view.reel,exploreYaw:view.exploreYaw,
   time:view.time,duration:view.duration,from:view.from?.id,to:view.to?.id}},
  get loaded(){return Object.keys(worlds)},get effects(){return effects.size},get props(){return Object.fromEntries([...worlds[state.scene].props].map(([k,p])=>[k,p.mesh.visible]))},get data(){return data},get routes(){return available},get direction(){return camera.getWorldDirection(new V()).toArray()}
 }
 requestAnimationFrame(loop)
}
boot().catch(fatal)
