# 剧情与系统分工

## 系统负责人

- [x] 本机 CSB 调用、返回、旗标、跨图初始化、按输入状态编译、逐句回看、按事件结算、跨图读档。入口 `tools/pal4_story.py`、`tools/story_routes.py`、`src/opening/main.mjs`。
- [x] `src/battle/growth.mjs` 接入 `Battle` 的初始能力和胜利奖励。`sample` 保留琼华和战术样板的原始平衡。`journey` 从空特技、空书库、零自由点起步，等待明确的投放配置。两个模式都不预学仙术。`grant(game, sourceId, {heroes, books})` 一次性校验整批输入，特技限制归属，仙术书发到共享书库。角色自行分配五灵、消耗书、记忆，战斗入口仍检查归属和记忆。`rewards[stage]` 支持胜利投放，同一战斗实例内来源去重。没有给正式剧情配置额外奖励。测试见 `tests/story.test.mjs`，原有战斗测试同时保留。
- [ ] 优先接 M01 首战与教学。`M01/1`，旗标 0 为 10600，`ev_M01_1_7 → func2003`。执行 `npm run story:queue`，看 `blocked.request` 和 `beforeStop`。脚本会回到 Q01，再返回 M01。首战敌人 2579、2580、2580，战后打开教程与五灵学习。原脚本会循环查询 `giCheckMagicMastered()`。只有实际完成学习才能放行。第二场敌人 2602、2580、2580。关卡数据和结果不能直接套 M19。
- [ ] `Program.execute` 在 Python 中保留调用栈，战斗和未绑定查询触发暂停。`tests/test_story.py` 通过模拟响应测试两次战斗、第一次未学习、再次检查和结尾 11100。浏览器目前只接确定路径，未接两场战斗与跨包恢复。接续要让浏览器读取真实战果、属性、学习和队伍，保留失败、重试及战后分支。没有确认过的剧情条件必须继续阻止通行。禁止把测试中的反馈当成玩家结果。
- [ ] 另外两种输入是 Q01/Q01 物件 1、2 的 `giPlayerCurrentGetPosY()` 以及 Q01/N01 的 `giSelectDialogGetLastSelect()`。没有剧情选择和高度采样结果时不代填。
- [ ] 画面与操作待完善。地图按钮可直接触发已登记事件，E 为原始点附近的距离判定。尚无完整 EVF 体积碰撞、导航和镜头避障。类型 0 GOB 用静态 DFF 和变体贴图，旋转、材质和非零类型未全核对。`giEffectPlayWithPlayer` 使用共用 EFT 播放层跟随角色根，未核对特殊挂点和全部音响。机关、计时器、复杂 CG、教程、系统授权和 AMF 事件仍有缺口。`state.approximate` 记录近似处理的一部分。两段 Bink 原片仍缺。
- [ ] 规模扩展。网页散文件按需读取 BSP，已加载的分区常驻，角色骨骼和已登记资源仍会预载。当前独立 HTML 只用于这批样板。长期需要跨包存档迁移、场景资源回收和按章装载。当前存档保存在相同版本、同一浏览器入口的 localStorage，重新构建改变版本时不自动迁移。

## DSFlash 内容负责人

按 [生产手册](../DSFLASH.md) 维护章节片段、触发条件、地标、人物、声画核对、地图材料缺口及分支证据。不要改系统规则和共享脚本。每个新问题追加一行，明确哪些路径可独立推进。

| 分区 / 旗标 | 事件和代码位置 | 输入及预期 | 现状 / 复现 | 可继续的独立内容 |
| --- | --- | --- | --- | --- |
| M01/1 · 10600 | ev_M01_1_7，经 Q01 返回 M01 | 战斗配置与教学 | `npm run story:queue` 的 battle 请求 | 折返、劝返、再入洞与树屋往返已接；M02 两图已登记，全图 139 份已导出、75 份缺图，见 [MAPS](MAPS.md) |
| M18/1、Q05/Q05 | cover01、ev_Q05_Q05_13 | 查函数来源 | `npm run story:scan` 有两条本模块未匹配 | 其他触发点 |
| Q01/Q01 · 10201、10300 | `ev_Q01_Q01_8` 正常逐句 `giPlayerWalkTo` 等待 | 见下方等待窗口请求 | `test:story -- --trigger ev_Q01_Q01_8 10300` 单条超时；10400/10600 通过 | 其他地图静态导出、M02 两图登记与测试 |

