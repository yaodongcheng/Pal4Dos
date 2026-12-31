# 全剧情接续手册

> **以下是 2559890 的历史样板教程。** 当时限定的首个任务已经完成。当前工作按 [DSFlash 全地图生产手册](DSFLASH.md) 和 [剧情系统](story/RUNTIME.md) 执行，每段自测后继续可做的下一项。不要照下面的旧教程再写独立播放器。

本机根目录是 `D:\AstraProjects\Pal4Dos`。目标是用本机提供的《仙剑四》资料，让玩家能按原剧情经历事件、走位、对话和战斗。**先做青鸾峰开场的一个完整事件，跑通后逐段扩展。** 现有琼华篇保留为可选、可回归的样板。默认按原作主线推进，支线和小剧情同时登记触发条件，按可达顺序另行验证，不能把互斥分支串成同一次游玩。

## 1. 第一次开工，先看成品

先读根目录和上级的 `AGENTS.md`、`README.md`、`docs/PROGRESS.md` 顶部、[琼华终战](QIONGHUA.md)。以下在项目根目录用 PowerShell 执行。工作树若有别人的修改，保留并标明。

```powershell
node D:\Astra\tools\astra.js status
git status -sb
node --test tests/battle.test.mjs tests/battle_party.test.mjs
```

1. 打开 `dist/Pal4Dos.html`，从「新的开始」看前山。先完整看虚凉入场，再切换 C、重播 V、滚轮回看、Esc 跳过。测试 J 重温后是否回到原来的战斗位置。再从「旧的回忆」进「兄弟阋墙」看多角色对白转战斗。入口缺失时看[重建说明](REBUILD.md)。
2. 用 `dist/atlas/index.html` 搜青鸾峰，看分区、模型、动画。图鉴能打开静态地图，只能证明资源可读。新剧情一定要在真实游戏入口中可进入、可操作、可退出。
3. 在本机核对样板数据。下面的脚本只读文件，不导出对白。

```powershell
@'
import json
from pathlib import Path
d = json.loads(Path('dist/battle/chapter.json').read_bytes())
rows = [r for lines in d['lines'].values() for r in lines]
cues = d['cues']
assert len(rows) == len(cues) == len({r[0] for r in rows}) == 257
assert sum(bool(c['voice']) for c in cues.values()) == 247
assert sum(len(c['actions']) for c in cues.values()) == 103
for key in ('32', '35', '38'):
    c = cues[key]
    print(key, c['sequence'], c['camera']['id'], c['places']['485Z'], c['walk'].get('485Z'))
'@ | python -B -
```

| 样板事件 | 应观察到的事实 |
| --- | --- |
| gate 的 cue 32，语音序号 46623 | 虚凉 485Z 有出生点，尚未登场。画面是天河、菱纱、紫英三人 |
| cue 35，46624 | 虚凉显身喊话，仍在原始出生点 |
| cue 38，46625 | `walk` 留有起点，从约 (12241, −14289) 走到 (12368, −14380)。镜头从 1/MC001/020 换至 1/MC001/003 |
| 对白结束 | 紫英单挑，另两人退到场边。看场地、人物、朝向和镜头过渡，不能切回默认战斗出生点 |

**cue 键、语音号、模型号、场景内实例名是四种不同编号。** 同一人可有不同造型，同模型可出现多个 NPC，同一文本可以说两次。不要用名字或文本充当事件主键。

## 2. 第一个任务只做青鸾峰新游戏入口

本机已检查 `input/story/script` 下有 M01–M20、Q01–Q14、script、worldMap、Music 共 37 份 CSB。34 份编号文件是地图脚本，文件编号没有给出剧情次序。`input/scene-original/core/script` 也有同名资料，已比对 script、Q01、M19 的 CSB 在两处相同。以 `input/story/script` 为当前构建源。

