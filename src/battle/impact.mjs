import * as T from 'three'
import {mergeGeometries} from './three/examples/jsm/utils/BufferGeometryUtils.js'
import {createFX} from '@astra/engine/fx'
import {surfaceFilmGLSL} from '@astra/engine/surface-fx'
import {motes} from './aura.mjs'

// PAL4's B20/B21 pairs use the same strip, sword and bingkuai rigs. The
// original camera frames an entire party. Fit the target rig to the spell's
// tactical footprint without changing the source animation or any events.
export function impactStyle(name,school,radius){
 const match=/^H_B2[01]_X0([123])(?:\.1|_1)$/.exec(name)
 if(!match||![0,1].includes(school))return null
 const kind=['','shards','volley','blade'][+match[1]]
 return {kind,fire:school===1,span:radius||1.16,scale:kind==='shards'?(school===0?.71:.51):kind==='volley'?.82:.71}
}

// The cut across the target's feet was the intersection between an upright
// PAL strip and the floor. Preserve the transparent centre of a horizontal
// seal, and the wrap seam of a cylinder. Feather only open edges.
function lightSheet(mesh,uniforms,contactOnly=false){
 const mat=mesh.material,cylinder=mesh.geometry.type==='CylinderGeometry'
 if(contactOnly)mat.defines={...mat.defines,PAL4_CONTACT_ONLY:1}
 else mat.forceSinglePass=true
 mat.depthWrite=false
 if(!contactOnly)mesh.renderOrder=2
 mat.customProgramCacheKey=()=>contactOnly?'pal4-contact':'pal4-impact-'+(cylinder?'tube':'plane')
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader='varying vec3 palWorld;varying vec2 palUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\npalWorld=(modelMatrix*vec4(position,1.)).xyz;palUV=uv;')
  shader.fragmentShader='varying vec3 palWorld; varying vec2 palUV; uniform vec3 palCentre; uniform float palRadius; uniform float palTime; uniform float palGain;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 border=min(palUV,1.-palUV);
   float edge=${cylinder?'smoothstep(0.,.22,border.y)':'smoothstep(0.,.16,min(border.x,border.y))'};
   vec3 p=palWorld-palCentre;
   vec3 normal=normalize(cross(dFdx(palWorld),dFdy(palWorld)));
   float vertical=1.-smoothstep(.13,.95,abs(normal.y));
   float contact=mix(1.,smoothstep(.045,.54,p.y),vertical);
   #ifdef PAL4_CONTACT_ONLY
   diffuseColor.a*=contact;
   #else
   float radial=length(p.xz)/palRadius;
   float reach=1.-smoothstep(.62,1.48,radial);
   float wisps=.84+.10*sin(p.y*9.+p.x*13.+palTime*5.)+.06*sin(p.z*16.-p.y*7.+palTime*7.);
   float top=1.-smoothstep(1.7,3.9,p.y);
   diffuseColor.a*=palGain*edge*contact*reach*top*wisps;
   #endif
   #include <opaque_fragment>`)
 }
}

