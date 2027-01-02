# Pal4Dos

[剧情试玩](dist/QingLuanFeng.html) · [万妖演武](dist/EnemyArena.html) · [敌方招式与操作](docs/ENEMY-ARTS.md) · [系统现状](docs/story/RUNTIME.md) · [全剧情进度](docs/story/README.md) · [DSFlash 生产说明](docs/DSFLASH.md) · [恢复与验证](docs/REBUILD.md) · [进展](docs/PROGRESS.md)

## 战术战斗与角色成长 V1.0

[琼华两战与破定规则](docs/P7-QIONGHUA.md) · [野战与全队经验](docs/P6-FIELD.md) · [系统交接](docs/PROGRESS.md)

[P5 战术与行旅](docs/P5-EXPEDITION.md) · [五路线长线战报](docs/.local/P5-CAMPAIGN.html) · 在可控探索中用 I 打开行囊、K 查看招式、G 进入商铺与锻造。青鸾峰的野战和跨图存读需要配套剧情入口，接入范围见系统交接。

[全等级数值与实战校准](docs/P4-ENCOUNTERS.md) · [本机离线战报](docs/.local/P4-ENCOUNTERS.html) · [琼华战斗试玩](dist/Pal4Dos.html)

[设计总纲](docs/COMBAT-DESIGN.md) · [P1–P3 试玩与接入](docs/TACTICAL-P3.md) · [通用 UI 定稿与重建说明](docs/COMBAT-UI.md) · [199 个画面的历史开发索引](docs/ui/V1-INDEX.md) · [琼华试玩操作](docs/BATTLE-UI.md)

| 主题 | 主线设计目标 | 琼华试玩现状 |
|---|---|---|
| 战斗 | 每回合恢复 4 AP，最多 6。移动与出招共用行动点。精维持生命，气用于特技，神用于仙术。定力保护强控制。 | 琼华离线包已使用精气神与定力，接入五灵攻防、速度排序、走近施法与地表互动。旧双甲档需重新开始。 |
| 成长 | 武、防、速、运、灵由等级、装备和状态计算。每人有三支感悟，专属特技按本人条件解锁，五灵仙术四人均可学。 | 等级、装备和增减益共用一套数值。四人各三支九项感悟，战前可预览并确认。琼华按 55 级试配。 |
| 学书 | 从任务、战利品或商店获得实体书册。按 I 指定学习者，右键书册选「学习技能」。按 K 管理已学招式。 | 已实现跨背包读书、转交、扣书扣点、累计投入与前置检查。每人 10 仙灵点和剑匣两册书是琼华试值，已取消记忆容量，K 整理快捷栏。 |
| 界面 | 延续原人物窗、五个页签、物品格、技能书和战斗栏。在五灵页分配仙灵点，在物品栏右键学书。 | 原通用 UI 已通过整体评阅，本次成长与战斗改动待复核。原有界面按 16 组功能、49 个画面状态及 27 类控件维护。旧图册留作开发索引。 |

仓库提供代码、规则、图册生成工具和文字索引。引用 `dist/` 或 `docs/.local/` 的链接需要本机生成的资源和历史素材。验证背包学书可在构建琼华试玩后运行 `node tools/book_browser.mjs`，从标题「新的开始」进入「琼华终战」。

## 本机试玩

青鸾峰 → 小木屋取弓与剑 → 石沉溪洞初遇菱纱。取弓后可去树屋。支持事件结束存档，继续限同版本、同浏览器入口。原版片头待接，当前主线在剧情值 10600 交还探索控制。琼华标题页「青鸾峰 · 新游戏开场」打开该主线包，「新的开始」仍试玩独立的琼华战斗样板。

重建青鸾峰包：先有本机 `input/story`、`input/scene-original`、`input/original`、`input/ui-original` 与已构建的 `dist/atlas`、`dist/battle`，再运行 `npm run build:opening`；完整回归见 `npm run test:opening:full`。

**[琼华终战 · 离线试玩](dist/Pal4Dos.html)**　[流程、来源和限制](docs/QIONGHUA.md) · [标题](docs/.local/flow/menu.jpg) · [前山阻击](docs/.local/flow/troops.jpg) · [卷云台对白](docs/.local/flow/brothers.jpg)。选「新的开始」按顺序挑战虚凉、前山弟子、玄霄、夙瑶与变身玄霄。「旧的回忆」可直接选战，使用初始配置。

[16 组控件对照 · 原参考、上一版、当前版](docs/.local/craft/index.html) · [角色与背包](docs/.local/dos/inventory.jpg) · [技能书](docs/.local/dos/skills.jpg)

[剧情俯视](docs/.local/m19/gate-top.jpg) · [仙剑镜头](docs/.local/m19/gate-first.jpg) · [卷云台五人站位](docs/.local/m19/peak-duo-wide.jpg)　C 切换镜头，V 重播当句，1 继续，I 查看背包。标题音乐受浏览器限制时请点「点击播放《回梦游仙》」。

**战斗施法**　从「新的开始」进入前山，结束对白后选「化相真如剑」。移动鼠标瞄准虚凉，左键确认，右键或 Esc 取消。参看[蓄力](docs/.local/flow/sword-charge.jpg) · [释放](docs/.local/flow/sword-flight.jpg) · [命中](docs/.local/flow/sword-hit.jpg)。从本机原件重建时，先运行 `npm run build:atlas` 生成技能目录和依赖，再运行 `npm run build`。离线包不需要图鉴服务器。

