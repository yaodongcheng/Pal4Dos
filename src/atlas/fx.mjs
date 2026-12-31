import * as T from 'three'
import {order,angles,binding,frameAt,layerTime,emissionPoint,particleAge,straightStrip,rotationPhase} from './pal4-frame.mjs'
import {releaseAt,releaseLight,clock,moonContact} from './stunts.mjs'
import {layerLight} from 'direction'
import {geometry,image,load} from 'assets'
import {missiles,contacts,shotPlan} from './shots.mjs'
import {cameraOnly} from './fx-kind.mjs'
import {soundEvents} from 'sound'
const clamp=n=>Math.min(1,Math.max(n,0)),mix=(a,b,t)=>a+(b-a)*t
const xyz=['x','y','z'],rgba=['Red','Green','Blue','Alpha']
const vec=(a,k,d=0)=>xyz.map(s=>a[k+'_'+s]??a[k+'_'+s.toUpperCase()]??d)
const color=(a,k)=>rgba.map(ch=>(a[k+'_'+ch]??255)/255)
const deg=Math.PI/180
const prefixes={EffectObject:'EffectObject',RtkPrtStdAtomicObject:'Prt_Atomic',BillBordObject:'BillBord',DynamicStripObject:'StripSystem',HEF:'StripSystem',SequnceAnimObject:'SequenceAnim'}
const seed=i=>{const n=Math.sin(12.9898*i+78.233)*43758.5453;return n-Math.floor(n)}
function particles(a,map,group){
 const count=Math.min(180,Math.max(1,a.Prt_MaxPrt||a.Prt_PrtEmit||24))
 const life=Math.max(.06,a.Prt_PrtLife||1),vel=a.Prt_InitVel||0
 const dir=vec(a,'Prt_InitDir'),bias=vec(a,'Prt_InitDir_Bias'),force=vec(a,'Prt_Force'),span=vec(a,'Prt_Size')
 const c0=color(a,a.Prt_ColorGradual?'Prt_StartCol':'Prt_Color'),c1=a.Prt_ColorGradual?color(a,'Prt_EndCol'):c0
 const first=axis=>a.Prt_SizeGradual?(a['Prt_StartSize_'+axis]??8):(a['PrtSize_'+axis]??8)
 const last=axis=>a.Prt_SizeGradual?(a['Prt_EndSize_'+axis]??first(axis)):first(axis)
 const start=first('x'),end=last('x'),height=first('y'),endHeight=last('y')
 // PTank uses independent width/height and clockwise screen-space spin.
 // A point sprite forces a square and discards the particle orientation.
 const geo=new T.InstancedBufferGeometry()
 const attr=n=>new T.InstancedBufferAttribute(new Float32Array(n*count),n)
 const pos=attr(3),col=attr(4),sizes=attr(3)
 geo.instanceCount=count
 geo.setIndex([0,1,2,2,1,3])
 geo.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,-.5,.5,0,.5,.5,0],3))
 geo.setAttribute('center',pos);geo.setAttribute('shade',col);geo.setAttribute('shape',sizes)
 const blend=a.Prt_AlphaBlend_off||a.Prt_AlphaBlend_Dest===6?T.NormalBlending:T.AdditiveBlending
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:blend,side:T.DoubleSide,uniforms:{tex:{value:map},alpha:{value:1},radial:{value:!!(a.Prt_Is_Billboard&&a.Prt_Axis_FacePoint)}},
  vertexShader:`attribute vec4 shade;attribute vec3 center,shape;varying vec4 v;varying vec2 uv0;uniform bool radial;
  void main(){v=shade;vec4 p=modelViewMatrix*vec4(center,1.);
  uv0=vec2(.5+position.x,.5-position.y);
  vec2 axes=vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz));
  vec2 dir=(modelViewMatrix*vec4(center,0.)).xy;
  float angle=shape.z;
  if(radial&&length(dir)>.00001)angle+=atan(dir.x,dir.y);
  float c=cos(angle),s=sin(angle);
  p.xy+=mat2(c,-s,s,c)*(position.xy*shape.xy*axes);
  gl_Position=projectionMatrix*p;}`,
  fragmentShader:`varying vec4 v;varying vec2 uv0;uniform sampler2D tex;uniform float alpha;
  void main(){gl_FragColor=texture2D(tex,uv0)*v*vec4(1.,1.,1.,alpha);
  #include <colorspace_fragment>
  }`})
 mat.forceSinglePass=true
 const points=new T.Mesh(geo,mat);points.frustumCulled=false;group.add(points)
 const density=Math.max(1,Math.sqrt(count/24)*Math.sqrt(Math.max(start*height,end*endHeight))/27)
 const batch=Math.max(1,a.Prt_PrtEmit||1),gap=Math.max(1/60,a.Prt_EmitGap||0)
 const interval=Math.ceil(count/batch)*gap
 const parts=Array.from({length:count},(_,i)=>{
  const v=dir.map((n,j)=>n+(seed(i*11+j)-.5)*2*bias[j])
  const speed=(vel+(seed(i+501)-.5)*2*(a.Prt_initVel_Bias||0))/(Math.hypot(...v)||1)
  const p=emissionPoint(a.Prt_EmitterType,span,seed(i*8+314),seed(i*8+315),seed(i*8+316))
  const pull=vec(a,'Prt_Gravitate_Pos').map((n,j)=>n-p[j])
  const dist=Math.hypot(...pull)||1
  const accel=force.map((f,j)=>f+(a.Prt_Gravitate||0)*pull[j]/dist)
  const rotation=(phase,j)=>a.Prt_2DRotateGradual?
   (a['Prt_'+phase+'2DRotate']||0)+(2*seed(i+710+j)-1)*(a['Prt_'+phase+'2DRotateBias']||0):a.Prt_2DRotate||0
  return {v:v.map(n=>n*speed),p,accel,angle:rotation('Start',0),endAngle:rotation('End',1),life:Math.max(.06,life+(seed(i)*2-1)*(a.Prt_PrtLife_Bias||0)),
   at:Math.floor(i/batch)*gap}
 })
 const detached=a.prt_Inherit_Frame===0
 const births=new Map(),local=new T.Vector3(),inverse=new T.Matrix4()
 return (time,alpha,col0,drain)=>{
  const now=layerTime(group,time)
  let canDetach=detached
  if(detached){
   group.updateWorldMatrix(true,false)
   canDetach=Math.abs(group.matrixWorld.determinant())>1e-12
   if(canDetach)inverse.copy(group.matrixWorld).invert()
  }
  const gain=blend===T.NormalBlending?.34:c0[3]===0?.96:.64/density
  mat.uniforms.alpha.value=alpha*gain
  parts.forEach((p,i)=>{
   const retire=drain?drain.start+drain.duration*seed(i+1003):Infinity
   const t=particleAge(time,p.at-(a.PreRender_Time||0),p.life,retire,interval)
   if(t<0){col.setW(i,0);return}
   const f=clamp(t/p.life)
   for(let j=0;j<3;j++)pos.array[3*i+j]=p.p[j]+p.v[j]*t+.5*p.accel[j]*t*t
   if(canDetach){
    // Reconstruct the spawn frame, not the transform on the previous
    // browser frame. This is deterministic across seeks and loop restarts.
    const at=Math.round(Math.max(now-time,now-t)*1e6)
    if(!births.has(at)){
     if(births.size>=512)births.clear()
     births.set(at,frameAt(group,at/1e6))
    }
    local.fromBufferAttribute(pos,i).applyMatrix4(births.get(at)).applyMatrix4(inverse)
    pos.setXYZ(i,local.x,local.y,local.z)
   }
   for(let j=0;j<4;j++){
    const value=mix(c0[j],c1[j],f)
    col.array[4*i+j]=j===3?value:value**2.2
   }
   if(a.Prt_Alpha_AutoGradual)col.array[4*i+3]*=1-f
   sizes.setXYZ(i,mix(start,end,f),mix(height,endHeight,f),mix(p.angle,p.endAngle,f))
  })
  pos.needsUpdate=col.needsUpdate=sizes.needsUpdate=true
 }
}
function ribbon(a,map,node){
 const geo=new T.PlaneGeometry(1,1,36,1),p=geo.attributes.position
 const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})
 const m=new T.Mesh(geo,mat);m.frustumCulled=false;node.add(m)
 return (t,alpha,col)=>{
  mat.opacity=alpha;mat.color.setRGB(...col.slice(0,3))
  for(let i=0;i<=36;i++){
   const phi=(t-i/36*Math.max(.25,Math.min(1,a.StripSystem_Life||.5)))*4
   for(let j=0;j<2;j++){
    const r=95+(j-.5)*(a.StripSystem_Width||38)*(1-i/38)
    p.setXYZ(i+37*j,Math.sin(phi)*r,55+Math.cos(phi)*r*.58,Math.cos(phi)*32)
   }
  }
  p.needsUpdate=true
 }
}
// Rebuild both ribbon edges from the same transform sampler used by the
// current pose. Scrubbing never reuses positions from a previous frame.
function motionStrip(a,map,node){
 const segments=32
 const geo=new T.PlaneGeometry(1,1,segments,1),p=geo.attributes.position
 const colors=new T.BufferAttribute(new Float32Array(p.count*4),4)
 geo.setAttribute('color',colors)
 const mat=new T.MeshBasicMaterial({map,vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;node.add(mesh)
 const half=(a.StripSystem_Width||12)*.5
 const v=new T.Vector3()
 return (age,alpha,col)=>{
  mat.opacity=alpha;mat.color.setRGB(...col.slice(0,3))
  const start=layerTime(node,age)
  node.updateWorldMatrix(true,false)
  if(Math.abs(node.matrixWorld.determinant())<1e-12){mesh.visible=false;return}
  mesh.visible=true
  const inv=node.matrixWorld.clone().invert()
  const life=a.StripSystem_Life||.25
  for(let i=0;i<=segments;i++){
   // Sample only the history that actually exists. Clamping every older
   // point to birth used to stack the strip at the release position.
   const delay=Math.min(age,life)*i/segments
   const time=start-delay
   const matrix=frameAt(node,time).premultiply(inv)
   for(let j=0;j<2;j++){
    const index=i+j*(segments+1),weight=1-delay/life
    v.set((j*2-1)*half*weight,0,0).applyMatrix4(matrix)
    p.setXYZ(index,v.x,v.y,v.z)
    colors.setXYZW(index,1,1,1,weight)
   }
  }
  p.needsUpdate=colors.needsUpdate=true
 }
}
// Thunder_Target is the local vector from the emitter to the strike.
// Sample a deterministic jagged path each Thunder_Fps interval. A plane
// centred at the emitter would leave the bolt entirely above the target.
function lightning(a,map,node){
 const axis=new T.Vector3(...vec(a,'Thunder_Target')),len=axis.length()
 const dir=axis.clone().normalize()
 const side=new T.Vector3().crossVectors(dir,Math.abs(dir.x)<.9?new T.Vector3(1,0,0):new T.Vector3(0,0,1)).normalize()
 const across=new T.Vector3().crossVectors(dir,side)
 const segments=16
 const mat=new T.MeshBasicMaterial({map,blending:T.AdditiveBlending,side:T.DoubleSide,transparent:true,depthWrite:false})
 mat.forceSinglePass=true
 const strips=[side,across].map(width=>{
  const geo=new T.PlaneGeometry(1,1,1,segments)
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;node.add(mesh)
  return {width,pos:geo.attributes.position}
 })
 const p=new T.Vector3()
 return (t,alpha,col)=>{
  const key=Math.floor(t*(a.Thunder_Fps||30))
  mat.opacity=alpha*.39;mat.color.setRGB(...col.slice(0,3))
  for(let i=0;i<=segments;i++){
   const f=i/segments,k=key*113+i*2
   const radius=len*(a.Thunder_Range||.04)*Math.sin(f*Math.PI)
   p.copy(axis).multiplyScalar(f).addScaledVector(side,(seed(k)-.5)*radius).addScaledVector(across,(seed(k+1)-.5)*radius)
   const r=Math.max(3,len*.014)*(a.Thunder_Size_Gradual?1-.65*f:1)
   for(const {width,pos} of strips)for(let j=0;j<2;j++){
    const s=j?r:-r
    pos.setXYZ(2*i+j,p.x+s*width.x,p.y+s*width.y,p.z+s*width.z)
   }
  }
  for(const {pos} of strips)pos.needsUpdate=true
 }
}
function surface(o,map,node,models,images,spell){
 const a=o.a,k=o.kind
 if(o.model){
  const mats=[]
  for(const [pos,uv,idx,base,path] of models[o.model]){
   const m=new T.MeshBasicMaterial({map:images[path]||null,side:T.DoubleSide,transparent:true})
   mats.push([m,base]);node.add(new T.Mesh(geometry(pos,uv,idx),m))
  }
  return (t,alpha,col)=>{for(const [m,b] of mats){m.opacity=alpha*b[3]/255;m.color.setRGB(...col.slice(0,3).map((c,i)=>c*b[i]/255))}}
 }
 if(!map)return
 if(k==='ThunderObject')return lightning(a,map,node)
 if(k==='RtkPrtStdAtomicObject')return particles(a,map,node)
 if(k==='HEF')return ribbon(a,map,node)
 if(k==='DynamicStripObject')return motionStrip(a,map,node)
 const props={transparent:true,depthWrite:false,blending:T.AdditiveBlending,map}
 let mesh,frame
 if(k==='BillBordObject'){
  // Rotate the draw plane about its own normal, leaving the hook and
  // emitter untouched. Axis billboards keep world Y even with camera roll.
  const plane=new T.PlaneGeometry(a.BillBord_Width||32,a.BillBord_Height||32)
  const uv=plane.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i))
  mesh=new T.Mesh(plane,new T.MeshBasicMaterial({...props,side:T.DoubleSide}))
  mesh.material.forceSinglePass=true
  const center=new T.Vector3(),scale=new T.Vector3(),x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),spin=new T.Matrix4()
  mesh.onBeforeRender=(renderer,scene,camera)=>{
   center.setFromMatrixPosition(node.matrixWorld)
   scale.setFromMatrixScale(node.matrixWorld)
   z.setFromMatrixPosition(camera.matrixWorld).sub(center).normalize()
   if(a.BillBord_AxisBillbord)y.set(0,1,0)
   else y.setFromMatrixColumn(camera.matrixWorld,1)
   x.crossVectors(y,z).normalize()
   if(!x.lengthSq())x.setFromMatrixColumn(camera.matrixWorld,0)
   if(!a.BillBord_AxisBillbord)y.crossVectors(z,x).normalize()
   mesh.matrixWorld.makeBasis(x,y,z).multiply(spin.makeRotationZ(node.rotation.x)).scale(scale).setPosition(center)
  }
 }else if(k==='SequnceAnimObject'){
  mesh=new T.Sprite(new T.SpriteMaterial(props))
  const w=a.BillBord_Width||a.SequenceAnim_SubTexWidth||32,h=a.BillBord_Height||a.SequenceAnim_SubTexHeight||32
  mesh.scale.set(w,h,1)
  const nx=Math.max(1,Math.round(map.image.width/w)),ny=Math.max(1,Math.round(map.image.height/h))
  const tex=map.clone();mesh.material.map=tex
  // Match the top-left frame origin of the PAL4 sheet. Inset half a texel
  // to keep the neighbouring tile out of the edge of the current one.
  const dx=.5/map.image.width,dy=.5/map.image.height
  tex.repeat.set(1/nx-2*dx,2*dy-1/ny)
  frame=t=>{
   const n=Math.floor(t*(a.SequenceAnim_FPS||15))%(nx*ny)
   tex.offset.set(n%nx/nx+dx,(Math.floor(n/nx)+1)/ny-dy)
  }
  if(spell&&a.SequenceAnim_Texture?.toLowerCase().includes('xlz')){
   // Lightning tiles run edge to edge. Soften the otherwise abrupt end
   // of the sprite where it overlaps the separate ground flash.
   mesh.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
     '#include <map_fragment>\ndiffuseColor.a*=smoothstep(0.,.12,min(vMapUv.y,1.-vMapUv.y));')
   }
  }
 }else if(k==='StripObject'&&!a.Strip_Cylinder_Creator){
  mesh=new T.Mesh(straightStrip(a),new T.MeshBasicMaterial({...props,side:T.DoubleSide}))
 }else{
  const cyl=k==='CylinderObject'||a.Strip_Cylinder_Creator
  const geo=cyl?new T.CylinderGeometry(a.Cylinder_Top_Raidus??a.Strip_Cylinder_TRadius??10,a.Cylinder_Bottom_Raidus??a.Strip_Cylinder_BRadius??10,a.Cylinder_Height||a.Strip_Height||50,32,1,true,0,(a.Cylinder_Angel||360)*deg):new T.PlaneGeometry(a.Strip_Wdith||80,a.Strip_Height||80)
  if(spell&&k==='CylinderObject'&&a.Cylinder_Center===0)geo.translate(0,a.Cylinder_Height/2,0)
  mesh=new T.Mesh(geo,new T.MeshBasicMaterial({...props,side:T.DoubleSide}))
 }
 node.add(mesh)
 return (t,alpha,col)=>{mesh.material.opacity=alpha;mesh.material.color.setRGB(...col.slice(0,3));frame?.(t)}
}
// A task without Result stores units per second, not an absolute destination.
export function timeline(o,index=0){
 const a=o.a,p=prefixes[o.kind]||o.kind.replace(/Object$/,'')
 const pos=vec(a,p+'_Position'),rot=vec(a,p+'_Rotate'),scale=vec(a,p+'_Scale',1)
 if(p==='BillBord'||p==='SequenceAnim')scale.splice(0,2,a.BillBord_Scale_Width??a.SequenceAnim_Scale_SubTexWidth??1,a.BillBord_Scale_Height??a.SequenceAnim_Scale_SubTexHeight??1)
 const col=color(a,p+(['Cylinder','Strip'].includes(p)?'_Vertex_Col':'_Color'))
 const tasks=o.tasks.slice().sort((a,b)=>a.start-b.start)
 const shown=!tasks.some(x=>['ShowobjTask','PlayEffectTask'].includes(x.type))
 return t=>{
  let visible=shown,zero=0,drain=null
  const state={Scale:scale.slice(),Position:pos.slice(),Rotate:rot.slice(),ChangeColor:col.slice()}
  for(const task of tasks){
   if(t<task.start)break
   const type=task.type.replace(/Task$/,''),a=task.a
   if(type==='Showobj'||type==='PlayEffect'){visible=true;zero=task.start;drain=null}
   if(type==='Hideobj'||type==='StopEffect')visible=false
   const d=task.end-task.start
   let f=d<=0?1:clamp((t-task.start)/d)
   if(type==='Decress'){
    drain=a.Task_Decress_Decress?{start:task.start-zero,duration:a.Task_Decress_Time??d}:null
    continue
   }
   if(type==='Revolute'){
    const center=new T.Vector3(...vec(a,'Task_Revolute_OriginPos'))
    const moving=new T.Vector3(...vec(a,'Task_Revolute_Center_Vel'))
    const angle=vec(a,'Task_Revolute_Angle').map(v=>v*f*d*deg)
    state.Position=new T.Vector3(...state.Position).sub(center).applyEuler(angles(angle)).add(center).addScaledVector(moving,d*f).toArray()
    continue
   }
   if(!state[type])continue
   if(type==='Rotate'&&a.Task_Rotate_Rollback)f=rotationPhase(t-task.start,d,a)
   else if(a['Task_'+type+'_Rollback'])f=1-Math.abs(2*f-1)
   const target=type==='ChangeColor'?color(a,'Task_ChangeColor_End'):vec(a,'Task_'+type)
   if(type==='Position'&&a.Task_Position_Result){
    const bias=vec(a,'Task_Position_Pos_Bias')
    for(let j=0;j<3;j++)target[j]+=bias[j]*(seed(index*3+j)-.5)
   }
   if(type==='Position'&&a.Task_Position_Face_Target){
    const dir=new T.Vector3(...target)
    if(a.Task_Position_Result)dir.sub(new T.Vector3(...state.Position))
    if(dir.lengthSq()>1e-6){
     const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),dir.normalize())
     const fixed=vec(a,'Task_Position_Rot_Fixed').map(x=>x*deg)
     const r=new T.Euler().setFromQuaternion(q.multiply(new T.Quaternion().setFromEuler(angles(fixed))),order)
     state.Rotate=[r.x/deg,r.y/deg,r.z/deg]
    }
   }
   state[type]=state[type].map((v,i)=>{
    if(type==='ChangeColor')return i<3&&a.Task_ChangeColor_Alpha?v:mix(v,target[i],f)
    if(a['Task_'+type+'_Result'])return mix(v,target[i],f)
    const accel=a.Add_Vel?((a['Add_Vel_'+xyz[i]]||0)-target[i]):0
    return v+d*f*(target[i]+.5*accel*f)
   })
  }
  return {visible:visible&&t>=0,age:t-zero,drain,pos:state.Position,scale:state.Scale,rot:state.Rotate.map(r=>r*deg),color:state.ChangeColor}
 }
}
function compile(o,parent,images,models,context,depth=0){
 const node=new T.Group();parent.add(node)
 const source=timeline(o,context.index++),a=o.a
 const fast=o.kind==='DynamicStripObject'&&/^tdtd/.test(a.Label)||o.kind==='RtkPrtStdAtomicObject'&&Math.abs(a.Prt_InitVel)>1000
 const {arrow,stage}=context
 const id=stage?.stunt.id
 // Remove the original long-range projectile branches only when the preview
 // has a replacement flight. Keep the independent character and impact FX.
 // High-speed particles travelling back toward the bow are falling sparks.
 // Only replace the forward flight, otherwise the late sparks disappear.
 const replaced=arrow&&(fast||a.Prt_InitVel>=500&&a.Prt_InitDir_y>0)
 if(replaced)return ()=>{node.visible=false}
 if(arrow&&o.kind==='BillBordObject'&&a.Label==='ggb3.2')context.tips.push({node,depth,at:parent.userData.playAt})
 node.userData.playAt=(parent.userData.playAt||0)+(o.tasks.find(t=>t.type==='PlayEffectTask')?.start||0)
 if(arrow&&o.children.some(c=>c.a.Label==='ggb3.2')){
  node.userData.release=releaseAt(id,context.start+node.userData.playAt)-context.start
 }else node.userData.release=parent.userData.release
 const sample=t=>{
  const state=source(t)
  if(id===5504&&context.name==='H_TY04.3'&&!depth){
   state.pos=moonContact(state.pos[0],state.pos[1])
  }
  if(id===5524&&context.name==='H_TM02_3'&&a.EffectObject_Position_y===800){
   // Fit the blade in the preview while keeping its two impact recoil keys.
   state.scale=state.scale.map(v=>v*.36)
   state.pos[1]+=310
   state.pos[2]+=30
  }
  return state
 }
 node.userData.sample=sample
 const render=surface(o,images[o.tex],node,models,images,stage?.stunt.magic)
 const span=Math.max(...vec(a,'Prt_Size'))
 const shockwave=context.bowCast&&(a.Cylinder_Top_Raidus>=500||
  o.kind==='StripObject'&&o.tasks.some(t=>t.type==='ScaleTask'&&t.a.Task_Scale_x>=50))
 const children=o.children.map(child=>compile(child,node,images,models,context,depth+1))
 node.name=a.Label||o.kind
 return t=>{
  const state=sample(t)
  node.visible=state.visible
  if(!node.visible)return
  node.userData.zero=t-state.age
  node.position.fromArray(state.pos)
  node.scale.fromArray(state.scale)
  node.rotation.set(...state.rot,order)
  if(render){
   const at=node.userData.release
   let gain=Number.isFinite(at)?releaseLight(o.kind,layerTime(node,state.age)-at,span):1
   // The paired, expanding cones are translucent shockwaves in the clip.
   // Both sides of both meshes otherwise add a large opaque-looking halo.
   if(shockwave)gain*=.22
   if(!gain){node.visible=false;return}
   render(state.age,state.color[3]*gain*context.light,state.color,state.drain)
  }
  for(const tick of children)tick(state.age)
 }
}
function cameraPath(node,o){
 const eye=new T.Vector3(...vec(o.a,'Camera_Position')),aim=new T.Vector3(...vec(o.a,'Camera_LookAt'))
 const sample=t=>{
  const p=eye.clone()
  for(const task of o.tasks){
   if(t<task.start)continue
   const a=task.a,f=clamp((t-task.start)/Math.max(.001,task.end-task.start))
   if(task.type==='PositionTask')p.lerp(new T.Vector3(...vec(a,'Task_Position')),f)
   if(task.type==='RevoluteTask'){
    const center=a.Task_Revolute_Camera_Target?aim:new T.Vector3(...vec(a,'Task_Revolute_OriginPos'))
    p.sub(center).applyEuler(angles(vec(a,'Task_Revolute_Angle').map(v=>v*f*deg))).add(center)
   }
  }
  return p
 }
 const duration=Math.max(1,...o.tasks.map(t=>t.end))
 const path=Array.from({length:101},(_,i)=>sample(i*.01*duration))
 const bounds=new T.Box3().setFromPoints([...path,aim]),center=bounds.getCenter(new T.Vector3())
 const scale=205/Math.max(1,bounds.getSize(new T.Vector3()).length())
 const project=p=>p.clone().sub(center).multiplyScalar(scale).add(new T.Vector3(0,62,0))
 const camera=new T.Mesh(new T.OctahedronGeometry(7),new T.MeshBasicMaterial({color:0xffc774}))
 const target=new T.Mesh(new T.SphereGeometry(5),new T.MeshBasicMaterial({color:0x7effe4}))
 target.position.copy(project(aim))
 const line=new T.Line(new T.BufferGeometry().setFromPoints(path.map(project)),new T.LineBasicMaterial({color:0xffc774}))
 const ray=new T.Line(new T.BufferGeometry().setFromPoints([project(eye),project(aim)]),new T.LineBasicMaterial({color:0x80b8b4}))
 ray.frustumCulled=false
 node.add(camera,target,line,ray)
 return t=>{
  camera.position.copy(project(sample(t)))
  ray.geometry.attributes.position.setXYZ(0,...camera.position.toArray())
  ray.geometry.attributes.position.needsUpdate=true
 }
}
export async function effectLayer(root,layer,actor,stage){
 const {e,start,target,bind}=layer
 const [objects,draws]=await Promise.all([load(e.asset),Promise.all(e.models.map(load))])
 const models=Object.fromEntries(e.models.map((k,i)=>[k,draws[i]]))
 const paths=[...new Set([...e.textures,...draws.flat().map(d=>d[4]).filter(Boolean)])]
 const images=Object.fromEntries(await Promise.all(paths.map(async p=>[p,await image(await load(p))])))
 const anchor=new T.Group();root.add(anchor)
 const attachment=actor&&!target?binding(actor,bind,stage?.stunt):null
 const flatten=items=>items.flatMap(o=>[o,...flatten(o.children)])
 const nodes=flatten(objects)
 const missing=nodes.filter(o=>o.kind==='ClumpObject'&&!o.model).map(o=>o.a.Clump_FileName)
 const trail=new T.Group();anchor.add(trail)
 const tips=[]
 const arrow=!target&&shotPlan(stage,e,nodes)
 const strike=contacts(stage,layer,nodes,images,trail)
 const places=stage&&target?stage.receivers:[null]
 const groups=places.map(pos=>{
  const group=new T.Group();anchor.add(group)
  if(attachment)group.userData.history=t=>attachment.worldAt(start+t)
  if(pos)group.position.fromArray(pos)
  if(stage?.stunt.magic)group.scale.setScalar(stage.stunt.scale)
  // The recorded target is much taller than the demonstration boar.
  if(stage?.stunt.id===5518&&target){
   group.scale.setScalar(.58);group.position.y-=24
  }
  const groundCast=!target&&stage?.stunt.id===5502&&e.name==='H_TY02.2'
  if(groundCast)group.userData.release=stage.stunt.release-start
  const context={arrow,bowCast:arrow||groundCast,index:0,stage,name:e.name,tips,start}
  const moon=stage?.stunt.id===5504&&e.name==='H_TY04.3'
  const visible=moon?objects.filter(o=>o.a.EffectObject_Position_z<200):objects
  const ticks=cameraOnly(e)?nodes.filter(o=>!actor&&o.kind==='CameraObject').map(o=>cameraPath(group,o)):visible.map(o=>compile(o,group,images,models,context))
  return {group,ticks,context}
 })
 // Prefer the arrow assembly's own tip over a surrounding flash. A volley
 // has one assembly per PlayEffect event, sorted in launch order.
 const depth=Math.max(...tips.map(x=>x.depth))
 const heads=tips.filter(x=>x.depth===depth).sort((a,b)=>a.at-b.at).map(x=>x.node)
 const shoot=missiles(stage,arrow,images,trail,heads,start)
 if(!stage&&target){anchor.position.set(95,30,0);anchor.scale.setScalar(.55)}
 const sounds=soundEvents(objects,layer,stage?.stunt.id)
 return {e,images,missing,sounds,anchor,hook:!!attachment?.found,places:places.length,tick(t){
  anchor.visible=t>=start&&t<Math.min(layer.stop??Infinity,start+e.duration)
  if(!anchor.visible)return
  const id=stage?.stunt.id
  const light=id?layerLight(id,e.name,target,clock(id,t),stage.stunt.light):1
  trail.visible=light>0
  for(const {group,ticks,context} of groups){
   context.light=light
   attachment?.apply(group)
   group.visible=light>0
   if(!light)continue
   for(const run of ticks)run(t-start)
  }
  shoot?.(t)
  strike?.(t)
 }}
}
