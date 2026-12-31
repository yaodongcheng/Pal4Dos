# DSFlash 全地图与剧情生产任务

在 `D:\AstraProjects\Pal4Dos` 工作。持续扩展本机提供的剧情、地图及可验证分支。**一段通过就接下一段，直到可做的队列清完。** 交付计数按实际入口和前置条件登记。用户确认单列，空着也可继续研发。不要等我逐段回复。

## 你负责什么

- 可以新增 `src/opening/chapters/*.json`、`docs/story/*.md` 和内容回归测试。先读 `AGENTS.md`、`../AGENTS.md`、`README.md`、`docs/PROGRESS.md` 顶部、`docs/story/README.md`。旧 `STORY-PLAYBOOK.md` 的首个交付已结束。
- 系统负责人维护 CSB 执行器、玩家界面、Astra 适配、角色属性、队伍、战斗、胜败结果、五灵、书籍、能力投放。遇到缺口写入 [系统待办](story/SYSTEM-REQUESTS.md)，保留来源和复现条件，继续做独立项。不要改共享运行时来绕过异常，不要给角色加技能、放宽判定或手填战斗结果。
- 所有来源限本机输入。原包、贴图、对白全文、配音、导出目录和截图不进 Git。保留已有未跟踪的 `vendor/astra-engine-0.32.0.tgz` 和并行工作。不要改 `OpenPAL4`、引擎工作树或覆盖其他人的分支。

## 第一次执行

在 PowerShell 里逐行运行。没有项目依赖或图鉴时按 [恢复说明](REBUILD.md) 建好本地输入和离线依赖。

```powershell
Set-Location D:\AstraProjects\Pal4Dos
node D:\Astra\tools\astra.js status
git status -sb
npm run story:scan
npm run story:maps
npm run story:queue
Get-Content dist/story/queue.json -Encoding utf8
```

| 本机产物 | 使用方法 |
| --- | --- |
| `dist/story/all-index.json` | 37 份脚本，查初始化、EVF、GOB 和其他函数。NPC、计时、脚本间接入口需另查。 |
| `dist/story/maps-all.json` | 逐 BSP 审查来源、贴图、镜头、NPC、怪和物件。`missing` 逐项修，`inferredCAM` 要复核。 |
| `dist/story/queue.json` | 仅由当前配置实际可达的场景和全局值扩展。`review` 是技术上可执行的候选，`blocked` 是待解决问题，`empty` 是此状态下没有指令的路径。 |
| `dist/story/M01-10600.json` | 用 `npm run story:scan -- --group M01 --story 10600` 生成。假定一组输入独立试跑，不能证明玩家到达了这个入口。 |
| `dist/story/maps/M02/` | 用 `npm run story:maps -- --group M02 --export` 生成。逐场景的 BSP JSON、贴图、scene.json、CAM、物件和触发来源。独立制图可先做，无需等主线。 |

## 每次循环

1. **先做第一批。** 从 `M01/1` 的 `10600` 查 `ev_M01_1_4` 折返青鸾峰，再核实 `Q01/Q01` 的 `ev_Q01_Q01_8` 下山劝返。检查原版的界线、可见性、脚本前置和回程，未核实可达性就保留候选。不要因为 `func1007` 能加载 M02 就提前开放下山，取弓前也不能直接进洞。`ev_M01_1_7` 涉及战斗，由系统负责人接手。
2. 在 `queue.json` 查清 `scene / flags / trigger / file / offset / function / destination / after`。结合 `input/scene-original/core/scenedata/<组>/<分区>` 的入口、`input/story/script` 中的实际分支、前序事件与本地录像确认。不要按地图编号排列剧情。不要把 `--story` 探针当正常存档，互斥分支分开走。
3. 按 `src/opening/chapters/M01.json` 的实际例子，在自己的文件中添加确认过的 `routes`。同一个条件下的同名触发器只能有一条。复制候选的 `candidate`，补上简短、玩家能读懂的 `label`。`requires` 过滤指定旗标，`story` 限定可用剧情值集合。相同处理函数的两个物件可以放同一 `on`。不要抄录对白、写死指令数量、拼接下一段或新建播放器。
4. 新分区在同一 JSON 增加 `scenes`，键用 `组/分区`，名称查原版 Scene 表。`environment` 可填 `inside` 或 `cave`，室外省略。缺图查同目录原件，确认同一材质后才能添加 `textureAliases` 并记录依据。物品名查 Property 表登记 `items`。禁止重复登记已有场景和字段。下面是已存在的条目示意，**不要再添加一次**。

```json
{
  "routes": [
    {"from":"M01/1","on":["ev_M01_1_6"],"label":"循足迹深入","story":[10400]}
  ]
}
```

5. 执行 `npm run story:queue`，确认新增路径生效并检查新出现的候选。`npm run build:story` 只生成散文件，`npm run start:story` 后打开 `http://127.0.0.1:19484/`。需要独立离线包和浏览器回归时执行 `npm run build:opening`。依赖 `dist/battle` 的锁包文件和 `dist/atlas`，缺少时先按恢复说明构建。
6. `npm run test:story:all` 通过菜单重走已注册路线和跳过。`npm run test:story` 逐句测当前样板。新增路径要正常走一遍，用 `npm run test:story -- --trigger ev_M01_1_6 10400`，替换为新入口名和前置剧情值。工具从菜单进入，跳过前序并逐句走目标，参考 `tools/story_browser.mjs`，查两种机位、人物在场、起点终点、镜头跨句、动作等待、音频、跳过、回看、存读、再进和物品唯一性。测试只触发 UI，不在调试器里改剧情值。保存画面到 `docs/.local/story/`，并列未实现项。
7. 写 `docs/story/<组>.md` 并更新 [进度表](story/README.md)。记录来源函数、VM 偏移、文件位置、前置状态、分区、演员、对白/配音、出口、旗标、问题、证据。结构解析、接入、浏览器实测、用户确认必须分列。取下一个候选，重复步骤 2–7。
8. 连续主线被阻塞时，按 `maps-all.json` 分组生产独立场景，优先 M02，再做其他组。对上游尚不可达的地图记录原始入口、素材缺失和分支测试条件，不开虚假传送。能独立处理的清空后再集中交接。每批运行 `npm run check`、`npm run test:opening:full`、`npm run test:story:all`、`npm run test:story`、`npm run test:m19` 和 `node D:\Astra\tools\astra.js status`。报告失败和未跑项，禁止拿地图数当剧情完成率。

## 系统缺口怎么交接

每条写「地图及入口、前置旗标、函数及 VM/file、实际参数、预期行为、报错、最短复现命令、受影响路线、还能推进的独立项」。遇到玩家选择、实时坐标、战斗、学习检查等动态输入，不得改成返回 0 或强制胜利。编译器遇到这些输入会保留暂停位置，`blocked.request` 是系统负责人需要的资料。