### 2026-12-31 · Q01/Q01 下山劝返在 10201、10300 的逐句等待超时

- **地图及入口：** `Q01/Q01`，`ev_Q01_Q01_8`（`Q01.evf` 文件偏移 5376，`func2007`）在旗标 `0=10201`、`0=10300` 时。路由算法已能把两个候选展开为同样的 9 步、1 句，当前没有把这两条加入可达路线；10400、10600 的同事件正常测试通过，不受此条阻塞。
- **函数、参数与预期：** `Q01.csb/func2007` 的 `giPlayerWalkTo(0,-3045.650390625,-410.80169677734375,490.8476867675781,true)`，VM 102 / file 45158；应走到边界、转向 26、显示 `101C` 的一句无录音对白并解控。脚本前置仅取决于剧情值不是 20200，无旗标写入。
- **报错与当前现象：** `npm run test:story -- --trigger ev_Q01_Q01_8 10300`（10201 同样）在正常速度下等待约 60 秒抛 `Error: 剧情等待超时`（`src/opening/main.mjs` 的 `until` 固定 60000 ms）；随后外层 90 秒等待也超时。失败时状态为 `scene=Q01, story=10300, locked=true, finished=false, unsupported=[]`，玩家最终已到目标点。`npm run test:story -- --trigger ev_Q01_Q01_8 10400` 和 `... 10600` 通过；`npm run test:story:all` 的快速结算也通过。原因范围是软件渲染低帧率下帧步上限 0.1 秒，使约 2650 原单位（约 40.7 模拟秒）的直线移动墙钟耗时超过 60 秒，不是脚本指令缺失。不得用改写参数量、直接置完成或强制解锁来绕过。
- **受影响路线与独立内容：** 仅阻止 Q01 下山劝返在 10201 / 10300 的“正常速度”新增路线；不影响 10400/10600 已接入分支，不影响 M01 首战缺口登记，也不影响独立地图场景整理。系统处理后可重新执行 `npm run story:queue` 核对这两条候选，再补条件与浏览器逐句回归。

### 2026-12-31 · M02 紫云架：上游到图链、计时器与通往太平村的服务

- **地图及入口：** `M02/1`「紫云架顶部」、`M02/3`「紫云架底部」已按 `maps-all.json` 与 `story:maps --group M02 --export` 检查并登记 `scenes`；两区无缺图、无推断 CAM、无 NPC，各 12 只隐藏怪物。没有加路线，故当前不能从游戏进入 M02。
- **上游阻断（已有首战请求的具体后续）：** 真正的到图链是 `M01/1 · 10600` 的 `ev_M01_1_7 → M01.csb/func2003` 两场战斗与 `giCheckMagicMastered()` 学习检查到 11100，再 `M01/1 func1001` 到 M01/3（11400）、回 `Q01/Q01` 的 `ev_Q01_Q01_1 → func1001` 进入 N02 55 句到 11500，最后由 `Q01/Q01` 的 `ev_Q01_Q01_6 → func1004 → func2005` 写 20200、`giArenaLoad("M02","1","",false)`。前段无法取得真实战果/学习结果之前，不把 11500 或 M02 设为可达。
- **M02 到 Q02 缺口：** `M02/3` 的 `ev_M02_3_1 → M02.csb/func1004`（VM 1340 / file 4138）在旗标 0=20200 时展开 236 步、34 句并在 `Q02.csb/func2001` 写 20300。步骤含播放器尚未绑定的 `giGrantSmithSystem`、`giPlayerCurrentSetVisible`、`giPlayerOutTeam`；Q02/Q02 场景也尚未进入 `scenes`。系统补齐服务与按 Q02 场景登记后，才可按真实 20200 状态接入并逐句验证。
- **计时器缺口：** `M02_1_init` / `M02_3_init` 都发出 `giTimeScript(180,"func9001")`（VM 86 / file 243、671）。`Program` 直接执行 `M02.csb/func9001` 报 `M02.csb/func9001 vm=16 file=4715 unsupported opcode 109 ALLOC`。当前运行器只登记 `giTimeScript` 并不执行计时回调。需系统支持或明确受限范围；不把空计时器当作已还原，也不在内容侧填结果。
- **最短复现：** `npm run story:queue`（当前仍 13 状态 / 24 路线，M02 不出现）；`npm run story:maps -- --group M02 --export`（2 世界、0 缺失、2 导出）；`python -B -c "import sys; sys.path.insert(0,'tools'); from pal4_story import Program; Program({0:20200}).run('M02','func1004')"`（可展开但含未绑定服务）；`Program({0:20200}).run('M02','func9001')`（ALLOC 错）。
- **受影响路线与独立项：** 阻塞 M02/1→M02/3→Q02、M02 内部往返回 Q01 的正式 routes；已独立完成 M02 两图导出、Scene 名称核对、场景登记、打包、分支与素材审计，并可继续其他组的同格式静态制图。不得把 `Q01/Q01 · 10600` 直接接到 `ev_Q01_Q01_7` 提前开放下山，也不得把 `M02/3` 的 34 句手填成无服务的空路径。