// Keep the original textured planes of each icicle. A facet has separate
// DFF vertices, so derive its normal from the deformed position. Internal
// fractures stay in model space during the plunge. Only the glint travels.
function combineCrystal(group){
 const [first,...parts]=group.children
 if(!first||parts.length!==16||!group.children.every(o=>o.isMesh&&o.material.map===first.material.map&&o.geometry.index))return
 // Each PAL bingkuai has 17 white submeshes with a single texture and
 // identical colour keys. Preserve the animated parent and first material.
 const geometry=mergeGeometries(group.children.map(o=>o.geometry))
 if(!geometry)return
 for(const mesh of parts){
  mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose()
 }
 first.geometry.dispose();first.geometry=geometry
}
function crystal(mesh,uniforms,fire){
 const m=mesh.material
 mesh.renderOrder=3
 m.depthWrite=false
 if(fire)m.defines={...m.defines,PAL4_MOLTEN:1}
 m.side=fire?T.FrontSide:T.DoubleSide; m.forceSinglePass=true
 m.customProgramCacheKey=()=>fire?'pal4-ember-crystal':'pal4-frost-crystal'
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader='varying vec3 crystalLocal,crystalWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   crystalLocal=position*.025;
   // Only the oversized finishing crystal uses a 3x transverse scale.
   float finalSpike=smoothstep(.024,.034,length(modelMatrix[0].xyz));
   transformed.xz*=mix(.84,.53,finalSpike);
   crystalWorld=(modelMatrix*vec4(transformed,1.)).xyz;`)
  shader.fragmentShader=`varying vec3 crystalLocal,crystalWorld;
   uniform float palTime;uniform vec3 palCentre;
   ${surfaceFilmGLSL}
   `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 p=crystalLocal;
    vec3 n=normalize(cross(dFdx(crystalWorld),dFdy(crystalWorld)));
    vec3 eye=normalize(cameraPosition-crystalWorld);
    float rim=pow(max(0.,1.-abs(dot(n,eye))),2.4);
    float light=dot(n,normalize(vec3(.48,.53,.7)))*.5+.5;
    float shine=pow(max(0.,dot(reflect(-eye,n),normalize(vec3(-.6,.47,.63)))),14.);
    vec2 facet=astraIcePlates(vec2(p.x+p.z*.63,p.y*.53+p.x*.35)*3.2);
    float seam=exp(-29.*facet.x);
    vec2 splinter=astraIcePlates(vec2(p.x-p.z*.82,p.y*.18+p.z*.31)*8.7);
    float veins=exp(-21.*splinter.x)*smoothstep(.46,.88,facet.y);
    float edge=pow(max(0.,1.-abs(dot(n,eye))),.68);
    float streak=.5+.5*sin(21.*p.x+12.*p.z+1.9*p.y+sin(p.y*7.+palTime*3.));
    float source=dot(diffuseColor.rgb,vec3(.31,.53,.16));
    float core=smoothstep(.17,.94,.32*source+.50*light+.26*facet.y+.16*streak);
    float tip=smoothstep(.72,1.,abs(p.y-3.15)/3.14);
    vec3 base=${fire?'vec3(.147,.001,.0003)':'vec3(.002,.020,.088)'};
    vec3 middle=${fire?'vec3(.96,.043,.002)':'vec3(.018,.55,.89)'};
    vec3 bright=${fire?'vec3(1.,.58,.095)':'vec3(.70,.98,1.)'};
    vec3 body=mix(base,middle,core*core);
    float glint=.06*streak+.26*tip+edge*.17+rim*.65+shine*.85+seam*(.28+.45*core)+veins*.30;
    outgoingLight=mix(body,bright,clamp(glint,0.,1.))+.12*diffuseColor.rgb;
    float h=crystalWorld.y-palCentre.y;
    #ifdef PAL4_MOLTEN
     float drift=p.y*4.-palTime*6.;
     float roll=sin(11.*p.x+sin(drift*.63+p.z*4.2)+.57*sin(drift));
     float lava=smoothstep(.26,1.13,.55*roll+.42*streak+.26*sin(p.z*16.+drift));
     outgoingLight=mix(body,vec3(1.,.14,.006),.25*lava+.21*edge);
     outgoingLight+=vec3(1.,.63,.10)*(.88*seam+.27*veins+.26*rim+.23*tip);
    #endif
    float fade=smoothstep(-.02,.19,h)*(1.-smoothstep(2.55,4.9,h));
    #ifdef PAL4_MOLTEN
     fade*=.46+.34*lava+.31*seam+.17*rim;
    #endif
    diffuseColor.a=mix(diffuseColor.a,sqrt(diffuseColor.a),.8)*fade*clamp(.42+.27*core+.54*glint,0.,.93);
    #include <opaque_fragment>`)
 }
}

function fragments(fx,centre,style,hits,blades){
 const fire=style.fire
 const pool=createFX({capacity:192,seed:fire?419:317})
 const flecks=motes(pool)
 flecks.material.blending=T.AdditiveBlending
 flecks.geometry.addEventListener('dispose',()=>pool.dispose())
 fx.anchor.add(flecks)
 const start=hits[0]
 const lanes=hits.flatMap((t,i)=>[
  {at:t-start,seed:94+i,style:4,emitter:{burst:32,life:.74,gravity:fire?-4:-10,
   spread:style.span>2?3.6:2.7,speed:[0,0,fire?2.05:2.64],size:[fire?.192:.246,.047],
   start:fire?[1,.94,.54,1]:[.91,1,1,1],end:fire?[1,.19,.015,0]:[.21,.72,1,0]}},
  {at:t-start+.034,seed:123+i,style:0,emitter:{burst:21,life:1.12,gravity:fire?-.4:-1.35,
   spread:1.6,speed:[0,0,fire?1.5:1.12],size:[.096,.019],
   start:fire?[1,.64,.13,1]:[.45,.86,1,1],end:fire?[1,.11,.02,0]:[.52,.82,1,0]}}
 ])
 let age=-1
 flecks.visible=false
 return t=>{
  if(t<start)return
  if(age<0){
   if(blades){
    for(const [i,{world:p,delay}] of blades.entries()){
     const tracks=lanes.slice(0,2).map(l=>({...l,at:l.at+delay,seed:l.seed+17*i,
      emitter:{...l.emitter,burst:blades.length>9?(i<9?(l.style?7:3):(l.style?3:1)):(l.style?13:8),
       spread:l.style?1.85:.93}}))
     pool.play(tracks,[p.x,p.z,p.y+.16])
    }
   }else pool.play(lanes,[centre.x,centre.z,centre.y+.32])
   age=0
  }
  const next=t-start
  while(next-age>.24){pool.update(.24);age+=.24}
  pool.update(Math.max(0,next-age));age=next
  flecks.visible=pool.count>0
  flecks.sync()
 }
}

