// M19: mark only real combatants, never the story extras, contact shadows or spell geometry.
import * as T from 'three'
export function targetInk(renderer,scene,camera,actors){
 const mask=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter})
 const size=new T.Vector2(),clear=new T.Color(),saved=[]
 const layer=12
 const brushes=[0xdd2239,0x2093ed,0xffda70,0xff782b].map(color=>new T.MeshBasicMaterial({
  color,side:T.DoubleSide,fog:false,toneMapped:false
 }))
 const ink=new T.ShaderMaterial({
  transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
  uniforms:{marks:{value:mask.texture},stepUV:{value:new T.Vector2()}},
  vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 v;
   uniform sampler2D marks;
   uniform vec2 stepUV;
   void main(){
    vec4 body=texture2D(marks,v);
    if(body.a>.995)discard;
    vec4 edge=vec4(0.),halo=vec4(0.);
    for(int i=0;i<8;i++){
     float a=float(i)*.78539816;
     vec2 d=vec2(cos(a),sin(a))*stepUV;
     vec4 m=texture2D(marks,v+d);
     if(m.a>edge.a)edge=m;
     halo=max(halo,texture2D(marks,v+d*1.9));
    }
    float strength=(1.-body.a)*max(edge.a*.97,halo.a*.48);
    if(strength<.01)discard;
    vec3 c=mix(vec3(.022,.012,.015),edge.rgb/max(edge.a,.001),edge.a);
    gl_FragColor=vec4(c,strength);
    #include <colorspace_fragment>
   }`
 })
 const canvas=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),ink);plane.frustumCulled=false;canvas.add(plane)
 return function paint(game,hovered,ahead,all,danger){
  if(hovered<0&&!ahead.size&&!all)return
  const prev=renderer.getRenderTarget(),bg=scene.background,alpha=renderer.getClearAlpha()
  const reset=renderer.info.autoReset,auto=renderer.autoClear,shadow=renderer.shadowMap.autoUpdate,layers=camera.layers.mask
  renderer.getClearColor(clear)
  renderer.getDrawingBufferSize(size)
  mask.setSize(size.x,size.y)
  ink.uniforms.stepUV.value.set(1.42/innerWidth,1.42/innerHeight)
  try{
   for(const u of game.living){
    const a=actors[u.id]
    if(!a.group.visible||u.enemy&&u.status.hide||!all&&!ahead.has(u.id)&&u.id!==hovered)continue
    const brush=brushes[u.enemy?0:danger&&ahead.has(u.id)?3:u===game.actor?2:1]
    a.rig.root.traverseVisible(o=>{
     if(!o.isMesh||!o.isSkinnedMesh&&!a.rig.weapons.some(w=>w===o||w.getObjectById(o.id)))return
     saved.push([o,o.material,o.layers.mask]);o.layers.enable(layer);o.material=brush
    })
   }
   if(!saved.length)return
   renderer.info.autoReset=false
   camera.layers.set(layer);scene.background=null
   renderer.shadowMap.autoUpdate=false
   renderer.setRenderTarget(mask);renderer.setClearColor(0,0);renderer.autoClear=true
   renderer.render(scene,camera)
   renderer.setRenderTarget(prev);renderer.autoClear=false
   renderer.render(canvas,ortho)
  }finally{
   for(const [o,material,mask] of saved){o.material=material;o.layers.mask=mask}
   saved.length=0;camera.layers.mask=layers;scene.background=bg
   renderer.info.autoReset=reset
   renderer.setRenderTarget(prev);renderer.setClearColor(clear,alpha)
   renderer.autoClear=auto;renderer.shadowMap.autoUpdate=shadow
  }
 }
}

// Screen-space strokes follow the same Astra-smoothed foot positions used by move().
// AP breakpoints remain on their original decision steps, including ice and free movement.
export function routeInk(project,spot){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.id='intentRoute';svg.setAttribute('aria-hidden','true')
 document.getElementById('world').after(svg)
 const hide=()=>{svg.style.display='none';svg.replaceChildren()}
 function draw(points,plan,ap,aim){
  const coords=points.map(q=>project(spot(q,.11)))
  if(coords.some(p=>Math.abs(p.z)>1))return hide()
  const xy=p=>p.x.toFixed(1)+','+p.y.toFixed(1)
  const line=pts=>'M'+pts.map(xy).join(' L')
  const path=(d,kind)=>'<path class="under" d="'+d+'"/><path class="'+kind+'" d="'+d+'"/>'
  const end=coords.at(-1)
  let body='',pins='',start=0,kind
  for(let i=1;i<coords.length;i++){
   const c=plan.costs?.[i]??0
   const next=c>ap?'short':plan.danger?.includes(plan.path[i])?'risk':'walk'
   if(kind&&kind!==next){body+=path(line(coords.slice(start,i)),kind);start=i-1}
   if(i>1&&plan.costs&&c!==plan.costs[i-1]&&plan.costs[i-1]>0){
    const p=coords[i-1]
    pins+='<circle class="step" cx="'+p.x+'" cy="'+p.y+'" r="2.65"/>'
   }
   kind=next
  }
  if(coords.length>1)body+=path(line(coords.slice(start)),kind)
  if(plan.approach){
   const to=project(spot(aim,.68)),angle=Math.atan2(to.y-end.y,to.x-end.x)
   const d=Math.hypot(to.y-end.y,to.x-end.x)
   if(d>21){
    const x=Math.cos(angle),y=Math.sin(angle)
    const tip={x:to.x-8*x,y:to.y-8*y}
    body+=path(line([{x:end.x+x*9,y:end.y+y*9},tip]),'strike')
    pins+='<path class="head" transform="translate('+xy(tip)+') rotate('+angle*180/Math.PI+')" d="M2 0L-8 -4L-5 0L-8 4Z"/>'
   }
   pins+='<ellipse class="step" cx="'+end.x+'" cy="'+end.y+'" rx="7" ry="5"/>'
  }
  svg.innerHTML=body+pins;svg.style.display='block'
 }
 return {hide,draw}
}
