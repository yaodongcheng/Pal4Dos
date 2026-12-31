#!/usr/bin/env python3
"""Build a self-contained proof-of-state page for H_TY01_2 sampled objects.

This is NOT an EFT particle renderer: it draws each visible object's original
texture as a square quad using the sampled Scale and alpha, to inspect the
deterministic state sampler. Strip/particle shapes are not reconstructed here.
"""
from __future__ import annotations
import base64
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "effect-preview"
ASSETS = ROOT / "dist" / "ui-effect-sample" / "assets"

TEXTURES = ["effect_tex_04.png", "effect_tex_05.png", "effect_tex_06.png",
            "effect_tex_01.png", "effect_tex_02.png", "effect_tex_04.png", "effect_tex_03.png"]
# Object dimensions read from H_TY01_2.1 OxnList: ObjectList order is tdt,
# tdt.1, tdt.2, ggb, ggb2, tdt1, lz3.2. Strip is 50x50, billboard 32x32,
# particle start size 15x40. Displayed in seven columns (original positions
# are all 0,50,0), only to show state values.
BASE_SIZE = [(50, 50), (50, 50), (50, 50), (32, 32), (32, 32), (50, 50), (15, 40)]

HTML = """<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><link rel="icon" href="data:,">
<title>H_TY01_2 · 状态采样可视化</title><style>
html,body{margin:0;background:#071113;color:#e6e5d4;font-family:"Microsoft YaHei UI",sans-serif}
main{width:min(1380px,calc(100% - 52px));margin:auto;padding:25px 0 45px}
h1{font-family:"KaiTi","STKaiti",serif;font-weight:500;color:#efe0b5;font-size:50px;margin:10px 0 3px}
.warn{border-left:2px solid #ccac6b;padding:8px 14px;color:#b8c1b0;font-size:13px;line-height:1.7;margin:15px 0 20px}
.layout{display:grid;grid-template-columns:1fr 350px;gap:18px}.panel{background:#0d191b;border:1px solid #26383b;border-radius:4px}
canvas{width:100%;display:block}.side{padding:18px}.side h3{color:#e9c98a;font-weight:500;margin:0 0 10px}
input[type=range]{width:100%}.row{display:flex;gap:10px;align-items:center;margin:12px 0}
button{background:#173039;color:#d6e0ce;border:1px solid #365356;padding:5px 13px;border-radius:3px;cursor:pointer}
.mono{font:12px ui-monospace,Consolas,monospace;color:#89a9a1;line-height:1.8}.tag{color:#e9c98a}
</style></head><body><main><h1>H_TY01_2 · 状态采样层</h1>
<div class="warn">这是<strong>数值状态的可视化验证</strong>，不是原版 EFT 渲染器：对象贴图被画成方形 quad，显示 Scale XYZ / alpha 的采样值；条带、粒子、旋转、位置、条带拓扑与混合模式都未实现。仅验证 11 个采样时刻的确定性状态。</div>
<div class="layout"><div class="panel"><canvas id="cv" width="1000" height="670"></canvas></div>
<div class="panel side"><h3>time <span id="time" class="tag"></span></h3>
<input id="slider" type="range" min="0" max="10" value="0" step="1"><div class="row"><button id="play">播放采样</button><span class="mono" id="counts"></span></div>
<div class="mono" id="details"></div><p class="mono">数据：docs/EFFECT-H_TY01_2-SNAPSHOTS.json<br>贴图：从原 H_TY01_2 EFT 引用并经 ui-effect-sample 解码</p></div></div></main>
<script>const DATA=__DATA__; const TEX=__TEX__; const BASE=__BASE__;
const cv=document.getElementById('cv'),ctx=cv.getContext('2d'),slider=document.getElementById('slider');let index=0,timer=null;const imgs=TEX.map(src=>{const i=new Image();i.src=src;return i;});
function draw(){const s=DATA.samples[index];ctx.clearRect(0,0,cv.width,cv.height);ctx.fillStyle='#071113';ctx.fillRect(0,0,cv.width,cv.height);ctx.strokeStyle='#142a2d';for(let x=0;x<1000;x+=50){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,670);ctx.stroke();}for(let y=0;y<670;y+=50){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1000,y);ctx.stroke();}
 const vis=new Set(s.visible_object_candidates);let detail='';
 for(let i=0;i<7;i++){const sc=s.object_scale_xyz[i],a=s.object_rgba_8bit[i][3]/255;const w=BASE[i][0]*sc[0],h=BASE[i][1]*sc[1];const x=20+i*140+(140-w)/2,y=90+((i*57)%250);detail+=(vis.has(i)?'● ':'○ ')+i+' scale '+sc.map(v=>v.toFixed(3)).join(' / ')+' alpha '+s.object_rgba_8bit[i][3]+(vis.has(i)?'':' (not in candidate window)')+'<br>';if(!vis.has(i)||a<=0)continue;ctx.globalAlpha=a;ctx.globalCompositeOperation='lighter';ctx.drawImage(imgs[i],x,y,w,h);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';}
 document.getElementById('time').textContent=s.t.toFixed(3)+' s';document.getElementById('details').innerHTML=detail;document.getElementById('counts').textContent=s.active_task_indices.length+' active tasks';
 window.__effectStateView={ready:true,index,t:s.t,active:s.active_task_indices.length,visible:s.visible_object_candidates.length};}
slider.oninput=()=>{index=+slider.value;draw();};document.getElementById('play').onclick=()=>{if(timer){clearInterval(timer);timer=null;document.getElementById('play').textContent='播放采样';return;}document.getElementById('play').textContent='暂停';timer=setInterval(()=>{index=(index+1)%DATA.samples.length;slider.value=index;draw();},220);};
Promise.all(imgs.map(i=>new Promise((ok,no)=>{i.onload=ok;i.onerror=no}))).then(()=>draw()).catch(e=>{document.getElementById('details').textContent='image load error: '+e;});
</script></body></html>"""


def main() -> int:
    snapshots = json.loads((ROOT / "docs" / "EFFECT-H_TY01_2-SNAPSHOTS.json").read_text(encoding="utf-8"))
    tex = ["data:image/png;base64," + base64.b64encode((ASSETS / name).read_bytes()).decode("ascii") for name in TEXTURES]
    html = HTML.replace("__DATA__", json.dumps(snapshots)).replace("__TEX__", json.dumps(tex)).replace("__BASE__", json.dumps(BASE_SIZE))
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "H_TY01_2.html").write_text(html, encoding="utf-8")
    print("effect state view ready:", OUT / "H_TY01_2.html")
    return 0


if __name__ == "__main__": raise SystemExit(main())