**技能书学习**　[离线战斗](dist/Pal4Dos.html) · [悬停](docs/.local/books/hover.jpg) · [右键菜单](docs/.local/books/menu.jpg) · [学会后](docs/.local/books/learned.jpg)。从「旧的回忆」进「前山阻击」，对白期间按 I，选左侧学习者，右键任一队友背包中的书册，选「学习技能」。K 管理出战招式。琼华试玩每人 10 仙灵点，书册和点数在成功时扣除。进入战斗后不能学书。详见[操作说明](docs/BATTLE-UI.md)。

[招式绘卷 · 查看四人头像和全部技能图标](docs/.local/dos/art.html)　战斗中按 K 看技能书，按 I 打开装备，按住人物左右拖动旋转，单击切换立绘与模型。构建需 `input/ui-original` 的原版立绘图集，可用 `python tools/extract_pal4_assets.py --archive ui.cpk --output input/ui-original` 提取。

**琼华终战 · 寻仙界面**　[打开战斗](dist/Pal4Dos.html) · [八组界面对照](docs/.local/dos/index.html) · [操作与覆盖范围](docs/BATTLE-UI.md)。K 技能书、I 角色与背包、G 合成、M 地图、L 日志、J 对话、X 行囊。构建使用原角色资料和项目美术。只有重建对照页才需要 `input/神界原罪2系统复刻` 的参考截图、录屏和 Python OpenCV。离线包仅供本机研发。

**仙剑四资源预览**　双击 [dist/atlas/index.html](dist/atlas/index.html) 打开万象图鉴。角色、动画、特效、技能和场景在同一页切换，支持本机离线搜索、联动与逐段回放。覆盖和限制见 [ATLAS.md](docs/ATLAS.md)。

用 Astra 制作可连续游玩的三维仙侠战术关卡。角色和技能以用户提供的《仙剑奇侠传四》素材为基础，允许适当调整材质。琼华场景复用本机原作的几何、贴图和光照图，战斗机制参考《神界：原罪 2》。项目名中的 DOS 指 Divinity: Original Sin。

双击离线包，点队友接话或打开自动播放，滚轮向上查看已读对白。Esc 关闭记录或跳过开场直接进入战斗。战斗中左键点地走位，空格结束行动。按 R 回全景，按住 Alt 查看血条，点击小地图定位。右上角「?」可调速、切换材质、静音、关闭出手跟随或自动对战。含本机游戏资产，仅供本地研发。

## 从源码开始

仓库保存源码、项目界面美术、索引、测试、文档和离线代码依赖。原版游戏数据、生成的 HTML 和截图只在构建过的本机存在。新环境先读[恢复与验证](docs/REBUILD.md)。只想核对战斗规则时，安装 Node.js 22.14 或更高版本后即可运行以下命令。

```powershell
npm ci --offline --ignore-scripts --no-audit --no-fund
node --test tests/battle.test.mjs tests/battle_party.test.mjs
```

## 文档

- [主角团技能基座](docs/HERO-SKILLS.md)列出四人专属特技、五灵法术学习规则和逐招演示覆盖情况。

- [早期战斗原型、构建与验证记录](docs/P03-BATTLE.md)含实测截图、依赖说明和当前限制。

- [研发进展与下一步](docs/PROGRESS.md)记录已确认的方向、待验证事项和拟议里程碑。
- [角色资产核查](docs/P01-ACTOR.md)记录本机资源、OpenPAL4 源码证据、测试命令和验收条件。
- [原始资源提取](docs/P01-EXTRACTION.md)记录 CPK 读取方法、已解出的五包角色相关资源、校验证据和未完成边界。
- [原版招式 UI 与飞羽箭特效资源](docs/P01-UI-EFFECTS.md)记录新解的 ui.cpk 514 个文件、原版战斗操作栏与招式图标、H_TY01_2.eft 依赖和资源级对照样本。
- [场景与地编资源全量清点](docs/SCENE-INVENTORY.md)记录已解出的 76 个场景相关归档、16,605 个文件、328 个 scenedata 场景、213 个室外世界和 39 个战斗世界，以及数据库差集。
- [BSP 世界头与分区全量校验](docs/BSP-INVENTORY.md)记录 254 个 BSP 的结构校验、3,232,906 三角面汇总与已解析/未解析边界。
- [仙术 / 特技特效入口全量清点](docs/SPELL-INVENTORY.md)记录 Magic 143 行、Stunt 218 行等入口到 Effect 文件名的对应、126/126 与 120/121 的命中情况。
- [法术特效文件全量图结构解析](docs/EFFECT-GRAPH-INVENTORY.md)记录 599 个 EFT/HEF 的 94,130 个节点、84,284 个时间字段、纹理引用和未解析项。
- [角色原生预览](docs/P01-PREVIEW.md)记录四名主角的本地 HTML 三维查看器、DFF/ANM 到 GLB 的预览转换、运行方法与未覆盖范围。
- [开发约定](AGENTS.md)说明项目与 Astra、OpenPAL4 的边界。

本机的 [OpenPAL4](https://github.com/betesla/OpenPAL4/tree/d9eb73104880cbe98c31d486777d3ac1dbec2fda) 是独立克隆的参考仓库。依赖版本和来源见[第三方说明](THIRD_PARTY.md)。本项目用 `npm run build` 生成战场和离线单页，调试多文件版可执行 `npm start`。
