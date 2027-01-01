# Pal4Dos 研发进展

## 2027-01-02 · 通用战斗与成长交接

- 本次范围为通用战斗、背包和演武场。剧情地图、关卡配置及投放由内容会话继续。战斗适配器沿用已有剧情入口。项目保持 Astra 0.33.0 锁包，使用 createStatuses、createFX 和地表反应。未升级引擎。
- [角色与状态](ACTOR-ELEMENTS.md)记录主角 15 招多段结算、紫英护剑和反制、梦璃香料、猎兽、控制、五毒和属性变化。27 类原版状态已有战术映射，含组合增益和改编效果。法甲与免疫参与判定。琼华剑匣的 10 种试用道具由背包使用，不占技能位。通用存档保留神、毒种、状态和行动序号。
- [敌方招式](ENEMY-ARTS.md)记录原表状态链、作用范围和地表变化。184 个有效招式中 56 招关联状态，其中 10 招含 20% 判定。演武场与实战共用计划与结算。
- 联合工作树上已通过 130 项 Node、9 项战斗 Python 测试及敌招表重生成比对。琼华与演武场已构建。离线浏览器复查逐月式五段、背包取消与投掷、126 个敌人和 233 条招式绑定。状态截图为测试摆位，未做逐招美术签收。此轮没有重建剧情包。
- 下一步按[设计总纲](COMBAT-DESIGN.md)先统一 [成长试算](PROGRESSION.md)、人物面板、战斗和存档。武防速运灵从等级、装备、状态重算。现有面板仍是十级试算，战斗沿用试玩伤害与双甲。琼华的神暂按 55 级上限，剧情尚未统一扣神。气、定力、速排序、五灵抗性与相克、完整感悟树、取消记忆容量及正式装备成长均待接入。保持已评阅的界面布局。

## 2027-01-02 · 卷云台空间招式样板

- [招式规则与复查](ENEMY-ARTS.md)记录天河贯穿、抛射，玄霄扇形横斩、横向三处落剑、连水结冰和空地选招。贯日式通过一次付费、沿箭路逐次扣血和点燃。实战沿用原站位。浏览器回归单独调整卷云台双敌站位，前排与后排的精加物甲分别从 243、1190 经 183、1190 到 183、1130。
- 琼华和演武场重新构建。Node 100 项、战斗 Python 9 项、浏览器主角 144 组动作组合及敌方 233 条绑定通过。剧情适配器同步调用，未重建并行剧情包。未做全招平衡与玩家美术验收。
- [ ] [Astra] `src/battle/battle.mjs` 的 `formationStrike` 在 0.33.0 锁包的地形、射线与元素反应上按卷云台规则试验。阵型、扇角和地表连锁留在项目。当前只在单层战场验证。下一批角色接入前复查能独立提取的定向范围查询，用合成的斜向边界、遮挡、重叠区域和不同高度台面核对，避免在其他技能里复制几何判断。

## 2027-01-01 · 万妖演武

- [本机演示场](../dist/EnemyArena.html) · [操作、构建与验证](ENEMY-ARTS.md)。独立离线入口，需保留同级 EnemyArena.models 目录。按需加载 116 个模型包，覆盖 126 个敌人编号、184 种专招、233 条有效绑定和本体普攻。可筛选、蓄力、释放、重演、连播，调整对阵角色、地表、法甲、机位与速度。每招重新布置战况，不写主线进度。
- 复用琼华 Battle、Actor、createCasting、fieldProps、角色附着和卷云台，使用锁定 Astra 0.33.0 的动画采样、地表、状态、反应和 FX。未切换到引擎工作树 0.38.0。修复仙剑 DFF 同材质部分网格缺 UV 导致啮沙怪 2538、啮岩怪 2718 加载失败的问题。取消时阻止已经切走的施法在异步加载结束后恢复。
- 92 项 Node 测试和 9 项战斗 Python 测试通过。额外用默认受招角色检查 359 种敌人和招式组合在 6 种地表、3 档法甲下的 6462 次计划与结算。浏览器离线检查加载 126 个敌人及普攻动作，在独立场景中采样 233 条专招的蓄力、释放、命中、单次结算和收势，解码 96 个音效文件。界面抽查覆盖凝冰剑、取消、重置、换形、召唤、普攻、连播和窄屏。证据在本机 docs/.local/arena。
- 仍有 17 条绑定缺部分动作或特效，10 条轨道没有声音事件，存在重合。495 模型缺 Map #36，演武场保留材质底色并在记录中提示。图标复用已有图案。未逐招与原作比对、逐条听审、验证所有剧情战斗或取得玩家美术确认。

## 2027-01-01 · 角色元素附着

- [规则、接口和新关卡接法](ACTOR-ELEMENTS.md)。琼华、石沉溪洞共用 Battle、affinities.mjs 与 aura.mjs。锁定 Astra 0.33.0 的 createStatuses、createReactions、createSurface、createFX，复用项目模型的胸、腕、腿骨架。接入湿身、寒冷、冻结、燃烧、中毒、麻痹与定身，覆盖走位、击退、净化、回合末、控制恢复、技能命中、敌方决策、悬停预览和琼华存读档。
- 判定仍借用法甲，寒冷作用于走位成本。未实现独立定力或速度重排。持续表现用骨架发射器和隔离材质，没有移植其他工程依赖专用顶点布局的体素火场。
- 自动检查 89 项 Node、9 项 Python 战斗测试通过。两个离线包已构建。琼华无头 Chrome 多状态场检查了同模隔离、冻结停帧与恢复、粒子数量和释放。同类地表与人物状态在头像旁合用一个图标，详细说明分开。该场景手工布置状态，仅作回归，未作玩家或美术验收。
- 石沉溪洞使用 tools/cave_affinities_browser.mjs，单独加载构建目录中的真实 encounter、模型和技能，在平面上施放炎咒。目标符灵精 100 → 74、出现燃烧 2，另一只仍为 100 且未附着。剧情包入口两次加载超时（120 秒和 360 秒），未据此认定完整剧情浏览器回归通过。

## 2027-01-01 · 石沉溪洞与琼华共用战术施法

- [技能表现与接入](ENEMY-ARTS.md)。石沉溪洞主角用 Z07 和原目标 EFT、声音时间线。剧情包包含 30 招仙术和两招敌技。教学仍投放五本书，按读书人学习与记忆。
- 两处战斗共用 casting、地表范围预览和命中补光。瞄准只播放起手，确认后继续，首击结算一次。余效按原施法者速度消散，限时战结束时不再访问空的行动者。普攻取 Z03 命中点，守势使用 Z05。洞内名牌避开前后排人物和施法区域。
- 已跑 npm run test:cave-casting，从读书、炎咒蓄力、Esc 和右键收招、命中火面回到剧情 11100。离屏检查覆盖洞内 60 组、琼华主角 144 组和敌方 18 招。未逐招对照原版录像或验收听感。新关卡仍要核对演出资源、参战模型、地形与镜头。Astra 继续用锁定的 0.33.0。

## 2027-01-01 · 敌方战术招式基座

- [关卡接入与核查](ENEMY-ARTS.md)。剧情战斗按 monsterId 绑定，原始槽位和 AiProperty 指定招式分开保留。233 条有效绑定覆盖 184 招，5749 已禁用。不要再按模型拼出技能栏。
- 琼华已接 18 招，石沉溪洞已接 2 招。初遇魁召取消借用英雄风咒。全量预编译的 17 条部分演出和 10 条无声音事件轨详见本机 dist/enemy-preview/enemy-report.json。数值为项目初版，尚未全关卡实机验证或用户验收。
- 构建前用 npm run check:enemies 核对数据库、战术 AI、结算和演出包。继续使用 Astra 0.33.0 已有地表与寻路接口，不变更引擎或锁包。

## 2027-01-01 · 通用 UI 整体评阅通过

- 用户在第三轮改稿后明确确认本版通用 UI 通过。后续工作按[界面基准与交接](COMBAT-UI.md)和[版本清单](ui/approved-2027-01-01.json)复用。全屏按 16 组功能、49 个画面状态管理，局部按 27 类控件管理。原始批注保留本机历史，不补填逐条投票。
- 已接入标题与暂停、战斗存读档、全屏加载、战斗 HUD、双页日志、对白工具栏、背包与五灵加点。成长试算、实际战斗规则和全剧情接入分别跟踪，详见[成长校准](PROGRESSION.md)。未修改引擎，项目继续锁定 Astra 0.33.0。
- 五系可退点数在角色创建时各自初始化为零，修复未加点时读档丢失 reservedSpirit 键的问题。战斗、成长和剧情相关 Node 测试 49 项通过，石沉溪洞新队伍及分配后各完成一次保存、JSON 读回与再次保存的严格深比较。本次未重跑全剧情两组浏览器验收。
- 本轮浏览器实际验证了镜头切换、对白滚轮和背包读书。评阅页检查读到 49 个画面和 69 项对照，刷新及控件页重载检查超时。另用登记脚本核对了批注迁移与 27 类控件嵌入。原始视频、参考图、导出批注和离线包仅保存在本机。

## 2026-12-31 · 独立场景生产到当前单包容量上限

- 继续按 Scene 表逐图登记可独立导出的清洁场景，开场包从 9 个场景扩展到 **77 个**：新增 M06/4、M07 的 8 个独立场景、M08/2–4、M09/1–2、M10、M11、M12、M13、M14 的 3 区、M17 的 5 区、M20 的 2 区、Q02 的 6 个室内、Q03 的 16 个室内、Q04 的 14 个室内、Q06/QN04、Q11/Q11Z、Q12/Q12。没有任何新增 routes，可达图仍为 13 状态 / 24 路线。`npm run test:story:all` 通过；`tests/test_story.py` 增补了总场景数、代表场景与零新增路线的断言。
- 构建：`npm run build:opening` 为 177 步 / 24 路线 / **77 场景** / 2,500 个归档文件 / 535,871,597 字节，`issues` 列出已登记但仍缺静态模型的 7 条物件（M07/6 四条、M08/3–4 各一条、Q03/XN04 一条）。
- 容量实测：60 场景 / 484,184,880 字节通过浏览器全路线；加 Q04 的 20 个安全场景到 80 场景时单页 610,542,471 字节，Chrome 启动脚本未执行、import map 不存在、`openingView` 缺失；缩到 74 场景 / 532,661,480 字节后通过，再塞入 Q06/QN04、Q11/Q11Z、Q12/Q12 到 77 场景 / 535,871,597 字节仍通过。再尝试加 Q07/N02 到 78 场景 / 538,138,388 字节即复现启动脚本失效。当前距约 512 MiB 源文本上限余量约 1 MB，**剩余 62 个无缺图场景无法继续塞进当前单页**；75 个缺图场景仍未导出。
- 演员导出预查：121 个可见模型中 118 个可用，模型 310、324、413 的原 DFF 帧矩阵不能表示成 TRS，阻塞 M05/1、Q02/Q02、Q03/Q03S、Q04/Q04C、Q04/Q04H、Q09/Q09、Q09/Q09Y、Q13/Q13、Q10/Q10 共 9 张主城/大图；不得隐藏演员绕过。容量、模型和静态道具缺项均追加到 [系统待办](story/SYSTEM-REQUESTS.md)，[全图索引](story/MAPS.md) 已更新为 77 个登记场景与真实阻塞。
- 验证边界：本轮的 `npm run build:opening`、`npm run test:story:all`、`node --test tests/story.test.mjs`、`python -B -m unittest tests.test_pal4_csb tests.test_q01_opening tests.test_story` 通过。`npm run check` 在本轮末尾碰到并行未提交的 `tests/battle_party.test.mjs` 图标边界断言失败（同时工作树有 `src/battle/*` 改动，不在本批内、未触碰）；内容测试单独复跑通过，不把这个并行失败算入本批。
- 缺图复核：对 75 份缺图逐项做同目录去空白/大小写归一化匹配为 0 命中；72 个缺名在其他地图目录存在同名文件，但无同目录原件与材质确认，不跨目录加 `textureAliases`、不复制原始资源。缺图场景保持阻塞，继续等待系统/素材证据。
- 当前 goal 保持 active：全地图未完成；本批只是清掉容量与现有转换能力内的独立场景，不会再次标 complete。下一可执行内容需系统负责人解除分章/按需装载或非 TRS 人物导出，之后继续登记剩余场景与真实剧情。

## 2026-12-31 · 纠正完成口径：全地图任务继续

- 上一条把“当前可达队列清空 + 139 图本机静态导出”记为完成并结束了 goal，标准错误；用户要求是全地图，静态导出不等于地图已接入或可玩。已重新激活独立 goal，不再以这一段静态进度标完成。
- 继续下一组独立场景：新增 `src/opening/chapters/M03.json`，按 Scene 表登记 `M03/1`、`M03/1Y`「湖边树林」和 `M03/3`「百翎洲」。三图无缺图、无推断 CAM；`npm run build:opening` 为 177 步 / 24 路线 / **9 场景** / 592 个归档文件 / 161,070,227 字节、`issues=[]`。`npm run test:story:all` 通过；新增测试确认 M03 登记且没有凭空添加路线。详见 [M03](story/M03.md)、[全图索引](story/MAPS.md)。
- 仍在继续的地图侧工作：按 Scene 表逐图核对可独立登记的场景、名称、原入口和材质缺口；有实际可执行剧情才加 routes。全图可玩仍需要系统负责人解除 M01 首战/教学及后续脚本服务、多分段 BSP 索引和单包规模限制；不再把这些系统缺口当作任务本身已完成。

## 2026-12-31 · 10600 折返、劝返与 M02 独立制图

