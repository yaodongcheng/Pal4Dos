import * as T from 'three'
import {point,W,H,dist,S,colors,hazardous} from './battle.mjs'

// A footprint samples exactly the cells used by encounter detection and ability plans.
export function fieldProps(game,scene){
 // The cave's height query returns NaN off the navigable section.
 const floor=(x,z)=>{
  const h=game.floor(x,z)
  return Number.isFinite(h)?h:0
 }
 const vertices=[],tri=[]
 for(let i=0;i<W*H;i++){
  const {x,z}=point(i)
  for(const [dx,dz] of [[-.25,-.25],[.25,-.25],[.25,.25],[-.25,.25]]){
   vertices.push(x+dx,Math.max(.025,floor(x+dx,z+dz))+.091,z+dz)
  }
  const j=i*4;tri.push(j,j+2,j+1,j,j+3,j+2)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setIndex(tri)
 const pixels=new Uint8Array(W*H*4),mask=new T.DataTexture(pixels,W,H)
 mask.minFilter=mask.magFilter=T.LinearFilter
 const layer=new T.Mesh(geo,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{rain:{value:new T.Vector3()},incoming:{value:false},mask:{value:mask},size:{value:new T.Vector2(W,H)}},
  vertexShader:`uniform vec2 size;varying vec2 coord;
   void main(){coord=position.xz*2./size+.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D mask;uniform vec2 size;uniform bool incoming;uniform vec3 rain;varying vec2 coord;
   void main(){
    vec4 c=texture2D(mask,coord);
    if(incoming){
     // Keep elemental colour inside. An icy footprint still has a hostile rim.
     vec2 d=.36/size;
     vec4 avg=(texture2D(mask,coord+d)+texture2D(mask,coord-d)
               +texture2D(mask,coord+vec2(d.x,-d.y))+texture2D(mask,coord+vec2(-d.x,d.y)))*.25;
     float dist=abs(avg.a-.5)/max(.001,fwidth(avg.a));
     if(rain.z>0.){
      vec2 pos=(coord-.5)*size*.5;
      float edgeDist=length(pos-rain.xy)-rain.z;
      // The footprint clips a single disk where terrain blocks the spell.
      edgeDist=max(edgeDist,(.16-avg.a)*.5);
      dist=abs(edgeDist)/max(.001,fwidth(edgeDist));
     }
     float line=1.-smoothstep(.36,1.35,dist);
     float rim=1.-smoothstep(1.,2.45,dist);
     float fill=.105*smoothstep(.4,.7,avg.a);
     vec3 edge=mix(vec3(.09,.009,.005),vec3(1.,.27,.045),line);
     gl_FragColor=vec4(mix(avg.rgb/max(.001,avg.a),edge,rim),max(fill,.64*rim+.31*line));
    }else{
     if(c.a<.28)discard;
     float line=1.-smoothstep(.025,.07+fwidth(c.a)*1.25,abs(c.a-.5));
     gl_FragColor=vec4(c.rgb/c.a,.075*smoothstep(.4,.64,c.a)+line*.68);
    }
    #include <colorspace_fragment>
   }`
 }))
 layer.renderOrder=2;scene.add(layer)
 const warning=[]
 const palette=colors.map(hex=>new T.Color(hex)),danger=new T.Color('#ff6346'),safe=new T.Color('#68ffe1')
 function show(region,hostile=false,changes=[],incoming=false,centre=null,radius=0){
  layer.material.uniforms.rain.value.set(centre?.x??0,centre?.z??0,centre?radius:0)
  layer.material.uniforms.incoming.value=incoming
  layer.visible=!!(region?.size||region?.length)
  if(!layer.visible)return
  pixels.fill(0)
  const result=new Map(changes.map(c=>[c.i,c.to]))
  for(const i of region){
   const tint=result.has(i)?palette[result.get(i)]:hostile||hazardous(game.surface.kind[i])?danger:safe
   pixels.set([tint.r*255,tint.g*255,tint.b*255,255],i*4)
  }
  mask.needsUpdate=true
 }
 const cask=new T.Group(),wood=new T.MeshStandardMaterial({color:0x985432,roughness:.86}),metal=new T.MeshStandardMaterial({color:0x625039,metalness:.47,roughness:.52})
 {
  wood.color.set(0x304451);metal.color.set(0xc69b55)
  function panel(mat,x,y,z,w,h,d){
   const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat)
   m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;cask.add(m)
  }
  panel(wood,0,.31,0,.91,.55,.51)
  panel(wood,0,.64,0,.95,.12,.55)
  for(const y of [.07,.57,.68])panel(metal,0,y,0,.98,.035,.58)
  for(const x of [-.35,.35])panel(metal,x,.37,0,.065,.7,.59)
  panel(metal,0,.49,.29,.135,.21,.04)
  const jade=new T.MeshBasicMaterial({color:0x8fffff})
  panel(jade,0,.72,0,.15,.027,.15)
  cask.rotation.y=-.34
  cask.visible=false
  scene.add(cask)
 }
 const light=(color,range)=>{const l=new T.PointLight(color,0,range,1.8);scene.add(l);return l}
 const fireLights=[light(0xff7725,4.4),light(0xff9a24,4.4),light(0xff6721,4.4)]
 const cast=light(0xffbe5c,4.8)
 const N=800,flames=new T.BufferGeometry(),ps=new T.BufferAttribute(new Float32Array(N*3),3),seeds=new T.BufferAttribute(new Float32Array(N),1)
 flames.setAttribute('position',ps);flames.setAttribute('seed',seeds)
 const sparks=new T.Points(flames,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},pixels:{value:1}},
  vertexShader:`attribute float seed;uniform float time,pixels;varying float age,flame,phase;
  void main(){
   flame=gl_VertexID%3==1?1.:0.;
   phase=seed*71.+time*6.;
   age=fract(seed*73.+time*(.91+.42*seed));
   vec3 p=position+vec3(sin(seed*72.+time*5.+age*4.)*.13+age*age*.19,.11+age*(.55+seed*.69),cos(seed*28.)*.19);
   p.y=mix(p.y,position.y+.24+.34*age,flame);
   vec4 view=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*view;
   gl_PointSize=clamp(pixels*mix(.031+.096*(1.-age),.64+.45*seed,flame)/-view.z,1.,105.);
  }`,
  fragmentShader:`varying float age,flame,phase;
  void main(){
   vec2 uv=gl_PointCoord-.5;
   if(flame>.5){
    float y=.5-uv.y;
    float x=uv.x+.11*sin(phase+y*4.)*y+.064*sin(y*11.-phase*.7)*y;
    float thin=abs(x)*(3.3+7.1*y);
    float curl=.76+.19*sin(y*8.+phase+x*19.)+.12*sin(28.*x-phase);
    float mask=(1.-smoothstep(.0,curl,thin))*smoothstep(0.,.23,y)*(1.-smoothstep(.29,.94,y));
    vec3 hue=mix(vec3(1.,.15,.011),vec3(1.,.93,.30),mask);
    gl_FragColor=vec4(hue,mask*sin(age*3.14159)*.57);
    return;
   }
   // Small airborne cinders sit above the Astra fire volume.
   float a=1.-smoothstep(.03,.46,length(uv*vec2(2.8,1.)));
   float flicker=.68+.32*sin(age*23.);
   gl_FragColor=vec4(1.,.31+.59*a*(1.-age),.042+.24*a,a*(1.-age)*flicker);
  }`}))
 sparks.renderOrder=3;sparks.frustumCulled=false;scene.add(sparks)
 function heat(){
  let n=0
  const clusters=[]
  for(const i of game.surface.active){
   if(game.surface.kind[i]!==S.fire)continue
   const p=point(i)
   if(clusters.length<3&&clusters.every(q=>dist(q,p)>2))clusters.push(p)
   for(let j=0;j<3&&n<N;j++,n++){
    ps.setXYZ(n,p.x+Math.sin(n*13)*.16,floor(p.x,p.z)+.12,p.z+Math.sin(n*8)*.12)
    seeds.setX(n,(i*37+j*67)%113/113)
   }
  }
  fireLights.forEach((l,i)=>{
   const p=clusters[i];l.visible=!!p
   if(p)l.position.set(p.x,floor(p.x,p.z)+.78,p.z)
  })
  flames.setDrawRange(0,n);ps.needsUpdate=seeds.needsUpdate=true
 }
 function tick(t){
  sparks.material.uniforms.time.value=t;sparks.material.uniforms.pixels.value=innerHeight*devicePixelRatio*1.44
  fireLights.forEach((l,i)=>l.intensity=2.6+.55*Math.sin(21*t+i)+.31*Math.cos(13*t))
  cast.intensity*=.86
 }
 function preview(skill,plan,incoming=false){
  const changes=plan.changes?.filter(c=>c.from!==c.to)??[]
  const footprint=new Set(skill.radius||skill.shape?plan.region:[])
  for(const change of changes)footprint.add(change.i)
  show(footprint,skill.type!=='heal'&&skill.type!=='ground',changes,incoming,skill.shape==='rain'?plan.p:null,skill.radius)
  return changes
 }
 function reset(next=game){
  game=next
  show()
  cast.intensity=0
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,Math.max(.025,floor(p.getX(i),p.getZ(i)))+.091)
  p.needsUpdate=true
  warning.length=0
  if(game.explore)for(let i=0;i<W*H;i++)if(game.base[i]&&game.alarm(point(i)))warning.push(i)
  cask.visible=!!game.cask
  if(game.cask)cask.position.set(game.cask.x,floor(game.cask.x,game.cask.z),game.cask.z)
 }
 reset()
 return {reset,show,preview,warning,cask,heat,tick,glow:on=>wood.emissive.set(on?0x724122:0),
  flash:(p,c,n)=>{cast.position.copy(p);cast.color.set(c);cast.intensity=n}}
}
