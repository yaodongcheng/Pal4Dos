"""Build the local review book from the design tables and the project's supplied art."""
import base64,json,re
from pathlib import Path
here=Path(__file__).resolve().parent
docs=here.parent
root=docs.parent
local=docs/'.local'
out=local/'ui'
def read(path):return path.read_text(encoding='utf-8-sig')
def uri(path):
    mime={'jpg':'jpeg','svg':'svg+xml'}.get(path.suffix[1:],path.suffix[1:])
    return 'data:image/'+mime+';base64,'+base64.b64encode(path.read_bytes()).decode()
md=read(docs/'COMBAT-DESIGN.md')
skills=[]
family=''
trees=[]
statuses=[]
terrain=[]
for line in md.splitlines():
    if line.startswith('### 逐招 · '):family=line[9:].strip()
    if not line.startswith('|'):continue
    cols=[c.strip() for c in line.split('|')[1:-1]]
    if len(cols)==6 and cols[0].isdecimal():
        skills.append([family,int(cols[0]),*cols[1:]])
    if len(cols)==4 and cols[0] in '猎手 游猎 勇武 身法 奇袭 机巧 仁心 灵音 幻梦 守心 剑诀 御剑'.split():
        trees.append([cols[0],*[v.split('。',1) for v in cols[1:]]])
    if len(cols)==3 and cols[0] in ('湿身／寒冷','冻结／眠','定身／麻痹','减速／加速','燃烧／中毒','增武／增防／降防','天玄五音／天雷空破','镜／刃风壁','壁／界／宁','隐／生','格挡／五灵归宗'):
        statuses.append(cols)
    if len(cols)==4 and cols[1] in ('强风','强火','雷'):terrain.append(cols)
assert (len(skills),len(trees),len(statuses),len(terrain))==(67,12,11,5)
print([s[0] for s in skills[::6]])
raw={s['id']:dict(s['source'],name=s['name']) for s in json.loads(read(docs/'HERO-SKILLS.json'))['skills'] if 5000<=s['id']<5030}
assets={p.stem:uri(p) for p in (root/'assets/battle').iterdir() if p.suffix in ['.png','.svg'] and p.stem not in ['river']}
assets.update({img:uri(out/(img+'.jpg')) for img in ['field','safe']})
source=read(here/'cases.js')
shots={s:uri(local/s) for s in set(re.findall(r"'([a-z0-9-]+/[\w.-]+\.(?:jpg|png))'",source))}
bundle=dict(skills=skills,trees=trees,statuses=statuses,terrain=terrain,raw=raw,assets=assets,shots=shots)
css=read(root/'src/battle/battle.css')+'\n'+read(root/'src/battle/windows.css')
base=read(out/'base.js')+';\n'+read(out/'templates.js')+';\n'
rules=read(root/'src/battle/learning.mjs').replace('export function spellStudy','function spellStudy')
page=read(here/'reader.html')
page=page.replace('/*CATALOG*/',base+'const DB='+json.dumps(bundle,ensure_ascii=False)+';\n'+source).replace('/*ENGINE*/',json.dumps(css,ensure_ascii=False)).replace('/*RENDER*/',json.dumps(rules+'\n'+read(here/'screens.js'),ensure_ascii=False))
dest=local/'V1-UI.html'
dest.write_text(page,encoding='utf8')
print(dest,dest.stat().st_size,len(shots))