### 2026-12-31 · 共用 BSP 的多分段地图静态索引遗漏

- **范围与证据：** `story_maps.audit` 与 `story_routes.scan` 只查 `scenedata/<组>/<BSP 目录同名>`。原版 Scene 表有 35 个 BSP 目录与额外子分段共用 BSP，例如 `M06/1` 实际包含 `1a`–`1e` 五间、14 个 EVF/GOB 入口和 `M06_1A_init`–`M06_1E_init`，`maps-all` 却记 `triggers=0`；`Q02/N08` 还共享 `N08a`，`Q09/N01` 共享 `N01Y`。按 Scene 表展开（但有独立同名 BSP 的夜间/变体段不重复计入）后，214 份 BSP 对应 1003 条 EVF/GOB，而 `maps-all` 汇总为 869 条：35 行少 134 条。`story:scan` 的 118 条初始化清单按文件夹名大小写精确匹配，125 个 `*_init` 函数中漏 `M07_10A/B/C_init`、`M07_11A/B_init`、`Q04_CN05C_init`、`N06_Q13_init` 共 7 条。
- **影响：** 当前可达的 Q01/M01 不受影响；上游将来到达 M06、M07/10–11、Q02/N08–N10、Q03 部分客房、Q04/CN05 等 35 行时，直接依赖 `queue.json`/`maps-all.triggers` 会漏入口与初始化，进而把不完整检查误当作无资产问题。`giArenaLoad` 在多分段场景如何选择具体 `_init` 也需按原版规则验证，不能猜一个函数。
- **独立处理与状态：** [全图原始入口索引](MAPS-ENTRIES.md) 已用本机 Scene 表与 EVF/GOB 只读展开列出分段入口，作为内容制图记录；没有改共享索引、CSV/queue 语义或强行开放地图。`story:maps --group ... --export` 仍只导出 BSP 目录同名资源，35 行子分段资产是否与 BSP 对应需在有真实入口时核对。待系统负责人扩展索引并复核后，再更新 `maps-all`/`story:scan` 的统计与路线候选。

### 2026-12-31 · 单文件开场包容量到顶，剩余地图无法继续登记

- **范围与实测：** 按分组登记清洁且 Scene 名唯一的场景后，60 场景包为 484,184,880 字节、2,132 个归档文件，`npm run test:story:all` 通过；同一配置再加 Q04 的 20 个安全场景到 80 场景，`npm run build:opening` 生成 610,542,471 字节 / 2,953 文件的单页，但 Chrome 加载时启动脚本未执行、`script[type=importmap]` 不存在、`window.openingView` 未定义，页面报 `TypeError: Failed to resolve module specifier "opening/main.mjs"`，`test:story:all` 超时。缩减到 74 场景 / 532,661,480 字节后通过，再加入 Q06/QN04、Q11/Q11Z、Q12/Q12 到当前 77 场景、535,871,597 字节 / 2,500 个归档文件，`test:story:all` 仍通过；再加 Q07/N02 到 78 场景 / 538,138,388 字节就复现同一启动失败（无 import map、无 `openingView`）。距约 512 MiB 源文本上限的字符余量已不足 1 MB；未再为了塞地图而删减或替换原脚本。
- **当前影响：** 139 个无缺图场景只登记了 77 个；剩余 62 个都不能加入现有单页，包括 Q07/N02、Q04 的 6 个安全但超容量场景（Q04/CN03、CN03Y、CN11、CN11Y、Q04CY、Q04HY）以及受人物导出阻塞的主城。75 个缺图场景本来就未导出。这个容量缺口独立于剧情可达性，必须由系统负责人给分章/按需加载或拆包入口；否则内容侧继续增加 `scenes` 会把整个开场入口变成无法加载的页面。
- **最短复现：** 当前 `npm run build:opening` 输出 77 场景 / 535,871,597 字节且 `npm run test:story:all` 通过。把 `Q07/N02` 加回登记后重建，即得 538,138,388 字节 / 78 场景；无头 Chrome 页面 `window.openingView=false`、import map 不存在、报 `Failed to resolve module specifier "opening/main.mjs"`。需系统提供拆分后的入口或按章资源装载，并重新验证首次加载、存档、跨包进入与场景退出。
- **不受影响的独立项：** 已登记的 73 个额外场景（M02 2、M03 3、M06 1、M07 8、M08 3、M09 2、M10 2、M11 1、M12 1、M13 1、M14 3、M17 5、M20 2、Q02 6、Q03 16、Q04 14、Q06 1、Q11 1、Q12 1）都与原入口/名称/导出记录一同写入 [MAPS](MAPS.md)，没有新增任何 routes；现有 24 条可达路线保持可测。系统做容量方案前，内容侧继续做入口审计、文档与测试，不再往单页堆更多场景。

