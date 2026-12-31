import * as T from 'three'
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
let move=null,npcMove=null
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
  const rx=x/U,rz=z/U,top=hint/U+2000
  const hit=query.cast([rx,top,rz],[rx,top-8000,rz])
  return hit?Math.max(-40,(top-hit.t*8000)*U):hint
 }
 return {id,root,floor,hasFloor:!!query,triangles:allI.length/3,groups:info.length}
}

function applyWorldLook(){
 const inside=state?.scene==='N01'
 if(worlds.N01)worlds.N01.root.visible=state?.scene==='N01'
 if(worlds.Q01)worlds.Q01.root.visible=state?.scene==='Q01'
 scene.background=new T.Color(inside?'#171b1f':'#9bc4e8')
 sky.fog.color.set(inside?'#171b1f':'#b6d5ef')
 sky.fog.near=inside?80:1100;sky.fog.far=inside?380:4200
 sky.hemi.color.set(inside?0xffe2bb:0xd7e7ff);sky.hemi.groundColor.set(inside?0x2d2420:0x514737)
 sky.hemi.intensity=inside?2.4:2.5
 sky.sun.color.set(inside?0xffd6a5:0xffefcf);sky.sun.intensity=inside?1.8:2.25
 sky.fill.intensity=inside?.25:.38
}
const sky={}
function makeLights(){
 sky.hemi=new T.HemisphereLight(0xd7e7ff,0x514737,2.5);scene.add(sky.hemi)
 sky.sun=new T.DirectionalLight(0xffefcf,2.25);sky.sun.position.set(-9,15,7);scene.add(sky.sun)
 sky.fill=new T.AmbientLight(0xffffff,.35);scene.add(sky.fill)
 sky.fog=new T.Fog(0xb6d5ef,1100,4200);scene.fog=sky.fog
}

function makeActors(){
 const floor=(x,z)=>{const y=state?.scene?worlds[state.scene]?.floor(x,z,state?.y*U||0):0;return Number.isFinite(y)?y:0}
 const definitions={
  '101':{id:0,model:'101',enemy:false,x:0,z:0,yaw:0,floor,equipment:{LH:'WTA'}},
  '201J':{id:1,model:'201J',enemy:false,x:0,z:0,yaw:0,floor,equipment:{}},
  '408':{id:2,model:'408',enemy:false,x:0,z:0,yaw:0,floor,equipment:{}}
 }
 for(const [key,unit] of Object.entries(definitions)){
  const a=new Actor(lib,unit,scene)
  a.stageKey=key;a.holdAt=null;a.group.visible=false
  actors[key]=a
 }
}

