# 历史交接 · 场景与特效研究

> 接续当前主线请先读[全剧情接续手册](STORY-PLAYBOOK.md)和[最新进展](PROGRESS.md)。以下轮次、目标与缺口只描述当时的研究。

> **后续更新**　现在使用 [万象图鉴](../dist/atlas/index.html)，构建与验证见 [ATLAS.md](ATLAS.md)。下方旧记录保留供追溯。旧 scene-browser 产物含跨区块索引错误，勿拿它作画面基线。

最后更新：2026-12-31。写入时本会话完成到第 **59 / 256** 轮；此前所有工作都留在本文件和 [PROGRESS.md](PROGRESS.md) 中。

> **当前 goal 状态：** `get_goal` 在本交接文件写入时返回 **null**。此前曾把“第 255 轮新开会话接续目标”的约定写入 goal revision 3，随后因过夜空闲进入 paused；本会话末尾再次查询时 goal 已不可见。**自动轮次不会继续。** 要继续工作，需要重新创建/恢复 goal；不得把 59 轮当成完成。

## 0. 一句话现状

已完成**全量清点、格式校验、清单、浏览器索引、阶段调度和 H_TY01_2 的局部状态采样**；**尚未完成原版级全量场景运行和 EFT/HEF 粒子特效播放**。场景浏览器是静态 BSP 几何 + diffuse + LightMap 查看器，不是原版玩法画面；H_TY01_2 状态页是方 quad 数值检查，不是原版特效。

## 1. 新 Agent 的交接步骤

1. 进入工作区 `D:\AstraProjects\Pal4Dos`，先读 [AGENTS.md](../AGENTS.md)、[PROGRESS.md](PROGRESS.md) 本文件顶部。上级约定见 `D:\AstraProjects\AGENTS.md`、`D:\Astra\tools\astra.js status`。
2. `get_goal`。若为 null 或 paused，先向用户确认/重新建立目标，再把下面的**完整目标文本**重新写入 goal。此前用户明确允许“到 255 轮新开会话”（写入过 goal revision 3），新会话里必须保留这条约定。
3. `node D:\Astra\tools\astra.js status`（有时 exit 1，但有正常输出）。
4. 先跑一次基线测试：`python -m unittest discover -s tests -p 'test_*.py' -q`（上次 **31 项通过**）。预览服务若不可用，在仓库根执行 `python -m http.server 19486 --bind 127.0.0.1 --directory dist`，浏览器打开 `http://127.0.0.1:19486/scene-browser/index.html`。
5. 选择下一步（见 §6）。不要重做已完成的清点；不要将任何占位/quad ／未验证的 3D 结果声明为“原版完整还原”。

### 要重建的 goal 目标文本

```text
彻夜持续推进 Pal4Dos 的仙剑四全量场景还原与法术特效还原：从本机原版数据完整清点并解析所有场景资源与地编（场景 CPK、关卡布局、地形高度/碰撞、寻路、物件地貌、光照天气、场景动画、触发器与场景脚本等），建立可复现的清单、加载与渲染流程并逐步接入项目；同时枚举仙术与特技的全部 EFFECT / TARGET_EF / AMF / AMD 等特效入口，解析 EFT/HEF 及依赖资源并实现可运行的原版法术特效播放（粒子、序列纹理、挂点、时序、配色、命中事件等）。每阶段更新 docs/PROGRESS、自动测试与无头浏览器实测截图，保持已有预览和战斗测试通过；不以占位或自绘效果冒充原版，未达到全量覆盖并验证前继续自动轮次，不作完成声明。会话续接约定：本会话到达第 255 轮时必须创建新会话来接续同一目标，防止第 256 轮上限后中断；新会话开头先读取 docs/PROGRESS.md、本目标原文及最近状态，确认仍未完成后继续，不可将轮数上限当作完成。若用户已明确允许新开会话，按该授权执行。
```

## 2. 已完成：场景数据与清单

- 场景解包到 `input/scene-original/`（被 git 忽略）：
  - `core/`: scenedata.cpk, palobject.cpk, script.cpk
  - `world/`: 34 个室外 CPK；`combatworld/`: 39 个战斗 CPK
  - 共 76 归档、16,605 文件、931 目录、2,166,985,195 解码字节。三组 manifest `--check` 通过。
