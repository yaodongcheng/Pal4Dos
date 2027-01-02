import * as T from 'three'
import {field,river,bridge,ford,floor,rocks,point,S,W,H} from './battle.mjs'
import {surfaceFilmGLSL,surfaceVolumeGLSL} from '@astra/engine/surface-fx'
export function valley(scene){
 let seed=4031
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const rand=(a,b)=>a+(b-a)*rnd(), pick=a=>a[Math.floor(rnd()*a.length)]
 const xyz=(x,z)=>field.heightAt(x,z)??0
 const col=c=>new T.Color(c)
 scene.background=col('#c5d7c9');scene.fog=new T.FogExp2('#b0cbbe',.013)
 const hemi=new T.HemisphereLight(0xd3efff,0x968060,1.32)
 const sun=new T.DirectionalLight(0xffebc4,2.94)
 sun.position.set(-11,18,8);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-17,right:17,bottom:-16,top:16,near:.5,far:58})
 sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00035;sun.shadow.normalBias=.022
 scene.add(hemi,sun)
 // Hand-painted palette over a seeded multiscale ground texture.
 const n=1024,data=new Uint8Array(n*n*4)
 const noise=Float32Array.from({length:256*256},rnd)
 function fb(x,y){
  let f=0
  for(const freq of [4,13,45,130]){
   const u=x*freq,v=y*freq,i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j
   const h=(a,b)=>noise[(a&255)+((b&255)<<8)]
   f+=((h(i,j)*(1-s)+h(i+1,j)*s)*(1-t)+(h(i,j+1)*(1-s)+h(i+1,j+1)*s)*t-.5)*.33
  }
  return f
 }
 const road=(x,z)=>Math.abs(z-.32*Math.sin(.68*x))
 for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++){
  const x=i*40/n-20,z=j*36/n-18,d=fb(x*.26,z*.26)
  const a=Math.abs(x-river(z)),r=road(x,z)
  let c=col('#556938').lerp(col('#abb466'),Math.min(1,Math.max(0,.4+d*2)))
  c.lerp(col('#ac9463'),Math.max(0,Math.min(1,1.95-r+d*2)))
  c.lerp(col('#897d64'),Math.max(0,Math.min(1,2.8-a+d*1.45)))
  c.lerp(col('#365155'),Math.max(0,Math.min(1,(1.65-a)*2)))
  const shade=rocks.reduce((s,[rx,rz,r])=>s*(1-.65*Math.exp(-((x-rx)**2+(z-rz)**2)/(r*r*1.32))),1)
  c.multiplyScalar(shade*(.76+d*.8+rnd()*.26)).convertLinearToSRGB()
  for(const v of [c.r,c.g,c.b,1])data[k++]=Math.min(255,255*v)
 }
 const map=new T.DataTexture(data,n,n);map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true
 const G=new T.BufferGeometry(),pos=[],uv=[],idx=[]
 for(let i=0;i<field.positions.length;i+=3){
  const [x,z,y]=field.positions.subarray(i,i+3)
  pos.push(x,y,z);uv.push(x/40+.5,z/36+.5)
 }
 for(let i=0;i<field.indices.length;i+=3)idx.push(field.indices[i],field.indices[i+2],field.indices[i+1])
 G.setAttribute('position',new T.Float32BufferAttribute(pos,3));G.setAttribute('uv',new T.Float32BufferAttribute(uv,2));G.setIndex(idx);G.computeVertexNormals()
 const ground=new T.Mesh(G,new T.MeshStandardMaterial({map,roughness:1}));ground.receiveShadow=true;scene.add(ground)
 const batch=new Map(),d=new T.Object3D()
 const sphere=new T.DodecahedronGeometry(1,0),box=new T.BoxGeometry(),log=new T.CylinderGeometry(.76,1,1,8)
 const diamond=new T.OctahedronGeometry(1),rockGeo=new T.IcosahedronGeometry(1,3)
 const rp=rockGeo.attributes.position
 for(let j=0;j<rp.count;j++){
  const x=rp.getX(j),y=rp.getY(j),z=rp.getZ(j)
  const surf=1+.12*Math.sin(5*x+z)*Math.cos(4*y+z)+.043*Math.sin(z*14+x*9+y*6)
  rp.setXYZ(j,x*surf+y*.18,(y*surf-.08*x)*.9,z*surf)
 }
 rockGeo.computeVertexNormals()
 function add(g,c,x,y,z,w,h,b,yaw=0,roll=0,pitch=0,layer='solid'){
  const key=g.uuid+layer
  if(!batch.has(key))batch.set(key,{g,layer,items:[]})
  d.position.set(x,y,z);d.scale.set(w,h,b);d.rotation.set(pitch,yaw,roll,'YXZ');d.updateMatrix()
  batch.get(key).items.push([d.matrix.clone(),col(c).multiplyScalar(rand(.8,1.12))])
 }
 const stone=()=>pick(['#6e7262','#777971','#85877a','#626b66','#7c7967'])
 function crag(x,z,r,h){
  const y=xyz(x,z)
  add(rockGeo,stone(),x,y+h*.32,z,r,h*.73,r*.84,rand(0,6),rand(-.23,.23))
  for(let i=0;i<8;i++){
   const a=rnd()*6.28,s=rand(.18,.57)
   add(sphere,stone(),x+Math.sin(a)*r*.77,y+.1,z+Math.cos(a)*r*.77,r*s,h*s,r*s*.9,a,rand(-.33,.33))
  }
 }
 for(const r of rocks)crag(...r)
 for(let i=0;i<260;i++){
  const z=rand(-17,17),x=river(z)+pick([-1,1])*rand(.65,1.85),r=rand(.035,.23)
  add(sphere,stone(),x,xyz(x,z)+.018,z,r,r*rand(.45,1.4),r*.85,rnd()*6)
 }
 for(let i=0;i<60;i++){
  const x=rand(-15,15),z=rand(-13,13)
  if(Math.abs(x)<12&&Math.abs(z)<9.5||Math.abs(x)<2||dist2(x,z,-8,-11)<10)continue
  crag(x,z,rand(.55,2.4),rand(.8,4.5))
 }
 // Broken flagstones over the old ford and a timber arch.
 for(let i=-20;i<=20;i++)for(let j=-1;j<=1;j++){
  const x=i*.59+rand(-.08,.08),z=.28*Math.sin(.65*x)+j*.54+rand(-.13,.13)
  if(Math.abs(x)<2.77||rnd()<.18)continue
  add(sphere,pick(['#a8a38d','#9b9686','#bab195']),x,floor(x,z),z,rand(.29,.51),.055,rand(.29,.45),rnd(),.04)
 }
 for(let i=-11;i<=11;i++){
  const x=i*.246,y=floor(x,0)
  add(box,pick(['#966445','#875535','#976746']),x,y-.085,0,.239,.16,2.86+rand(-.03,.04),0,-x*.048)
 }
 for(const side of [-1,1]){
  for(let j=-3;j<=3;j++){
   const x=.89*j,z=side*1.35,y=floor(x,0)
   add(box,'#563c2d',x,y+.15,z,.122,.88,.122)
   add(box,'#b98b4f',x,y+.61,z,.165,.075,.165)
   if(j<3)add(box,'#643924',x+.445,floor(x+.44,0)+.36,z,.94,.1,.11,0,-(x+.44)*.047)
  }
 }
 function lantern(x,z,base){
  add(box,'#604130',x,base+.7,z,.12,1.55,.12)
  add(box,'#ffab43',x,base+1.48,z,.32,.46,.32,0,0,0,'glow')
  for(let i of [-1,1])for(let j of [-1,1])add(box,'#622e17',x+i*.16,base+1.49,z+j*.16,.032,.53,.032)
  add(box,'#512e1d',x,base+1.22,z,.41,.07,.41)
  add(diamond,'#394344',x,base+1.78,z,.46,.19,.46,.785)
  add(sphere,'#af8038',x,base+1.96,z,.066,.13,.066)
 }
 for(const x of [-2.75,2.75])for(const z of [-1.34,1.34])lantern(x,z,floor(x,0))
 // Ridge pavilion, with a flared tiled roof and double eaves.
 function pavilion(x,z){
  const y=xyz(x,z)
  add(box,'#858478',x,y,z,4.5,.6,4.5)
  for(const a of [-1,1])for(const b of [-1,1]){
   add(log,'#934729',x+a*1.65,y+1.8,z+b*1.65,.15,3.2,.15)
   add(box,'#83301b',x,y+3.18,z+b*1.65,4.2,.36,.28)
   add(sphere,'#e36727',x+a*1.28,y+2.75,z+b*1.68,.21,.34,.21,0,0,0,'glow')
  }
  for(let j=0;j<2;j++)for(let i=0;i<15;i++){
   const s=1-i/15,w=(j?3.1:5.4)*s
   add(box,i%3?'#36413f':'#455553',x,y+3.4+i*.088+j*.93,z,w,.12,w)
   if(i===0)for(const a of [-1,1])for(const b of [-1,1])
    add(box,'#354445',x+a*w*.47,y+3.5+j*.93,z+b*w*.47,.86,.14,.23,-a*b*.785,a*.54)
  }
  add(diamond,'#b99856',x,y+5.83,z,.16,.57,.16)
 }
 pavilion(-7.9,-10.7)
 function tree(x,z,h,red){
  const y=xyz(x,z)-.15,dr=rand(-.15,.15)
  add(log,'#56402f',x,y+h*.4,z,h*.042,h*.84,h*.045,0,dr)
  for(let j=0;j<9;j++){
   const a=j*2.4,l=h*rand(.11,.29)*(1-j*.064),cx=x-dr*h*.57+Math.cos(a)*l,cz=z+Math.sin(a)*l,cy=y+h*(.51+j*.055)
   add(log,'#513c2e',cx-Math.cos(a)*l*.5,cy-.12,cz-Math.sin(a)*l*.5,.064,l+.11,.067,-a,-1.27)
   const c=red?pick(['#b83a17','#de611e','#be481d','#f4942c']):pick(['#224939','#375839','#305840','#5c793c'])
   for(let k=0;k<7;k++)add(sphere,c,cx+rand(-.10,.10)*h,cy+rand(-.032,.032)*h,cz+rand(-.1,.1)*h,h*rand(.09,.19),h*rand(.037,.09),h*.13,rnd()*6,rand(-.32,.32),0,'crown')
  }
 }
 for(let i=0;i<105;i++){
  const x=rand(-17,17),z=rand(-15,14)
  if(Math.abs(x)<11.9&&Math.abs(z)<10||Math.abs(x)<1.8||dist2(x,z,-8,-11)<10)continue
  tree(x,z,rand(3,7.4),rnd()<.25)
 }
 function dist2(x,z,a,b){return (x-a)**2+(z-b)**2}
 for(let i=0;i<45;i++){
  const x=rand(-18,18),z=rand(-16,15)
  if(Math.abs(x)<11.8&&Math.abs(z)<9.3||Math.abs(x)<2)continue
  for(let j=0;j<6;j++){
   const a=x+rand(-.65,.65),b=z+rand(-.55,.55),h=rand(2,5.5)
   add(log,'#657838',a,xyz(a,b)+h/2,b,.047,h,.045,0,rand(-.14,.14))
   for(let k=0;k<7;k++)add(diamond,'#91a44d',a+rand(-.42,.42),xyz(a,b)+h*rand(.58,1),b+rand(-.5,.5),.07,.46,.1,rnd()*6,rand(-1.7,1.7),0,'crown')
  }
 }
 // Grass blades and seed heads are batched, so close range retains fine detail.
 const blades=[],tints=[]
 for(let i=0;i<9800;i++){
  const x=rand(-13,13),z=rand(-10,10),y=xyz(x,z),patch=fb(x*.1,z*.1)
  if(y<.04||road(x,z)<1.08+rnd()*.51||bridge(x,z)||patch<-.15)continue
  const h=rand(.065,.36)*(1+patch)
  const tint=col(pick(['#c0c462','#88a54a','#acc453','#81953d','#bec069']))
  for(let j=0;j<6;j++){
   const a=rand(0,6.28),q=x+rand(-.11,.11),v=z+rand(-.11,.11),w=rand(.012,.038)
   blades.push(q-w,y-.04,v,q+w,y-.04,v+.02,q+h*Math.sin(a)*.82,y+h*rand(.55,1.27),v+h*Math.cos(a)*.82)
   for(const s of [.36,.42,1.32])tints.push(tint.r*s,tint.g*s,tint.b*s)
  }
  if(rnd()<.105)add(diamond,pick(['#f4e7ae','#fdd854','#ede1ce','#ef9146']),x,y+h,z,.045,.043,.052,0,0,0,'bloom')
 }
 const grass=new T.BufferGeometry()
 grass.setAttribute('position',new T.Float32BufferAttribute(blades,3));grass.setAttribute('color',new T.Float32BufferAttribute(tints,3))
 const m=new T.Mesh(grass,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));scene.add(m)
 // Coherent grain follows the world surface even across instanced stones.
 const grain=new Uint8Array(256*256*4)
 for(let i=0;i<256*256;i++){
  const x=i%256,z=i>>8
  grain[i*4]=Math.max(0,Math.min(255,130+fb(x*.009,z*.009)*335))
  grain[i*4+1]=noise[i]*255;grain[i*4+2]=128;grain[i*4+3]=255
 }
 const detail=new T.DataTexture(grain,256,256)
 detail.wrapS=detail.wrapT=T.RepeatWrapping;detail.magFilter=T.LinearFilter;detail.minFilter=T.LinearMipmapLinearFilter;detail.generateMipmaps=true;detail.needsUpdate=true
 function texture(mat,type){
  mat.customProgramCacheKey=()=>type
  mat.onBeforeCompile=shader=>{
   shader.uniforms.uDetail={value:detail}
   shader.vertexShader='varying vec3 vP03;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n vP03=(instanceMatrix*vec4(position,1.)).xyz;')
   const code=type==='wood'?`
     vec2 uvP=vec2(vP03.x*1.85+vP03.y*.1,vP03.z*.071+vP03.y*.73);
     vec2 grainP=texture2D(uDetail,uvP).rg;
     diffuseColor.rgb*=.42+.61*grainP.r+.25*grainP.g;
   `:`
     vec2 uvP=vec2(vP03.x+vP03.z*.51,vP03.z*.8+vP03.y*1.3);
     vec2 gran=texture2D(uDetail,uvP*.33).rg;
     float n=texture2D(uDetail,uvP*1.32).r;
     float moss=smoothstep(.38,.87,normal.y*.38+gran.r*.79+n*.3-.2);
     diffuseColor.rgb=mix(diffuseColor.rgb*.69,vec3(.109,.155,.042),moss)*(.43+gran.r*.47+gran.g*.42+n*.45);
   `
   shader.fragmentShader='varying vec3 vP03; uniform sampler2D uDetail;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+code.replace('normal.y','(vec4(normal,0.)*viewMatrix).y'))
  }
 }
 const cut={value:0}
 for(const {g,layer,items} of batch.values()){
  const mat=layer==='glow'?new T.MeshBasicMaterial({color:0xffda85}):new T.MeshStandardMaterial({roughness:.93})
  if(layer==='solid'&&(g===sphere||g===rockGeo))texture(mat,'stone')
  if(layer==='solid'&&(g===box||g===log))texture(mat,'wood')
  if(g===rockGeo)mat.flatShading=true
  const mesh=new T.InstancedMesh(g,mat,items.length)
  items.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)})
  const original=mat.onBeforeCompile
  const variant=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>variant+'-valley'
  mat.onBeforeCompile=shader=>{
   original.call(mat,shader)
   shader.uniforms.sightDepth=cut
   shader.vertexShader='varying vec3 eyePos;\n'+shader.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\n eyePos=(modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;')
   shader.fragmentShader='varying vec3 eyePos; uniform float sightDepth;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
    '#include <clipping_planes_fragment>\n if(-eyePos.z<sightDepth && length(eyePos.xy*vec2(1.,.66)) < .205*(-eyePos.z)+.28)discard;')
  }
  mesh.castShadow=layer==='solid'||layer==='crown';mesh.receiveShadow=true;scene.add(mesh)
 }
 const water=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},grain:{value:detail}},
 vertexShader:'varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}',
 fragmentShader:`varying vec3 v;uniform float time;uniform sampler2D grain;
 void main(){vec2 p=v.xz;float t=time*.95;
 float d=abs(p.x-.72*sin(.45*p.y));
 float a=texture2D(grain,p*vec2(.17,.26)-vec2(0.,.08*t)).r;
 float b=texture2D(grain,p*vec2(.23,.52)+vec2(a*.043,-.15*t)).r;
 float w=sin(p.y*29.-t*4.+sin(p.x*6.+p.y*4.+t)*1.6+a*5.)*.32+b*.93+a*.44;
 vec3 c=mix(vec3(.012,.095,.104),vec3(.118,.352,.274),smoothstep(.1,1.7,d+w*.3));
 c+=vec3(.6,.84,.77)*max(0.,w-1.06)*2.4;
 c+=.25*smoothstep(1.25,1.61,d+w*.31)*a;
 c*=.62+.45*b+.21*a;
 c*=.57+.43*smoothstep(.9,2.6,abs(p.y));
 gl_FragColor=vec4(c,.82);
 #include <colorspace_fragment>
 }`})
 const stream=new T.Mesh(new T.PlaneGeometry(5.7,35),water)
 stream.rotation.x=-Math.PI/2;stream.position.y=.012;scene.add(stream)
 const drops=new T.BufferGeometry(),drift=Float32Array.from({length:330},(_,i)=>i%3===1?rand(.6,5):rand(-12,12))
 drops.setAttribute('position',new T.BufferAttribute(drift,3))
 const motes=new T.Points(drops,new T.PointsMaterial({color:0xffe383,size:.047,transparent:true,opacity:.75}));scene.add(motes)
 const layers=surfaceLayers(scene,detail,water.uniforms.time,floor,ford,rnd)
 return {ground,updateSurface:layers,tick(t,distance){
  water.uniforms.time.value=t;motes.position.set(Math.sin(t*.27),Math.cos(t*.47)*.48,t%32*.08)
  cut.value=distance<10?distance-.7:distance*.65
 }}
}
export function surfaceLayers(scene,detail,time,floor,ford,rnd,reflection={}){
 const d=new T.Object3D(),rockGeo=new T.IcosahedronGeometry(1,1)
 const walls=new T.InstancedMesh(rockGeo,new T.MeshStandardMaterial({color:'#ab8359',flatShading:true}),W*H)
 walls.count=0;walls.frustumCulled=false;walls.castShadow=true;scene.add(walls)
 function surfaceMap(){
  const tex=new T.DataTexture(new Uint8Array(W*H*4),W,H)
  tex.minFilter=tex.magFilter=T.LinearFilter
  return tex
 }
 const coat=surfaceMap(),heat=surfaceMap(),hot={value:false},impact=new T.Vector4(0,0,-10,0)
 // Local M19 look development. Keep the rules grid authoritative. The
 // previous material only survives visually during an actual tile change.
 const previous=new Uint8Array(W*H),front=new Float32Array(W*H*4)
 const changeMap=new T.DataTexture(front,W,H,T.RGBAFormat,T.FloatType)
 changeMap.minFilter=changeMap.magFilter=T.NearestFilter
 const turbulence=new T.Data3DTexture(Uint8Array.from({length:48**3},()=>rnd()*255),48,48,48)
 turbulence.format=T.RedFormat;turbulence.minFilter=turbulence.magFilter=T.LinearFilter
 turbulence.wrapR=turbulence.wrapS=turbulence.wrapT=T.RepeatWrapping;turbulence.needsUpdate=true
 const surface=new T.ShaderMaterial({transparent:true,depthWrite:false,
  uniforms:{time,hot,changeMap:{value:changeMap},coatMap:{value:coat},heatMap:{value:heat},flow:{value:turbulence},noiseTex:{value:detail},
   mirrorMap:{value:reflection.map||detail},cloudMap:{value:reflection.clouds||detail},
   mirrorVP:{value:reflection.vp||new T.Matrix4()},impact:{value:impact}},
  vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 v;
   uniform sampler2D changeMap,coatMap,heatMap,noiseTex,mirrorMap,cloudMap;
   uniform mat4 mirrorVP;
   uniform vec4 impact;
   uniform bool hot;
   uniform highp sampler3D flow;
   uniform float time;
   ${surfaceFilmGLSL}
   ${surfaceVolumeGLSL}
   void main(){
     vec2 p=v.xz;
     vec4 bounds=vec4(-11.25,-8.25,22.5,16.5);
     vec2 uv=(p-bounds.xy)/bounds.zw;
     vec4 coarse=texture2D(coatMap,uv),heat=texture2D(heatMap,uv);
     vec3 eye=normalize((cameraPosition-v).xzy);
     // Steam and flames can project beyond their ground footprint. Reject
     // rays away from the plume before running the more costly integration.
     float volume=max(heat.r,heat.g);
     if(hot&&volume<.04){
       for(int j=1;j<=7;j++){
         float z=float(j)*.28;
         vec2 coord=uv+(eye.xy*z/max(.05,eye.z)-vec2(.086,.022)*z*z)/bounds.zw;
         vec2 m=texture2D(heatMap,coord).rg;
         volume=max(volume,max(m.r,m.g));
       }
     }
     if(volume<.04&&dot(coarse+heat,vec4(1.))<.004)discard;
     vec3 grain=texture2D(noiseTex,p*.276).rgb;
     vec2 bend=texture2D(noiseTex,p*.107).gb-.5;
     vec2 jag=.21*bend+.13*(grain.gb-.5);
     vec2 edge=uv+jag/bounds.zw;
     vec4 q=texture2D(coatMap,edge);
     vec4 h=texture2D(heatMap,edge);
     vec4 shift=texture2D(changeMap,edge);
     float forming=0.,melting=0.;
     if(time-shift.x<1.1){
       float travel=min(.48,length(p-shift.yz)*.17);
       float t=time-shift.x-travel+.105*(grain.b-.5)+.06*bend.x;
       float phase=smoothstep(-.06,.23,t);
       float glow=smoothstep(-.07,.08,t)*(1.-smoothstep(.08,.44,t));
       float priorIce=step(.5,shift.w)*(1.-step(1.5,shift.w));
       float priorWater=step(1.5,shift.w);
       forming=glow*q.b;
       melting=glow*priorIce*q.g;
       q.gb=mix(vec2(priorWater,priorIce)*(q.g+q.b+h.g),q.gb,phase);
     }
     float cover=dot(q,vec4(1.))+h.a;
     float noise=grain.r;
     vec4 clip=mirrorVP*vec4(v,1.);
     vec2 screen=.5+.5*clip.xy/max(clip.w,.001);
     vec2 sky=reflect(-eye,vec3(bend*.1,1.)).xy*.45+.5;
     vec3 cloud=texture2D(cloudMap,sky+p*.016).rgb;
     float age=max(time-impact.z,0.);
     vec2 delta=p-impact.xy;
     float d=length(delta);
     float wave=d-2.65*age;
     float amp=exp(-4.*wave*wave-2.*age)*smoothstep(0.,.15,age)*(1.-smoothstep(impact.w,impact.w+1.,d));
     vec2 impulse=delta/max(d,.001)*amp*cos(18.*wave)*.15;
     vec2 current=texture2D(noiseTex,p*vec2(.16,.29)+time*vec2(.016,-.028)).gb-.5;
     vec3 base=vec3(.006,.098,.147)*(.72+.61*noise)+cloud*.038;
     vec2 plates=p+jag*.67+q.b*(.24*bend+.09*(grain.rg-.5));
     vec3 shade=astraFilm(noiseTex,mirrorMap,screen,plates,eye,base,q,impulse,time);
     float rim=1.-smoothstep(.0,.30,abs(cover-.54));
     float mask=smoothstep(.27,.65,cover+.20*(grain.g-.5));
     float alpha=mask*(.70+.19*q.b+.16*q.r+.11*q.a);
     if(q.g+q.b>.05){
       vec2 distortion=(current*.012+impulse*.18)*q.g+jag*.014;
       vec3 refl=texture2D(mirrorMap,screen+distortion).rgb;
       float silhouette=1.-smoothstep(.15,.56,dot(refl,vec3(.18,.65,.17)));
       float grainLight=smoothstep(.59,.83,grain.b+current.x*.32);
       float frost=smoothstep(.18,.60,q.b)*(1.-smoothstep(.58,1.,q.b));
       shade+=vec3(.36,.79,.98)*(.23*frost+.11*rim+.15*amp*q.g+.045*grainLight);
       shade+=cloud*(.08+.14*grainLight)*q.g;
       shade=mix(shade,refl*vec3(.42,.72,.89),silhouette*(.56*q.g+.19*q.b));
       if(q.b>.02){
        float rime=.15+.66*smoothstep(.46,.93,grain.g+.24*current.x);
        vec3 deep=shade*vec3(.46,.70,.80)+cloud*.046+vec3(.015,.057,.09);
        float vein=smoothstep(.26,.81,texture2D(noiseTex,p*.089).g+.19*bend.x);
        vec3 glass=mix(deep,vec3(.022,.116,.17)+.19*refl,vein*.64);
        shade=mix(shade,glass+vec3(.065,.135,.175)*rime,q.b*.91);
        alpha*=1.-q.b*(.12+.2*vein);
       }
       if(forming+melting>.0){
        shade+=vec3(.37,.72,.91)*(forming+.44*melting)*(.35+.72*grain.g);
        alpha=max(alpha,.67*forming+.38*melting);
       }
       if(h.b>.02){
         vec2 wire=astraIcePlates(p*1.84+jag*3.1+current*.47+floor(time*7.)*.29);
         float flash=exp(-52.*wire.x)*smoothstep(.21,.69,wire.y);
         shade=mix(shade,shade*vec3(.46,.49,1.03)+vec3(.018,.006,.061)+vec3(1.3,1.45,2.)*flash,h.b);
       }
     }
     if(h.a>.01){
       vec2 chip=astraIcePlates(p*6.4+jag*2.3);
       float relief=chip.x+.14*grain.g;
       float grit=smoothstep(.12,.24,relief)*smoothstep(.16,.39,chip.y+noise*.16);
       float light=.5+.5*clamp((dFdx(relief)-dFdy(relief))*6.,-1.,1.);
       vec3 gravel=mix(vec3(.058,.043,.037),vec3(.32,.22,.135)*(.52+.64*light),grit);
       shade=mix(shade,gravel*(.4+chip.y)*(.5+noise),h.a);
       alpha=max(alpha,smoothstep(.32,.68,h.a)*.86);
     }
     if(volume>.04||h.x>.04){
       vec4 pl=astraPlume(heatMap,flow,bounds,vec3(p,0.),eye,time,noise,18);
       // astraPlume supplies premultiplied linear radiance. Three blends
       // straight alpha after tone mapping, so retain the film underneath.
       float embers=smoothstep(.06,.95,h.x)*.91;
       vec2 scorch=astraIcePlates(p*3.8+jag*3.+grain.gb*.45);
       float live=exp(-22.*scorch.x)*smoothstep(.18,.78,noise+.17*sin(time*4.+scorch.y*20.));
       vec3 bed=vec3(.036,.009,.006)*(.4+noise)+vec3(.79,.103,.004)*(.085+live);
       // Compress the hottest core while preserving the dark interval between tongues.
       vec3 radiance=pl.rgb/max(.001,pl.a);
       vec3 fire=1.-exp(-radiance*vec3(.66,.58,.68));
       vec3 plume=mix(radiance,fire,smoothstep(.4,1.5,radiance.r));
       vec3 rgb=plume*pl.a+(1.-pl.a)*(bed*embers+shade*alpha*(1.-embers));
       alpha=pl.a+(1.-pl.a)*(embers+alpha*(1.-embers));
       shade=rgb/max(alpha,.0001);
     }
     gl_FragColor=vec4(shade,alpha);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`})
 const layer=new T.PlaneGeometry(22.5,16.5,180,132)
 layer.rotateX(-Math.PI/2)
 const vertices=layer.attributes.position
 let previousSurface
 const film=new T.Mesh(layer,surface);film.renderOrder=1;scene.add(film)
 function updateSurface(s,impacts){
  if(previousSurface!==s){
   previous.set(s.kind)
   front.fill(-20)
   previousSurface=s
   for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),z=vertices.getZ(i)
    vertices.setY(i,Math.max(.02,floor(x,z))+.074)
   }
   vertices.needsUpdate=true
  }
  for(const i of s.dirty){
   const from=previous[i],to=s.kind[i]
   if(from===to)continue
   previous[i]=to
   const wet=k=>k===S.water||k===S.charge
   if((to===S.ice||to===S.water&&from===S.ice||to===S.steam&&wet(from))){
    const p=point(i)
    const dist=q=>(q.x-p.x)**2+(q.z-p.z)**2
    const hit=impacts?.length?impacts.reduce((a,b)=>dist(a)<=dist(b)?a:b):p
    front.set([time.value+(hit.delay??0),hit.x,hit.z,from===S.ice?1:wet(from)?2:0],4*i)
   }else front[4*i]=-20
  }
  changeMap.needsUpdate=true
  let level=0,count=0
  const pulse=new T.Vector2()
  let changed=0
  hot.value=false;walls.count=0;coat.image.data.fill(0);heat.image.data.fill(0)
  for(const i of s.active){
   const k=s.kind[i],p=point(i),{x,z}=p
   if(k===S.water&&ford(x,z))continue
   if(k===S.stone){
    d.position.set(x,floor(x,z)+.61,z);d.scale.set(.44,1.26+.22*Math.sin(i),.4)
    d.rotation.set(.06,i,.03);d.updateMatrix();walls.setMatrixAt(walls.count++,d.matrix)
   }else if(k===S.fire||k===S.steam){
    hot.value=true;heat.image.data[i*4+(k===S.fire?0:1)]=255
   }else{
    if(k===S.rubble){heat.image.data[i*4+3]=255;continue}
    if(k===S.charge)heat.image.data[i*4+2]=255
    const ch=[S.oil,S.water,S.ice,S.poison].indexOf(k===S.charge?S.water:k)
    if(ch!==-1){
     count++;level+=floor(x,z)
     if(s.dirty.has(i)&&s.sources.has(i)){pulse.x+=x;pulse.y+=z;changed++}
    }
    if(ch!==-1)coat.image.data[i*4+ch]=255
   }
  }
  updateSurface.wet=count>0
  updateSurface.level=count?level/count+.074:0
  if(changed)impact.set(pulse.x/changed,pulse.y/changed,time.value,Math.sqrt(changed)*.28)
  walls.instanceMatrix.needsUpdate=true;coat.needsUpdate=heat.needsUpdate=true
  s.dirty.clear()
 }
 return updateSurface
}