| 要查什么 | 先打开什么 | 要产出什么 |
| --- | --- | --- |
| 新游戏如何进场 | `script.csb` 的 `NewGame`，再查 `Q01.csb` 中的 `Q01_Q01_init`、`Q01_N01_init` | 记下实际调用、地图和分区、前置标志、进入和结束条件。按指令确认执行顺序和后继事件 |
| 房间与室外 | `input/scene-original/world/q01/N01/N01.bsp`、`world/q01/Q01/Q01.bsp`（同一根目录） | 标出当前场景用哪份 BSP、哪些材质、光照图、对象，室内外各自的坐标变换 |
| 事件与摆位 | `input/scene-original/core/scenedata/Q01/N01/` 和同级 `Q01/` | 查 `*.evf`、`npcInfo.npc`、`GameObjs.gob`、`*.cam`、`pathway.pwy`、`mstInfo.mst`。在 `docs/SCENE-MATRIX.json` 里 group 是小写 `q01`。N01 有 2 个事件、1 个 NPC、5 份 CAM，室外 Q01 有 13 个事件、4 个 NPC、5 份 CAM |
| 对白和角色 | CSB 的实际调用、`gamedata/PALSound`、`input/original/PALActor` 和 `input/original/database/Pal4db.db` | 逐句关联说话者实例、配音、动作和机位；列出找不到的资源和原因 |
| 格式疑点 | `OpenPAL4/docs/runtime/CSB_RUNTIME.md`、`SCRIPT_IMMEDIATE.md`、`OpenPAL4/game/core/scripting/csb.cpp`、`csb_execution.cpp` | 核对头、类型、函数、指令宽度、跳转、等待。参考仓库里 NewGame 和两段 init 有步进记录，不能把参考测试当作本项目已实机跑通 |

**第一批交付**应从一个可选入口进入新游戏开场，走到第一个可交互节点或转场，并交接控制权。若该段含影片、独白或无战斗内容，保留它们的实际顺序。缺片先登记，不能给开场虚构一场战斗。不要用 `M01` 山洞替代青鸾峰，也不要把 `func2001` 当成所有地图的开头。

## 3. 每一段按以下顺序实现

### ① 建事件表，先确认脚本跑哪条路

在 `docs/story/` 按地图分文件，以下表头可直接复制。一行对应一次事件调用。明确入口、出口和证据后再做演出。

| 事件键 | 来源文件、函数、指令偏移 | 前置标志或选择 | 场景/分区 | 在场实例 | 对白/语音/动作/机位数 | 后继与写入标志 | 缺口 | 状态及证据 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 启动 | script.csb · NewGame | 新游戏 | 待读取调用 | 待查 | 待查 | 查 Q01 初始化 | 尚未接入 | 已定位文件 |

- 入口从 NewGame、进图、调查、碰撞、对话、战斗返回等实际触发处来。按状态确定分支，记录跳转、跨图、等待、并发、循环、任务标志和选项。保留未选分支的独立测试存档或确定性起点。
- 每句用“地图 / 分区 / 函数 / 指令位置 / 本次执行序号”区分。运行时可另映射为短键。对照调用次数和输出条数，重复对白不可去重。出现未知指令先报文件、函数、偏移，保留原始证据。无法确认走向时标阻塞，继续查独立片段，不能猜一个出口。
- `tools/chapter.py:m19_calls` 只识别当前版本 M19 的部分字面调用。它写死了 130 字节起点、10 个函数、712 个池项和两段函数名。本机同一位置的 4 字节在 script、Q01、M19 分别是 1、31、10。**不要全局替换 M19 为 Q01，不要删除格式断言强行通过。** 新内容需按实际结构读表，明确字节偏移与虚拟机位置的差别。先让现有五段对照通过，再逐步抽出共用读取器。

### ② 建每句快照

- 照 `tools/chapter.py:dialogue` 组织 `lines[tag] = [[cueId, who, text], …]`，`cues[cueId]` 保存 `sequence, voice, places, walk, runs, actions, holds, camera, fromCamera, effects`。主线和可选事件用独立命名空间。多实例用场景实例号作键，另存模型号。图鉴和本地录屏用于比对，缺失证据明确标手调。
- 从 NPC 文件读初始位置，再逐条应用脚本移动、转身、进出场、动作、特效和镜头。M19 的 `places` 顺序是 `[x,z,yaw,visible,y]`，`walk` 存 `[x,z,y]` 起点。每句深复制。回看和跳过要能从快照恢复，不重发奖励、选择或战斗。
- M19 已核对的调用号可作线索。240 为对白，245/272 为角色与 NPC 动作，257/258 为玩家走跑，269/270 为 NPC 走跑，287/288/290 为镜头组、镜头和等待。先核对参数顺序和分支，再解释调用。非静默对白缺音频需要登记并报错。不要为缺失段伪造配音或台词。