- `docs/SCENE-INVENTORY.json/md`：scenedata 34 组、**328 个场景目录**；213 个有同名 world；**254 个 BSP**（world 214 + combatworld 40）。115 个 scenedata 无同名 world，其中 113 个有前缀候选写入 `SCENE-MATRIX.json` 的 `world_parent_candidate`（未确认加载语义）；Q07/N01、Q09/N04 无前缀候选。
- 全量分类清单（均在 `docs/SCENE-*.json`）：
  - GOB 3,874 条 / 17,870 XML 节点；NPC 1,054 条、CAM 2,364 条；路径 1,018 条 / 2,893 点；EVF 1,419 事件 / 9,455 属性；怪物 768 条；碰撞 floor/wall 各约 23 万 / 21 万三角面；BSP 材质贴图覆盖等。
  - `SCENE-MATRIX.md/json` 每场景汇总。
  - **两例非标准 CAM 文件**记录为错误数据：`Q02/N10b/npc01.cam`、`Q05/Q05/NPC002.cam`（284/286 可读；不要静默丢弃）。
- 主要工具：`tools/inventory_scene_assets.py`、`build_scene_matrix.py`、`inventory_scene_objects.py`、`inventory_scene_cameras_npcs.py`、`inventory_scene_paths.py`、`inventory_scene_events.py`、`inventory_scene_monsters.py`、`inventory_scene_collision.py`、`inventory_bsp_textures.py`。

### BSP 几何 / 材质 / 光照

- `tools/pal4_bsp.py`：全 254 BSP 的 header/plane/sector 计数校验，并读取 sector 三角形/顶点/UV/材质。**3,232,906 三角面、原始顶点 5,139,949、重映射后 3,084,963、33,843 材质组**；sector payload 全量校验过（无 fallback layout）。
- `docs/BSP-GEOMETRY.json`：254/254 `read_mesh` 成功；全 **33,843 个材质组**的 UV 数组与顶点等长。
  - UV0：33,720 组有非零；123 组全零；23 组含原始非有限位型（总计 236 个值）→**仅导出时归零**，不修改原 BSP。
  - UV1：30,500 组非零、3,343 组全零、非有限 0。
- 贴图：`docs/BSP-TEXTURE-COVERAGE.json`，材质名按 GB18030 解码后 7,113 条记录中 7,098 命中、15 缺、13 不同名，涉及 11 BSP；跨场景能补 12 个名字，只剩 `101_3`（actor 候选未确认）。
- 光照：`docs/BSP-LIGHTING.json`（249 个 `*_ltMap.cfg`，world 210 + combat 39，16-byte saturation RGB + brightness）。`docs/BSP-LIGHTMAPS.json`：250 BSP 有 lightmap 名、971 条每-BSP 名、511 不同名、883 同目录 DDS 命中、88 缺（20 个名）；6 个名字能跨场景找到候选，14 个找不到。**未接 UV 光照等式/调色验证**，只是 Three `MeshStandardMaterial.lightMap` + `texture.channel=1`。
- 全场景浏览器 `tools/build_scene_browser.py` → `dist/scene-browser/`（被忽略）：
  - 254 个 `meshes/mesh_*.json`，7,087 个 diffuse PNG，883 个 lightmap PNG（约 987 MB）。
  - 33,554 / 33,843 组有 diffuse；29,251 组有 lightmap；289 组无色块回退。
  - 带 GOB/NPC/路径标注（仅供 world 有标注的场景）。
  - 上次完整无头 Chrome 顺序加载：**254/254、0 console/page error、约 143s**，在 2026-12-31 修复取景/双面问题之后。记录在 `docs/SCENE-BROWSER-CHECK.json`。
- **2026-12-31 修复了用户反馈的“M08 挤在一起”**：
  - 材质默认由 `DoubleSide` 改 `FrontSide`（UI 有“双面材质”复选框）；
  - 相机按 vertical+horizontal FOV 以 aspect 拟合，并加滚轮缩放/重置视角；
  - 注意：M08 是室内战斗场景，外部环绕仍会看到被切开的墙/顶面，不是原版游戏视角。

