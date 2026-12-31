#!/usr/bin/env python3
"""Render the parsed H_TY01_2 task plan as a static browser inspection page."""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "effect-plan"

HTML = """<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><link rel="icon" href="data:,">
<title>H_TY01_2 · EFT 任务计划</title><style>
html,body{margin:0;background:#071113;color:#dce6dc;font-family:"Microsoft YaHei UI",sans-serif}
main{width:min(1360px,calc(100% - 52px));margin:auto;padding:28px 0 50px}
h1{font-family:"KaiTi","STKaiti",serif;font-weight:500;font-size:55px;margin:8px 0;color:#f0e1b7}
.sub{color:#87a09a;font-size:13px;line-height:1.7}.tag{display:inline-block;border:1px solid #3a4e50;color:#e9c98a;padding:3px 8px;margin-right:8px;border-radius:2px;font-size:12px}
h2{color:#e9c98a;font-weight:500;font-size:20px;margin-top:30px;border-bottom:1px solid #26383b;padding-bottom:9px}
table{width:100%;border-collapse:collapse;margin-top:12px;font-size:12px}th{text-align:left;color:#8ba9a3;font-weight:400;padding:7px;border-bottom:1px solid #33484c}
td{padding:7px;border-bottom:1px solid #1a2a2d;vertical-align:top;color:#c9d5cb}code{font-family:Consolas,monospace;color:#e9c98a}
.objs{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.obj{border:1px solid #2b4144;padding:7px 10px;border-radius:3px;font-size:12px}.obj b{color:#e9c98a}
.num{font:12px ui-monospace,Consolas,monospace;color:#7dc5b0}.scroll{overflow:auto;max-height:390px;border:1px solid #26383b}
</style></head><body><main><div class="tag">101 飞羽箭 · TARGET_EF</div><div class="tag">EFT 任务计划</div><h1>H_TY01_2</h1>
<p class="sub">从原 <code>H_TY01_2.eft</code> 解出的对象 / 任务计划；只显示数据，不表示已执行或已实现粒子渲染。</p>
<div id="app"></div><p class="sub">数据：docs/EFFECT-H_TY01_2-PLAN.json · 由 tools/build_effect_plan_view.py 生成</p></main>
<script>const PLAN=__PLAN__;
const app=document.getElementById('app');
for(const g of PLAN.groups){
 const h=document.createElement('h2');h.textContent=g.label+' · '+g.object_count+' objects / '+g.task_count+' tasks';app.append(h);
 const objs=document.createElement('div');objs.className='objs';
 for(let i=0;i<g.objects.length;i++){const d=document.createElement('div');d.className='obj';d.innerHTML='<b>'+i+'</b> '+g.objects[i].label+' · '+g.objects[i].class;objs.append(d);}app.append(objs);
 const wrap=document.createElement('div');wrap.className='scroll';const table=document.createElement('table');table.innerHTML='<thead><tr><th>object</th><th>task class</th><th>expect(s)</th><th>wait(s)</th><th>wait mode</th><th>details</th></tr></thead>';const body=document.createElement('tbody');
 for(const t of g.tasks){const a=t.attrs;const tr=document.createElement('tr');
  const details=Object.entries(a).filter(([k])=>!['Attr_Task_Expect_Time','Attr_Task_Wait_Time','Attr_Task_Wait_Mode'].includes(k)&&!k.includes('Class_Name')).map(([k,v])=>k.replace('Attr_Task_','').replace('Attr_','')+'='+v).join(' · ');
  tr.innerHTML='<td>'+t.object_index+'</td><td><code>'+t.class+'</code></td><td>'+a['Attr_Task_Expect_Time']+'</td><td>'+a['Attr_Task_Wait_Time']+'</td><td>'+a['Attr_Task_Wait_Mode']+'</td><td>'+details+'</td>';body.append(tr);
 }table.append(body);wrap.append(table);app.append(wrap);
}
window.__effectPlan={done:true,groups:PLAN.groups.length,tasks:PLAN.task_count};
</script></body></html>"""

def main() -> int:
    plan = json.loads((ROOT / "docs" / "EFFECT-H_TY01_2-PLAN.json").read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "H_TY01_2.html").write_text(HTML.replace("__PLAN__", json.dumps(plan, ensure_ascii=False)), encoding="utf-8")
    print("effect plan view ready:", OUT / "H_TY01_2.html")
    return 0

if __name__ == "__main__": raise SystemExit(main())