- 以 `73588f3` 为基线追加四条可执行剧情路线，并把 10400 的劝返补齐：`M01/1 · 10600 → Q01/Q01`（`ev_M01_1_4 → func1004`）、`Q01/Q01` 的下山劝返 `ev_Q01_Q01_8 → func2007`（10400、10600）、初遇后 `10600` 再入洞 `ev_Q01_Q01_5 → func1006` 与树屋往返 `ev_Q01_Q01_6 → func1004`/`ev_Q01_N03_0 → func1005`。当前可达图 13 个状态、24 条路线；新路线逐条构建并经正常速度浏览器核对，`npm run test:story:all` 全部通过。详见 [M01](story/M01.md)、[Q01](story/Q01.md)、[进度表](story/README.md)。
- 不开放 `ev_Q01_Q01_7 → func1007` 的提前下山；真正离峰仍待 11500 的 `func1004 → func2005`。`10201` 两处未验证候选（取弓前进洞、树屋）及 `10201/10300` 劝返保持候选，其中后者正常逐句在软件渲染下等待超时，详细复现见 [系统待办](story/SYSTEM-REQUESTS.md)。M01 首战/学习与 M02→Q02 缺服务仍为系统阻塞，没有填战果、奖励或绕过前置。
- 独立制图：`story:maps -- --group M02 --export` 的两图无缺图/无推断 CAM/无 NPC，登记 `M02/1`「紫云架顶部」、`M02/3`「紫云架底部」进 `src/opening/chapters/M02.json` 与开场包，但不加传送路线。全量 `story:maps` 214 份 BSP 中 139 份无缺图，已逐组全部导出本机制图目录；75 份缺图保持阻塞。逐图索引与入口/素材口径见 [MAPS](story/MAPS.md)、[原始入口索引](story/MAPS-ENTRIES.md)、[M02](story/M02.md)。另发现共用 BSP 的 35 行在 `maps-all` 少计 134 条分段入口，已在索引按 Scene 表展开并登记系统待办。地图数不计作剧情完成。
- 验证：`npm run check` 通过（Node 32、Python 8 + 20；20 项含新增内容回归），`npm run test:opening:full` 通过，`npm run test:story`、`npm run test:story:all` 通过，`npm run test:m19` 通过，`npm run story:queue` 为 13 状态/24 路线（review=8、blocked=13、empty=17）。`npm run build:opening` 为 177 步、24 条路线、6 场景、430 个归档文件；开场独立 HTML 122,414,561 字节。用户确认未，M02 尚无实机入口。
- 交接状态：Astra 工作树为 0.37.0，项目仍锁 `@astra/engine` 0.33.0，本批未改引擎或锁包。仅改章节配置、内容回归测试和文档；本机 `docs/.local/story` 截图与 `dist/story/maps` 制图目录不入 Git。

## 本次交接 · PAL4 事件图与两条工作线

- [试玩](../dist/QingLuanFeng.html) · [来源、验证与限制](story/RUNTIME.md) · [DSFlash 生产任务](DSFLASH.md) · [系统待办](story/SYSTEM-REQUESTS.md)。本节替代下方开场首段的下一步安排。浏览器已从青鸾峰开场接到石沉溪洞初遇菱纱，结束值 10600。4 个分区、16 条条件路线、61 句含可选提示、53 段录音。可回看、跳过、按事件存读、交互取物和跨图折返。全剧情未完成，用户未确认。
- `npm run story:scan`、`story:maps`、`story:queue` 分别输出脚本、场景和待接入口。214 份探索 BSP 结构可读，75 份有纹理缺失。配置可达状态下 9 条待审、10 条阻塞、13 条空路径。后续按原始触发与实测核对，禁止批量开放不该到达的地点。
- `npm run check` 通过，32 项 Node 和 26 项 Python 子集。Python 全量 55 项通过。Chrome 已验证开场、全路线跳过、读档、逐句接续和琼华样板，证据保留本机。Astra 继续锁定 0.33.0，使用公开接口，未迁移引擎工作树。新增脚本语义和成长配置留在游戏侧。
- 战斗新增按来源去重的属性点、五灵点、专属特技、共享仙术书发放。琼华沿用样板配置，主线尚未接入实际战斗与学习界面。`M01/1 ev_M01_1_7` 在首战暂停，后续两战和学习检查只有 Python 模拟宿主回归。
- [ ] [Astra] `src/opening/main.mjs` 的 ensureWorld 按需装入场景，已访问资源仍常驻 | 跨章资源回收待评估 | 连续进出多个分区测显存和回看 | 目前仅验证四分区，第二批大型地图前复查锁包资源管理接口。

## 本次交接 · 青鸾峰开场可玩（2026-12-31）

- [全剧情事件进度表](story/README.md) · [Q01 逐事件记录与缺口](story/Q01.md) · [青鸾峰序章试玩](../dist/QingLuanFeng.html)（本机构建）。在琼华终战标题页点击「青鸾峰 · 新游戏开场」进入独立章节包；原「新的开始」「旧的回忆」保留。
- 首个完整事件 `Q01.opening`：`script.csb NewGame` → `Q01_N01_init`（10100）→ `func2001` → 室内 20 句 + 户外 5 句 → `giShowTutorial(10)` → `giPlayerUnLock`，最终剧情值 10201、场景 Q01、玩家 `(-579,56,-421)` 朝向 174。源数据保留 173 步脚本流、25 句快照、19 个原版 MP3 和 6 个无文件句；不是全剧情完成。
- 新增通用 CSB 读取/线性追踪 [pal4_csb.py](../tools/pal4_csb.py)、[pal4_csb_trace.py](../tools/pal4_csb_trace.py) 与 [q01_opening.py](../tools/q01_opening.py)、[build_opening.py](../tools/build_opening.py)。`chapter.build_map` 和 `chapter.cameras` 接受明确 source/group，M19 默认调用不变；`actors.mjs` 增加数据文件与装备覆盖参数。Q01 包只含 BSP、贴图/光照图、101/201J/408 原 ANM、P23、WJ 与语音；共 53,672,171 字节，独立于 343,537,664 字节的 M19 单页。
- 实机：`node tools/opening_browser.mjs --full` 从 M19 标题入口进入，实际播放全部 25 句、自动/回看/历史/跳过/窄屏/教程关闭/走动/俯视切换至 10201，`errors=[]`；截图在 `docs/.local/q01/`。`npm run test:m19` 在改动后重跑通过；JSON/结构测试 10 项通过。自动截图是实机核对，不是用户确认。
- 已知缺口：`1A.bik`/`Pal4A.bik` 未转码（明确缺片提示）；原教程 10 文字未还原（项目提示）；Jeffect001 类型 8 效果只保存显隐；环境 DFF 与可见 GOB 场景物件未加载；走跑直线/碰撞与镜头只是数据近似；接续的 `Q01.evf ev_Q01_Q01_1 -> func1001` 与 `N01/GameObjs.gob MO002/MO003 -> func2002` 未接入。逐项见 [Q01.md](story/Q01.md)。

## 本次交接 · 从琼华样板到全剧情

- [接续教程](STORY-PLAYBOOK.md) · [恢复和回归](REBUILD.md) · [样板流程](QIONGHUA.md)。可玩范围为 M19 选定的五段对白和四场战斗。257 句、247 段配音、10 句无声省略号、103 个动作指令。已接入对白历史、队友接话、两种镜头、入战承接和战后终幕。分支、等待和跨图流程仍需逐事件核实。
- [万象图鉴](ATLAS.md)已索引 302 套角色造型、1,614 段动画、599 份特效脚本和 254 张 BSP。四人 24 招主动特技、30 招五灵仙术和 9 招首领技能进入战斗演出管线。地表反应、AP、双甲等为战术版规则。资源可预览不等于剧情可玩。
- 交接验证通过 37 项 Python 测试、50 项 Node 测试，包含战斗测试子集。当前打包版已在离线 Chrome 验证主菜单进卷云台、瞄准与炎咒命中。此记录不代替所有镜头和硬件性能验收。
- 下一步先核对 NewGame 和青鸾峰 Q01 两段初始化，完成一个可以实际游玩的开场事件，再沿触发关系登记主线、支线和小剧情。不要直接替换 M19 常量或按编号排序。当前尚未实现全剧情执行器、全分支存档和全地图交互。

## M19 目标栏与元素地表