## 3. 已完成：法术 / 特效清点与调度

- `docs/SPELL-INVENTORY.json/md`（`tools/inventory_spells.py`）：
  - Magic 143 行，TARGET_EF 126 条 / 45 唯一，全部命中；
  - Stunt 218 行，121 / 58 唯一，120 命中，唯一缺 `H_483_X01`（ID 15079 开山斧）；同目录仅有近似 `H_483_X01.1.eft`，**未确认可替代**；
  - Skill 700 行，EF 缺 `H_TY05_3`（无前缀相似文件），EF1 22 全命中。
- `docs/EFFECT-GRAPH-INVENTORY.json`（`inventory_effect_graphs.py`）：599 个 EFT/HEF（499 EFT + 100 HEF）全解析，0 error；94,130 节点、84,284 时间字段；9,619 纹理引用中 2,523 `未设置`、**3 条 `HY\113 拷贝.png`**（H_B14_X02.eft / H_XS011.eft / H_XS018.eft），其余无缺失。
  - `HY\113 拷贝.png` 在所有已解输入/安装目录/未解 CPK 成员名中均未找到；`113.dds`/`113.1.dds` 不能确认。不要冒充已解决。
- `docs/EFFECT-PLANS-SUMMARY.json`（`effect_plan_summary.py`）：499 EFT 有 Effect 组（HEF 无）；**1,919 组、10,488 个对象项、29,379 个任务**；TaskList 与 TaskParamList 长度不符 0。主要任务：Show 8,173、Hide 4,968、ChangeColor 4,710、Scale 3,413、PlayEffect 1,426、Position 1,030、StopEffect 993、Rotate 846 等。
- `tools/effect_scheduler.py`：按 OpenPAL4 `GomTaskContainer/ GOM task` phase 实现 60Hz 等待/运行/结束时间采样（wait_mode 1/2/3、wait_time、expect_time；负 expect 为无限）。已验证 H_TY01_2：
  - 根层 `H_TY01_2` 63 帧 / 1.05s；嵌套 `H_TY01_2.1` 75 帧 / 1.25s；32 任务到 phase 4。
- `docs/EFFECT-SCHEDULE-COVERAGE.json`：全 1,919 组中 **1,255 组有限完成**，**664 组含负 Expect 的常驻任务**（不是失败，需外部 Stop），其他失败 0；最长 `M_011.eft` 6,032 帧 / 100.533s。
- `docs/SPELL-EFFECT-JOIN.json`（`inventory_spell_effect_join.py`）：Magic 45/45 命中、Stunt 57/58 命中；Magic 目标图 1,906 引用、缺失 369 未设置 + 3 个 113 拷贝；Stunt 有图目标 1,641 引用、273 未设置。
- `docs/SPELL-SCHEDULE-COVERAGE.json`：Magic 45 个目标 366 组（273 有限 / 93 常驻；36 目标全有限）；Stunt 57 个有图目标 301 组（245 / 56；54 目标全有限）。
- H_TY01_2 状态采样（仅这一条，不是通用运行时）：
  - `docs/EFFECT-H_TY01_2-PLAN.json/md`：2 组、9 对象、32 任务。
  - `docs/EFFECT-H_TY01_2-SCHEDULE.json/md`：逐任务起止。
  - `docs/EFFECT-H_TY01_2-VISIBILITY.json`：7 个对象的候选可见窗（Show start → Hide start）。
  - `docs/EFFECT-H_TY01_2-SNAPSHOTS.json`：11 个时刻，active tasks、候选可见、Scale XYZ、8bit RGBA、对象5 rotation。对象5 初始旋转 [90,0,0]，其 Rotate_y/z=600°/s，t=0.2 约 [90,109.9998,109.9998]。
  - `dist/effect-preview/H_TY01_2.html`（`build_effect_state_view.py`）：可看 11 个状态；用真实尺寸（Strip50×50×scale、BillBoard32×32、粒子15×40）绘 **方 quad**，**不是条带/粒子拓扑，不是原版渲染**。
  - `dist/effect-plan/H_TY01_2.html`（`build_effect_plan_view.py`）：任务表。
