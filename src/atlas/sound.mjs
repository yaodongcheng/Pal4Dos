import {clock} from './stunts.mjs'

// Collect once per EFT, before the stage makes one visual copy per target.
// PlayEffect starts a child clock. StopEffect bounds a loop inside that clock.
export function soundEvents(objects,layer,id){
 const events=[]
 function visit(items,base,end){
  for(const o of items){
   if(o.kind==='Sound3DObject'){
    const file=o.a.Sound3D_SoundFile
    for(const task of o.tasks){
     const at=base+task.start
     if(task.type!=='PlaySound3DTask'||at>=end||!/^W[A-Z]\d{3}\.wav$/.test(file))continue
     events.push({file,at:clock(id,at),end:clock(id,end),loop:!!task.a.Task_PlaySound3D_Loop})
    }
   }
   if(!o.children.length)continue
   const starts=o.tasks.filter(t=>t.type==='PlayEffectTask').map(t=>t.start).sort((a,b)=>a-b)
   if(!starts.length)starts.push(0)
   for(const [i,start] of starts.entries()){
    const stop=Math.min(starts[i+1]??Infinity,...o.tasks.filter(t=>t.type==='StopEffectTask'&&t.start>=start).map(t=>t.start))
    visit(o.children,base+start,Math.min(end,base+stop))
   }
  }
 }
 visit(objects,layer.start,Math.min(layer.stop??Infinity,layer.start+layer.e.duration))
 return events
}

export function soundTrack(lists,duration,lengths={}){
 const unique=new Map()
 for(const cue of lists.flat()){
  if(cue.at>=duration)continue
  const key=cue.file+'@'+Math.round(cue.at*10000)+'/'+cue.loop
  const end=cue.loop?Math.min(duration,cue.end):cue.at+(lengths[cue.file]??duration-cue.at)
  if(!unique.has(key)||unique.get(key).end<end)unique.set(key,{...cue,end})
 }
 return [...unique.values()].sort((a,b)=>a.at-b.at)
}

// The atlas needs sample offsets for scrubbing. Schedule the whole short
// sequence against the Web Audio clock, independent of WebGL frame rate.
export class SkillAudio{
 constructor(decode){
  this.decode=decode
  this.buffers=new Map()
  this.voices=new Set()
  this.enabled=false
  this.volume=.45
  this.ticket=0
 }
 async unlock(){
  if(!this.ctx){
   const c=this.ctx=new AudioContext()
   this.master=c.createGain()
   this.master.gain.value=this.volume
   this.master.connect(c.createDynamicsCompressor()).connect(c.destination)
  }
  await this.ctx.resume()
 }
 setVolume(v){
  this.volume=v
  this.master?.gain.setTargetAtTime(v,this.ctx.currentTime,.015)
 }
 stop(){
  this.ticket++
  this.origin=null
  for(const source of this.voices){
   source.onended=null
   source.stop()
   source.disconnect()
  }
  this.voices.clear()
 }
 position(){
  return this.origin==null?null:this.origin+(this.ctx.currentTime-this.started)*this.rate
 }
 async start(cues,time,rate){
  this.stop()
  if(!this.enabled||!cues.length)return
  const ticket=this.ticket,c=this.ctx
  const files=new Set(cues.map(e=>e.file))
  const bank=new Map(await Promise.all([...files].map(async file=>{
   if(!this.buffers.has(file)){
    const promise=this.decode(file,c).catch(error=>{this.buffers.delete(file);throw error})
    this.buffers.set(file,promise)
   }
   return [file,await this.buffers.get(file)]
  })))
  if(ticket!==this.ticket)return
  this.origin=time
  this.rate=rate
  this.started=c.currentTime
  for(const {file,at,end,loop} of cues){
   const buffer=bank.get(file),elapsed=Math.max(0,time-at)
   if(time>=end||!loop&&elapsed>=buffer.duration)continue
   const source=c.createBufferSource()
   source.buffer=buffer
   source.loop=loop
   source.playbackRate.value=rate
   source.connect(this.master)
   this.voices.add(source)
   source.onended=()=>{source.disconnect();this.voices.delete(source)}
   source.start(this.started+Math.max(0,at-time)/rate,elapsed%buffer.duration)
   source.stop(this.started+(end-time)/rate)
  }
 }
}