function sceneNpcs(name){return data.scenes[name].npcs}
function modelForNpc(name){return sceneNpcs(state.scene).find(n=>n.name===name)?.model}
function worldFloor(x,z,hint){return worlds[state.scene]?.floor(x,z,hint)??hint}
function placeActor(key,place,vis=true){
 const a=actors[key];if(!a)return false
 const [x,z,yaw,visible,y]=place
 a.group.position.set(x*U,y*U,z*U)
 a.group.rotation.y=yaw*DEG
 a.group.visible=vis&&!!visible
 return true
}
function setActorMotion(key,motion){
 const a=actors[key];if(!a)return
 a.holdAt=null
 if(!motion){a.play('C01',true);return}
 a.play(motion.clip,false)
 if(motion.hold){
  const mark=a.clip.marks.find(m=>m.tag.toLowerCase()==='hold')
  if(mark){a.holdAt=mark.t;a.advance(Math.max(0,mark.t-a.elapsed))}
 }
}
function applySnapshot(snap,preserveCamera=false){
 state.scene=snap.scene
 state.story=snap.story
 state.portrait=snap.portrait?{...snap.portrait}:null
 state.objects={...(snap.objects||{})}
 state.explore=!!snap.explore
 state.finished=!!snap.finished
 state.unlocked=!!snap.unlocked
 state.locked=!state.unlocked
 state.equip=[...(snap.equip||[])]
 state.tutorial=snap.tutorial??null
 move=null;npcMove=null
 for(const key of Object.keys(actors))actors[key].group.visible=false
 for(const [key,place] of Object.entries(snap.places||{}))placeActor(key,place)
 for(const key of ['101','201J','408']){
  const a=actors[key];if(!a)continue
  if(!a.group.visible)continue
  if(key==='101')setActorMotion('101',snap.motion)
  else if(a.clip.name==='C01'||!a.clip) a.play(a.main.asset.tracks.has('Z01')?'Z01':'J01',true)
  else a.play(a.main.asset.tracks.has('Z01')?'Z01':'J01',true)
 }
 if(state.scene==='Q01'){
  const p=actors['101'].group.position;state.x=p.x/U;state.y=p.y/U;state.z=p.z/U
 }else{
  const p=actors['101'].group.position;state.x=p.x/U;state.y=p.y/U;state.z=p.z/U
 }
 state.yaw=snap.places?.['101']?.[2]??0
 view.cueCamera=snap.camera?{...snap.camera}:null
 view.record=snap.camera?{...snap.camera}:null
 if(snap.reel)view.reel=snap.reel
 const cp=snap.cameraPlay
 const continuing=!!(preserveCamera&&cp&&view.playing&&view.from?.id===cp.from.id&&view.to?.id===cp.to.id)
 if(!continuing){view.from=cp?{...cp.from}:null;view.to=cp?{...cp.to}:null
  view.playing=!!cp;view.time=cp?cp.time:0;view.duration=cp?cp.duration:0}
 view.mode=snap.explore||snap.finished?'explore':'story'
 if(view.mode==='explore')resetExploreCamera()
 applyWorldLook()
 labelCam()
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
 const p=actors['101'].group.position
 const n01=state.scene==='N01'
 return {target:new V(p.x+(n01?.35:0),p.y+(n01?1.12:1.25),p.z+(n01?.35:0)),
  yaw:.24,pitch:n01?1.06:1.0,radius:n01?10.5:22}
}
function explorePose(){
 const p=actors['101'].group.position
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
 if(!state.scene)return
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
 $('speechName').textContent=row[1]
 $('speechText').textContent=' – '+row[2]
 $('sceneTalk').dataset.line=row[0]
 $('sceneTalk').hidden=false
 document.body.classList.add('story')
 $('forward').disabled=false
 $('forward').textContent=current+1<data.rows.length?'1.　（继续）':'1.　（进入青鸾峰）'
 $('prior').disabled=current===0
 $('replayVoice').disabled=!cue.voiceFile
 $('replayVoice').title=cue.voiceFile?'重播语音 (V)':'原版此句无录音'
 $('talkInventory').disabled=true
 $('historyTalk').disabled=current===0
 const face=$('speechFace');face.replaceChildren()
 if(cue.portrait?.name){
  const key=cue.portrait.name
  const f=data.faces[key]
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
function present(i,preserveCamera=false){
 current=i;const cue=currentCue()
 applySnapshot(cue,preserveCamera)
 drawDialogue();ready=true
 stopVoiceOnly()
 if(cue.voice)speak(cue.voice);else{media.stopSpeech();delete voice.dataset.track}
 startedAt=performance.now()
 scheduleAuto()
}
function stopVoiceOnly(){media.stopSpeech();delete voice.dataset.track}
function advance(){
 if(!ready||!state||state.finished)return
 const i=current
 ready=false;clearTimers();$('forward').disabled=true
 const e=++epoch
 const from=data.cues[data.rows[i][0]].step+1
 const to=i+1<data.rows.length?data.cues[data.rows[i+1][0]].step:data.steps.length
 runSegment(from,to,e).then(()=>{
  if(e!==epoch)return
  if(i+1<data.rows.length)present(i+1,true)
  else finish(false)
 }).catch(err=>{if(err!==ABORT)fatal(err)})
}
function goBack(){
 if(!ready||current<=0)return
 clearTimers();ready=false;++epoch
 stopVoiceOnly();stopSfx()
 present(current-1)
}
function skipStory(){
 if(!state||state.finished)return
 ++epoch;clearTimers();ready=false
 if(movieAbort)movieAbort()
 stopVoiceOnly();stopSfx()
 $('sceneTalk').hidden=true;document.body.classList.remove('story')
 applySnapshot(data.final)
 setActorMotion('101',null)
 $('fade').style.opacity='0'
 state.finished=true;state.explore=true;state.unlocked=true;state.locked=false
 if(!state.tutorialSeen)showTutorial()
 showExplore()
}
function showTutorial(){
 state.tutorialSeen=true
 if(!$('tutorial').open)$('tutorial').showModal()
}
function showExplore(){
 $('exploreHud').hidden=false
 $('skipOpening').hidden=true
 document.body.classList.add('explore')
 view.mode='explore';view.playing=false
 resetExploreCamera()
 labelCam()
}
function finish(){
 if(state.finished)return
 const seen=state.tutorialSeen
 applySnapshot(data.final)
 setActorMotion('101',null)
 $('fade').style.opacity='0'
 state.tutorialSeen=seen
 state.finished=true
 $('sceneTalk').hidden=true;document.body.classList.remove('story')
 $('exploreHud').hidden=false
 $('skipOpening').hidden=true
 view.mode='explore';view.playing=false
 document.body.classList.add('explore')
 labelCam()
 if(!seen)showTutorial()
}
function setExploreFromScript(){
 view.mode='explore';view.playing=false
 const yaw=data.final.places['101'][2]
 view.exploreYaw=yaw*DEG+Math.PI
 view.explorePitch=.36;view.exploreRadius=8.5
 if(!state.tutorialSeen)showTutorial()
 $('exploreHud').hidden=false
 document.body.classList.add('explore')
 labelCam()
}

async function runSegment(from,to,e){
 for(let i=from;i<to;i++){
  if(e!==epoch)throw ABORT
  const step=data.steps[i]
  await execute(step,e)
  if(step.storyAfter!=null&&e===epoch)state.story=step.storyAfter
 }
 if(e!==epoch)throw ABORT
}
async function execute(step,e){
 const name=step.name,args=step.args||[]
 switch(name){
  case 'giFlashOutBlack':
   await fadeTo(1,args[0],e);if(args[2])await pause(args[0],e);return
  case 'giFlashInBlack':
   await fadeTo(0,args[0],e);if(args[1])await pause(args[0],e);return
  case 'giScriptMusicPause':theme.pause();return
  case 'giScriptMusicResume':if(theme.src){try{await theme.play()}catch{}}return
  case 'giScriptMusicPlay':
   theme.dataset.track=args[0].toLowerCase()
   await media.score(asset(args[0].toLowerCase()+'.mp3')).catch(()=>{})
   return
  case 'giPlayMovie':
   await missingMovie(args[0],e);return
  case 'giOpenMovieFlag':return
  case 'giNewGame':state.story=10100;return
  case 'giArenaLoad':await arenaLoad(step,e);return
  case 'giArenaReady':case 'giArenaReadyRestore':case 'giCameraSetCollide':
  case 'giPlayerSetLeader':case 'giCameraAutoSeek':case 'giGrantMagicSystem':
  case 'giGrantSystemUi':case 'giCameraSetDistOptEnable':case 'giIMMBegin':
  case 'giIMMEnd':case 'giEventVolumeVisible':case 'giGameObjectSetResearch':
   return
  case 'giPlayerLock':state.locked=true;return
  case 'giPlayerUnLock':state.locked=false;state.unlocked=true;return
  case 'giPlayerCurrentSetPos':{
   const a=actors['101'];a.group.position.set(args[0]*U,args[1]*U,args[2]*U);a.group.visible=true
   state.x=args[0];state.y=args[1];state.z=args[2];return
  }
  case 'giPlayerCurrentSetAng':actors['101'].group.rotation.y=args[0]*DEG;state.yaw=args[0];return
  case 'giPlayerSetDir':actors['101'].group.rotation.y=args[1]*DEG;state.yaw=args[1];return
  case 'giPlayerDoAction':setActorMotion('101',{clip:args[1],mode:args[2],hold:args[2]===-1});return
  case 'giPlayerUnHoldAct':
   if(actors['101'].holdAt!=null)actors['101'].holdAt=null;return
  case 'giPlayerEndAction':actors['101'].holdAt=null;actors['101'].play('C01',true);return
  case 'giPlayerRunTo':startPlayerRun(args);return
  case 'giPlayerEndMove':await until(()=>!move||move.done,e);move=null;return
  case 'giNpcDoAction':{
   const model=modelForNpc(args[0]),a=actors[model]
   if(a){a.holdAt=null;a.play(args[1],false,1,()=>{});}
   return
  }
  case 'giNpcEndAction':{
   const model=modelForNpc(args[0]),a=actors[model]
   if(a){a.holdAt=null;a.play(a.main.asset.tracks.has('Z01')?'Z01':'J01',true)}
   return
  }
  case 'giNpcRunTo':startNpcRun(args);return
  case 'giSetNpcVisible':{
   const model=modelForNpc(args[0]);if(model&&actors[model])actors[model].group.visible=!!args[1]
   return
  }
  case 'giSetObjectVisible':state.objects[args[0]]=!!args[1];return
  case 'giSetPortrait':state.portrait={name:args[0],left:!!args[1]};return
  case 'giAddPlayerEquip':state.equip.push(args[1]);return
  case 'gi2DSoundPlay':sfxPlay(args[0]);return
  case 'giWait':await pause(args[0],e);return
  case 'giCameraPrepare':view.reel=args[0];return
  case 'giCameraRunSingle':await cameraRun(args[0],!!args[1],e);return
  case 'giCameraWait':await until(()=>!view.playing,e);return
  case 'giCameraSetMode':view.mode='explore';view.playing=false;return
  case 'giCameraSeekToPlayer':view.mode='explore';view.playing=false;resetExploreCamera();return
  case 'giShowTutorial':
   state.tutorial=args[0];showTutorial();return
  case 'giTalk':throw Error('talk command reached the segment player')
  default:
   // Keep a visible record rather than silently fabricating an original effect.
   state.unsupported.push(name);console.warn('opening: unsupported service',step.offset,name,args);return
 }
}

async function cameraRun(name,wait,e){
 const rec=data.cameras[state.scene]?.[view.reel]?.[name]
 if(!rec)throw Error('unknown camera '+state.scene+'/'+view.reel+'/'+name)
 view.playing=false;view.from=view.to=null
 if(!view.record||view.mode!=='story'||rec.cut===1||rec.duration<=0){
  view.record=rec;view.mode='story'
 }else{
  view.from={...view.record};view.to=rec;view.time=0;view.duration=rec.duration;view.playing=true;view.record=rec
 }
 if(wait)await until(()=>!view.playing,e)
}
async function arenaLoad(step,e){
 const args=step.args
 const name=args[1]
 if(!worlds[name])throw Error('unknown scene '+name)
 state.scene=name;state.story=state.story||10101
 for(const a of Object.values(actors))a.group.visible=false
 view.record=null;view.from=view.to=null;view.playing=false;view.reel=null;view.mode='story'
 // Default NPC placement comes from npcInfo. The initial flags decide visibility.
 for(const npc of sceneNpcs(name)){
  const a=actors[npc.model];if(!a)continue
  a.group.position.set(npc.position[0]*U,npc.position[1]*U,npc.position[2]*U)
  a.group.rotation.y=npc.yaw*DEG
  a.group.visible=!!npc.visible
 }
 applyWorldLook()
 for(const child of step.entered||[])await execute(child,e)
}

function missingMovie(name,e){
 $('movieName').textContent=name
 $('missingMovie').hidden=false
 return new Promise((resolve,reject)=>{
  const done=()=>{if(e!==epoch){cleanup();reject(ABORT);return}cleanup();resolve()}
  const skip=()=>{cleanup();reject(ABORT)}
  function cleanup(){$('missingMovie').hidden=true;$('movieContinue').onclick=null}
  $('movieContinue').onclick=done
  movieAbort=skip
 })
}
let movieAbort=null

async function fadeTo(opacity,seconds,e){
 const el=$('fade'),from=Number(el.style.opacity||0)
 if(seconds<=0){el.style.opacity=String(opacity);return}
 const t0=performance.now()
 while(true){
  if(e!==epoch)throw ABORT
  const f=Math.min(1,(performance.now()-t0)/(seconds*1000))
  el.style.opacity=String(from+(opacity-from)*f)
  if(f>=1)break
  await sleep(25)
 }
 el.style.opacity=String(opacity)
}

function startPlayerRun(args){
 const a=actors['101']
 const from=[a.group.position.x/U,a.group.position.y/U,a.group.position.z/U]
 const to=[args[1],args[3],args[2]]
 const d=Math.hypot(to[0]-from[0],to[2]-from[2])
 move={actor:a,from,to,t:0,duration:Math.max(.35,d/45),done:false}
 a.holdAt=null;a.play('C02',true,1.12)
}
function startNpcRun(args){
 const model=modelForNpc(args[0]),a=actors[model];if(!a)return
 const from=[a.group.position.x/U,a.group.position.y/U,a.group.position.z/U]
 const to=[args[1],args[3],args[2]]
 const d=Math.hypot(to[0]-from[0],to[2]-from[2])
 npcMove={actor:a,from,to,t:0,duration:Math.max(.35,d/45),done:false}
 a.holdAt=null;a.play('C02',true,1.12)
}
function updateMoves(dt){
 for(const m of [move,npcMove]){
  if(!m||m.done)continue
  m.t+=dt;const f=Math.min(1,m.t/m.duration)
  const a=m.actor
  const x=m.from[0]+(m.to[0]-m.from[0])*f,y=m.from[1]+(m.to[1]-m.from[1])*f,z=m.from[2]+(m.to[2]-m.from[2])*f
  const yaw=Math.atan2(m.to[0]-m.from[0],m.to[2]-m.from[2])
  a.group.position.set(x*U,y*U,z*U);a.group.rotation.y=yaw
  if(f>=1){m.done=true;if(m===npcMove){a.holdAt=null;a.play(a.main.asset.tracks.has('Z01')?'Z01':'J01',true)}else a.play('C01',true)}
 }
}

function tickActors(dt){
 for(const a of Object.values(actors)){
  if(!a.group.visible)continue
  if(a.holdAt==null)a.advance(dt)
  else if(a.elapsed<a.holdAt)a.advance(Math.min(dt,a.holdAt-a.elapsed))
 }
}
function placeExploreInput(dt){
 if(!state.finished||$('tutorial').open)return
 const a=actors['101'];let x=0,z=0
 if(keys.has('KeyW')||keys.has('ArrowUp'))x+=1
 if(keys.has('KeyS')||keys.has('ArrowDown'))x-=1
 if(keys.has('KeyD')||keys.has('ArrowRight'))z+=1
 if(keys.has('KeyA')||keys.has('ArrowLeft'))z-=1
 if(x||z){
  const len=Math.hypot(x,z),yaw=view.exploreYaw
  // Camera-forward projected on the ground.
  const fx=Math.sin(yaw),fz=Math.cos(yaw)
  const dx=(fx*x+fz*z)/len,dz=(fz*x-fx*z)/len
  const step=1.45*dt
  const nx=a.group.position.x+dx*step,nz=a.group.position.z+dz*step
  const y=worldFloor(nx,nz,a.group.position.y)
  const inside=Math.hypot(nx-npcs.home.x,nz-npcs.home.z)<15
  if(inside){a.group.position.set(nx,y||a.group.position.y,nz);a.group.rotation.y=Math.atan2(dx,dz);if(a.clip.name!=='C02')a.play('C02',true,1.12)}
 }else if(a.clip.name==='C02')a.play('C01',true)
}
const npcs={home:new V(-579*U,0,-421*U)}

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
  <div class="talkTools"><button id="historyTalk" aria-expanded="false" aria-controls="transcript">记录</button><button id="playTalk">自动</button><button id="omit" title="跳过本段 (Esc)">跳过开场  ››</button></div>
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
  if(e.repeat)return
  if(state?.finished){
   if(e.code==='KeyC'){toggleCamera();return}
   if(e.code==='KeyW'||e.code==='KeyA'||e.code==='KeyS'||e.code==='KeyD'||e.code.startsWith('Arrow')){keys.add(e.code);e.preventDefault();return}
   if(e.code==='Escape'&&!$('tutorial').open){ $('#exploreHud').hidden=false }
  }
  if(!started)return
  if(e.code==='Escape'&&!state.finished){skipStory();return}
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
 epoch++;const e=epoch
 const start=current
 ready=false
 runSegment(0,data.cues[data.rows[0][0]].step,e).then(()=>{
  if(e!==epoch)return
  present(0)
 }).catch(err=>{if(err!==ABORT)fatal(err)})
}

function loop(now){
 try{
  const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now
  if(started&&state&&!state.finished){
   if(view.playing){view.time+=dt;if(view.time>=view.duration){view.playing=false;view.record=view.to}}
   updateMoves(dt);tickActors(dt)
  }else if(state?.finished){placeExploreInput(dt);tickActors(dt)}
  drawCamera();renderer.render(scene,camera)
  requestAnimationFrame(loop)
 }catch(error){fatal(error)}
}

async function boot(){
 // HTML/CSS variables for the shared dialogue box art.
 for(const name of ['walnut','clasp','satchel','silk'])document.documentElement.style.setProperty('--'+name,'url("'+asset(name+'.png')+'")')
 document.documentElement.style.setProperty('--silk','url("'+asset('silk.png')+'")')
 try{overhead=localStorage.getItem('qionghua.camera')==='top'}catch{}
 $('loading').hidden=false;$('status').textContent='读取青鸾峰原版脚本…'
 data=await (await fetch(asset('opening.json'))).json()
 for(const cue of Object.values(data.cues))cue.voice=cue.voiceFile?cue.voiceFile.replace(/\.mp3$/i,''):null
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
 $('status').textContent='装载角色骨骼 · 0 / 3'
 lib=await library((n,total)=>{$('status').textContent='装载角色骨骼 · '+n+' / '+total},'opening-data.json')
 $('status').textContent='装载青鸾峰场景与素材…'
 makeLights()
 for(const scene of ['N01','Q01'])worlds[scene]=await loadWorld(scene,data.worlds[scene])
 makeActors()
 state={scene:null,story:10100,unsupported:[],locked:true,unlocked:false,finished:false,explore:false,
  x:0,y:0,z:0,yaw:0,portrait:null,objects:{},equip:[],tutorialSeen:false,tutorial:null}
 applyWorldLook();onResize();drawCamera()
 $('loading').hidden=true;$('titleScreen').hidden=false
 $('startNew').disabled=false
 window.openingView={
  get state(){return state},get current(){return current},get ready(){return ready},get started(){return started},
  get overhead(){return overhead},get cue(){return currentCue()},get camera(){return view?.record},
  get actors(){return Object.fromEntries(Object.entries(actors).map(([k,a])=>[k,{x:a.group.position.x/U,y:a.group.position.y/U,z:a.group.position.z/U,yaw:a.group.rotation.y/DEG,visible:a.group.visible,clip:a.clip?.name,time:a.elapsed,holding:a.holdAt!=null}]))},
  get view(){return {mode:view.mode,playing:view.playing,reel:view.reel,exploreYaw:view.exploreYaw,
   time:view.time,duration:view.duration,from:view.from?.id,to:view.to?.id}},
  get data(){return data}
 }
 requestAnimationFrame(loop)
}
boot().catch(fatal)
