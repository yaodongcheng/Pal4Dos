// Exercise the same GLB loader, mixers and compiled effect layers as the local UI.
import {chromium} from '../docs/.local/browser-test/node_modules/playwright-core/index.mjs'
import assert from 'node:assert/strict'
const chrome=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await chrome.newPage({offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(new URL('../dist/atlas/index.html',import.meta.url).href)
 await page.waitForFunction(()=>document.body.dataset.ready)
 const report=await page.evaluate(async()=>{
  const T=await import('three'),{character,dispose}=await import('assets')
  const {plan,db}=await import('library'),{effectLayer}=await import('fx')
  const {cast}=await import('stage')
  const report={actions:0,bindings:0,byName:{},samples:0,worst:0,historyError:0,wrist:[],launch:[]}
  const v=()=>new T.Vector3()
  const local=(node,source)=>source.worldToLocal(node.getWorldPosition(v()))
  for(const c of db.clips){
   const {stunt,layers}=plan(c)
   const bound=layers.filter(l=>!l.target&&l.bind&&!['hook_ef_pos','hook_area'].includes(l.bind))
   if(!bound.length)continue
   const root=new T.Group(),a=await character(root,c)
   const stage=stunt?await cast(root,stunt,a,c,layers):null
   if(!stage){
    root.rotation.set(.15,.5,-.3)
    root.position.set(15,-3,9)
    a.rig.rotation.y=-.85
   }
   report.actions++
   for(const layer of bound){
    const fx=await effectLayer(root,layer,a,stage)
    const bone=a.body.getObjectByName(layer.bind)
    if(!fx.hook||!bone)throw Error(c.id+' missing '+layer.bind)
    const group=fx.anchor.children.at(-1)
    report.bindings++
    report.byName[layer.bind]=(report.byName[layer.bind]||0)+1
    const seek=t=>{
     if(stage)stage.tick(t)
     else a.pose(t)
     fx.tick(t)
     root.updateMatrixWorld(true)
     if(!fx.anchor.visible)throw Error(c.id+' inactive '+t)
     const history=group.userData.history(t-layer.start)
     const delta=Math.max(...history.elements.map((x,i)=>Math.abs(x-group.matrixWorld.elements[i])))
     if(!(delta<.001))throw Error([c.id,layer.bind,'history',t,delta].join(' '))
     report.historyError=Math.max(report.historyError,delta)
     // Independently compare origin and three basis endpoints against the
     // skeleton. X -> X, Y -> Z, Z -> -Y, with no world-space offset.
     for(const [src,dst] of [[[0,0,0],[0,0,0]],[[1,0,0],[1,0,0]],[[0,1,0],[0,0,1]],[[0,0,1],[0,-1,0]]]){
      const error=group.localToWorld(v().fromArray(src)).distanceTo(bone.localToWorld(v().fromArray(dst)))
      if(!(error<1e-4))throw Error([c.id,layer.bind,t,error].join(' '))
      report.worst=Math.max(report.worst,error)
     }
     report.samples++
     return group.matrixWorld.clone()
    }
    const duration=Math.min(layer.stop-layer.start,layer.e.duration)
    const at=f=>layer.start+f*duration
    const first=seek(at(.19))
    for(const f of [.51,.87,.05])seek(at(f))
    if(!first.equals(seek(at(.19))))throw Error(c.id+' reverse seek drift')
    if(stunt?.id===5502){
     const container=group.getObjectByName('rq')
     const near=container.getObjectByName('rq3').getObjectByName('ggb4')
     const far=container.getObjectByName('ggb3.2')
     const grip=a.body.getObjectByName('hook_ef_rhand')
     // The small billboard hides at 1.70 + 1.30. The tip lasts longer.
     for(const t of [1.9,2,2.3,2.6,2.9,2.3]){
      seek(t)
      const rear=local(near,bone),tip=local(far,bone)
      const aim=local(grip,bone).normalize().dot(tip.clone().sub(rear).normalize())
      if(!near.visible||!far.visible||rear.distanceTo(new T.Vector3(0,0,-5))>.001||tip.distanceTo(new T.Vector3(0,0,95))>.001||aim<.98)
       throw Error(JSON.stringify({t,rear,tip,aim}))
      report.wrist.push([t,+rear.length().toFixed(2),+tip.length().toFixed(2),+aim.toFixed(4)])
     }
     seek(stunt.release)
     const shot=fx.anchor.children[0].children[0]
     const gap=shot.getWorldPosition(v()).distanceTo(far.getWorldPosition(v()))
     report.launch.push(gap)
     if(!(gap<1e-4))throw Error('release gap '+gap)
    }
   }
   dispose(root)
  }
  return report
 })
 console.log(JSON.stringify(report))
 assert.equal(report.actions,42)
 assert.equal(report.bindings,52)
 assert.equal(report.wrist.length,6)
 assert.equal(report.launch.length,1)
 if(process.argv.includes('--all')){
  const sweep=await page.evaluate(async()=>{
   const T=await import('three'),{dispose}=await import('assets')
   const {db,plan}=await import('library'),{effectLayer}=await import('fx')
   const stats={scripts:0,samples:0,visible:0}
   for(const e of db.effects.filter(e=>e.kind==='EFT')){
    const root=new T.Group(),layer=plan(e).layers[0]
    const fx=await effectLayer(root,layer,null,null)
    stats.scripts++
    for(const f of [.1,.55,.25]){
     fx.tick(e.duration*f)
     root.updateMatrixWorld(true)
     stats.samples++
     root.traverseVisible(n=>{
      if(!n.matrixWorld.elements.every(Number.isFinite))throw Error(e.name+' nonfinite transform '+n.name)
      if(!n.geometry)return
      stats.visible++
      for(const a of Object.values(n.geometry.attributes)){
       if(!a.array.every(Number.isFinite))throw Error(e.name+' nonfinite vertex '+n.parent.name)
      }
     })
    }
    dispose(root)
   }
   return stats
  })
  console.log(JSON.stringify(sweep))
  assert.equal(sweep.scripts,499)
 }
 assert.deepEqual(errors,[])
}finally{await chrome.close()}
