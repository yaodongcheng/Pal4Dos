import {existsSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=fileURLToPath(new URL('../',import.meta.url)),dest=join(root,'docs/.local/dos')
const pages=[
 ['技能书','skills','技能管理','左页为已习招式，右页为出战记忆。按 I 选择仙术书，自行分配五灵点数。'],
 ['角色与背包','inventory','属性加点','四人分包，物品数与装备槽使用卷云台试玩配置。'],
 ['行囊','sack','查看容器','点击拾取，右键分堆。'],

 ['对话','talk','对话框','局内按 J 重温本场对白。'],
 ['技能书与合成','overlap','bench','录屏 38 秒。按 K 后按 G 在右侧打开组合面板。'],
 ['地图','map','chartFrame','录屏 44.9 秒。地形和单位来自卷云台，本次截图已放大一级。'],
 ['教程','tutorial','codex','界面录屏约 47.5 秒。教程仅列本场相关规则。'],
 ['日志','log','journal','界面录屏约 42 秒。左侧索引与本局记录。']
].map(([name,shot,sheet,note])=>{
 const source=/^[^a-z]/.test(sheet)?'input/神界原罪2系统复刻/神界原罪2'+sheet+'.png':'dist/battle/'+sheet+'.png'
 if(!existsSync(join(root,source))||!existsSync(join(dest,shot+'.jpg')))throw Error(name+' missing input')
 return {name,shot:shot+'.jpg',source:'../../../'+source,note}
})
writeFileSync(join(dest,'index.html'),`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>卷云台 · 界面对照</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#100e0d;color:#ebdccc;font:15px system-ui}main{max-width:min(1920px,100%,calc((100vh - 176px)*1.77778));min-width:min(100%,760px);margin:auto;padding:12px}
nav,footer,header{display:flex;gap:12px;align-items:center;flex-wrap:wrap}header{justify-content:space-between}h1{font:24px KaiTi;margin:0;color:#f3d79f}a{color:#d7c197}button{font:inherit;color:inherit;border:1px solid #574433;background:#241b17;padding:5px 10px;cursor:pointer}button.on{color:#fff4c5;border-color:#dabb7b;background:#54342a}nav{margin:12px 0;gap:5px}section{aspect-ratio:16/9;position:relative;cursor:ew-resize;touch-action:none;overflow:hidden}img{width:100%;height:100%;position:absolute;pointer-events:none}#ref{clip-path:inset(0 calc(100% - var(--x)) 0 0)}i{position:absolute;left:var(--x);height:100%;border-left:2px solid #ffe298;box-shadow:0 0 9px #000}footer{margin:10px 0}input{flex:1;accent-color:#c59e62}p{color:#c3afa0;margin:5px 0}
</style><main><header><h1>卷云台　·　界面对照</h1><a href="../../../dist/Pal4Dos.html">进入战场 ↗</a></header><nav></nav><section><img id="local" alt="卷云台"><img id="ref" alt="原始参考"><i></i></section>
<footer><button id="full">原始参考</button><input type="range" min="0" max="100" step="0.1" value="50" aria-label="两图分界"><button id="actual">卷云台</button></footer><p></p></main><script>
const pages=${JSON.stringify(pages)},q=s=>document.querySelector(s),stage=q('section'),slider=q('input')
let request=0
async function show(i){
 const token=++request,item=pages[i],a=new Image(),b=new Image()
 a.src=item.shot;b.src=item.source
 try{await Promise.all([a.decode(),b.decode()])}catch{if(token===request)q('p').textContent='缺少本机对照素材';return}
 if(token!==request)return
 a.id='local';b.id='ref';a.alt='卷云台';b.alt='原始参考'
 q('#local').replaceWith(a);q('#ref').replaceWith(b)
 q('p').textContent=item.note
 document.querySelectorAll('nav button').forEach((b,j)=>b.classList.toggle('on',i===j))
}
pages.forEach(({name},i)=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>show(i);q('nav').append(b)})
function move(n){slider.value=n;stage.style.setProperty('--x',slider.value+'%')}
slider.oninput=()=>move(slider.value);q('#full').onclick=()=>move(100);q('#actual').onclick=()=>move(0)
function drag(e){move((e.clientX-stage.getBoundingClientRect().left)*100/stage.clientWidth)}
stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);drag(e)};stage.onpointermove=e=>{if(stage.hasPointerCapture(e.pointerId))drag(e)}
show(0);move(50)
</script></html>`)
console.log('Local comparison',pages.length,'pairs')
