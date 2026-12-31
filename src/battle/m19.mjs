import * as T from 'three'
import {createHeightField} from '@astra/engine/terrain'
import {createMeshQuery} from '@astra/engine/mesh-query'

// Preserve the PAL scene's Y-up frame. All coordinates, including camera
// targets, use the same origin as the mesh and the actor spawn records.
const gate={origin:[12410,-1832.73621,-14435],angle:Math.atan2(.6,-.8)}
const peak={origin:[835,312,1070],angle:0}
export function blocking(id){
 const {origin,angle}=id===1?gate:peak
 const unit=.025
 const position=(x,y,z)=>new T.Vector3(x-origin[0],y-origin[1],z-origin[2])
  .multiplyScalar(unit).applyAxisAngle(new T.Vector3(0,1,0),angle).add(new T.Vector3(0,.56,0))
 return {angle,position,unit,origin}
}

export function sceneShot(cue,elapsed,aspect,center){
 const s=cue.camera,a=cue.fromCamera||s
 const {position,angle,unit}=blocking(+s.id[0])
 const f=s.duration>0?Math.min(1,elapsed/s.duration):1
 // The close pan starts while Xuanxiao is walking. Keep the camera
 // outside his body even when the player advances before he stops.
 const pan=s.id==='2/MC001/051'
 const target=position(...a.target).lerp(position(...s.target),f)
 if(pan){
  target.copy(position(...s.target))
  target.y+=.55-.91*(1-f)
 }
 const signed=v=>T.MathUtils.euclideanModulo(v+180,360)-180
 const degrees=k=>T.MathUtils.degToRad(signed(a[k])+signed(s[k]-a[k])*(pan?1:f))
 center.copy(target)
 // PAL stores the look direction, orbitCamera expects the vector to the eye.
 return [angle+Math.PI+degrees('yaw'),degrees('pitch'),
  T.MathUtils.lerp(a.distance,s.distance,pan?1:f)*unit*Math.max(1,1.1/aspect)]
}

