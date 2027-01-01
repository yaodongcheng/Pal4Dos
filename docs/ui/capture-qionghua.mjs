import {chromium} from '../.local/browser-test/node_modules/playwright-core/index.mjs'
import {mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../',import.meta.url))
const out=fileURLToPath(new URL('../.local/qh-reference/',import.meta.url))
mkdirSync(out,{recursive:true})
// This reference is diffuse only. The day map lacks shanLightingMap.
// Skip all lightmaps rather than borrowing a lightmap from another scene.
execFileSync('python',['-c',`
import sys
from pathlib import Path
sys.path.insert(0,'tools')
import chapter
source=Path('input/scene-original/world/q06/Q06Q/Q06Q.bsp').resolve()
chapter.build_map('qh',Path(sys.argv[1]),source=source,diffuse_only=True)
`,out],{cwd:root})
process.chdir(out)
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',timeout:150000,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1600,height:900}})
await p.route('http://ref.local/**',route=>{
 const name=decodeURIComponent(new URL(route.request().url()).pathname.slice(1))
 if(!name)return route.fulfill({contentType:'text/html',body:'<style>body{margin:0;background:linear-gradient(#669ccf,#deeefc 60%,white)}</style>'})
 if(['three.module.js','three.core.js'].includes(name))return route.fulfill({path:'../../../node_modules/three/build/'+name,contentType:'text/javascript'})
 if(/^qh[-.].+/.test(name)&&!name.includes('/'))return route.fulfill({path:name})
 return route.abort()
})
await p.goto('http://ref.local/')
await p.evaluate(async()=>{
const T=await import('/three.module.js')
const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,16/9,2,48000)
const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
document.body.append(r.domElement)
const groups=Object.values(await (await fetch('qh.json')).json()),loader=new T.TextureLoader(),images={}
await Promise.all([...new Set(groups.map(g=>g.tex))].map(async key=>{
 const tex=await loader.loadAsync(key);tex.flipY=false;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;images[key]=tex
}))
for(const g of groups){
 const geo=new T.BufferGeometry()
 const unpack=(a,Type=Float32Array)=>new Type(Uint8Array.fromBase64(a).buffer)
 geo.setAttribute('position',new T.BufferAttribute(unpack(g.p),3))
 geo.setAttribute('uv',new T.BufferAttribute(unpack(g.uv),2))
 geo.setIndex(new T.BufferAttribute(unpack(g.idx,Uint32Array),1))
 const mat=new T.MeshBasicMaterial({map:images[g.tex],side:T.DoubleSide,alphaTest:.35})
 scene.add(new T.Mesh(geo,mat))
}
scene.fog=new T.FogExp2(0xcde5fa,.000078)
window.render=(s,w)=>{
 const v=new T.Vector3(...s.target),a=s.yaw*Math.PI/180,b=s.pitch*Math.PI/180
 cam.position.set(-Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)).multiplyScalar(s.distance).add(v)
 cam.lookAt(v);cam.fov=s.fov||46;cam.updateProjectionMatrix()
 r.setSize(w,w*9/16);r.render(scene,cam)
}
})
// MC001 establishes the main gate. Reframe left for the right menu rail.
await p.evaluate(()=>render({target:[12155,-1630,-14890],pitch:-10,yaw:-22,distance:1190,fov:50},1600))
await p.screenshot({path:'facade.png'})
}finally{await browser.close()}
