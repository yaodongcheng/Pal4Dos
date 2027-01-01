import * as T from 'three'
import {createFX} from '@astra/engine/fx'
import {states,palIds} from './affinities.mjs'

// PAL skeleton hooks. Weapons, hair and skin may share materials with another
// combatant, or even the separate equipment preview. Never tint the source.
const V=T.Vector3, capacity=192
const blessings={
 bind:[1,.81,.32],seal:[.50,.47,1],forbid:[1,.37,.27],mad:[1,.13,.03],confuse:[.97,.36,.95],
 weaken:[.72,.42,.48],jinx:[.46,.31,.81],dull:[.52,.52,.77],fortune:[1,.85,.39],focus:[.54,.97,.86],slow:[.71,.56,.4],
 waterVenom:[.12,.8,1],fireVenom:[1,.36,.1],boltVenom:[.76,.4,1],windVenom:[.4,1,.61],earthVenom:[1,.68,.21],
 absorb:[.22,.86,1],spellGuard:[.64,.50,1],wall:[1,.76,.29],inspire:[1,.61,.82],
 sleep:[.70,.49,1],sunder:[1,.27,.04],expose:[.53,.35,1],
 rage:[1,.23,.06],might:[1,.71,.19],haste:[.44,1,.73],flame:[1,.46,.08],
 rebirth:[1,.63,.81],reflect:[.64,.83,1],coldSword:[.19,.74,1],hide:[.43,.89,.81],fortify:[1,.67,.22]
}
const colors={
 burn:[0xffc789,0x832301,.62],wet:[0x65b6ec,0x05294d,.08],
 frozen:[0x81dfff,0x256cb0,.12],chill:[0xb1efff,0x18436b,.34],
 poison:[0xb4e495,0x18420c,.54],shock:[0xe4dfff,0x392687,.26],
 root:[0xf4d6ff,0x301040,.6],hide:[0xa4efe4,0x14504a,.12]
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
   if(id==='hide'){clone.transparent=true;clone.opacity=.43;clone.depthWrite=false}
   if('roughness' in clone)clone.roughness=roughness
   if(id==='frozen'||id==='chill'||id==='wet'||id==='hide'){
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
export function motes(pool){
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
    if(mode==1.)p.x=(p.x+sin(5.*p.y+ink.a*9.)*.14)*(2.5-p.y*1.10);
    if(mode==2.)p.x*=3.;
    float d=length(p);
    float a=1.-smoothstep(.08,1.,d);
    vec3 c=ink.rgb;
    if(mode==1.){c=mix(vec3(.94,.12,.015),vec3(1.,.93,.40),a*a*ink.a);a*=.87;}
    if(mode==2.){c=mix(vec3(.015,.23,.49),vec3(.76,.98,1.),smoothstep(.58,.88,a));a=smoothstep(.02,.43,a);}
    if(mode==4.){
     float skew=sin(ink.a*3.14+ink.b*4.)*.36;
     float edge=abs(p.x+skew*p.y)*2.6+abs(p.y);
     a=1.-smoothstep(.52,.99,edge);
     c*=.6+.4*step(.0,p.x+skew*p.y);
    }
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
// One batched, tapered ribbon mesh per bearer. Local-space paths keep the
// silhouette legible from the tactical camera without painting the floor.
function sigils(a,ids){
 const styles={bind:3,seal:2,forbid:2,mad:5,confuse:3,wall:6,spellGuard:3,absorb:3,rebirth:8,sleep:2,inspire:5,rage:4}
 const strokes=[]
 for(const id of ids)for(let j=0;j<styles[id];j++)strokes.push({id,j})
 if(!strokes.length)return null
 const g=new T.BufferGeometry(),steps=28,indices=[],colors=[]
 const xyz=new T.BufferAttribute(new Float32Array(strokes.length*(steps+1)*6),3).setUsage(T.DynamicDrawUsage)
 g.setAttribute('position',xyz)
 for(const {id,j} of strokes)for(let i=0;i<=steps;i++){
  const k=colors.length/3
  const color=id==='inspire'?[[1,.43,.65],[1,.75,.23],[.47,1,.68],[.39,.88,1],[.85,.54,1]][j]:blessings[id]
  colors.push(...color,...color.map(c=>c*.30+.62))
  if(i)indices.push(k-2,k-1,k,k,k-1,k+1)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices)
 const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.83,toneMapped:false})
 m.forceSinglePass=true
 const mesh=new T.Mesh(g,m)
 mesh.name='PAL4 · '+ids.join(' / ');mesh.frustumCulled=false
 mesh.animate=(t,burst=0)=>{
  mesh.position.copy(a.group.position)
  const h=a.height||1.8,tau=2*Math.PI
  let k=0
  for(const {id,j} of strokes)for(let i=0;i<=steps;i++){
   const f=i/steps,arc=Math.sin(f*Math.PI)
   let r=.5,y=h*.54,angle=0,w=.035*arc,rim=0
   if(id==='wall'){
    angle=(j+.06+.88*f)*tau/6+t*.25
    r=.61+.48*burst;y+=.13*Math.cos(f*tau);w=arc*(.14+.24*burst)
   }else if(id==='spellGuard'){
    angle=t*1.1+j*tau/3+f*2.48;r=.67+.34*burst
    y+=.27*Math.sin(3*angle-t)+.055*Math.sin(28*f+Math.floor(t*12))
   }else if(id==='absorb'){
    angle=-t*1.6+j*tau/3+f*3.4;r=(.24+.47*f)*(1-.83*burst)
    y+=.53-f+.07*Math.sin(t*3+j);w*=1.6
   }else if(id==='inspire'){
    angle=j*tau/5+t*.8+f*2.2;r=.51+j*.046
    y+=.13*(j-2)+.11*Math.sin(t*3-j*1.25+f*5)
   }else if(id==='bind'){
    angle=f*tau+j*2;r=.42;y=h*(.21+j*.20)+.16*Math.sin(angle+j*3.14);w=.022
   }else if(id==='seal'||id==='forbid'){
    angle=f*tau+t*.45;r=.37;y=h*(id==='seal'?.90:.56)+.18*Math.cos(angle+j*Math.PI);w=.024
   }else if(id==='confuse'){
    angle=t*2.6+j*tau/3+f*1.8;r=.25+f*.25;y=h+.14+.10*Math.cos(angle*3);w*=1.3
   }else if(id==='mad'){
    angle=j*tau/5+.15*Math.sin(t*5);r=.18+.24*f;y=h*.81+f*.48;rim=.10*arc;w=0
   }else if(id==='sleep'){
    angle=t*.53+j*3.14+f*3.65;r=.28+.07*j;y=h+.10+.07*Math.sin(angle+t*2);w*=1.4
   }else if(id==='rebirth'){
    angle=j*tau/8+.35*t+.29*f;r=.09+.20*arc+burst*f*.87
    y=h*.38+f*(.59+.5*burst)+.08*Math.sin(t*2+j);rim=arc*(.054+.095*burst);w=0
   }else{
    angle=j*1.57+t*1.2+f*.68;r=.34+.20*f
    y=h*.41+f*(.65+.14*Math.sin(t*5+j));rim=.059*arc;w=0
   }
   const x=Math.cos(angle),z=Math.sin(angle)
   xyz.setXYZ(k++,x*r-z*rim,y-w,z*r+x*rim)
   xyz.setXYZ(k++,x*r+z*rim,y+w,z*r-x*rim)
  }
  xyz.needsUpdate=true
  m.opacity=burst?.98*(1-burst**3):.78+.1*Math.sin(t*3)
 }
 return mesh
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
 const primary=['hide','frozen','burn','shock','poison','chill','wet','root'].find(id=>ids.includes(id))
 const restore=primary?coat(rig,primary):()=>{},points=motes(pool)
 group.add(points)
 const signs=sigils(a,ids)
 if(signs)group.add(signs)
 for(const id of ids)if(blessings[id]){
  const tint=blessings[id],hands=[joint('LHand'),joint('RHand')]
  const onWeapon=id==='flame'||id==='coldSword'
  const anchors=['sleep','mad','confuse','seal'].includes(id)?[joint('Head')??chest]:id==='rage'?upper.slice(0,3):onWeapon?[rig.byName.get('hook_RHWeapon')??hands[1]]:
   id==='haste'||id==='hide'||id==='slow'?(rig.ankles.length?rig.ankles:[hips]):[chest,...hands]
  emit(anchors,id==='flame'||id==='rage'?1:0,onWeapon?16:5,.64,[onWeapon?.28:.14,.018],.53,.24,
   [...tint,.86],[...tint,0])
 }
 if(ids.includes('burn')){
  emit([...upper,...body.slice(6)],1,17,.50,[.58,.12],1.25,.44,[1,.73,.13,.89],[.93,.09,.01,0])
  emit(upper.slice(0,3),0,6,.93,[.26,.81],1.61,.52,[.19,.13,.12,.45],[.18,.16,.14,0],false)
  emit(body,0,5,.83,[.104,.022],1.27,.6,[1,.95,.4,1],[1,.21,.02,0],false)
 }
 if(ids.includes('wet')){
  emit(body,2,9,.60,[.24,.16],-1.65,.65,[.87,.99,1,.98],[.15,.67,1,0],false)
 }
 if(ids.includes('poison')){
  const hue=blessings[ids.find(id=>id.endsWith('Venom'))]??[.24,.74,.09]
  emit(body.slice(1),0,8,.92,[.35,.63],.6,.58,[...hue,.54],[...hue,0],false)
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
   pool.update(dt);points.sync();signs?.animate(t)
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
function bladeRing(a,key,model){
 const group=new T.Group(),guard=key==='block',swords=[],mats=[]
 group.name=guard?'四方肃敛':'五灵归宗'
 a.group.parent.add(group)
 const count=guard?4:5
 for(let i=0;i<count;i++){
  const sword=new T.Group(),body=model.clone()
  body.traverse(o=>{
   if(!o.isMesh)return
   o.material=o.material.clone()
   o.material.customProgramCacheKey=()=>guard?'pal-guard-gold':'pal-sword-ice'
   o.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     float v=dot(outgoingLight,vec3(.24,.58,.18));
     outgoingLight=mix(${guard?'vec3(.20,.055,.012),vec3(1.,.63,.14)':'vec3(.008,.042,.21),vec3(.11,.79,1.)'},smoothstep(.015,.62,v));
     outgoingLight=mix(outgoingLight,vec3(1.,.99,.89),smoothstep(.59,.98,v));
     #include <opaque_fragment>`)
   }
   mats.push(o.material)
  })
  sword.add(body);group.add(sword);swords.push(sword)
 }
 // Tapered wakes stop at each sword tip. Keep the floor free for AP markers.
 const segments=14,vertices=count*(segments+1)*2
 const trail=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(vertices*3),3)
 const colors=[],indices=[]
 for(let i=0;i<vertices;i+=2){
  const j=i/2%(segments+1),f=1-j/segments
  colors.push(1,1,1,f*f*.95,1,1,1,0)
  if(j)indices.push(i-2,i-1,i,i,i-1,i+1)
 }
 trail.setAttribute('position',positions);trail.setAttribute('color',new T.Float32BufferAttribute(colors,4));trail.setIndex(indices)
 const wake=new T.Mesh(trail,new T.MeshBasicMaterial({color:guard?0xffb341:0x55cdff,
  vertexColors:true,depthWrite:false,transparent:true,side:T.DoubleSide}))
 wake.frustumCulled=false;group.add(wake)
 const axis=new V(0,-1,0),flight=new V()
 let age=0,retreat=0
 return {group,unit:a.unit,age:0,
  update(dt,t,wanted){
   age+=dt
   const cast=a.clip?.name
   const busy=guard?cast==='T03':['T05','T04','T02'].includes(cast)
   if(!wanted)retreat+=dt
   else retreat=0
   const p=a.bladePulse?.[key]
   const burst=p?Math.max(0,1-p.elapsed/.42):0
   const fade=1-T.MathUtils.smoothstep(retreat,0,.46)
   if(busy&&wanted&&!p)age=0
   const gain=fade*T.MathUtils.smoothstep(age,0,.32)
   group.visible=gain>0
   group.position.copy(a.group.position)
   const radius=(guard?.68:1.03)*fade
   wake.material.opacity=gain*(.76+burst*.24)
   for(const m of mats)m.opacity=Math.min(1,gain*(.88+.08*Math.sin(t*2.5)+burst*.16))
   swords.forEach((o,i)=>{
    const angle=(i/count)*2*Math.PI+(guard?Math.PI/4:t*.88)
    const y=(guard?.77:1.12)+.10*Math.sin(t*2.7+i*1.4)
    o.position.set(Math.sin(angle)*radius,y,Math.cos(angle)*radius)
    o.position.lerp(new V(0,a.height*.67,-.23),1-fade)
    o.rotation.set(.12,angle+Math.PI/2,.13*Math.sin(angle))
    const size=(guard?.91:1.12)*gain*(1+.18*burst)
    o.scale.set(size*1.35,size,size*1.35)
    for(let j=0;j<=segments;j++){
     const f=j/segments,theta=angle-f*(guard?.42:.89),k=(i*(segments+1)+j)*2
     const x=radius*Math.sin(theta),z=radius*Math.cos(theta)
     const h=y-size*.45+.12*f*f
     positions.setXYZ(k,x,h,z)
     positions.setXYZ(k+1,x,h+(1-f)*(.15+burst*.34),z)
    }
    if(i===0&&!guard&&p?.target){
     const f=Math.min(1,p.elapsed/.72)
     flight.copy(p.target.group.position).sub(group.position)
     flight.y+=p.target.height*.55
     const mix=Math.sin(f*Math.PI)
     o.position.lerp(flight,mix)
     o.position.y+=.48*Math.sin(f*2*Math.PI)**2
     o.quaternion.slerp(new T.Quaternion().setFromUnitVectors(axis,flight.normalize()),Math.min(1,mix*3))
    }
   })
   positions.needsUpdate=true
   if(p){
    p.elapsed+=dt
    if(p.elapsed>=(guard?.42:.72))delete a.bladePulse[key]
   }
   return retreat<.46
  },
  dispose(){
   group.removeFromParent();trail.dispose();wake.material.dispose()
   for(const m of mats)m.dispose()
  }
 }
}
export function swordResponse(actors,events){
 for(const e of events){
  if(e.reborn||e.guard){
   const a=actors[e.id]
   if(a)(a.boonPulses??=[]).push({id:e.reborn?'rebirth':e.guard,age:0})
  }
  const key=e.block?'block':e.counterFrom!=null?'sword':null
  if(!key)continue
  const a=actors[e.counterFrom??e.id]
  if(!a)continue
  ;(a.bladePulse??={})[key]={elapsed:0,target:key==='sword'?actors[e.id]:null}
  a.group.parent?.userData.palChime?.(e.block?5520:5521)
 }
}
export function aura(a,dt,time,active=true){
 const on=active&&a.group.visible&&a.unit.hp
 if(a.boonPulses?.length)a.boonPulses=a.boonPulses.filter(p=>{
  p.age+=dt
  if(!on||p.age>.72){
   if(p.mesh){p.mesh.removeFromParent();p.mesh.geometry.dispose();p.mesh.material.dispose()}
   return false
  }
  if(!p.mesh){p.mesh=sigils(a,[p.id]);a.group.parent.add(p.mesh)}
  p.mesh.animate(time,p.age/.72)
  return true
 })
 const blades=a.group.parent?.userData.palBlades
 for(const key of ['block','sword']){
  const wanted=on&&a.unit.status?.[key]
  let ring=a.blades?.[key]
  if(ring&&(!on||ring.unit!==a.unit)){
   ring.dispose();delete a.blades[key];ring=null
  }
  if(!on){a.bladePulse=null;continue}
  if(wanted&&!ring&&blades?.[key])ring=(a.blades??={})[key]=bladeRing(a,key,blades[key])
  if(ring&&!ring.update(dt,time,wanted)){ring.dispose();delete a.blades[key]}
 }
 const ids=active&&a.group.visible&&a.unit.hp?(a.transit??states(a.unit)).map(s=>s.id):[]
 const toxin=(a.transit??states(a.unit)).find(s=>s.id==='poison')?.chain?.venom
 if(on&&toxin)ids.push(palIds[toxin])
 if(on)for(const key of Object.keys(blessings))if(a.unit.status?.[key])ids.push(key)
 if(a.aura&&(a.aura.unit!==a.unit||a.aura.rig!==a.rig||a.aura.key!==ids.join())){
  a.aura.dispose();a.aura=null
 }
 if(ids.length)(a.aura??=build(a,ids)).update(dt,time)
}
