// Read-only comparison. The browser samples three images at matching native coordinates.
// The middle column is optional on a fresh checkout and is never regenerated from the new build.
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const dir=fileURLToPath(new URL('../docs/.local/craft/',import.meta.url))
mkdirSync(dir,{recursive:true})
const bag='属性加点',book='技能管理',hud='下方技能栏说明'
const controls=[
 ['生命与双甲',hud,'hud',672,929,576,90,'两条护甲分列，生命横贯下层。参考图为探索状态，战斗额外显示行动点和实时数值。'],
 ['快捷栏',hud,'hud',0,1008,622,72,'角色头像、窄指令键、锁定和翻页，接 29 个技能槽。保留仙剑招式图标。'],
 ['队伍头像',hud,'hud',0,0,164,638,'铜框与头像分层。战斗的头像位置沿用战斗录像，参考截图为探索状态。'],
 ['小地图',hud,'hud',1584,0,336,345,'圆形表盘保留，外圈用云纹金属和青玉，地图绘制卷云台。'],
 ['背包分类',bag,'inventory',1244,0,676,188,'七个金属分类图标和全部按钮，下方保留全队、整理、排序。另加五灵修习入口。'],
 ['分包与物品格',bag,'inventory',1256,185,650,236,'分包栏与 11 列物品格。点击标题收起，数量读取当前行囊。试玩没有负重数值。'],
 ['头像与页签',bag,'inventory',0,0,676,273,'五个页签回到属性一侧，右半独立装备标题。'],
 ['属性加点',bag,'inventory',0,271,338,480,'纸底、行线、列末数值和加点控件。'],
 ['装备','装备','inventory',337,182,339,826,'实装四个部位。点击人物切换装备模型与原版立绘。'],
 ['技能书',book,'skills',283,0,1354,1013,'双页分开已学和出战招式，六列排列。当前角色尚未用书学习仙术。'],
 ['拾取','查看容器','sack',406,235,640,609,'五列四行，绣囊包住拾取区。下方保留全部拾取操作。'],
 ['角色标签','角色标签','labels',0,0,338,1013,'卷云台显示当前角色的专属特技。'],
 ['对话','对话框','talk',281,674,1358,406,'对话人与应答分层，显示本局剧情。'],
 ['合成','bench','combine',1243,0,677,1014,'右侧配方、组合、符文，材料与产物各自独立。'],
 ['大地图','chartFrame','map',284,4,1352,1009,'沿用原有页签和图例，地图及标记为项目内容。'],
 ['日志','journal','log',284,4,1352,1009,'共用书页和页眉，内容来自本局记录。']
].map(([title,ref,key,x,y,w,h,note])=>{
 const original=/^[^a-z]/.test(ref)?'../../../input/神界原罪2系统复刻/神界原罪2'+ref+'.png':'../../../dist/battle/'+ref+'.png'
 const prev='prev-'+key+'.jpg',now='../dos/'+key+'.jpg'
 for(const file of [original,now])if(!existsSync(dir+file))throw Error(file)
 return {title,x,y,w,h,note,images:[original,existsSync(dir+prev)?prev:null,now]}
})
writeFileSync(dir+'index.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>卷云台 · 控件对照</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#e6dbcb;background:#110f0e;font:15px/1.6 'Microsoft YaHei',sans-serif}
header,main{max-width:2000px;margin:auto;padding:1.5vh 2vw}
header{display:flex;align-items:center;gap:25px;border-bottom:1px solid #5c4a38}
h1{font:24px KaiTi;margin:0 auto 0 0;color:#f4daac}a{color:#aad0c5;text-decoration:none}
nav{display:flex;flex-wrap:wrap;gap:5px}
button{background:#1e1815;color:#c7b8a6;cursor:pointer;font:inherit;border:1px solid #483a30;padding:5px 12px}
button:hover,button[aria-pressed=true]{background:#48382b;border-color:#c39868;color:#ffe7bf}
p{color:#dcc8a7}article{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(350px,100%),1fr));gap:13px}
figure{margin:0;min-width:0}figcaption{padding:10px 0;color:#b6a692}figure:last-child figcaption{color:#96decc}
canvas{display:block;max-width:100%;max-height:66vh;cursor:zoom-in;border:1px solid #463b31;object-fit:contain}
article.detail{display:flex;flex-direction:column;align-items:center}article.detail canvas{width:auto;max-height:none;cursor:zoom-out}
small{color:#a0907e}label{cursor:pointer}
</style>
<header><h1>卷云台　·　控件对照</h1><a href="../dos/index.html">全屏对照</a><a href="../../../dist/Pal4Dos.html">进入战斗 ↗</a></header>
<main><nav></nav><p></p><label><input type="checkbox"> 纵向逐张放大</label>　<small></small><article></article></main>
<script>
const list=${JSON.stringify(controls)},q=s=>document.querySelector(s),scale=q('input')
function choose(i){
 const c=list[i]
 for(const [j,b] of [...q('nav').children].entries())b.setAttribute('aria-pressed',j===i)
 q('p').textContent=c.note
 q('small').textContent='原始区域 '+c.w+' × '+c.h+' px'
 q('article').replaceChildren()
 for(const [k,src] of c.images.entries()){
  if(!src)continue
  const f=document.createElement('figure'),a=document.createElement('canvas'),im=new Image()
  f.innerHTML='<figcaption>'+['神界原罪 2 · 本地参考','卷云台 · 上一版','卷云台 · 当前版'][k]+'</figcaption>'
  a.width=c.w;a.height=c.h
  im.onload=()=>{a.getContext('2d').drawImage(im,c.x,c.y,c.w,c.h,0,0,c.w,c.h);a.dataset.loaded='yes'}
  im.src=src
  a.style.width=Math.min(1400,2*c.w)+'px'
  a.onclick=()=>scale.click()
  f.append(a);q('article').append(f)
 }
}
scale.onchange=()=>q('article').classList.toggle('detail',scale.checked)
list.forEach((c,i)=>{const b=document.createElement('button');b.textContent=c.title;b.onclick=()=>{history.replaceState(null,'','#'+i);choose(i)};q('nav').append(b)})
choose(Math.max(0,Math.min(list.length-1,Number(location.hash.slice(1))||0)))
</script></html>`)
console.log('Control comparisons',controls.length)