- AMF/AMD（`inventory_action_metadata.py` → `docs/ACTION-METADATA-INVENTORY.json`）：
  - 624 AMF，全部仅通过魔数头校验（`_pal4__Actor__Action_Message_File__`），**命令流未完整解码**；
  - 131 AMD，字符串邻接提取 **178 条 `effect→bind→hook`**，全部命中 EFT/HEF；另有 1 条无前导名的伪三元组单列；钩子 pos124、rhand25、lhand11、mouth6、chest2、eye1、head1、RHWeapon6、LHWeapon2。只是字符串级，不是二进制级/帧时序。

## 4. 预览入口（服务在跑时）

服务：`python -m http.server 19486 --bind 127.0.0.1 --directory dist`（仓库根，后台运行）。

- `http://127.0.0.1:19486/scene-browser/index.html` — 全 254 BSP，下拉，环视/滚轮缩放，GOB/NPC/路径标注；静态几何，未做完整碰撞/脚本/角色。
- `http://127.0.0.1:19486/bsp-preview/index.html` — Q01 细查（19,764 三角/139 组/48 GOB/4 NPC）。
- `http://127.0.0.1:19486/effect-preview/H_TY01_2.html` — H_TY01_2 11 点状态 quad 可视化（不是粒子回放）。
- `http://127.0.0.1:19486/effect-plan/H_TY01_2.html` — H_TY01_2 任务/时间计划。
- `http://127.0.0.1:19486/ui-effect-sample/index.html` — 101 飞羽箭 UI/特效资源样本，自包含、不是动画。
- 既有旧入口：`/preview/index.html`（角色原包预览）、`/battle/index.html`（松溪渡·仙山试剑）。

## 5. 构建 / 回归

- Python 单元测试：`python -m unittest discover -s tests -p 'test_*.py' -q`；上次完整跑 **31 项通过**。改 JSON 数值要同步 `tests/test_pal4_bsp.py`、`tests/test_spell_inventory.py`。
- 重建场景浏览器：`python tools/build_scene_browser.py`（约 15-30s；重转贴图更久）。会写 `dist/scene-browser/`。
- 重建 Q01：`python tools/build_bsp_preview.py`。
- 重建 BSP 统计：`python tools/validate_bsp_meshes.py`。
- 重建 H_TY01_2：顺序运行 `effect_plan.py` → `effect_scheduler.py` → `effect_visibility.py` → `effect_state_snapshots.py` → `build_effect_state_view.py`；任务页 `build_effect_plan_view.py`。
- 重建全量特效清单：`inventory_effect_graphs.py`、`effect_plan_summary.py`、`inventory_spell_effect_join.py`、`effect_schedule_coverage.py`、`spell_schedule_coverage.py`、`inventory_action_metadata.py`。
- Playwright 位于 `docs/.local/browser-test/node_modules`（必须在那个目录运行 inline Node，才能 import `playwright-core`）；Chrome 路径 `C:/Program Files/Google/Chrome/Application/chrome.exe`；常用 flags：`--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --disable-gpu-sandbox`。历史上验收脚本多为 inline node、未落成持久 `.mjs`，如要重复使用建议新增一个。
- 254 场景加载验证方法：打开页面 await `window.__sceneBrowser.ready===true` → 遍历 `#sel option` 的 value → selectOption → waitForFunction `window.__sceneBrowser.currentId===id` → 统计 error；M08 可用 `combatworld/m08/M08/M08.bsp` 复现取景测试。
- `docs/.local/`、`input/`、`dist/` 被 git 忽略；不要依赖 git 保存。当前主仓很多文件 untracked，完成时以文件系统为准。

## 6. 未完成 / 下一步建议（按优先级）