### 2026-12-31 · 三个可见人物模型的 DFF 帧矩阵无法导出 GLB

- **地图及入口：** 对所有候选清洁且 Scene 名唯一的场景按 `read_scene_meta` 检查可见 NPC，并在 `export_actor_glb` 以所需 idle 预演，121 个不同可见模型里 118 个导出成功，3 个失败。模型 `310` 涉及 `M05/1`、`Q03/Q03S`、`Q04/Q04C`、`Q13/Q13`；模型 `324` 涉及 `Q02/Q02`、`Q03/Q03S`、`Q04/Q04C`、`Q04/Q04H`、`Q09/Q09`、`Q09/Q09Y`、`Q13/Q13`；模型 `413` 涉及 `Q10/Q10`。这些是主城/大图入口，不只是小房间。
- **报错与预期：** `python -B tools/q01_opening.py` 在 `pal4_glb.py:115` 的 `decompose_frame_matrix` 抛 `ValueError: DFF frame matrix is not representable as TRS for the preview`，沿 `export_actor_glb` 到 `q01_opening.prepare` 退出。对应人物来自原 `npcInfo.npc` 的可见 NPC，不能让内容侧隐藏人物规避，也不能伪造 TRS 预览把人当作已还原。
- **最短复现：** `python -B -c "import sys; sys.path.insert(0,'tools'); from pathlib import Path; from q01_opening import ACTOR_ROOT; from pal4_glb import export_actor_glb; export_actor_glb('310',ACTOR_ROOT/'310',Path('docs/.local/probe310.glb'),animation_names=['C01'])"`；模型 `324`、`413` 同类。或在登记 `M05/1` 等场景后执行 `npm run build:opening`。
- **受影响路线与独立项：** 以上 9 个地图不能完成有演员的独立场景登记与包构建；不含这些可见模型的 118 个模型对应场景已按容量登记，并保留各自原入口。系统需支持该非 TRS 帧矩阵的预览转换，或明确为其建立可验证的角色替代流程；在修复前这些地图只能保留在静态导出/入口索引，不能声称已接入。

### 2026-12-31 · 已登记场景仍有静态类型 0 物件缺模型

- **来源与列表：** `story_props.export_props` 对已登记场景返回 `unknown model/skin`：`M07/6` 的 `MO003`、`MO004`、`MO005`、`NO007`；`M08/3`、`M08/4` 的 `ladder3`；`Q03/XN04` 的 `MO002`。全量分组导出还发现未登记或受阻的 `M05/1` `tengman`；`M15/1` `SO001/ctrlA_1…ctrlE_1`；`M15/2` `ctrlF_1…ctrlI_1/ctrlX_1`；`M16/1` `MO001/tomb01/tomb02/tomb03`；`Q06/Q06H` `MO001` 同类。
- **现状：** 这几项不影响 BSP 与贴图加载，已登记的 `M07/6`、`M08/3`、`M08/4`、`Q03/XN04` 可构建但 `issues` 非空，静态 type 0 物件缺模型，不能算完整场景道具还原。其余缺模型场景尚未登记；`story:maps --export` 的 `scene.json.issues` 可复现。需要系统负责人判断缺失 DFF/变体是否能从原包恢复，或在装载层明确报告跳过；内容侧不补造模型。
