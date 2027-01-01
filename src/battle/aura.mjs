import * as T from 'three'
import {createFX} from '@astra/engine/fx'
import {states} from './affinities.mjs'

// PAL skeleton hooks. Weapons, hair and skin may share materials with another
// combatant, or even the separate equipment preview. Never tint the source.
const V=T.Vector3, capacity=192
const colors={
 burn:[0xffc789,0x832301,.62],wet:[0x65b6ec,0x05294d,.08],
 frozen:[0x81dfff,0x256cb0,.12],chill:[0xb1efff,0x18436b,.34],
 poison:[0xb4e495,0x18420c,.54],shock:[0xe4dfff,0x392687,.26],
 root:[0xf4d6ff,0x301040,.6]
}
function coat(rig,id){
 const swaps=[],[tint,glow,roughness]=colors[id]
 rig.root.traverse(node=>{
  if(!node.isMesh)return
  const old=node.material
  const copy=m=>{
   const clone=m.clone()
   clone.color?.multiply(new T.Color(tint))
   if(clone.emissive){
    clone.emissive.add(new T.Color(glow))
    clone.emissiveIntensity=Math.max(1,clone.emissiveIntensity)
   }
   if('roughness' in clone)clone.roughness=roughness
   if(id==='frozen'||id==='chill'||id==='wet'){
    clone.onBeforeCompile=shader=>{
     shader.vertexShader='varying vec3 vIce;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vIce=position;')
     shader.fragmentShader='varying vec3 vIce;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      `float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
       float grain=sin(dot(vIce,vec3(.43,.27,.21))+sin(vIce.y*.54));
       outgoingLight=mix(outgoingLight,${id==='wet'?'vec3(.09,.62,.92)':'vec3(.58,.89,1.)'},clamp(${id==='frozen'?'.28':id==='chill'?'.09':'.01'}+edge*.52+grain*.028,0.,.94));
       #include <opaque_fragment>`)
    }
    clone.customProgramCacheKey=()=>id
   }
   return clone
  }
  const material=Array.isArray(old)?old.map(copy):copy(old)
  swaps.push({node,old,material});node.material=material
 })
 return ()=>{
  for(const {node,old,material} of swaps){
   if(node.material===material)node.material=old
   for(const m of [material].flat())m.dispose()
  }
 }
}
function motes(pool){
 const geometry=new T.BufferGeometry()
 const data=new T.InterleavedBuffer(new Float32Array(capacity*8),8).setUsage(T.DynamicDrawUsage)
 const styles=new T.BufferAttribute(new Uint8Array(capacity),1).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0))
 geometry.setAttribute('extent',new T.InterleavedBufferAttribute(data,1,3))
 geometry.setAttribute('pigment',new T.InterleavedBufferAttribute(data,4,4))
 geometry.setAttribute('kind',styles)
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{height:{value:900}},
  vertexShader:`attribute float extent,kind;
   attribute vec4 pigment;
   uniform float height;
   varying vec4 ink; varying float mode;
   void main(){
    ink=pigment;mode=kind;
    gl_Position=projectionMatrix*viewMatrix*vec4(position.xzy,1.);
    gl_PointSize=max(1.,height*extent*.5*projectionMatrix[1][1]/max(.1,gl_Position.w));
   }`,
  fragmentShader:`varying vec4 ink; varying float mode;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    if(mode==1.)p.x=(p.x+sin(5.*p.y+ink.a*9.)*.12)*(2.-p.y*.78);
    if(mode==2.)p.x*=3.;
    float d=length(p);
    float a=1.-smoothstep(.08,1.,d);
    vec3 c=ink.rgb;
    if(mode==1.)c+=vec3(.35,.48,.13)*pow(a,3.);
    if(mode==2.){c=mix(vec3(.015,.23,.49),vec3(.76,.98,1.),smoothstep(.58,.88,a));a=smoothstep(.02,.43,a);}
    if(mode==3.)a*=.42+smoothstep(.58,.76,d);
    gl_FragColor=vec4(c,ink.a*a);
   }`
 })
 const points=new T.Points(geometry,material)
 const size=new T.Vector2()
 points.frustumCulled=false;points.renderOrder=7
 points.onBeforeRender=renderer=>{material.uniforms.height.value=renderer.getDrawingBufferSize(size).y}
 points.sync=()=>{
  data.array.set(pool.instances(styles.array));data.needsUpdate=styles.needsUpdate=true
  geometry.setDrawRange(0,pool.count)
 }
 return points
}
function build(a,ids){
 const {rig,unit}=a,group=new T.Group(),pool=createFX({capacity,seed:unit.id+71})
 group.name='PAL4 '+ids.join('+');a.group.parent.add(group)
 const emitters=[],bones=rig.bones
 const joint=name=>bones.find(b=>b.name.replace(/[ _]/g,'').endsWith(name))
 const chest=rig.byName.get('hook_ef_chest')??joint('Spine2')??joint('Spine1')??joint('Spine')
 const hips=joint('Pelvis')??chest
 const upper=[chest,joint('LUpperArm'),joint('RUpperArm'),hips]
 const body=[...upper,joint('LHand'),joint('RHand'),joint('LCalf'),joint('RCalf')]
 const anchor=bone=>bone?bone.getWorldPosition(new V()):a.group.position.clone().add(new V(0,a.height*.56,0))
 const origin=bone=>{const p=anchor(bone);return [p.x,p.z,p.y]}
 function emit(points,style,rate,life,size,up,spread,start,end,local=true){
  for(const bone of points){
   const e=pool.spawn({rate,burst:2,life,size,speed:[0,0,up],spread,start,end},origin(bone),{style,local})
   emitters.push({e,bone})
  }
 }
 const primary=['frozen','burn','shock','poison','chill','wet','root'].find(id=>ids.includes(id))
 const restore=coat(rig,primary),points=motes(pool)
 group.add(points)
 if(ids.includes('burn')){
  emit([...upper,...body.slice(6)],1,19,.46,[.74,.14],1.17,.47,[1,.73,.13,.98],[.93,.09,.01,0])
  emit(upper.slice(0,3),0,6,.93,[.26,.81],1.61,.52,[.19,.13,.12,.45],[.18,.16,.14,0],false)
  emit(body,0,5,.83,[.104,.022],1.27,.6,[1,.95,.4,1],[1,.21,.02,0],false)
 }
 if(ids.includes('wet')){
  emit(body,2,9,.60,[.24,.16],-1.65,.65,[.87,.99,1,.98],[.15,.67,1,0],false)
 }
 if(ids.includes('poison')){
  emit(body.slice(1),0,8,.92,[.35,.63],.6,.58,[.24,.74,.09,.47],[.43,.72,.06,0],false)
  emit(body.slice(3),3,5,1.04,[.09,.21],.84,.60,[.91,1,.47,1],[.59,1,.13,.1])
 }
 if(ids.includes('frozen')||ids.includes('chill')){
  emit(body,0,5,.79,[.46,.26],-.55,.52,[.38,.76,1,.52],[.89,.96,1,0],false)
  emit(body,0,5,.62,[.085,.038],-.86,.69,[1,1,1,1],[.58,.91,1,0])
 }
 let ice,arc
 if(ids.includes('frozen')){
  ice=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({
   color:0x9becff,emissive:0x286597,flatShading:true,roughness:.16,transparent:true,opacity:.76,depthWrite:false
  }),13)
  ice.frustumCulled=false;group.add(ice)
  const o=new T.Object3D()
  for(let i=0;i<13;i++){
   const t=i*2.4,h=a.height*(.13+.16*(i%4)/3)
   o.position.set(.37*Math.sin(t),h*.8,.37*Math.cos(t))
   o.rotation.set(.35*Math.cos(t),t,-.35*Math.sin(t));o.scale.set(.13,h,.14)
   o.updateMatrix();ice.setMatrixAt(i,o.matrix)
  }
 }
 const root=ids.includes('root')
 if(root||ids.includes('shock')){
  emit(root?(rig.ankles.length?rig.ankles:[joint('LCalf'),joint('RCalf')]):body,0,6,.34,[.22,.06],.55,.68,[.84,.82,1,.96],[.28,.18,1,0])
  arc=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x7356ed,transparent:true,depthWrite:false}))
  arc.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(6*9*3*2),3))
  arc.frustumCulled=false;group.add(arc)
 }
 return {rig,unit,key:ids.join(),group,pool,
  update(dt,t){
   for(const {e,bone} of emitters)e.move(origin(bone))
   pool.update(dt);points.sync()
   if(ice)ice.position.copy(a.group.position)
   if(arc){
    const pos=arc.geometry.attributes.position,phase=Math.floor(t*16)
    const anchors=root?Array.from({length:6},(_,i)=>new V(.43*Math.cos(i*1.047),.16,.43*Math.sin(i*1.047)).add(a.group.position)):body.map(anchor)
    let n=0
    for(let j=0;j<6;j++){
     const start=anchors[j],end=anchors[root?(j+1)%6:[4,6,7,5,2,1][j]]
     let prev=start
     for(let i=1;i<=9;i++){
      const k=phase*13+i*37+j*19,q=start.clone().lerp(end,i/9)
      if(i<9)q.addScaledVector(new V(Math.sin(k),Math.cos(k*3.4),Math.sin(k*2.5)),root?.065:.15)
      pos.setXYZ(n++,prev.x,prev.y,prev.z);pos.setXYZ(n++,q.x,q.y,q.z);prev=q
     }
    }
    pos.needsUpdate=true
   }
  },
  dispose(){
   restore();pool.dispose();group.removeFromParent()
   for(const mesh of group.children){mesh.geometry.dispose();mesh.material.dispose()}
  }
 }
}
export function aura(a,dt,time,active=true){
 const ids=active&&a.group.visible&&a.unit.hp?(a.transit??states(a.unit)).map(s=>s.id):[]
 if(a.aura&&(a.aura.unit!==a.unit||a.aura.rig!==a.rig||a.aura.key!==ids.join())){
  a.aura.dispose();a.aura=null
 }
 if(ids.length)(a.aura??=build(a,ids)).update(dt,time)
}