1. **通用 EFT 运行时仍是最大空白**：目前只有时间阶段 + H_TY01_2 的 Scale/alpha/rotation 数值采样及 quad 近似。需要先读 `OpenPAL4/docs/runtime/EFFECT_TASKS.md`、`EFFECT_SEQUENCE.md`、`EFFECT_BILLBOARD.md`、`EFFECT_PARTICLES.md`、`EFFECT_STRIP.md`，把视觉对象状态机、挂点/父级矩阵、对象类型（BillBoard/Strip/RtkPrtStdAtomic）接上；不要用 quad 页冒充原版。HEF 也还没做浏览器播放器。
2. **AMD 还未完整二进制解析**：当前只是可打印字符串邻接；要对照 OpenPAL4 的 AMF/AMD 代码拿到 command/frame timing，再接 `hook_ef_*`；AMF command stream 也未解。
3. **场景侧**：GOB/NPC/路径只是点/线标注；缺真实角色模型实例化、实例变换、碰撞射线/寻路、EVF 触发、场景脚本、动画、天气、完整 camera / 出生点；lightMap 只是 Three 标准着色，没与原版光照等式/相机截图逐像素对照。M08 外部环绕不等于原版游戏内画面。
4. **待解决缺口**：`HY\113 拷贝.png`（3 条引用，未找到）、`H_483_X01`（仅有 .1 候选）、`H_TY05_3`（无相似）、`101_3` diffuse（仅 actor 候选）、lightmap 88 条/20 名称未命中（6 个跨场景候选、14 个没找到）。
5. 优化：把 254 无头 sweep 落成可复用脚本；把当前 143s 测量和 31 测试保持基线；UI 修复后已全量过。

## 7. 重要提醒 / 已纠正的坑

- 曾经“挂上 diffuse”时忘保留 UV0，实际只是常量纹理；后已修。非有限 UV 是原 BSP 里存在的位型，导出为 JSON 前须归零（否则 `JSON.parse` 在 `world/m01/2/2.bsp` 等 12 BSP 236 值处失败），**不要改源 BSP**。
- `MeshStandardMaterial.lightMap` 必须 `texture.channel=1` 才会使用 UV1，否则会默认用 uv0 仍有效果但错误。
- 之前相机只按 vertical FOV 拟合、`DoubleSide` 造成“M08 挤成一团”，2026-12-31 已改（见上）。默认 `FrontSide` 是更像 BSP 裁面，但方向未逐三角形与原版裁定对照；页面提供双面切换用于检查。
- H_TY01_2 的 `Attr_Task_ChangeColor_Alpha=1` 是保留当前 RGB 的布尔，不是 alpha 初始值；起点从对象当前色/`InitializeProgress` 来。不要凭字段猜。
- EFT/HEF 共 599 文件；HEF 100 个没有 `Effect` 节点（不用误报缺失）。
- 不要用 `sandbox_permissions`（审批禁用）。
- 测试/文档有并发 agent 先例：改 `docs/PROGRESS.md` 前先看当前顶部，避免覆盖别人新增的轮次。

## 8. 核心产物路径

- 场景：`docs/SCENE-INVENTORY.*`, `SCENE-MATRIX.*`, `SCENE-OBJECTS*`, `SCENE-CAM-NPCS*`, `SCENE-PATHWAYS*`, `SCENE-EVENTS*`, `SCENE-MONSTERS*`, `SCENE-COLLISION*`, `BSP-INVENTORY*`, `BSP-GEOMETRY.json`, `BSP-TEXTURE-COVERAGE.*`, `BSP-LIGHTING.json`, `BSP-LIGHTMAPS.json`, `SCENE-BROWSER-CHECK.json`。
- 法术：`docs/SPELL-INVENTORY.*`, `EFFECT-GRAPH-INVENTORY.*`, `EFFECT-PLANS-SUMMARY.json`, `EFFECT-SCHEDULE-COVERAGE.json`, `SPELL-EFFECT-JOIN.json`, `SPELL-SCHEDULE-COVERAGE.json`, `EFFECT-H_TY01_2-*`, `ACTION-METADATA-INVENTORY.json`, `EFFECT-RUNTIME-PLAN.md`。
- 工具：`tools/pal4_bsp.py`, `tools/build_scene_browser.py`, `tools/build_bsp_preview.py`, `tools/effect_scheduler.py`, `tools/effect_state_snapshots.py`, `tools/build_effect_state_view.py`, `tools/effect_plan.py`, `tools/inventory_*`。
- 预览：`dist/scene-browser/`, `dist/bsp-preview/`, `dist/effect-preview/H_TY01_2.html`, `dist/effect-plan/H_TY01_2.html`, `dist/ui-effect-sample/`；截图在 `docs/.local/`。