// Extra WT19 blades use the centre sword's sampled fall. Batch the steel and
// its narrow wake separately, without replaying X02's lights or sound events.
function skySwordShower(root,source,extra){
 const steel=source.getObjectByName('mx2'),mesh=steel.children[0]
 const batch=(geometry,material)=>{
  const group=new T.InstancedMesh(geometry,material,extra.length)
  group.count=0
  group.frustumCulled=false
  group.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.setColorAt(0,new T.Color())
  group.instanceColor.setUsage(T.DynamicDrawUsage)
  geometry.addEventListener('dispose',()=>group.dispose())
  root.add(group)
  return group
 }
 const metal=mesh.material.clone()
 metal.depthWrite=false
 metal.forceSinglePass=true
 // Keep the WT19 pattern readable against the already bright frost. In this
 // batch instanceColor is a per-blade fade, not a multiplier for the texture.
 metal.customProgramCacheKey=()=> 'pal4-wt19-ice'
 metal.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
   diffuseColor.a*=vColor.r;
   diffuseColor.rgb=vec3(.015,.085,.16)+diffuseColor.rgb*vec3(.57,.98,1.36);
  `)
 }
 const swords=batch(mesh.geometry,metal)
 const trail=new T.ConeGeometry(1,1,6,1,true)
 // A tapered cyan streak bright only near the hilt.
 const pos=trail.attributes.position,colors=[]
 for(let i=0;i<pos.count;i++)colors.push(...(pos.getY(i)>0?[0,0,0]:[.21,.68,1]))
 trail.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const tails=batch(trail,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
  depthWrite:false,blending:T.AdditiveBlending}))
 const m=new T.Matrix4(),color=new T.Color(),pose=new T.Object3D(),ids=[]
 const body=steel.userData.sample(0)
 function update(t){
  let count=0
  for(const [i,{offset,delay}] of extra.entries()){
   const age=t-delay
   if(age<0||age>=.66)continue
   const fall=source.userData.sample(age)
   if(!fall.visible)continue
   const fade=1-T.MathUtils.smoothstep(age,.26,.66)
   const h=offset.y+fall.pos[1]+body.pos[1]*fall.scale[1]
   pose.position.set(offset.x,h,offset.z)
   pose.rotation.set(...body.rot,'ZYX')
   pose.rotation.y+=Math.sin(i*2.4)*.8
   pose.scale.fromArray(body.scale).multiplyScalar((.88+.09*Math.sin(i*3.7))*fall.scale[1])
   pose.updateMatrix()
   swords.setMatrixAt(count,pose.matrix)
   swords.setColorAt(count,color.setScalar(.94*fade))
   const length=150+48*Math.cos(i*2.4)
   m.makeScale(2.6,length,2.6).setPosition(offset.x,h+length/2+40,offset.z)
   tails.setMatrixAt(count,m)
   tails.setColorAt(count,color.setScalar(.85*(1-T.MathUtils.smoothstep(age,.18,.38))))
   ids[count++]=i
  }
  for(const group of [swords,tails]){
   group.count=count
   group.instanceMatrix.needsUpdate=true
   group.instanceColor.needsUpdate=true
  }
 }
 function positions(){
  swords.updateWorldMatrix(true,false)
  return Array.from({length:swords.count},(_,i)=>{
   swords.getMatrixAt(i,m)
   const {x,y,z}=new T.Vector3().setFromMatrixPosition(m).applyMatrix4(swords.matrixWorld)
   return {name:'wt19-'+ids[i],x,y,z}
  })
 }
 return {update,positions}
}

export function finishImpact(fx,layer,stage,s,goal){
 if(!layer.target&&s.shape==='pierce'){
  // The arrow's moving flare keeps a faint opaque border in the PAL texture.
  fx.anchor.traverse(o=>{
   if(!o.isSprite||!o.material.map)return
   o.material.customProgramCacheKey=()=> 'pal4-sun-arrow-flare'
   o.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
     'diffuseColor.a*=1.-smoothstep(.26,.49,length(vMapUv-.5));\n#include <opaque_fragment>')
   }
  })
 }
 if(!layer.target)return fx
 if(s.shape==='pierce'){
  // TY06_3 repeats a party-sized flash at the same origin four times.
  // Keep the authored waves, confine each copy to the struck actor.
  const light={palCentre:{value:goal},palRadius:{value:.95},palTime:{value:0},palGain:{value:.24}}
  for(const group of fx.anchor.children)if(group.children.length)group.scale.multiplyScalar(.28)
  fx.anchor.traverse(o=>{
   if(o.isMesh&&o.material.isMeshBasicMaterial&&['PlaneGeometry','CylinderGeometry'].includes(o.geometry.type)){
    lightSheet(o,light)
   }
  })
  const tick=fx.tick
  fx.tick=t=>{light.palTime.value=t-layer.start;tick(t)}
  return fx
 }
 const style=impactStyle(layer.e.name,s.school,s.radius)
 if(!style){
  // Other hostile EFTs retain their own light curves, colour and scale.
  // Only vertical straight strips need the fade where they cross the floor.
  if(stage.stunt?.boss)fx.anchor.traverse(o=>{
   if(o.geometry?.type==='PlaneGeometry'&&o.geometry.parameters.widthSegments===1&&
      o.geometry.parameters.heightSegments===1&&o.material.blending===T.AdditiveBlending)
    lightSheet(o,{palCentre:{value:goal}},true)
  })
  return fx
 }
 const uniforms={palCentre:{value:goal},palTime:{value:0},palRadius:{value:style.span},
  palGain:{value:style.kind==='shards'?.14:style.kind==='volley'?.42:.47}}
 // The empty trail group for missiles is separate from the EFT root.
 const centre=new T.Vector3(...stage.center)
 const root=fx.anchor.children.find(g=>g.children.length&&g.position.distanceToSquared(centre)<1e-6)
 if(!root)return fx
 root.scale.multiplyScalar(style.scale*(stage.rain?.78:s.shape==='sweep'?.8:1))
 // PAL's position tracks write x/z every frame. Replace only the horizontal
 // axes after sampling. The fall height, rotation, trails and cue times survive.
 const offsets=[]
 if(stage.rain){
  const labels=['rq','rq2','rq2.1','rq2.2','rq2.3','rq3','rq3.1','rq3.2','rq3.3']
  const offset=p=>new T.Vector3(...p.local).sub(centre).divide(root.scale)
  fx.blades=labels.map((name,i)=>{
   const node=root.children.find(o=>o.name===name)
   if(!node)throw Error(layer.e.name+' 缺少落剑节点 '+name)
   offsets.push(offset(stage.rain[i]))
   return node
  })
  if(stage.rain.length>labels.length)fx.shower=skySwordShower(root,fx.blades[0],
   stage.rain.slice(labels.length).map(p=>({offset:offset(p),delay:p.delay})))
 }
 if(style.kind==='shards')root.traverse(o=>{
  if(o.name==='mx.1')combineCrystal(o)
 })
 root.traverse(o=>{
  if(!o.isMesh)return
  if(o.geometry.type==='PlaneGeometry'||o.geometry.type==='CylinderGeometry'){
   lightSheet(o,uniforms)
  }else if(style.kind==='shards'&&o.material.isMeshBasicMaterial&&o.geometry.index){
   crystal(o,uniforms,style.fire)
  }
 })
 const spray=fragments(fx,goal,style,stage.hits,stage.rain)
 const tick=fx.tick
 fx.tick=t=>{
  tick(t)
  if(!fx.anchor.visible)return
  if(fx.blades)fx.blades.forEach((node,i)=>{
   if(!node.visible)return
   const p=offsets[i]
   node.position.set(p.x,node.position.y+p.y,p.z)
  })
  uniforms.palTime.value=t-layer.start
  fx.shower?.update(uniforms.palTime.value)
  spray(t)
 }
 return fx
}