### ③ 接场景、动作和机位

- 参考 `tools/chapter.py:build_map`、`tools/pal4_bsp.py:read_mesh`、`src/battle/m19.mjs:storyWorld`。用原剧情 world、光照图、物件、地表高程，战斗调试用 combatworld 不作为剧情默认地图。`build_map` 现有 `code[-1]` 只适合特定编号，要改成明确的地图和分区参数。`tools/build_battle.py` 里角色、变体、头像、动作清单也要按事件增加。
- `blocking` 的原点和旋转为琼华专用。新场景先用三个已知地标对齐地面、角色和 CAM 目标，统一转换位置、朝向、距离。`sceneShot`、`dialogueStage` 里读取 `camera.id[0]` 等单字符的方法不能表示 N01。改为显式场景键。没有机位的事件要有经过验证的继承或默认机位。
- `src/battle/main.mjs:dialogueStage` 负责走跑、转身、动作和等待。一次性手势播一次，AMF HOLD 保持到解除，不能因长对白反复挥手。不同角色可并发。同一角色串行。不能为了构图动态隐藏演员。必要站位调整保留 `scriptPlaces`，另记原因与录像时刻。不要复制 `PEAK_MARKS`。
- `src/battle/chapter.mjs:campaign / playSequence` 管菜单、对白、下一位接话、历史、镜头、音乐和退出。沿用现有 UI。新章节需要数据驱动的演员表和后继关系，不能沿用四场固定的 `order`、`speakers` 或默认全队在场。无战斗事件走自己的出口，不要为了复用 `game.start` 强行进战斗。

### ④ 战斗只在原剧情要求时触发

- 读 `mstInfo.mst`、怪物表和实际脚本触发。核对参战者、旁观者、胜败与逃跑条件，战后返回各自分支。参考 `main.mjs:deploy`、`battle.mjs:chapters / Battle.start / check / nextStage`、`summit.mjs`。同场地继承最后一帧的角色实例、朝向和坐标，必要移动要演出来。不能用切黑掩饰换场，不能把原故事强制失败改成普通全歼。
- 保留 AP、双甲、回合、地表与寻路规则。特技按原角色拥有，五灵仙术加点后用书学习；不要恢复原型技能。施法复用 `casting.mjs` 和 `tools/battle_spells.mjs`，瞄准可取消，首击仅结算一次。跨事件保存队伍、物品、习得技能和剧情标志，回看不得改写。当前 M19 没有跨次存档，新增持久化要另测。
- `tools/standalone.py` 依赖构建清单，新增文件要显式登记。M19 的单页已约 344 MB，扩章先按章节分包并按需加载，保留原入口作回归；避免把所有地图、配音和视频塞进同一个 HTML。

### ⑤ 每段验收后再扩下一段

1. 对照来源逐项列出“预期 / 已绑定 / 缺失 / 手调”。必须核对分支是否可达、每句前后的动作、配音停止和镜头等待，不能只比总数。
2. 从真实菜单进场，分别走正常、快进、跳过、回看和自动。检查切镜头、重复台词、连续两句同人发言、无声句、重进场和战后返回。若有战斗，截最后一句、交战首帧、第一回合和战后首句。至少在宽屏和窄屏各看一遍，确认不遮人、不穿地、不跳位。截图和参考录屏只放 `docs/.local/story/` 或 `input/video/`。
3. 为新段补一个独立浏览器测试，参考 `tools/transition_browser.mjs` 和 `tools/boss_dialogue_browser.mjs`，从页面入口触发而非直接改最终状态。现有脚本只测 M19。用以下命令保住旧功能。

```powershell
npm run check
npm run test:m19
npm run test:transition
npm run test:boss
python -B -m unittest discover -s tests -p 'test_*.py' -q
node D:\Astra\tools\astra.js status
```

4. 更新事件表和 `docs/PROGRESS.md`。按“已定位 → 已解析 → 已接入 → 实机核对 → 用户确认”分别登记。单段提交只选源码、配置、测试、文档和项目自制素材。原版文件、录屏、剧本全文、生成物、OpenPAL4 和引擎工作树留在本机。通用机制先查 Astra，按 AGENTS 处理。
5. 每次交接写清本次入口、结束条件、实际改动、证据、通过和未通过项、下一事件键及触发方式。地图数、台词数、图鉴覆盖率均不能充当全剧情完成率。
