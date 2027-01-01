import {storyWorld,atmosphere} from './m19.mjs'
import * as T from 'three'
import {surfaceLayers} from './valley.mjs'

// M19B's arena centre is at PAL height 0.5. Leave room for the circle of stone finials.
export async function summit(scene,game,{arena=false}={}){
 const asset=k=>window.localBattle?.[k]||'./'+k
 const maps=await Promise.all((arena?['M19B']:['M19A','M19B','M19C']).map(async name=>[name,await (await fetch(asset(name+'.json'))).json()]))
 const tex={},loader=new T.TextureLoader(),areas={}
 const files=new Set(['title-yun.png'])
 for(const [,data] of maps)for(const {tex,lm} of Object.values(data)){files.add(tex);if(lm)files.add(lm)}
 await Promise.all([...files].map(async k=>{
  const m=tex[k]=await loader.loadAsync(asset(k))
  m.flipY=false;m.wrapS=m.wrapT=T.RepeatWrapping;m.anisotropy=8
  if(k.includes('LightingMap'))m.channel=1
  else m.colorSpace=T.SRGBColorSpace
 }))
 const sun=new T.DirectionalLight(0xfff0d8,2.1)
 sun.position.set(-13,14,-10)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:.2,far:55})
 sun.shadow.normalBias=.017;sun.shadow.bias=-.00021
 const sky=new T.HemisphereLight(0xb2dcff,0x8997c4,1.1)
 scene.add(sun,sky)
 scene.background=new T.Color(0x8ab5d6)
 scene.fog=new T.FogExp2(0x97bfdf,.0105)

 const phase={value:0},time={value:0}
 const ice=new T.Color(0x91bedc),flame=new T.Color(0xff9767)
 const rings=[]
 for(const [name,data] of maps){
  const root=areas[name]=new T.Group()
  if(name==='M19A'){root.rotation.y=-Math.PI/2;root.position.set(0,0,19.3)}
  scene.add(root)
  for(const {tex:key,lm,p,uv,uv1,idx,rgb} of Object.values(data)){
  if(/^M19A-yun/.test(key))continue
  const g=new T.BufferGeometry()
  // Small piles of ice were decorative in the original fixed shot. Keep the
  // footprint under the navigation plane so the tactical overlay stays visible.
  if(name==='M19A'&&/-(cj5|zwdm_01|zwdm_01_1)\.png$/.test(key)){
   for(let j=0;j<p.length;j+=3)if(Math.abs(p[j]*.028+19.3)<9.5&&Math.abs(p[j+2]*.028)<12.5){
    p[j+1]=Math.min(p[j+1],1.27)
   }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx)
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('uv1',new T.Float32BufferAttribute(uv1,2))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({map:tex[key],side:T.DoubleSide,roughness:.52,metalness:.11,vertexColors:true,
   alphaTest:.16,aoMap:tex[lm]||null,aoMapIntensity:.91,bumpMap:tex[key],bumpScale:.02})
  mat.color.set(0xb5d1e7)
  const mesh=new T.Mesh(g,mat)
  mesh.scale.setScalar(name==="M19A"?.028:.021);mesh.position.y=name==="M19A"?.515:.54
  mesh.receiveShadow=true;mesh.castShadow=true
  root.add(mesh)
  }
 }
 // The ray surface excludes stairs and balustrades beyond the playable disc.
 const ground=new T.Mesh(new T.CircleGeometry(11.5,112),new T.MeshBasicMaterial())
 ground.rotation.x=-Math.PI/2;ground.position.y=.56;ground.visible=false;scene.add(ground)
 let seed=9013
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const grain=Uint8Array.from({length:256*256*4},()=>rand()*255)
 for(let i=0;i<grain.length;i+=4){
  const x=i/4%256,z=i>>10
  grain[i]=118+38*Math.sin(x*.14+Math.cos(z*.34)*1.35)+23*Math.cos(z*.21+x*.16)+rand()*21
 }
 const noise=new T.DataTexture(grain,256,256)
 noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.magFilter=noise.minFilter=T.LinearFilter;noise.needsUpdate=true
 const air=atmosphere(scene,noise,time)
 const stories=arena?[]:await Promise.all([1,2].map(id=>storyWorld(scene,id,asset,noise)))
 const tactics=new T.Group();scene.add(tactics)
 // M19 packs large cloud shadows, fractured frost and fine capillary detail
 // separately from the particle noise used by the surrounding sky.
 const frost=new Uint8Array(256*256*4)
 for(let c=0;c<3;c++){
  const knots=Float32Array.from({length:256*256},()=>rand()-.5)
  const sample=(x,z,n)=>{
   const i=x|0,j=z|0,a=x-i,b=z-j
   const k=(u,v)=>knots[(u%n)+256*(v%n)]
   return (k(i,j)*(1-a)+k(i+1,j)*a)*(1-b)+(k(i,j+1)*(1-a)+k(i+1,j+1)*a)*b
  }
  for(let i=0;i<65536;i++){
   const x=(i%256)/256,z=(i>>8)/256
   const f=n=>sample(x*n,z*n,n),n=[6,12,17][c]
   const v=.5+.68*f(n)+.42*f(n*2)+.28*f(n*4)+.21*f(n*8)+.12*knots[i]
   frost[4*i+c]=T.MathUtils.clamp(255*v,0,255)
  }
 }
 const veins=new T.DataTexture(frost,256,256)
 veins.wrapS=veins.wrapT=T.RepeatWrapping;veins.minFilter=veins.magFilter=T.LinearFilter;veins.needsUpdate=true
 const mirror=new T.WebGLRenderTarget(512,320),reflected=new T.PerspectiveCamera()
 const reflection={map:mirror.texture,vp:new T.Matrix4(),clouds:tex['title-yun.png']}
 const updateSurface=surfaceLayers(tactics,veins,time,game.floor,game.ford,rand,reflection)
 // Only reflect the cast on the jade platform. Exclude interface geometry,
 // shadow passes, spell overlays and the surface itself.
 const flipped=new T.Matrix4().makeScale(1,-1,1),plane=new T.Matrix4()
 sun.layers.enable(5);sky.layers.enable(5)
 function reflect(renderer,camera,actors){
  if(!tactics.visible||!updateSurface.wet||game.storyCast)return
  for(const a of actors)if(a.group.visible)a.group.traverseVisible(o=>{if(o.isMesh)o.layers.enable(5)})
  plane.makeScale(1,-1,1).setPosition(0,2*updateSurface.level,0)
  reflected.copy(camera,false);reflected.layers.set(5)
  reflected.matrixWorldAutoUpdate=reflected.matrixAutoUpdate=false
  reflected.matrixWorld.multiplyMatrices(plane,camera.matrixWorld).multiply(flipped)
  reflected.matrixWorldInverse.copy(reflected.matrixWorld).invert()
  reflection.vp.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse)
  const target=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate
  renderer.shadowMap.autoUpdate=false
  try{renderer.setRenderTarget(mirror);renderer.render(scene,reflected)}
  finally{renderer.setRenderTarget(target);renderer.shadowMap.autoUpdate=shadows}
 }
 const cloud=new T.Mesh(new T.PlaneGeometry(165,165),new T.ShaderMaterial({
  uniforms:{t:time,phase,sky:{value:tex["title-yun.png"]}},
  vertexShader:'varying vec2 coord;void main(){coord=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D sky;uniform float t,phase;varying vec2 coord;
   void main(){
    vec2 p=coord*.024;
    float d=texture2D(sky,vec2(p.x+t*.003,.62+.24*sin(p.y*3.2))).r;
    float a=texture2D(sky,vec2(p.y-t*.001,.76+.22*cos(p.x*4.+d*3.))).g;
    vec3 c=mix(vec3(.045,.17,.36),vec3(.85,.93,1.),smoothstep(.2,1.3,d+a));
    gl_FragColor=vec4(mix(c,c*vec3(1.55,.8,.76),phase),1.);
    #include <colorspace_fragment>
   }`
 }))
 cloud.position.y=-6;cloud.rotation.x=-Math.PI/2;scene.add(cloud)
 // Segmented metal inlay and the central astrolabe follow the original circular medallion.
 for(const [rad,w,n] of [[7.07,.037,1],[7.19,.075,64],[7.34,.022,1],[6.68,.025,12],[2.32,.025,1],[2.44,.07,32],[10.77,.026,64]]){
  const parts=[]
  for(let j=0;j<n;j++){
   const arc=Math.PI*2/n
   for(let i=0,N=Math.max(3,Math.ceil(192/n));i<N;i++){
    for(const [k,r] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
     const a=arc*(j+(i+k)/N*(n===1?1:.79))
     const radius=rad+r*(n===64&&j%4===0?2.7:1)*w
     parts.push(radius*Math.cos(a),.595,radius*Math.sin(a))
    }
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(parts,3))
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color:n===1?0x48647b:0xd4ba80,side:T.DoubleSide,transparent:true,opacity:.76,depthWrite:false}))
  scene.add(m);rings.push(m)
 }
 const xyz=Float32Array.from({length:1650},(_,i)=>i%3===1?rand()*9:rand()*30-15)
 const flakes=new T.BufferGeometry();flakes.setAttribute('position',new T.BufferAttribute(xyz,3))
 const veil=new T.Points(flakes,new T.PointsMaterial({color:0xf6fcff,transparent:true,opacity:.8,size:.035,depthWrite:false}))
 scene.add(veil)
 const spires=new T.Group();scene.add(spires)
 const iceMat=new T.ShaderMaterial({uniforms:{t:time,phase,clouds:{value:tex['title-yun.png']}},
  vertexShader:`varying vec3 world;varying float h;
   void main(){h=position.y;world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
  fragmentShader:`varying vec3 world;varying float h;uniform float t,phase;uniform sampler2D clouds;
   void main(){
    vec3 n=normalize(cross(dFdx(world),dFdy(world))),eye=normalize(cameraPosition-world);
    float rim=pow(1.-abs(dot(n,eye)),2.);
    vec3 reflected=reflect(-eye,n);
    float swirl=texture2D(clouds,world.xz*.28+vec2(h*.63,h*.37)).g;
    vec3 sky=texture2D(clouds,reflected.xy*.5+.5).rgb;
    vec3 base=mix(vec3(.018,.06,.14),vec3(.1,.65,.98),smoothstep(-.45,1.,h));
    float edge=abs(sin(world.y*12.+world.x*8.+swirl*6.));
    vec3 c=base*(.34+swirl*.6)+sky*.6+rim*vec3(.79,.98,1.)+smoothstep(.982,1.,edge)*.086;
    c+=vec3(.35,.13,.05)*phase*max(.0,-n.x);
    c+=vec3(.29,.4,.5)*smoothstep(.7,1.,h);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`})
 for(const [x,z] of [[-3,3],[-2,-3],[2,3],[3,-3.5]]){
  for(let j=0;j<7;j++){
   const h=j===0?2.05:rand()*1.16+.35,a=j*2.4+x,r=j===0?.14:.4
   const shard=new T.Mesh(new T.OctahedronGeometry(1),iceMat)
   shard.position.set(x+r*Math.cos(a),.6+h*.34,z+r*Math.sin(a))
   shard.rotation.set(r*Math.sin(a),a,-r*Math.cos(a))
   const w=j===0?.55:.24
   shard.scale.set(w,h*.67,w);shard.castShadow=true;shard.receiveShadow=true;spires.add(shard)
  }
 }
 const daylight=new T.Color(0xbddff8),mist=new T.Color(0xcbe6fc)
 return {ground,updateSurface,reflect,site:id=>stories[id-1].userData.site,peakFloor:stories[1]?.userData.floor,tick(t){
  const story=game.storyMap||game.site?.id||0
  air(game)
  stories.forEach((root,i)=>root.visible=i+1===story)
  tactics.visible=!!game.site||!story;cloud.visible=!story
  for(const [name,root] of Object.entries(areas))root.visible=!story&&name===game.chapter.map
  spires.visible=!arena&&!story&&game.stage>0
  rings.forEach(m=>m.visible=!story&&game.stage>0)

  time.value=t;phase.value=!story&&game.stage===2?1:0
  sun.color.set(phase.value?0xffad7d:0xfff2d8)
  scene.fog.color.copy(ice).lerp(flame,phase.value*.62)
  sky.color.set(phase.value?0xe8b9c9:0xb2dcff)
  scene.fog.density=story===1?.012:story?.009:.0105
  scene.background.set(story?daylight:0x8ab5d6)
  if(story)scene.fog.color.copy(mist)
  sky.intensity=story?1.59:1.3
  sun.intensity=story?1.69:2.1
  veil.material.color.set(phase.value?0xffb256:0xf4ffff)
  for(let j=1;j<xyz.length;j+=3)xyz[j]=(9+(j*.731+t*(phase.value?.74:-.61))%9)%9
  flakes.attributes.position.needsUpdate=true;veil.position.x=Math.sin(t*.62)*.53
  rings[5].rotation.y=t*.11
 }}
}