- [实战说明和图例](QIONGHUA.md#目标栏与元素地表)。主角团移除原型附赠指令，快捷栏、技能书、战斗校验、托管保持一致。M19 敌方只允许本角色表内招式及基础动作。
- 复用锁包 0.33.0 的 `createSurface`、`astraFilm` 和 `astraPlume`。项目决定哪些技能对落点生效、接触反应、阻挡、回合时长和冰台调色。按回合先过期再创建融水，避免本轮再次扣时。单个命中计划同时给出直接作用对象和地表变化。鼠标瞄准不写地表。
- 验证命令为 `npm run check` 和 `node tools/surface_browser.mjs`。浏览器从主菜单进入卷云台，核对初始栏、飞羽箭扣甲预览和炎咒命中，彩色地表样张另含脚本布设的测试区域。软件渲染检查不代表硬件帧率和美术验收。
- [ ] [Astra] `summit.mjs` 的角色倒影为 M19 玉台取平均高程的单平面相机，坡道和多层地面仍会有偏差。第二个不同标高场景复用前，用两片不同高度的水面测试倒影接脚与额外绘制耗时，再复查引擎的反射接口。

## M19 对话记录与首领技能

- [操作与技能表](QIONGHUA.md)记录队友接话、自动播放、滚轮历史和跳过开场直达战斗。回看历史不切换机位，不回退脚本。J 重温和开场跳过分别处理。
- 7 招来自原版三条首领记录，另 2 招从动作与特效关联补全。与主角共用同一套播放、采样和音频调度。保留 Astra 0.33.0，新增脚本规则与首领战术规则均在项目内。
- 验证用 `npm run check` 和 `npm run test:boss`。逻辑测试覆盖 AI 选招与治疗，Chrome 验证玄霄实际首回合、逐招播放、命中回调、回收与对白操作。未逐招比对原版视频。

## M19 对白转入战斗

- 四场主线战斗与开场对话共用世界和人物，首帧保留相机、站位和朝向。单挑旁观者主动退开，四人战斗中由项目布置增援站位。关卡之间仍有结算。见[关卡约定](QIONGHUA.md)和[实测对照](.local/m19/transition.html)。
- 继续使用锁定的 Astra 0.33.0。相机计算由 orbitCamera 负责，骨架采样和混合、地形射线、地表高程与路线平滑均复用引擎。本次增加的角色映射、门楼裁切和剧情机位衔接依赖 M19，留在项目。
- 验证入口为 `npm run check`、`npm run test:transition`、`npm run test:casting`。覆盖离线 Chrome 的交接帧、开战站位与技能播放。未覆盖完整四战通关及所有自由视角遮挡。

## P24 对照 · 剧情世界与站位

[最新试玩](../dist/Pal4Dos.html) · [前山](.local/m19/gate-first.jpg) · [建筑远景](.local/m19/gate-empty.jpg) · [对峙](.local/m19/peak-sword.jpg) · [同句俯视](.local/m19/peak-duo-wide.jpg) · [五人构图](.local/m19/peak-side.jpg)

- 第 24 集已存入本机 `input/video/M19-P24.mp4`，时长 2183.76 秒、1280×720、30 fps、48 kHz AAC 立体声。[语音比对工具](../tools/m19_sync.py)定位 236 条对白，另有 11 条未达到阈值、10 条静默。参考录像不进入运行包。
- [M19](../src/battle/m19.mjs) 接入两张剧情世界 BSP、MC 目标点、站位高度及原场景贴图。新玩家默认仙剑机位，保留已有的俯视偏好。前山第三句看冰封建筑。主线现已复用对应剧情地图进入战斗，旧战斗地图只保留在调试入口。
- 站位优先，禁止为了镜头临时隐藏人物。卷云台五人按段落站位，保留剧情进场、离场。原脚本开关只作对照。复用 Astra 0.33.0 的 `orbitCamera` 和 `createMeshQuery`。新增的卷云台站位表、MC 适配、云气与辉光参数属于项目内容。没有新建通用引擎模块。
- 修正 M19 对白动作的停姿与收势。30 次带 `-1` 标记的指令按角色追踪，支持跨句保持、同句释放和回看。原片 P24 约 05:45.89 起，46663 的天河只伸手一次。[实测四帧](.local/m19/review.jpg)依次为起手、停姿、保持、下一句收手。独立 Chrome 对比两次采样，相隔 5.42 秒，双手位置相同，推进后回到 C01。其余动作已检查数据，未全部目测。
- 最终构建通过 24 项战斗、8 项资源测试与 `npm run test:m19` 离线 Chrome 回归。逐句检查卷云台在场集合和角色间距。五人同场与双人对话按同一句切换取景。未对全部 257 句逐帧验收，也未按录像逐帧重建过场、服饰和特效。材质增强保留原始贴图分辨率。

## 琼华前山 · 出场、装备与技能接入

[试玩](../dist/Pal4Dos.html) · [走位依据和施法过程](QIONGHUA.md#前山站位与镜头) · [韩菱纱镜头](.local/flow/gate-han.jpg) · [装备旋转](.local/flow/wardrobe-yaw.jpg) · [化相真如剑](.local/flow/sword-hit.jpg)

- [x] [Astra] 新增并使用锁包 0.33.0 的 `smoothRoute`。引擎按回调验证候选线段，战场保留原网格的 AP 和事件时序，预览和步行使用同一条轨迹。引擎 `npm run check` 和归档核验通过。
- M19/1 读取实际的出生点、显隐、走位、转身。虚凉第六句出现，第七句前走近。剧情头像与上场名单分离。以人物正面和遮挡约束原脚本机位。退出对白立即恢复战术投影。模型按原贴图补背光，调整发丝边缘和脚底阴影。装备页改成独立的可转动模型。
- [战斗特效](../src/battle/casting.mjs)共用图鉴的时间线、挂点、箭矢和音效，按本场人物与目标重定位。24 个专属主动特技和 30 个五灵法术共 342 份本机依赖。按瞄准、确认和命中分段，命中只结算一次。目标余效独立退场。重新构建前需具备本机图鉴资源。
- 本轮 `npm run check` 通过 24 项战斗逻辑和 6 项资源检查，另有 21 项图鉴单测。Chrome 离线通过前山显隐、对白后再瞄准、装备双向拖动、窗口操作与落星式出手。化相真如剑实点取消后再释放，目标双甲和生命合计减少 39，消耗 2 AP，目标余光在操作恢复后继续消散。144 个角色与招式组合经过离屏采样，校验动作、载入、图层、命中、结算和回收，未逐招听审或逐帧目检。四战托管和独立战斗回归在本轮早期版本通过，最后的收招及切场修正以专项测试复核。
- 限制仍有原始剧情走位和机位的完整还原、敌方招式、普攻、原作未解析的特效节点及逐招画面校准。战术数值与技能学习保留本作规则。后续以本机原版琼华前山与卷云台连续实录对照环境与台词切镜。

## 琼华终战 · 语音、动作与双镜头

[离线试玩](../dist/Pal4Dos.html) · [俯视](.local/flow/gate.jpg) · [仙剑](.local/flow/gate-pal.jpg) · [操作、来源与限制](QIONGHUA.md)

- [x] [Astra] `@astra/engine/audio` 0.32.0 新增 createMediaPair，负责循环配乐、处理播放被拒、语音切换和降低背景音。项目 [chapter.mjs](../src/battle/chapter.mjs) 保留用户手势、界面提示、曲号和音量。版本、vendor 与 lock 已对齐。Astra check 含 275 项 Node 测试、Python 检查及离线消费。原有八个引擎模块在新旧包中字节一致。
- 本机 M19 两段主事件的 giTalk 调用替代字符串去重清单。五个剧情段落共 257 句，247 条 MP3 与 PALSound 原件逐字节相同，均可解码出非静音信号，另 10 句为静默。81 句带有共 103 条动作指令。按脚本调用映射到对白，分支、时间等待、原版路径和完整分镜未还原。
- 俯视模式为默认，按 C 切换并记忆。仙剑模式读 74 个不同的脚本机位，按战术场景重定焦点。对话框与两枚头像按用户截图的 1920 × 1080 坐标检查，保留编号回应、主控头像、地图、气泡和背包入口，辅助按钮有改动。28 项项目自动检查、窗口与 HUD 回归通过。Chrome 离线托管四战胜利后返回标题，另测首次播放被拒后单击解锁、快速连切、背包 Esc 回退、镜头持久化和竖屏。未逐句听审、逐帧验收或验证用户系统音量。
- 额外诊断 `node tools/check_astra_pose.mjs --exact` 在 15 个模型、1290 个采样上完成计算，但原始蒙皮画面严格逐像素断言失败。抽取的每幅 535568 像素画面最多有 53 个像素不同。仅在同样归一化四元数的诊断对照中差异为零。详见[本机报告](.local/astra-pose-check.json)。不是对白布局测试，未放宽断言。
- [ ] [Astra] [角色蒙皮](../tools/check_astra_pose.mjs) 与原始 Three.js 非单位四元数的区别保留记录。若要求无损逐像素复现，先用合成的微偏单位四元数比较插值和矩阵，再决定是否增加独立兼容策略，保持默认归一化行为。

## 琼华终战 · 主线四战

[离线包](../dist/Pal4Dos.html) · [标题与选关、原版出处、录屏观察和复查方法](QIONGHUA.md) · [前山](.local/flow/troops.jpg) · [卷云台对白](.local/flow/brothers.jpg) · [终战](.local/flow/twins.jpg)

- 当前默认入口改为标题页。前山虚凉单挑、四弟子阻击、玄霄、夙瑶与变身玄霄顺序连战。连续推进时背包和修习继承。直接选战从默认配置开始。尚无跨次存档。
- 取自本机 M19 的三套 BSP 与光照图、原作怪物编队、248 条对白、标题控件和八首本地音乐。战术版自行安排衔接、曲目切换和镜头。未覆盖四圣兽、全剧情分支、配音、影片与完整技能粒子时序。
- 项目保留锁包 Astra 0.27.0，关卡数据、对话切段、角色映射及战斗规则在项目内。布阵拆队、警戒、搬动剑匣、地表入场结算、目标预览与双甲联动见 [field.mjs](../src/battle/field.mjs) 和 [battle.mjs](../src/battle/battle.mjs)。
- Chrome 离线托管串通四战，检查终战玄霄存活时胜利、标题返回、音乐时钟、对白回看、窗口与 HUD。自动流程跳过长对白，未做逐句分镜、人工平衡或最终画质验收。下方记录为历史版本。
- [ ] [Astra] [summit.mjs](../src/battle/summit.mjs) 当前将原场景与平面导航叠合，楼梯、边缘建筑及多层空间尚未接入精确碰撞。加入可走的高台或第二处立体关卡前，复查锁包的高度采样和射线遮挡，用上下层同平面坐标、楼梯通路、隔墙视线验证，能独立复现的通用缺口回引擎处理。

## 2026-12-31 · 松溪渡控件细化

[离线战斗](../dist/Pal4Dos.html) · [16 组控件对照](.local/craft/index.html) · [背包](.local/dos/inventory.jpg) · [技能书](.local/dos/skills.jpg) · [设计与复查](BATTLE-UI.md#寻仙界面)

按本机参考恢复双甲与生命的嵌槽、行动点圆珠、图标分类、左右分栏和双页技能书。分包栏可折叠，物品格每行 11 列。仙剑元素集中在金属包角、青玉、绣囊、书页和招式图标。四个装备部位、物品件数和五灵学习均沿用试玩规则。未实现负重。游戏专属美术与排版留在项目，锁包仍为 Astra 0.27.0。

构建、规则与资源测试通过，离线 Chrome 已检查背包分类提示、折叠、加点学书及三种尺寸的战斗栏。三栏对照已逐组检查加载，参考血条为探索态。尚未逐像素核验所有交互状态，待用户评阅。

## 2026-12-31 · 背包仙术书与五灵加点

[试玩](../dist/Pal4Dos.html) · [五灵修习](.local/dos/study.jpg) · [已学水系](.local/dos/filtered.jpg) · [操作与参数](BATTLE-UI.md#五灵修习)

取消主角团预学全套仙术。四人各自保留六招专属主动特技，五系开局为零。按 I 选「仙术书」，选角色加点，再消耗队伍共享藏书。试玩暂定每人 3 点、每系 3 阶、每阶 2 招、每书 4 本。仅已学且已记忆的仙术可施放。托管按实际记忆选择攻击，不花钱、不代学。未接升级、掉落和存档，重开会重置。学派及物品规则在项目层处理，Astra 仍锁定 0.27.0。

查验战斗调用。24 招特技按技能表调用角色原版 T 动作。30 招仙术使用当前角色的 Z07。实战读取部分原始事件，采用加速动作、通用投射物和爆点、战术跟随镜头。图鉴的 EFT 时间线、WAV 和分镜尚未移植。

21 项 Node 与 4 项资源测试通过。覆盖 144 个角色与招式组合的动作索引、学习与结算，未逐个进行画面验收。离线 Chrome 检查韩菱纱独立学习与移除再记忆、从背包学炎咒后施放、地表反应、托管至胜利及重开。修复弹窗遮挡底栏操作后，复跑窗口与 HUD 回归通过。

## 2026-12-31 · 松溪渡寻仙界面

[三种尺寸改前改后](.local/battle/compare.html) · [战斗](../dist/Pal4Dos.html) · [技能书](.local/dos/skills.jpg) · [队伍与装备](.local/dos/inventory.jpg) · [设计与检查](BATTLE-UI.md)

沿用战斗布局与角色立绘。改用绢底、云纹、细金线、玉色行动点和预扣提示。重做 9 枚菜单图标、12 件物品、松溪渡地图、角色与技能等窗口。大地图按画布尺寸绘制单位，保留实时坐标与定位。战斗离线包移除参考截图和视频帧，测试对照页单独读取资料。美术及布局均留在游戏工程，保持 Astra 0.27.0 锁包。

19 项 Node 测试和 3 项 Python 测试通过。离线 Chrome 检查回合、战斗结束与重开、窗口交互、物品、地图和 61 枚招式图标。调整大地图标记尺寸后重跑构建和窗口测试。1105 × 898、1536 × 864、390 × 844 截图检查状态条和底栏。地图为示意，竖屏技能栏横向滚动，复杂弹窗仍以横屏为主。美术待用户评价。

## 2026-12-31 · 原版立绘与独立技能图标

[招式绘卷](.local/dos/art.html) · [实机技能书](.local/dos/skills.jpg) · [原版立绘切换](.local/dos/portrait.jpg) · [数据来源与构建](BATTLE-UI.md)

战斗按原版 ui.cpk 的 imageset 读取 9 套立绘，按人取景。队伍、行动条、技能书、背包、合成、对话、快捷栏复用同一头像。按 I 点击角色切换半身立绘和装备模型。参考用户提供的技能界面，重绘 24 招特技、30 招仙术、被动猎兽和 6 个战术指令，补齐学派与双甲标志。映射及静态美术属于项目，保持 Astra 0.27.0。

39 项 Node 测试及 3 项构建资产测试通过。离线 Chrome 检查四人头像、技能书切人和 61 个独立图块、切换立绘、射箭与整局自动战斗重开。已查看绘卷与实机截图，待用户评价。本轮未改技能规则及战斗演出。

## 2026-12-31 · 松溪渡队伍界面与技能战斗接入

[战斗入口](../dist/Pal4Dos.html) · [八组画面对照](.local/dos/index.html) · [操作和覆盖范围](BATTLE-UI.md)

使用用户提供的 27 张截图与一段录屏核对队伍、战斗与技能界面。离线包引用其中 5 张图和 3 个录屏帧的局部区域。已接入角色属性、装备和背包、拾取拆分、技能书、合成、符文、地图、日志、对话与教程。行动点每回合恢复 4，最多 6。试用配置允许回合内调整记忆，各人初始 18/19。AP、数值、记忆规则和合成配方属于项目试玩设定。

战斗开始读取 HERO-SKILLS.json。24 招专属主动特技和 30 招仙术进入战斗，另有云天河「猎兽」被动标记。改用无影连剑诀背刺，烟雨夺魂全队撤离。ANM 覆盖 14 套模型、97 段动作。当前使用简化特效，原版 EFT、音效、分镜仍在图鉴。缺少正式学习成长、跨场景物品与存档。界面只核对部分像素锚点，未完成全系统等价或用户验收。

验证通过 `npm run check`（17 项规则、3 项模型），`npm run test:windows`（含落星式换模与扣点），`npm run test:browser`（飞羽箭、过桥、地表、窄屏、3 回合自动胜利与重开）。144 种角色与技能组合已做规则测试。八组本机对照均完成离线双图解码和切换检查。Astra 0.27.0 锁包保持一致，界面纹理和战斗参数为项目专属，演出部分沿用现有 Astra 待办。

## 2026-12-31 · 主角团技能基座

[技能基座](HERO-SKILLS.md) · [逐招清单](HERO-SKILLS.json) · [清单生成与校验](../tools/hero_skill_inventory.mjs)

四人各有 6 招专属主动特技，云天河另有被动「猎兽」。五灵法术每系 6 招，四人均可学习，分别记录已学状态。图鉴的演示角色只用于对照录像。

54 招主动技能已有浏览器演示。清单校验和图鉴、战斗共 33 项测试通过。松溪渡仍用原型技能配置，尚未接入学习规则。后续需按实际施术者的出手事件对齐特效和音效，验证四人施放 30 招仙术的 120 种组合。

## 2026-12-31 · 恸天贯日式收尾机位

[录像第 1457 帧与图鉴](.local/stunts/sun-1457.jpg) · [全景站位](.local/stunts/sun-wide.jpg) · [拟合依据](STUNT-CALIBRATION.md#恸天贯日式收尾)

调整 5506 的队伍、目标及镜头轨迹。收尾改为从韩菱纱和柳梦璃身后看向五名弟子，按原片将云天河留在画外。单击画布保持跟拍，实际拖动和缩放才切自由观察。21 项图鉴测试、离线 Chrome 与 5505 至 5508 切换复查通过。模型按画面选取，未做 Astra 实机验收。沿用现有镜头待办，阵形与参数留在项目。

## 2026-12-31 · 逐月式展翼方向与旋转支点

[第 614 帧复查截图](.local/stunts/wing-614.jpg) · [原理与边界](STUNT-CALIBRATION.md#逐月式展翼) · [打开逐月式](../dist/atlas/index.html#skills/5504)

统一修正 PAL4 直条平面的纹理方向、轴交换和底边支点，以及往复旋转的单程时间与停留。重新拟合展翼阶段的取景。右栏「展翼 2.88s」定位到原片第 614 帧。20 项图鉴测试、离线 Chrome、四招弓技切换和落星式离弦余光检查通过。目检展翼和后续转身，未逐帧验收全部特效。沿用下文 Astra 待办，PAL4 文件字段与镜头参数留在图鉴，未改动引擎。

## 2026-12-31 · 五系仙术、逐月式箭速与原片切换

[仙术 120 组对照](.local/magic/direction/index.html) · [雷动九天](../dist/atlas/index.html#skills/5017) · [逐月式](../dist/atlas/index.html#skills/5504) · [构建与复查](ATLAS.md#构建与验证)

新增本机录像内五系仙术 5000–5029 的施术者、双机位、目标阵形、分段光效与音效。每招按 Z07 的 ATK 启动 TARGET_EF，共 45 个 WAV 和 85 次触发。风雪冰天、炼狱火海、风归云隐排除了 ANIMATION 中串入的其他法术。场地与部分敌人为演示替代，分镜和衰减按关键帧拟合。敌人专有仙术、重复条目与后半段人物特技不计入 30 招。

逐月式原来将离弦到命中的全程用作近距离飞行。现按[两段轨迹](STUNT-CALIBRATION.md#逐月式离弦与落箭)处理，保留 ATK 和音效时钟。原片小窗改为预读、解码、替换，跨包时保留上一幅图，跳转后的旧请求无法覆盖新画面。仙术原片放完时如有音效尾声则停在末帧。

18 项图鉴测试、离线 Chrome、30 招双机位和 120 个时点定位通过。逐月式播放与来回拖动跨包检查未发现隐藏帧或重复读包。抽测风雪冰天、雷动九天、星沉地动实际 Web Audio 输出，未逐招听审或做整片像素比对。未做 Astra 实机或用户验收。

- [ ] [Astra] `src/atlas/magic.mjs`、`stage.mjs` 和 `fx.mjs` 延用图鉴现有播放逻辑，PAL4 目标脚本、剪辑帧号及雷电参数留在项目。核对锁定 0.27.0 的视角与混音接口后，复用前述镜头、音频待办。战斗接入或新项目需要等效能力时，以五箭两段飞行、群体声音去重和倒拖还原复查。

## 2026-12-31 · 四主角 24 招双机位与同步录像对照

[打开上清破云剑](../dist/atlas/index.html#skills/5524) · [本机分镜对照页](.local/stunts/direction/index.html) · [标定依据与复查步骤](STUNT-CALIBRATION.md)

在落星式基础上补齐另外 23 招。5501 至 5524 现在均可在录像机位和自由镜头之间切换，右栏原片随播放和拖动同步，声音仍来自技能脚本。按招式调整蓄力、出手、命中与余光，保留护剑等持续效果。每招四个观察点，共 96 个，其中 94 个可与原片并排。烟雨夺魂在第 1763 帧后切走，后两处标为脚本演示。范围限四主角有独立动作的特技。

16 项图鉴测试、离线 Chrome、24 招双机位与帧号检查、挂点、落星式生命周期和音效回归通过。对照页离线打开有 96 组、190 张图。机位和特效按关键阶段拟合，场地、陪演、镜头震动及粒子仍有差异。未做 Astra 实机或用户验收。

- [ ] [Astra] `src/atlas/direction.mjs`、`stage.mjs` 与 `fx.mjs` 在图鉴内处理分镜和多时钟映射。锁定 0.27.0 的 `@astra/engine/controls` 中 `createViewRig` 没有这套招式与录像同步逻辑。PAL4 参数与帧号留在项目。战斗实机需要相同运镜或第二处复用前，复查可提炼的通用镜头插值，用倒拖、切镜与慢动作做回归。

## 2026-12-31 · 图鉴技能音效与镜头覆盖

[落星式](../dist/atlas/index.html#skills/5502)底部「音效 关」可开启原版技能音效。四主角 24 招全部接入，共 69 个 WAV 和 174 个去重触发时点。全部脚本共引用 188 个 WAV，均已从本机 PALSound 提取到离线图鉴。WE217.wav 原始 87,277 个 PCM 采样均为零，未填补，不影响四主角。此阶段只有落星式可以切换录像拟合机位，最新覆盖见上节。详见[使用与复查](ATLAS.md#技能音效与镜头)。

15 项图鉴测试、离线 Chrome、24 招浏览器回归和落星式生命周期复测通过。`node tools/atlas_sound_browser.mjs` 验证所有文件能解码，抽查落星式的混音输出、暂停、拖动、半速、静音、切换条目和 H_083 循环，以及 360 像素宽的播放栏。未逐招听审，尚未做 Astra 实机验收。

- [ ] [Astra] `src/atlas/sound.mjs` 依据 PAL4 的 EFT 子时钟和慢动作曲线调度。锁定 0.27.0 的 `createAudioMixer.play` 未暴露指定时刻、采样偏移或循环，图鉴使用 Web Audio 直接回放。战斗需要同类回放或第二处复用时复查引擎接口，用暂停后偏移、切招清理和批量落箭触发测试验证。

## 2026-12-31 · 落星式离弦与余光

用用户本地 30 fps 录像复核手腕起光、仰射峰值、离弦、拖尾和消散。[落星式](../dist/atlas/index.html#skills/5502)默认按录像切镜，可以自由旋转、切换全景、暂停到六个弓光阶段。修复发射槽重复补光、条带历史采样、弓招蓄力残影和回落火花被误删。图鉴 3.25 秒离弦，3.45 秒强光明显减弱，4.18 秒弓光层像素差归零，后续敌阵落箭独立播放。见[实测方法和边界](STUNT-CALIBRATION.md#落星式弓光生命周期)与[本机并排对照](.local/stunts/lifetime/comparison.jpg)。

图鉴 13 项测试、离线 Chrome、24 招浏览器回归、52 个挂点、499 份 EFT 数值抽样及 Python 32 项测试通过。新增 `tools/atlas_lifetime_browser.mjs` 与 `tools/atlas_lifetime_reference.py`。仅落星式本段按录像逐帧标定，晚段火花偏淡。尚未做 Astra 实机或用户画面验收。

- [ ] [Astra] 图鉴 `src/atlas/fx.mjs`、`pal4-frame.mjs`、`stunts.mjs` 按 PAL4 发射槽、Decress 任务和出手标记回放。锁定的 Astra 0.27.0 通用特效接口未解释这些数据。本轮仅改离线图鉴。战斗接入或有第二个独立需求时复查历史采样与发射调度，用同一时刻正放、倒拖、关层差分与多箭独立退场验证。

## 2026-12-31 · 特效挂点与空间变换纠正

用户指出落星式的腕部光点下垂。已取消该招的世界坐标偏移和等比缩小，修复命名挂点缺失的完整骨骼姿态及局部 X 正 90° 校正、EFT 多轴旋转次序、箭头离弦位置、发射范围和历史姿态采样。按脚本区分跟随粒子与脱离发射器的粒子。详见[挂点与旋转复核](STUNT-CALIBRATION.md#挂点与旋转复核)和[落星式近景](.local/stunts/bow-0.jpg)。

图鉴 11 项测试、离线 Chrome 回归、24 招 72 张抽帧完成。新增 `node tools/atlas_binding_browser.mjs --all`，42 段动画中的 52 个命名绑定通过 267 次位置和方向检查。499 个 EFT 各采样三次，1,497 次采样未发现非有限变换或顶点。此项检查针对脚本计算，未对 499 个脚本逐帧目检。100 个独立 HEF 仍为轨迹示意。未改 Astra 战斗运行时，未获用户画面验收。

- [ ] [Astra] `src/atlas/pal4-frame.mjs`、`fx.mjs` 中的挂点校正、发射参数及嵌套时钟依赖 PAL4 约定，保留在项目。Astra 0.27.0 没有接入此解析器。战斗复用或另一项目需要骨骼历史采样时，先复查能独立测试的部分。用全量挂点回归、落星式 2.17 与 2.82 秒及逆向拖动复验。

## 2026-12-31 · 主角特技录像对照

[逐招时间与边界](STUNT-CALIBRATION.md) · [本机膝裂预览](../dist/atlas/index.html#skills/5503)。5501 至 5524 共 24 招加入演示站位、动作和事件定位。23 招按录像抽样核对阶段，烟雨夺魂仅按脚本。修正嵌套 EffectObject 字段、速度与终值、飞行朝向、手部挂点、停止事件、多段打击、透明混合及镜头辅助图串入技能等问题。预览保留原始素材，弓箭轨迹、近身移动和部分剑阵适配了演示阵形。

图鉴 8 项测试、离线浏览器回归及 Python 32 项通过。另用 Chrome 对 24 招逐一跳转出手，保存 72 张本机截图供目检。未完成原版逐帧一致性验证、Astra 战斗接入或用户验收。

- [ ] [Astra] `src/atlas/stage.mjs`、`stunts.mjs`、`fx.mjs` 使用项目的 ANM 挂点、EFT 时钟和招式特定重定向。锁包 0.27.0 未接入该预览。用逐月式慢放往返跳转、落星式嵌套朝向、无影连剑诀双手和八次打击复查。移入战斗或第二处需要相同能力前，评估可脱离仙剑数据的时钟和坐标采样，保留本项目的技能规则。

## 2026-12-31 · 万象图鉴

统一入口 [dist/atlas/index.html](../dist/atlas/index.html)，详见 [ATLAS.md](ATLAS.md)。修复 BSP 跨区块顶点串用，M01 以原扇区三角形逐个对照。302 套模型、1,614 段角色动画、599 个特效脚本、361 条仙术和特技、700 条效果参数、254 张地图、328 个分区已汇入同一个离线页面。项目旧静态页、战斗入口与本图鉴互相独立。特效仅近似演示，场景未执行原游戏逻辑，尚无用户验收。

- [ ] [Astra] `src/atlas/fx.mjs` 与 `library.mjs` 目前由项目解释 EFT、HEF、AMF 和 AMD。锁包 0.27.0 未接入这套粒子及嵌套任务采样。用飞羽箭 0 / 1.5 秒触发、冰咒及逆向拖动复验。获得原版逐帧对照或第二个项目需要同样的时间轴采样时，复查是否可将不依赖仙剑数据的部分提炼到 Astra。

> 交接入口：[SESSION-HANDOFF.md](SESSION-HANDOFF.md)（全量工作摘要、预览、复现命令、下一步与续接约定）。

## 2026-12-31 · 场景浏览器显示反馈修复（M08 挤在一起 / 双面材质 / 窄窗口取景）

用户截图反馈 `combatworld/m08/M08/M08.bsp` 挤在一起。复核确认两个展示问题：① 材质原来用 `DoubleSide`，从外部环绕时内外墙/顶面都会露出；② 相机距离只按竖直角框拟合，窗口较窄时横向裁切。已把默认改为 `FrontSide`（界面加“双面材质”复选框用于检查），相机拟合改为同时考虑 vertical/horizontal FOV，并新增滚轮缩放/重置视角按钮。无头 Chrome 1280×800 与 600×620 均复验 M08，0 错误；再次全 254 顺序加载 **254/254 成功、0 错误**（约143s），Q01 复验正常。注意：这仍是静态 BSP 几何的外部环绕视图，M08 室内场景从外看仍会看到被切开的墙/顶面片面；不代表原版游戏视角或完整场景。上次全量 31 项测试通过。

## 2026-12-31 · 会话续接约定（当前 59/256，goal 因过夜空闲 paused）

用户授权并已写入 goal revision 3：**本会话到第 255 轮时必须新开会话接续同一目标**，新会话开头先读本文件、当前 goal 与最近轮次状态；轮数上限不是完成。恢复后先 `get_goal` 确认状态，本轮从第 60 轮起。交接要点：场景已有 254 BSP 顶点/UV0/UV1/材质/lightMap 浏览器全量索引（全 254 顺序加载通过的最近实载是第 37 轮，加入后来数据后改动要重跑），BSP 几何与 UV0/UV1 校验、GOB/NPC/path/camera/EVF/GOB/碰撞/lighting 配置清单均在 docs；法术已有全量图/任务配对与 60Hz phase 调度覆盖、Magic45/45 与 Stunt57/58 有图，H_TY01_2 状态采样/近似 quad 可视图层仍不是原版粒子渲染。**没有原版级完整 EFT 播放、没有全场景加载/脚本/碰撞/完整光照，goal 不可标完成。**

## 2026-12-30 · 全量场景与法术特效还原：第 59 轮 AMF / AMD 动作特效入口首轮全量清点

新增 [inventory_action_metadata.py](../tools/inventory_action_metadata.py)：全量 **624 个 AMF**（全部含 `_pal4__Actor__Action_Message_File__` 头，仍只是头校验，未解 command stream）与 **131 个 AMD**（string 抽取）。按字符串邻接提取 AMD 的 `effect_name → bind → hook_*` 三元组：**178 条有效条目全部命中 EFT/HEF**；不同字符串布局另有 1 条伪三元组（`hook_ef_lhand bind hook_ef_lhand`，文件中没有前导特效名，单独登记为 `nameless_bind_occurrences`，不冒充引用）。有效挂点：hook_ef_pos 124、hook_ef_rhand 25、hook_ef_mouth 6、hook_ef_chest 2、hook_ef_eye 1、hook_ef_head 1、hook_ef_lhand 11、武器挂点 8。逐文件 strings/bindings 写入 [ACTION-METADATA-INVENTORY.json](ACTION-METADATA-INVENTORY.json)。这是首个 AMD 特效挂点入口清单，不是完整 AMD 二进制解码，更未验证动作帧时间。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 58 轮 每个法术目标文件的时间表覆盖

新增 [spell_schedule_coverage.py](../tools/spell_schedule_coverage.py)，把 [SPELL-EFFECT-JOIN.json](SPELL-EFFECT-JOIN.json) 的目标文件连接到 60Hz 调度结果。Magic 45 个目标共 366 个 Effect 组：**273 有限完成、93 含负 Expect 的常驻任务**；其中 **36 个目标全部组有限**，9 个目标至少一组常驻。Stunt 57 个有图目标共 301 组：245 有限、56 常驻；54 个目标全部有限，3 个目标含常驻。逐目标计数见 [SPELL-SCHEDULE-COVERAGE.json](SPELL-SCHEDULE-COVERAGE.json)。仍是阶段/时间覆盖，未执行对象状态或渲染。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 57 轮 全量 EFT 组的 60Hz 调度覆盖

新增 [effect_schedule_coverage.py](../tools/effect_schedule_coverage.py)：对 599 个 EFT/HEF 的 **1,919 个 Effect 组**按修正后的 60Hz 阶段规则试调度。**1,255 组在有限时间内全部任务到达 phase4**（最长 6,032 帧 / 100.533 秒）；**664 组含负 ExpectTime 的无限持续任务**（按源码 `IsDurationComplete` 不自然结束，需外部 Stop，不能判成失败）；其他调度失败 **0**。逐文件计数和最长有限组见 [EFFECT-SCHEDULE-COVERAGE.json](EFFECT-SCHEDULE-COVERAGE.json)。本轮仍只覆盖阶段/时间，不含对象状态、随机数、粒子、挂点、命中或渲染。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 56 轮 H_TY01_2 Rotate 角度状态采样

核对 `EffectRotateTask` 后，在 [effect_state_snapshots.py](../tools/effect_state_snapshots.py) 加入 H_TY01_2.1 对象5 的旋转角状态：初始 [90,0,0]，其 RotateTask Result=0、Add_Vel=0、Rollback=0、Time_Bias=0，按实现配置的 `Rotate_y=600°/s`、`Rotate_z=600°/s` 作为角速度；t=0.2 为 [90,约110,约110] 度（采样精度 109.9998），t=0.333333 时约 [90,190,190]。其他对象无 RotateTask，保持 null（未采样）。这是源码语义驱动的数值采样，未与原版逐帧对照，也未在状态页应用旋转。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 55 轮 状态采样视图改用 H_TY01_2 的原对象尺寸

复核状态采样页发现上一轮用了自定的方形底尺寸（110/150），并非原对象参数。已改为从 H_TY01_2.1 OxnList 读出的真实值：4 个 Strip 为 50×50、2 个 BillBoard 为 32×32、粒子起始 15×40；绘制分别乘采样到的 Scale x/y，不再强制方形（例如对象3 在 t=0.2 为宽238、高约14.9，确实很扁）。原位置均为 (0,50,0)，画面仍按七列排开仅为核对状态，不是原版布局。重新生成状态页，无头 Chrome t=0.2 仍 `{active:12,visible:7}`、无错；新截图 `docs/.local/effect-state-view-t02.png`。仍只是近似方 quad 的状态层，不是条带/粒子原版渲染。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 54 轮 H_TY01_2 状态采样首张可视化

新增 [build_effect_state_view.py](../tools/build_effect_state_view.py)，把 H_TY01_2 的 11 个采样时刻（活跃任务、7 对象可见性、Scale XYZ、8bit RGBA）与从原 EFT 引用的 6 张贴图生成 [状态采样页](../dist/effect-preview/H_TY01_2.html)。页面可用滑块/播放采样切换时刻，在 Canvas 画出每个对象的原贴图方 quad 与实际采样 scale/alpha。无头 Chrome 在 t=0.2 实载 `__effectStateView={ready:true,index:3,t:0.2,active:12,visible:7}`、无控制台错误；截图 `docs/.local/effect-state-view-t02.png`。**明确不是原版 EFT 渲染**：条带/粒子拓扑、旋转、位置、混合模式和原版粒子采样均未实现，quad 只是状态数值可视图层；全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 53 轮 ChangeColor 初值确认与 alpha 状态采样

补齐第 51 轮缺失的初始化路径（第 52 轮被用户关于续会话的授权打断，未单独记录）：`ChangeColorTask::LoadConfig` 把 `Attr_Task_ChangeColor_Alpha` 仅作为“保留当前 RGB”的布尔（H_TY01_2 五个任务全为1），`InitializeProgress` 从对象当前颜色读取 RGBA 起点，终点 alpha 由 End_Alpha 指定；这些任务 Rollback=0、Total=0、Time_Bias=0，可先用确定性线性 alpha 子集。`effect_state_snapshots.py` 加入 7 个对象 8bit RGBA 状态（初始颜色来自 H_TY01_2.1 OxnList），例 t=0.2 对象0 为 [255,13,0,154]（起点250向终点0），对象5尚未开始保持150；RGB 按 alpha 标志保持不变。全量 Python 31 项通过。下一步将 alpha/scale 真正用于贴图对象可视层。

## 2026-12-30 · 全量场景与法术特效还原：第 51 轮 ChangeColor 状态更新语义核对

核对 OpenPAL4 `change_color_animation.cpp`：`UpdateAnimation` 对 RGBA 四个浮点累计量以 `slope=(end-start)/duration` 每帧累加，写回时 `round(255*value)`；完成写终点色并清目标；另有 rollback、time bias 与随机 duration 分支。H_TY01_2 的 `Attr_Task_ChangeColor_Alpha` 与对象初始 alpha 不一致，起始色初始化路径仍需读 LoadConfig/InitializeProgress 确认，所以本轮**没有把未经确认的 alpha 公式写进采样器**。已记入 [EFFECT-RUNTIME-PLAN.md](EFFECT-RUNTIME-PLAN.md)。全量 Python 31 项仍通过。

## 2026-12-30 · 全量场景与法术特效还原：第 50 轮 H_TY01_2 Scale 数值状态采样

在 [effect_state_snapshots.py](../tools/effect_state_snapshots.py) 给 11 个快照补上 **7 个对象的 Scale XYZ**：初始 scale 来自 H_TY01_2.1 OxnList（前 6 个 .1、粒子 1）；6 个 ScaleTask 的 `Scale_Result` 全为 0（每秒增量），按调度阶段 elapsed 累加。例 t=0.2 时对象0 [2.85,2.85,0.1]、对象3 [7.43332,0.46667,0.1]；t=1.25 时冻结到最终值。仍为时间表近似：未接原版逐帧对照，未做 ChangeColor/位置/旋转/粒子状态，也未渲染。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 49 轮 H_TY01_2 状态快照采样

新增 [effect_state_snapshots.py](../tools/effect_state_snapshots.py)：对 H_TY01_2.1 的 11 个时刻（0、0.05、0.1、0.2、0.3、0.4、0.6、0.8、1.0、1.2、1.25s）采样当前运行任务索引、按类型计数和候选可见对象。例 t=0.2 时 7 个对象都在候选可见窗内，且活跃任务含 Scale/ChangeColor 等；t=1.25 时全部结束。结果在 [EFFECT-H_TY01_2-SNAPSHOTS.json](EFFECT-H_TY01_2-SNAPSHOTS.json)。仍只是基于 60Hz 时间表的区间成员查询，没有缩放/颜色数值状态、粒子采样或渲染。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 48 轮 H_TY01_2 对象候选可见窗口

新增 [effect_visibility.py](../tools/effect_visibility.py)，从 60Hz 阶段时间表提取 H_TY01_2.1 七个对象的候选可见窗（首个 Show 的 run_start → 首个 Hide 的 run_start）：对象 0/1/4 为 0.016667→0.333333，对象 2/3 为 0.016667→0.233333，对象 5 为 0.016667→0.433333，对象 6（粒子）为 0.116667→1.233333。结果在 [EFFECT-H_TY01_2-VISIBILITY.json](EFFECT-H_TY01_2-VISIBILITY.json)。尚未把这些窗口应用到对象或渲染；这是根据调度阶段推导的候选窗，不是原版逐帧验证。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 47 轮 H_TY01_2 分对象任务时间表

为 [EFFECT-H_TY01_2-SCHEDULE.json](EFFECT-H_TY01_2-SCHEDULE.json) 生成人类可读的 [EFFECT-H_TY01_2-SCHEDULE.md](EFFECT-H_TY01_2-SCHEDULE.md)：列出根层 4 任务、嵌套层 28 任务各自的 run_start/finish。例如嵌套对象 0 的 Show 0.0167→0.0333、Scale 0.0167→0.3333、ChangeColor 0.1167→0.3333、Hide 0.3333→0.35；对象 6（粒子）Show 0.1167→0.1333、Decress 0.2333→1.2333、Hide 1.2333→1.25。32 个任务在我们已移植的等待/执行阶段模型里全部到达 phase 4；这仍未把参数应用到对象，也未与原版逐帧输出核对。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 46 轮 H_TY01_2 60Hz 等待/执行阶段调度采样

新增 [effect_scheduler.py](../tools/effect_scheduler.py)，按 `GomTaskContainer::Update` 的 stage 顺序（等待→运行→结束）和 wait_mode 1/2/3、wait_time、expect_time 规则，用 1/60 s 步长对 H_TY01_2 的两个 Effect 组调度：根层 63 帧/1.05 秒，嵌套层 75 帧/1.25 秒；例如嵌套层 object0 ScaleTask 在 0.016667s 开始、0.333333s 结束（expect 0.3s）。结果在 [EFFECT-H_TY01_2-SCHEDULE.json](EFFECT-H_TY01_2-SCHEDULE.json)。**目前只计算阶段/时间，不应用可见性、缩放或颜色状态，也没有原版逐帧对照**；若需先做状态采样，这是下一步。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 45 轮 EFT 运行时语义整理

对照 OpenPAL4 `EFFECT_TASKS.md` / `EFFECT_SEQUENCE.md` 整理 [EFFECT-RUNTIME-PLAN.md](EFFECT-RUNTIME-PLAN.md)：确认每个对象有独立有序任务流，不能按绝对时间直接设终态；`Scale_Result=0` 的 Scale 参数是每秒增量、Show/Hide 控制对象播放、等待模式 1–3 和负预期时间需保留；H_TY01_2 先根层 PlayEffectTask 再进入嵌套的 7 对象/28 任务。列出可验证实现顺序（确定状态采样→BillBoard/Strip/粒子→挂点/AMF）。**本轮没有新增代码或执行任务**，全量 Python 31 项仍通过；下一步按此计划开始状态采样器。
## 2026-12-30 · 全量场景与法术特效还原：第 44 轮 唯一非占位缺失贴图 113 拷贝的来源核查

全量检索已解 `input` 与安装目录 loose 文件，再扫描未解 CPK（2d、视频等）的全部成员名，未发现 `113 拷贝.png` 或其同名 DDS；Effect/tex/HY 只有 `113.dds`、`113.1.dds`、`smoke2 拷贝.dds`，不能直接认作该引用。引用它的 EFT 是 **H_B14_X02.eft、H_XS011.eft、H_XS018.eft**（BillBordObject）；[EFFECT-GRAPH-INVENTORY.json](EFFECT-GRAPH-INVENTORY.json) 新增 `missing_texture_references` 逐文件记录。当前仍把这 3 条记为缺图，不顶替。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 43 轮 法术目标 EFT 的纹理依赖闭包

在 [SPELL-EFFECT-JOIN.json](SPELL-EFFECT-JOIN.json) 增加目标 EFT 的纹理引用统计：Magic 45 个目标图共 **1,906 条纹理引用**，其中缺失 372 条全是占位名 `未设置` 369 与 `HY\113 拷贝.png` 3；Stunt 57 个仍有图的图共 **1,641 条引用**，缺失 273 条全为 `未设置`。即目标 EFT 的非占位图片依赖未出现新的未解项（但 113 拷贝仍待核实）。全量 Python 31 项通过；仍只是图/依赖覆盖，不是运行时。

## 2026-12-30 · 全量场景与法术特效还原：第 42 轮 Magic/Stunt 目标特效与 EFT 图真正联合

新增 [inventory_spell_effect_join.py](../tools/inventory_spell_effect_join.py)，把 `SPELL-INVENTORY` 的所有 `TARGET_EF` 名字关联到 `EFFECT-GRAPH-INVENTORY` 的实际解析记录：**Magic 45 个唯一目标 45/45 有图**（合计 5,364,502 字节、17,690 个时间字段）；**Stunt 58 个唯一目标 57 个有图**（4,724,875 字节、17,257 个时间字段），唯一缺 **H_483_X01**（即之前 ID15079 的相似名候选）。每个 target 保留使用它的 Magic/Stunt 记录、元素类型计数与时间字段数，见 [SPELL-EFFECT-JOIN.json](SPELL-EFFECT-JOIN.json)。这只是映射/覆盖证明，仍未执行 EFT。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 41 轮 H_TY01_2 EFT 任务计划浏览器

新增 [build_effect_plan_view.py](../tools/build_effect_plan_view.py)，把 [EFFECT-H_TY01_2-PLAN.json](EFFECT-H_TY01_2-PLAN.json) 生成 [H_TY01_2 EFT 任务计划页](../dist/effect-plan/H_TY01_2.html)。页面列出两个效果组、9 个对象与 32 个任务的对象索引、类、Expect/Wait 时间和参数，只在浏览器里**查看任务计划**，尚未执行任务或渲染任何特效。无头 Chrome 实载 `window.__effectPlan={done:true,groups:2,tasks:32}`、无控制台错误，截图 `docs/.local/effect-plan-H_TY01_2.png`。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 40 轮 所有 EFT/HEF 的对象/任务配对总表

新增 [effect_plan_summary.py](../tools/effect_plan_summary.py)：在 599 个 EFT/HEF 中，499 个 EFT 含 `Effect` 节点（100 个 HEF 无此节点），共 **1,919 个效果组、10,488 条 ObjectList 对象项**；配对 ObjectList / TaskList / TaskParamList 得 **29,379 个任务**，TaskList 与 TaskParamList 长度不符 **0**。任务类型以 ShowobjTask 8,173、HideobjTask 4,968、ChangeColorTask 4,710、ScaleTask 3,413 为主，另有 PlayEffectTask 1,426、PositionTask 1,030、StopEffectTask 993、RotateTask 846 等。结果见 [EFFECT-PLANS-SUMMARY.json](EFFECT-PLANS-SUMMARY.json)。这为全量运行时定下任务种类/覆盖基线，尚未执行任何任务。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 39 轮 特效缺失引用的相似文件候选

在 [SPELL-INVENTORY.json](SPELL-INVENTORY.json) 新增 `similar_file_candidates`：两个未直接命中的引用里，`H_483_X01` 的同目录只有相似名 `H_483_X01.1.eft`；`H_TY05_3` 无任何前缀相似文件（目录里 H_TY05 系只有 `.1` 和 `_1`，并非该名）。这帮助区分“仅命名差一点”与“确实没有同名资源”，但仍未确认原运行时是否会把 H_483_X01 解析到 `.1`。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 38 轮 lightmap 缺失名称跨场景候选

对 [BSP-LIGHTMAPS.json](BSP-LIGHTMAPS.json) 的 20 个同目录缺失 lightmap 名，在所有已解 world/combatworld 贴图名中查找：6 个能在其他场景找到候选（`01LightingMap` 7 处、`02LightingMap` 2、`Box424LightingMap` 1、`Box71LightingMap` 1、`Plane01LightingMap` 19、`ShanLightingMap` 3），另 14 个在全部场景贴图中未找到（如 `Box18LightingMap`、`LightingMap`、`zi11LightingMap`）。只登记候选，不自动跨场景顶替；当前浏览器只给同目录命中 883 条 lightmap 名接纹理。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 37 轮 UV1 + lightmap 后全量 254 场景复验

无头 Chrome 按全量场景索引再次顺序切换 **254/254 成功、0 失败、0 console/page error，约 85 秒**；最后状态 `world/q14/Q14W/Q14W.bsp`：48,003 三角面 / 16 组 / 9 GOB / 5 NPC / 1 条路径。UV0+UV1+diffuse+lightMap（29,251 组）同时加载通过。记录更新到 [SCENE-BROWSER-CHECK.json](SCENE-BROWSER-CHECK.json)。仍是 Three.js 标准 lightMap，未与 OpenPAL4/原版光照等式逐像素对照；未接碰撞/脚本；全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 36 轮 UV1 + lightmap 双纹理着色接入

`pal4_bsp.read_mesh` 现在返回每个材质组的 lightmap 名称；`build_scene_browser.py` 解码同名 Lightmap DDS（883 个 PNG）并通过 Three `MeshStandardMaterial.lightMap` + `texture.channel=1` 使用 UV1。33,843 组中 **29,251 组接入 lightmap**，其余缺图/无 lightmap 组仍 diffuse/色块。Q01 在无头 Chrome 实载、无报错（状态不变），截图 `docs/.local/scene-browser-q01-lightmap.png`；目录总大小约 987 MB。**未重跑 lightmap 加入后的 254 场景完整 sweep**（上次 sweep 在第30轮、仅 UV0+diffuse）；原版光照等式/强度调校、颜色校正未验证，只是 Three 的标准 lightMap 着色，不代表原版视觉效果。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 35 轮 UV1 全量数组并入几何数据

`pal4_bsp.read_mesh` 现在同时保留 **UV1** 并随材质顶点重映射；两个浏览器的几何都设置 `uv1` 属性（暂未用作光照计算）。全量 33,843 组均有与顶点等长的 UV1 数组（无 UV1 的组填零）：**30,500 组有非零 UV1，3,343 组全零，非有限 UV1 0**。重新生成场景索引与 Q01 查看器后，Q01 的 139 组将带 UV1；`BSP-GEOMETRY.json` 新增字段。下一步才把 UV1 + lightmap 名称/文件接入实际光照着色。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 34 轮 BSP lightmap 名称和文件覆盖

新增 [inventory_bsp_lightmaps.py](../tools/inventory_bsp_lightmaps.py)：从每个 BSP 材质 extension 0x120 里按原规则提取 `*LightingMap` 名称并核对同目录 DDS。254 个 BSP 中 **250 个有 lightmap 名**，共 **971 条每-BSP 唯一名称、511 个不同名字**；**883 条命中同目录 DDS**，**88 条未命中、涉及 20 个名字**（如 `Box18LightingMap`、`Plane01LightingMap`、`ShanLightingMap`）。逐项见 [BSP-LIGHTMAPS.json](BSP-LIGHTMAPS.json)。边界：只提取名称与文件覆盖，还没有读 UV1/lightmap 采样、做双纹理着色或渲染光照；全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 33 轮 全 33,843 个材质组 UV0 数组校验

重跑 [validate_bsp_meshes.py](../tools/validate_bsp_meshes.py) 并加入 UV0 检查：**33,843/33,843 个材质组的 UV0 数组均存在且长度等于顶点数，0 长度不符**；33,720 组 UV0 非全零、123 组全零（多为空贴图/无纹理组），23 组含原始非有限位型（导出器已归零用于浏览器，不改原始字节）。BSP-GEOMETRY.json 新增这些统计。至此所有 254 BSP 的组级位置/UV0/索引、diffuse 名称→文件映射都在同一全量数据链上。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 32 轮 H_TY01_2 任务/对象时间轴结构

新增 [effect_plan.py](../tools/effect_plan.py)：按 `TaskList` 与 `TaskParamList` 一一配对、`TaskId` 映射 `ObjectList` 下标，生成 [EFFECT-H_TY01_2-PLAN.md](EFFECT-H_TY01_2-PLAN.md) / [JSON](EFFECT-H_TY01_2-PLAN.json)。H_TY01_2 分根层与嵌套 `H_TY01_2.1` 两组：根层 2 对象/4 任务（PlayEffect、StopEffect、MessageTask、PlaySound3DTask）；嵌套层 7 对象/28 任务，包含 Strip/BillBoard/粒子对象和 28 个任务参数。这是 EFT 通用运行时的第一张真实执行计划输入；尚未实现任务执行与粒子绘制。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 31 轮 BSP 光照配置全量读取

新增 [inventory_bsp_lighting.py](../tools/inventory_bsp_lighting.py)：读取全部 **249 个 `*_ltMap.cfg`（world 210、combat 39）**的 16 字节（4 个 float，前三个 saturation，第四个 brightness），全部合法、0 invalid；逐文件值写入 [BSP-LIGHTING.json](BSP-LIGHTING.json)。例如 `world/q01/Q01/Q01_ltMap.cfg` 为 saturation `[0.98, 1.0, 0.85]`、brightness `0.76`。边界：只读光照配置，尚未读取/解码 lightmap 纹理，也没有将光照计算接入查看器；全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 30 轮 修正非有限 UV0 并完成全量浏览器复验

上轮加 UV0 后全量 sweep 实际在 `world/m01/2/2.bsp`（第 42 个）失败：JSON 中出现 `NaN`，`JSON.parse` 报 Unexpected token 'N'。排查出 12 个 BSP 共 **236 个非有限 UV0 值**（如 m01/2 10、m07/11 120、Q04C 24）；`build_scene_browser`/`build_bsp_preview` 在导出时把非有限 UV 归零（无效未用采样槽不参与可用纹理），然后重建。无头 Chrome 再跑完整 **254/254、0 失败、0 console/page error，约 70 秒**；UV0 与 diffuse 正式同时生效。状态更新到 [SCENE-BROWSER-CHECK.json](SCENE-BROWSER-CHECK.json)。全量 Python 31 项通过。注意：把非有限 UV 归零是渲染用防护，不改变原 BSP 字节。

## 2026-12-30 · 全量场景与法术特效还原：第 29 轮 补回 UV0，修正“已挂 diffuse 但无贴图坐标”的问题

复核发现上一轮只把 diffuse map 绑到材质，`read_mesh` 此前丢弃了 UV，浏览器采样的是默认 UV，严格说不是正确纹理映射。本轮修正：`pal4_bsp.read_mesh` 在按材质重映射顶点时同步保留 **UV0**；Q01 139 组中 138 组 UV 非全零（剩余 1 组为空贴图名）；重新生成 `build_bsp_preview` 与 `build_scene_browser` 的网格，两者 geometry 都 `setAttribute('uv', ...)`。Q01 新截图 `docs/.local/scene-browser-q01-uv.png`，状态与无错误同前。完整 254 顺序加载上次是第 28 轮（加 UV 之前）；本轮重建了全量网格并验证 Q01，尚未重跑完整 254 浏览器 sweep。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 28 轮 全场景索引接入 diffuse 贴图

`build_scene_browser.py` 进一步为 254 个 BSP 读取同场景目录 DDS，Pillow 全量转成 PNG（`dist/scene-browser/textures/`）：**33,843 个材质组中 33,554 组有 diffuse 贴图，289 组缺图回退按名称色块；7,087 个唯一 PNG，全目录约 799.6 MB**。浏览器改用 `MeshStandardMaterial.map`，两次按场景懒加载并 dispose 旧贴图。无头 Chrome 复测：254/254 场景依次加载、0 失败、0 错误，约 81 秒；Q01 状态 19,764 三角面 / 139 组 / 48 GOB / 4 NPC，M01/1 14,212 / 469 组 / 43 GOB / 5 NPC / 8 条路径，截图 `docs/.local/scene-browser-q01-textured.png`、`scene-browser-m01-textured.png`。仍未接 UV、lightmap、原版光照或碰撞，也未宣称成品场景。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 27 轮 全场景索引接入真实 GOB/NPC/路径标注

`build_scene_browser.py` 为 213 个 world 场景追加 `annotations/ann_*.json`：读取已解析的 GameObjs 位置（按类型色）、NPC 位置（青色八面体）、pathway.pwy 点列（青绿色折线）并入真实 BSP 几何。全量 254 项浏览器顺序加载复测仍 **254/254、错误 0、约 29 秒**；M01/1 状态 `triangles=14212, groups=469, gobs=43, npcs=5, paths=8`，截图 `docs/.local/scene-browser-m01-annotations.png`。仍为未贴图几何+数据标注，不是成品场景。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 26 轮 全部 254 个 BSP 浏览器顺序加载验证

用无头 Chrome 打开全量 BSP 几何索引，依次通过下拉选择并等待加载完 **254/254 个场景**，无失败、无 console/page error；1280×800 的整轮耗时约 25 秒。最后状态为 `world/q14/Q14W/Q14W.bsp`（48,003 三角面、16 组）。这把上一轮的“全部导出”推进为“全部在浏览器中实际切换并构建成功”。记录见 [SCENE-BROWSER-CHECK.json](SCENE-BROWSER-CHECK.json)。仍仅未贴图几何，未逐场景验证贴图/光照/碰撞/逻辑；全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 25 轮 全部 254 个 BSP 的懒加载浏览器索引

新增 [build_scene_browser.py](../tools/build_scene_browser.py)：把 `BSP-GEOMETRY` 的 254 个 BSP、3,232,906 三角面、33,843 个材质组全部导出到 `dist/scene-browser/meshes/`（254 个 JSON，整体约 105.8 MB），并提供下拉式的 [全量 BSP 几何索引](../dist/scene-browser/index.html)。无头 Chrome 实测：首屏加载首场景成功；切换到 `world/q01/Q01/Q01.bsp` 得 `triangles=19764, groups=139`，再切到最大场景 `world/m19/1/1.bsp` 得 `triangles=128233, groups=1913`，全程无控制台错误；截图 `docs/.local/scene-browser-q01.png`、`docs/.local/scene-browser-m19.png`。**此索引仅为按贴图名着色的未贴图几何，不是成品场景**；带 diffuse 的完整贴图仍只接在 Q01 单独查看器。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 24 轮 全 254 BSP 的分组网格全覆盖校验

新增 [validate_bsp_meshes.py](../tools/validate_bsp_meshes.py)，对 254 个 BSP 逐个调用 `read_mesh` 并按材质窗口分组：**254/254 通过、0 错误，3,232,906 三角面全部进入材质组；按材质局部重映射顶点 3,084,963 个；材质组 33,843 个**。Q01 的 19,764 / 18,616 / 139 是该全量集合的一个子例。结果见 [BSP-GEOMETRY.json](BSP-GEOMETRY.json)。这证明每组 BSP 的三角形都能通过现有 `read_mesh` 转成可建 BufferGeometry 的分组（但只有 Q01 接到浏览器；贴图仅 diffuse；光照/碰撞/游戏逻辑仍未接）。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 23 轮 最后缺失贴图名 101_3 的来源候选

`inventory_bsp_textures.py` 追加全量 PALActor 贴图索引：唯一无场景目录命中的 `101_3` 在 `input/original/PALActor` 中能找到 **13 个同名候选**（`101/101_3.png`、101J09、101J25_J26、101J28、101J33、101T01/T02/T03/T04/T06，以及 236、236J01、255 的 DDS）。只登记为候选，尚未确认 `q03/SN08` 的 BSP 材质是否按原规则引用这些角色/特效目录，不直接顶替。`BSP-TEXTURE-COVERAGE.json` 新增 `actor_candidates`；全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 22 轮 floor / wall 碰撞 DFF 三角面清点

新增 [inventory_scene_collision.py](../tools/inventory_scene_collision.py)，调用既有 `pal4_rw.parse_actor_dff` 读取所有 `*_floor.dff` 与 `*_wall.dff`：**floor 227 文件（226 场景目录，Q04/CN11Y 有两个）共 230,768 三角面；wall 226 文件（225 场景目录）共 214,638 三角面；0 错误**。Q01/Q01 的 floor=3,490、wall=1,776 与 OpenPAL4 文档的 floor 数一致。JSON 见 [SCENE-COLLISION.json](SCENE-COLLISION.json)。边界：只清点现有 DFF 碰撞三角面，没有做三角形级 raycast/寻路或把它接入玩家碰撞。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 21 轮 115 个无同名 BSP 场景的前缀关系

对 SCENE-MATRIX 中 115 个没有同名 world 目录的 scenedata 场景做名称前缀核对：**113 个**场景名是同一组某个 world 场景名的前缀（例如 M06/1A→M06/1、Q02/N10b→Q02/N10、Q04/CN05Yb→Q04/CN05Y），作为“可能复用该 BSP”的候选登记；只有 **Q07/N01、Q09/N04** 完全没有前缀候选，二者分别含 `N01_floor/wall/evf/npcInfo`、`N04_floor/wall`，可能不是普通 BSP 场景。该关系纯属命名线索，未按原版加载逻辑确认，不把候选当结论。SCENE-MATRIX.json 新增 `world_parent_candidate`。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 20 轮 场景覆盖总表

新增 [build_scene_matrix.py](../tools/build_scene_matrix.py) 汇总所有已读数据，生成 [SCENE-MATRIX.md](SCENE-MATRIX.md) / [JSON](SCENE-MATRIX.json)：328 个 scenedata 场景逐行列出文件数、GOB/NPC/EVF/怪物/路径记录数、CAM 文件数、floor/wall、同名 BSP 三角面/材质数、缺贴图数。汇总对齐：GOB 3,874、NPC 1,054、EVF 1,419、怪物 768、路径记录 1,018；213 个场景有同名 BSP。矩阵中 115 个无同名 BSP 的场景暂标空并等待原版入口关系确认。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 19 轮 修正材质名编码并复核贴图覆盖

发现 `pal4_bsp` 的材料名原先按 ASCII 解码，Q04/Q04C 的 `qizi－buguatan`（原字节 `qizi A3 AD buguatan`）被错误变成两个替换符，误报缺失。改为 `gb18030` 后该名在本目录确有 `qizi－buguatan.dds`（Q04CY 也有）。重跑全量：**7,113 条每-BSP 名称中 7,098 命中、15 缺失；13 个不同缺失名、11 个 BSP**；跨场景目录能再找到 12 个，**只剩 `101_3` 一个名字在全部场景目录都没有**（原 qizi 疑似命名已消除）。这是上两轮统计的更正；全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 18 轮 BSP missing贴图跨场景线索

对 [BSP-TEXTURE-COVERAGE.json](BSP-TEXTURE-COVERAGE.json) 的 14 个本目录未命中 diffuse 名，新增全场景文件索引：**12 个名字在其他已提取场景目录能找到同名 DDS**（如 `fz02` 在 q01/Q01 与 Q01Y，`wj05` 在 m19/1 等），只有 **`101_3` 和乱码名 `qizibuguatan` 未能在全部场景目录找到**。这些跨场景命中只是候选来源，尚未按原版加载规则决定是否可复用，也未拿别场景贴图直接顶替。全量 Python 31 项通过；此前 7,113 条中 7,096 命中不变。

## 2026-12-30 · 全量场景与法术特效还原：第 17 轮 BSP 扩散贴图引用全量核对

新增 [inventory_bsp_textures.py](../tools/inventory_bsp_textures.py)：把 BSP-INVENTORY 中 254 个 BSP 的 2,980 个 diffuse 贴图名字逐文件核对到同场景目录的 DDS/PNG 文件名。**7,113 条每-BSP 唯一名称记录中 7,096 命中(99.76%)，17 条未命中（14 个不同名称、分布在13个BSP）**，如 `louti_1`、`qiangbi`、`wj05`、`101_3`、`wall 01` 等；未擅自猜别名或补空文件。JSON 见 [BSP-TEXTURE-COVERAGE.json](BSP-TEXTURE-COVERAGE.json)。边界：只核对 diffuse 名字→文件，未读 mask/lightmap/UV动画；全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 16 轮怪物 mstInfo 全量解析

新增 [inventory_scene_monsters.py](../tools/inventory_scene_monsters.py)，按 `MonsterInfoRecord::Read` 的字段顺序（读值计数取自第 5 个头字段）解析全部 **104 个 `mstInfo.mst`、104/104 成功、0 错误**：**768 条怪物记录**、1,876 个额外值字、95 个唯一资源名；每条含名称、资源、位置、旋转、5 个字段、变长值数组和 behavior/cache 两个 Binary XML，全部读到 EOF。详见 [SCENE-MONSTERS.json](SCENE-MONSTERS.json)。边界：数据已读通，尚未按场景实例化怪物、播放 ANM 或实现 AI。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 15 轮 EVF 事件全量解析

新增 [inventory_scene_events.py](../tools/inventory_scene_events.py)，按 `ReadSceneEvents` 框并移植 `OptionalClump` 的事件 clump 跳过/归一化长度规则，逐个解析全部 **287 个 `.evf`、1,419 条事件记录，287/287 个文件完整读至 EOF、0 错误**：9,455 条属性行、1,419 个事件 clump。事件字段含 name、shape、effect_type、effect、2 个 effect_fields、world、scene、script、properties 和 2 个 geometry flags；effect_type 分布 1→801、0→468、2→32、5→27、3→71、4→20。详见 [SCENE-EVENTS.json](SCENE-EVENTS.json)。边界：已完成事件数据/内嵌 clump 的边界读取，但尚未解析 clump 内 DFF 网格、执行事件触发或脚本。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 14 轮 Q01 NPC 锚点接入

Q01/Q01 的 `npcInfo.npc` 4 条 NPC 记录（`MN001`–`MN004`，由 `Reader` 完整读出位置、资源、脚本、behavior/cache XML 并到 EOF）已作为青色八面体锚点加入 BSP 预览；同时加载 48 个 GOB 位置锚点。`build_bsp_preview.py` 输出 `Q01-Q01.npc.json`。无头 Chrome 实载 `{triangles:19764,groups:139,gobMarkers:48,npcMarkers:4}`、无控制台错误，截图 `docs/.local/bsp-preview-q01-npc.png`。这些仍是位置标记，NPC 的 DFF/ANM 模型与行为脚本尚未实例化；全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 13 轮 pathway.pwy 全量解析

新增 [inventory_scene_paths.py](../tools/inventory_scene_paths.py)，按 `PathwayRecord::Load` 的二进制顺序（名称→marker→radius→kind→点数→3D 点列）解析全部 **123 个 `pathway.pwy`，全部读到 EOF、0 错误**：1,018 个路径记录、2,893 个点、0 个空 marker。路径记录含 grid marker、半径、kind 和坐标点列。详见 [SCENE-PATHWAYS.json](SCENE-PATHWAYS.json)。边界：只完成数据读取，尚未重建寻路网格/连通性或浏览器可视化；全量 Python 测试 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 12 轮 CAM / NPC 全量解析

新增 [inventory_scene_cameras_npcs.py](../tools/inventory_scene_cameras_npcs.py)，按 `ReadSceneCameras` / `ReadSceneNpcs` 框尝试解析全部 286 个 `.cam` 与 195 个 `npcInfo.npc`。结果：**284/286 个 CAM 文件成功，共 2,364 条镜头记录**，每个成功文件完整读到 EOF；余下 2 个非标准 `.cam`（`Q02/N10b/npc01.cam`、`Q05/Q05/NPC002.cam`）不含标准 13 值+XML 尾部，按错误原样登记不丢弃。**195/195 个 NPC 文件解析成功，共 1,054 条 NPC 记录**，涉及 183 个有 NPC 的场景；每条含两段文本资源/脚本、位置、旋转、3 flags、behavior/cache 两个 Binary XML。详见 [SCENE-CAM-NPCS.json](SCENE-CAM-NPCS.json)。全量 Python 验证稍后的测试加入后 31 项。

## 2026-12-30 · 全量场景与法术特效还原：第 11 轮 Q01 GOB 锚点接入预览

`build_bsp_preview.py` 现在把 `q01/Q01/GameObjs.gob` 的 48 条已解析记录（15 个 type 8、13 type 3、9 type 6、8 type 7、2 type 0、1 type 5）作为彩色位置锚点加入 Q01 的真实 BSP 几何与 diffuse 贴图预览：`Q01-Q01.gob.json` + 球体标记，按类别着色，不改模型姿态、不声称已加载 GOB 物件 DFF。无头 Chrome 实载 `{triangles:19764, groups:139, gobMarkers:48}`、无控制台错误，截图 `docs/.local/bsp-preview-q01-gob.png`。全量 Python 31 项通过。下一步：在浏览器按 GOB 模型/目录加载真实 DFF，或继续解析 EVF/CAM/NPC/pathway 数据。

## 2026-12-30 · 全量场景与法术特效还原：第 10 轮 GameObjs 全记录解析

`inventory_scene_objects.py` 按 OpenPAL4 `ReadSceneGobs` 完整解析所有 271 个 `GameObjs.gob`：**3,874 条记录**，每条含名称、资源目录、模型、variant、位置、旋转、script、4 个 flags 和完整 Binary XML（递归验证类型/长度、版本字与尾随字节，共 17,870 个 XML 节点）；全部文件恰好读完到 EOF。共 3,874 条有模型名、165 个唯一模型名、213 个唯一目录；最多模型 `ZZA` 948、`MC` 610、`JDumy` 256。已更新 [SCENE-OBJECTS.md](SCENE-OBJECTS.md) / [JSON](SCENE-OBJECTS.json)。边界：记录已读通但尚未变换摆放、加载模型、关联碰撞或执行机关脚本。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 9 轮 GameObjs 类型表全量初读

新增 [tools/inventory_scene_objects.py](../tools/inventory_scene_objects.py) 与 [SCENE-OBJECTS.md](SCENE-OBJECTS.md) / [JSON](SCENE-OBJECTS.json)：读取全部 271 个 `GameObjs.gob` 的记录数及类型数组，共 **3,874 条物件记录**，无计数越界。类型分布：8→1329、7→484、3→440、6→382、2→351、0→350、5→237、10→237、9→64。边界：只读类型表，尚未解析二进制 XML、名称、目录、模型、变换和 flags，不是已完成的关卡摆放解析。全量 Python 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 8 轮 Q01 扩散贴图接入

Q01/Q01 的 139 个材质窗口对应 33 个唯一非空 DDS 扩散贴图名，全部能在该场景目录找到并由 Pillow 解码为 PNG（`dist/bsp-preview/textures/`）。139 个材质组有 138 组接入真实 diffuse 贴图（剩下一组的贴图名为空）。`build_bsp_preview.py` 生成约 735 KB 的几何 JSON 与 33 张贴图；无头 Chrome 实载 `triangles=19764, groups=139`、贴图已渲染且无控制台错误，截图 `docs/.local/bsp-preview-q01-textured.png`。首次贴图不显示是单次 render 早于异步贴图加载，改为 `setAnimationLoop` 后修复。此轮仍只用了 diffuse，不含 mask、lightmap、uv 动画或原版光照。全量 Python 测试 31 项通过。

## 2026-12-30 · 全量场景与法术特效还原：第 7 轮 Q01 BSP 真实几何预览

`pal4_bsp.py` 新增 `read_mesh`: 实际保留 Q01/Q01 的顶点与三角面并按材质窗口分组（19,764 三角面、18,616 个按材质重映射顶点、139 组，含真实 diffuse 贴图名）；[build_bsp_preview.py](../tools/build_bsp_preview.py) 输出 `dist/bsp-preview/index.html` 与约 733 KB 的 JSON。用无头 Chrome 经 19486 端口实际加载，`__bspPreview={ready:true,triangles:19764,groups:139}`、无控制台错误，截图在 `docs/.local/bsp-preview-q01.png`。这是**未贴图的几何校验**（按材质名哈希着色，材质贴图/UV 动画/光照/碰撞未接），不是成品场景。全量 Python 测试加入 Q01 网格断言后为 31 项。

## 2026-12-30 · 全量场景与法术特效还原：第 6 轮 BSP 材质贴图名读取

`pal4_bsp.py` 增加 RpMaterial 扩散贴图名读取（解析材质表与 texture chunk 的字符串；暂不读 mask/lightmap/UV 动画）。全量 254 个 BSP 共读出 **2,980 个唯一贴图名**，每个 BSP 至少 1 个；Q01/Q01 的 139 个材质窗口读出 33 个唯一扩散贴图名（含 `s01b`、`dimian_all`、`qiang`）。BSP-INVENTORY.json 新增每文件 `material_texture_names`。测试追加断言，全量 Python **30 项**通过。边界：贴图名尚未逐一验证到 DDS、UV 动画/光照贴图和碰撞树未解析，网格数组仍丢弃；下一轮接网格数据与贴图验证。

## 2026-12-30 · 全量场景与法术特效还原：第 5 轮 EFT/HEF 全量图解析

新增 [tools/inventory_effect_graphs.py](../tools/inventory_effect_graphs.py)，用 OpenPAL4 `effect_inventory.py` 逐个解析 `Effect/script` **全部 599 个 EFT/HEF（499 EFT、100 HEF），0 错误**、完整消费 EOF：94,130 节点、84,284 个时间/生命周期值；主要节点含 ShowobjTask 8,173、HideobjTask 4,968、ChangeColorTask 4,710、ScaleTask 3,413、StripObject 1,442 等。1,401 次 EffectObject 标签引用全部是文件内嵌套 Effect，无外部缺失标签。9,619 次纹理引用中 2,523 次是 `未设置` 占位、3 次是未找到的 `HY\113 拷贝.png`，其余 7,093 次命中已提取贴图。详见 [EFFECT-GRAPH-INVENTORY.md](EFFECT-GRAPH-INVENTORY.md) / [JSON](EFFECT-GRAPH-INVENTORY.json)。测试在既有项中追加断言，全量 Python **30 项**通过。

边界：只读图与依赖清点；未实现粒子/发射器/时间轴/命中事件播放，也未继续 BSP 几何渲染。

## 2026-12-30 · 全量场景与法术特效还原：第 4 轮法术入口清点

暂停继续实现 BSP 网格，先完成法术侧的全量入口表 [SPELL-INVENTORY.md](SPELL-INVENTORY.md) / [JSON](SPELL-INVENTORY.json)。`Magic` 143 行中 126 行有 `TARGET_EF`，对应 45 个唯一名，126/126 在 `Effect/script` 同名命中；`EFFECT` 列全空。`Stunt` 218 行中 121 行有 `TARGET_EF`、58 个唯一名，120/121 直接命中，唯一未命中 `H_483_X01`（ID 15079 开山斧），同目录存在近似名 `H_483_X01.1.eft`。`Skill` 的 `EF` 4 条中 3 条命中（缺 `H_TY05_3`），`EF1` 22 条全命中。另确认 `Magic.ANIMATION` 135 条非空/31 个唯一名混有动作名，不能当全是特效。新增 1 项测试，全量 Python 测试 **30 项**。

边界：只做数据库入口到 Effect 文件名的对应清点；未解析具体 EFT 任务，未实现任何法术播放，也未把 X01–X04 等动作名算作特效。

## 2026-12-30 · 全量场景与法术特效还原：第 3 轮 BSP sector 载荷校验

`pal4_bsp.py` 补上 `SectorLayout`：逐 sector 验证顶点浮点、法线/颜色/UV 层布局、三角面索引、材质窗口引用和载荷刚好消费完。254 个 BSP、9,344 个 sector 全部通过；sector 载荷共 210,020,208 字节，flags 推出的布局与每个 sector 实际长度完全一致（回退布局 0 个）；顶点 NaN/Inf、越界索引、越界材质引用或截断都会拒绝。全量 Python 29 项仍通过。边界：只验证并跳过载荷，未保留/渲染 BSP 网格，未解析材质名/贴图/碰撞树。

## 2026-12-30 · 全量场景与法术特效还原：第 2 轮 BSP 全量校验

新增 [tools/pal4_bsp.py](../tools/pal4_bsp.py)：移植 OpenPAL4 `bsp_scene.cpp` 的 RenderWare chunk 框、世界头、材质数及平面/分区叶节点计数校验。**254 个 BSP（室外 214、战斗 40）全部通过**，共 3,232,906 三角面、5,139,949 顶点、9,090 平面、9,344 分区、33,843 材质窗口，最大树深 20；逐项结果见 [BSP-INVENTORY.json](BSP-INVENTORY.json) 和 [BSP-INVENTORY.md](BSP-INVENTORY.md)。已知 Q01/Q01 的 83 平面/84 分区/19,764 三角面/29,365 顶点一致；截断输入被拒绝。3 项 BSP 测试加入，全量 Python 测试 **29 项通过**。

边界：目前仅 BSP 框/头/叶节点计数；材质、顶点、UV、法线、颜色、碰撞树均未解析，也未渲染或接入新场景。下一步：sector 几何/索引与材质引用解析，再按 `GameObjs.gob`、EVF、CAM、NPC、pathway 顺序清点格式。

## 2026-12-30 · 全量场景与法术特效还原：第 1 轮清点

新长线 goal 已启动。本轮先把所有场景相关原包整包解出：`scenedata.cpk`、`palobject.cpk`、`script.cpk` 三个核心包，以及 `PALWorld/*.cpk` 34 个室外场景包、`PALWorld/CombatWorld/*.cpk` 39 个战斗场景包，共 **76 个归档、16,605 个文件、931 个目录、解码后 2,166,985,195 字节**。输出在 Git 忽略的 `input/scene-original/{core,world,combatworld}/`，各组独立 manifest，三组 `--check` 全部通过。新增 [场景与地编资源全量清点](SCENE-INVENTORY.md) / [JSON](SCENE-INVENTORY.json)。

清单显示：scenedata 34 组共 **328 个场景目录**（226 有 floor、225 有 wall、286 有 EVF、271 有 GameObjs、195 有 NPC、123 有 pathway、104 有怪物、286 个 CAM）；室外世界 213 个场景目录（214 BSP），全部能在 scenedata 中找到同名场景，另有 115 个 scenedata 目录没有同名室外目录；战斗世界 39 个目录（40 BSP）。同时登记了 `Scene` 表 291 行与目录的差集（7 行无目录、44 个目录无 Scene 行）及 2 个未被 CombatScene 引用的战斗目录，均待后续核实、未擅自删除。**这只是解包与清点，BSP/GOB/EVF/CAM 尚未解析，也未接入任何新场景**；法术特效全量入口枚举下一步做。全量 Python 测试 26 项通过（新增 3 项场景清点测试）。

## 2026-12-30 · P03.2 代码交接

[经验与新工作区复现](LESSONS.md) · [依赖来源](../THIRD_PARTY.md) · [战斗实测](P03-BATTLE.md)

记录角色导入、出手结算、寻路、HUD 测量、镜头和效果样本的复查方法。已重建离线战场并复测 12 项 Node 规则和 23 项 Python 测试，无跳过。原版数据、生成产物、本机截图与 OpenPAL4 独立克隆留在本机。新检出可只安装离线代码依赖执行规则测试。

## 2026-12-30 · P01 原版招式 UI 与飞羽箭特效资源提取

补解了本机 `ui.cpk` 整包：514 个文件、33 个目录、95,054,475 字节，落在 Git 忽略的 `input/ui-original/`（独立 manifest）。索引 547 条与 OpenPAL4 `PackageReader` 完全相同，6 个成员复读哈希一致。定位到原版 `CombatActionConsoleWindow.xml` 的六个战斗按钮切片、`CombatStuntSelectWindow` 的布局；原版特技列表**没有逐招式独立图标**，而是按 `AI_CMD_TYPE` 从 gy0 选 3 枚 11×11 图标（skillattack/skillcure/skillbuff），飞羽箭为 skillattack。四主角 25 条 Stunt 中 24 条显示，14 attack / 1 cure / 9 buff，猎兽（type 3）被原版跳过；18 条有 TARGET_EF 且 18/18 解析到已有 EFT。

核对 `H_TY01_2.eft`：22,135 字节、98 节点；1 个 `EffectObject` 嵌套 `H_TY01_2.1`（同文件），7 条贴图引用对应 6 个 DDS 全部可解码，声音 `WE100.wav` 在安装目录 `PALSound` 中找到（未整包提取音频）。产出 [资源级对照样本](../dist/ui-effect-sample/index.html)，含原版操作栏拼合切片、图标、25 条映射、贴图预览和 JSON 数据；全量 Python 23 项通过（新增 3 项）。**只是资源级核对，未接原版 UI 运行时，也未重建 EFT 粒子/时间轴**；P03 的自绘技能栏与演示特效不变。详见 [P01-UI-EFFECTS.md](P01-UI-EFFECTS.md)。

## 2026-12-30 · P03.1 界面和 P03.2 镜头

[本机离线入口](../dist/Pal4Dos.html) · [布局测量及操作](P03-BATTLE.md) · [同尺寸实测图](.local/battle/reference.jpg)

队伍头像、行动顺序、目标双甲和血量、小地图、回合横幅和 AP 位置已按参考帧调校。底部技能栏依据已有操作补齐，仍为四点 AP。新增点击小地图定位、按住 Alt 显示血条及可关闭的出手镜头。未修改规则、角色技能参数或原有预览入口。P04 未启动。

本轮 `npm run check` 通过 12 项规则和 3 项资产测试。离线 Chrome 回归通过 1093×616、1920×1080 布局、390×844 窄屏、地图定位、Alt 血条、出手跟随及复位、飞羽箭与上桥、火转蒸汽和重开。托管第 3 回合胜利。无外部 HTTP 请求和控制台错误。软件渲染结果不代表硬件帧率与美术验收。

## 2026-12-30 · P03 松溪渡本机开发预览

[离线启动](../dist/Pal4Dos.html) · [操作和复测](P03-BATTLE.md) · [战场实测图](.local/battle/aim.jpg)

四名主角对六名敌人。用锁定的 Astra 0.27.0 处理姿势、挂点、地形、寻路、射线、技能与地表，Three.js 0.188.0 负责 WebGL 渲染。已验证飞羽箭的换装和伤害、桥上移动、敌方行动及托管终局。原始角色查看器保持独立。

12 项 Node 规则测试和 20 项 Python 测试通过，其中 3 项是新增战场资产测试。无头 Chrome 使用软件渲染。尚未进行硬件帧率、手感或美术验收。停在 P03，战斗中用于联调的基础地表、AI 和技能界面不计为后续阶段验收。无发布包。

## 2026-12-30 · P01 角色资产研究存档

以下为接入战场前的历史记录。当前状态见上方和文末里程碑表。

**初查结论**　可先验证单角色。OpenPAL4 有角色读取和渲染实现，Astra 有通用动画、地形和元素能力。尚无《仙剑四》人物在 Astra 中成功加载的证据，当前不能验收角色或战斗。

**本轮补充（2026-12-30）**　已按 OpenPAL4 `PackageReader` 的规则解出五个角色相关原包（PALActor、palweapon、MatFX、database、Effect）：5,574 个文件、864,514,405 字节，落在被 Git 忽略的 `input/original/`。五个归档哈希与既有清单一致；全量成员索引与 OpenPAL4 读回一致，36 个跨包样本共 59,103,332 字节的读回 SHA-256 一致。尚未生成 Astra 可读模型。方法和证据见[原始资源提取](P01-EXTRACTION.md)。

同日追加了本地 [HTML 角色预览](P01-PREVIEW.md)：把四名主角、六名主要首领和 101 的五个特技专用模型转成 15 个预览 GLB（合计 142.8 MiB，含 106 个贴图文件），用 Three.js 查看器实显。从 Stunt 表整理出四名主角的 25 条招式记录（24 条有独立 ANM，1 条无专属 ANM），四名主角共 198 段动作（101 含 5 段特技专用模型动作）；浏览器里可切换主角/敌方、角色、动作与招式，暂停、归零、调速、循环、自动旋转并浏览贴图。无头 Chrome 已实际检查全部 10 名角色、全部 24 个有动画的招式、1024×768/390×844 布局和 101 的飞羽箭专用模型，页面无控制台错误。预览未加载独立阴影/武器、AMF/AMD 事件或变形/UV 动画，也尚未在 Astra 中加载。

### 用户已确认的方向

- 在 Astra 中做战术战斗演示。采用《仙剑四》角色模型和技能，保留人物辨识度，允许适度调整材质以融入环境。
- 自行构建更自然的三维战场。战斗参考《神界：原罪 2》，关注站位、行动顺序、行动点、护甲与环境联动。
- 先研究角色资产。测试木偶方案已暂停，未制作。

用户提供的[战斗截图](.local/combat-reference.png)仅供本机设计参考。画面能看到左侧队伍、顶部行动顺序、目标护甲与状态、背刺反馈和右上地图。底部受播放器遮挡，快捷栏细节仍需设计。截图未确定最终界面布局、人物数量和数值规则。

### 已核实的工作

| 事项 | 实际结果 | 验证边界 |
| --- | --- | --- |
| 工程 | 已初始化独立 Git 仓库，已有 `src/`、`assets/`、`tests/`、`tools/` 和 `vendor/` | 首次记录时主仓无提交，尚未建立依赖锁和构建入口 |
| OpenPAL4 | 已完整克隆 GitHub 公开仓库。路线助手 9 项、发行审计 6 项通过；本轮编译其原包读取器子集作交叉核对 | 未编译或运行完整客户端，未生成 Astra 可用角色 |
| 角色原始资源 | 从 PALActor、palweapon、MatFX、database、Effect 五个原包解出 5,574 个文件；逐文件清单见本地 `input/original/manifest.json` | 原始输出只有字节完整性；角色与首领的预览转换见下一行；未在 Astra 加载 |
| HTML 角色预览 | 4 名主角 + 6 名主要首领 + 101 的 5 个特技专用模型；[HTML 查看器](P01-PREVIEW.md)可切主角/敌方、动作与招式、调速、贴图弹层并自动旋转；17 项自动测试通过（含读取器、GLB 与预览包） | 只验证浏览器中的预览；未覆盖独立阴影/武器/事件、未在 Astra 实机加载；不是交付件 |
| Steam 资源 | 角色、武器、特效、材质、数据库和 UI 共 6 个包的 SHA-256 与项目清单一致 | 仅验证文件身份，未验证包内每个角色的素材 |
| Astra | 0.27.0 工作树的 7 个测试文件共 44 项通过 | 未运行 Pal4Dos 集成、性能或美术验收 |

详见[源码定位、复测方法与文件清单](P01-ACTOR.md)。本次未改动原版游戏、OpenPAL4 和 Astra 源码。

## 当前里程碑

详细的角色映射、事件子集和未覆盖内容见 [P03 战斗记录](P03-BATTLE.md)。

| 阶段 | 目标 | 状态 |
| --- | --- | --- |
| P00 | 项目方向、技术与资源可行性 | 已完成初查 |
| P01 | 人物、动作、武器、材质 | 已接入 10 套骨架、80 段动作、4 类武器，材质可切换，事件部分支持 |
| P02 | 山涧战场、镜头旋转缩放、点地移动、路径预览 | 已接入，已验证桥面点击和移动消耗 |
| P03 | 回合顺序、AP、双护甲、背刺、高低差和视线 | 规则测试通过，可离线对战 |
| P04 | 水火雷风土技能与地表联动，分离持续播放的视觉效果和按行动结算的状态 | 有联调样例，未专项验收 |
| P05 | 四人小队与战术 AI | 有基础对手和托管，未专项验收 |
| P06 | 目标信息、行动序列、技能栏和行动预览 | 有基础操作界面，未专项验收 |
| P07 | 完整战斗、回归与性能实测 | 原型可结算，未做性能验收 |

### Astra 待办

- [x] [Astra] P03.2 `src/battle/main.mjs` 使用锁包 0.27.0 的 `orbitCamera`。沿用 Three.js 投影和拾取，坐标变换由游戏适配。构图、UI 比例和摄像机切换时机留在游戏。
- [ ] [Astra] P03.2 `valley.mjs` 与 `main.mjs` 前景剔除 | 当前由实例中心和镜头距离判断，未覆盖所有角度和边缘目标 | 在桥头、坡地、岩障旁环绕攻击者和目标复测角色遮挡 | 当前阈值针对松溪渡，第二张战场或另一入口需要同样效果时复查通用遮挡支持。

- [x] [Astra] P01 独立[骨骼计算对照](P01-ASTRA-POSE.md) · 预览 v2 的 15 套骨架和 258 段动作已用 0.27.0 锁包 `createPoseWriter` 抽查 1,290 个姿势。原始对照 13/15 帧有像素差异，统一四元数归一化的诊断对照 15/15 帧无差异。独立对照保留原结论，后续战场接入见下条。

- [x] [Astra] P01 `actors.mjs` 已调用 animation 与 terrain，非均匀轨道转采样表，云天河切 101T01 后恢复 101。已验证武器数量、攻击结算和桥面落点。
- [x] [Astra] P02–P03 `battle.mjs`、`main.mjs`、`valley.mjs` 已调用 terrain、navigation、mesh-query、abilities、elements 和 surface-fx，验证了路径消耗、遮挡、隔电及火转蒸汽。技能参数和 AP 留在本项目。
- [ ] [Astra] P01 `actors.mjs` 坡面脚部与姿势采样 | 当前按骨名和特定单位比例修正，未衡量脚滑、根位移误差 | 平地和短坡逐帧比较脚底高度、方向、起停和武器漂移 | 只验证过本组骨架，第二个角色管线复用前重查是否需提炼通用轨道适配。
- [ ] [Astra] 地表 `battle.mjs` 与 `valley.mjs` | 联调样例已使用 0.27.0，持续时长和技能组合仍由游戏定义 | 对比长时间思考、暂停和多倍速后相同指令的状态，以及坡面火雾遮挡 | 到 P04 专项或第二处复用前再核对，无引擎变更。