export async function storyWorld(scene,id,asset,noise){
 const name='M19World'+id
 const info=Object.values(await (await fetch(asset(name+'.json'))).json())
 const loader=new T.TextureLoader(),images=new Map()
 const root=new T.Group(),support=[],portalDepth={value:0}
 const map=blocking(id)
 root.position.copy(map.position(0,0,0))
 root.rotation.y=map.angle
 root.scale.setScalar(map.unit)
 function array(encoded,type=Float32Array){
  const b=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),x=>x.charCodeAt(0))
  return new type(b.buffer)
 }
 await Promise.all([...new Set(info.flatMap(g=>[g.tex,g.lm]).filter(Boolean))].map(async key=>{
  const tex=await loader.loadAsync(asset(key))
  tex.flipY=false;tex.wrapS=tex.wrapT=T.RepeatWrapping
  if(/LightingMap/i.test(key))tex.channel=1
  else{tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8}
  images.set(key,tex)
 }))
 for(const g of info){
  const geo=new T.BufferGeometry()
  for(const [attr,src,n] of [['position','p',3],['uv','uv',2],['uv1','uv1',2],['color','rgb',3]])
   geo.setAttribute(attr,new T.BufferAttribute(array(g[src]),n))
  geo.setIndex(new T.BufferAttribute(array(g.idx,Uint32Array),1))
  geo.computeVertexNormals()
  geo.computeBoundingBox()
  const {min,max}=geo.boundingBox
  const [ox,oy,oz]=map.origin
  if(max.y>=oy-40&&min.y<=oy+96&&max.x>=ox-620&&min.x<=ox+620&&max.z>=oz-620&&min.z<=oz+620)
   support.push(createMeshQuery(geo.attributes.position.array,geo.index.array))
  const tex=images.get(g.tex),light=images.get(g.lm)
  const ice=/-(bing|cj\d+(_\d+)?|zwdm_01(_1)?)\./i.test(g.tex)
  const vapor=/-yun\d*\./i.test(g.tex)
  const mat=new T.MeshStandardMaterial({
   map:tex,side:T.DoubleSide,vertexColors:true,metalness:0,roughness:ice?.32:.86,
   alphaTest:vapor?.015:.19,transparent:vapor,depthWrite:!vapor,
   color:id===1?0xc7d9f5:0xe5f2fb,aoMap:light||null,aoMapIntensity:.69,emissiveMap:tex,
   emissive:ice?0x829bb6:0x565962,bumpMap:tex,bumpScale:ice?.012:.035
  })
  // Add frost at a smaller scale than the old low-resolution diffuse map.
  // In tactical orbit, cut only the foreground portion of the gate lintel.
  // Its far side, supports behind the actors and cast shadow stay in the scene.
  const gateArch=id===1&&/-rukou(gao|men)\./i.test(g.tex)
  mat.customProgramCacheKey=()=>gateArch?'m19-lintel':'m19-stone'
  mat.onBeforeCompile=shader=>{
   if(gateArch){
    shader.uniforms.portalDepth=portalDepth
    shader.fragmentShader='uniform float portalDepth;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
     '#include <clipping_planes_fragment>\n if (vViewPosition.z < portalDepth) discard;')
   }
   shader.uniforms.frost={value:noise}
   shader.vertexShader='varying vec3 palStone;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npalStone=position;')
   shader.fragmentShader='varying vec3 palStone; uniform sampler2D frost;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec2 st=palStone.xz+palStone.y*vec2(.41,.68);
    float grain=texture2D(frost,st*.0074).r;
    float speck=texture2D(frost,st*.011).b;
    diffuseColor.rgb*=.89+grain*.16+speck*.055;
   `)
  }
  const obj=new T.Mesh(geo,mat)
  obj.receiveShadow=!vapor;obj.castShadow=!vapor
  root.add(obj)
 }
 root.userData.floor=(x,z,y)=>{
  // Sample the platform at the new marks and along the actors' paths.
  let t=Infinity
  for(const mesh of support){
   const hit=mesh.cast([x,325,z],[x,283,z])
   if(hit)t=Math.min(t,hit.t)
  }
  return Number.isFinite(t)?325-t*42:y
 }
 // Project the playable courtyard onto the same BSP that the camera sees.
 // Keep the edge of the dais, tall ice and the drop outside the walk mask.
 const [ox,oy,oz]=map.origin,c=Math.cos(map.angle),s=Math.sin(map.angle)
 const field=createHeightField({columns:91,rows:67,spacing:.25,origin:[-11.25,-8.25],height(x,z){
  const u=ox+(c*x-s*z)/map.unit,v=oz+(s*x+c*z)/map.unit
  let t=Infinity
  for(const mesh of support){
   const hit=mesh.cast([u,oy+96,v],[u,oy-40,v])
   if(hit)t=Math.min(t,hit.t)
  }
  return isFinite(t)?.56+(96-136*t)*map.unit:-1
 }})
 const walkable=(x,z)=>{
  const y=field.heightAt(x,z)
  return y>.21&&y<.83&&(id===1?Math.hypot(x,z)<10:Math.hypot(x,z)<8.9)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(field.positions.slice(),3));geo.setIndex(new T.BufferAttribute(field.indices,1))
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i),p.getZ(i),p.getY(i))
 const ground=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));ground.visible=false
 scene.add(ground)
 root.userData.site={id,ground,walkable,heightAt:field.heightAt,portalDepth}
 root.name=name;root.visible=false;scene.add(root)
 return root
}

// M19's cloud sea and the warm/cool columns around Xuanxiao and Jiutian.
// The cues decide visibility. The material is a new interpretation of the light.
export function atmosphere(scene,noise,time){
 const sky=new T.Mesh(new T.SphereGeometry(1,36,18),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{cloud:{value:noise},t:time},
  vertexShader:`varying vec3 dir;
   void main(){
    dir=position;
    vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=p.xyww;
   }`,
  fragmentShader:`uniform sampler2D cloud;uniform float t;varying vec3 dir;
   void main(){
    vec3 d=normalize(dir);
    vec2 uv=d.xz/(.33+abs(d.y));
    float a=texture2D(cloud,uv*.29+vec2(t*.002,0.)).r;
    float b=texture2D(cloud,uv*.7+vec2(0.,t*.003)).r;
    float mist=smoothstep(.78,1.34,a+.84*b);
    vec3 c=mix(vec3(.76,.87,.99),vec3(.17,.42,.76),smoothstep(-.12,.68,d.y));
    c=mix(c,vec3(.99,1.,1.),mist*(.2+.7*(1.-smoothstep(-.7,.1,d.y))));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 }))
 sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky)
 const make=(gold,w,h)=>{
  const sprite=new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{gold:{value:gold},t:time},
   vertexShader:`varying vec2 st;
    void main(){
     st=uv*2.-1.;
     vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
     p.xy+=position.xy;
     p.z-=.55;
     gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`uniform bool gold;uniform float t;varying vec2 st;
    void main(){
     float fall=max(0.,1.-st.y*st.y);
     float c=abs(st.x+.05*sin(t*2.+st.y*7.));
     float aura=exp(-c*c*3.7)*fall*fall;
     float flame=.59+.25*sin(st.y*9.-t*3.+st.x*6.)+.13*sin(st.x*31.+t);
     float ray=exp(-c*c*13.)*(.82+.18*cos(st.x*62.+t*1.4));
     gl_FragColor=gold?vec4(1.,.81,.43,fall*(aura*.47+ray*.66)):vec4(1.,.275,.083,aura*flame*.76);
    }`
  }))
  sprite.frustumCulled=false;scene.add(sprite)
  return sprite
 }
 const aura=make(false,3.55,3.85),column=make(true,5.2,10)
 return game=>{
  sky.visible=!!(game.storyMap||game.site)
  const show=(mesh,key,on,y)=>{
   const actor=game.storyCast?.find(a=>a.stageKey===key)??game.sceneActors?.get(key)
   mesh.visible=!!(on&&actor?.group.visible)
   if(mesh.visible){mesh.position.copy(actor.group.position);mesh.position.y+=y}
  }
  const fx=game.storyEffects||game.sceneEffects||[]
  show(aura,'B21',fx.includes('Jeffect004')||fx.includes('Jeffect005'),1.18)
  show(column,'237',fx.includes('Jeffect010'),1.48)
 }
}
