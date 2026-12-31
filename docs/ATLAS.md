# 仙剑四 · 万象图鉴

双击 [dist/atlas/index.html](../dist/atlas/index.html) 即可使用。用支持 WebGL 2 的 Chrome 或 Edge 本地打开，保留整个 `dist/atlas` 目录。页面无需服务端，也不会联网。素材和生成物留在本机，未纳入代码仓库。

## 从哪里看

[主角团技能基座](HERO-SKILLS.md)列出 55 条技能定义。特技归对应角色独有，五灵法术四人均可学习。录像中的施术者仅用于演示。

[五系仙术对照页](.local/magic/direction/index.html)有 30 招、120 组原片与图鉴画面。从[雷动九天](../dist/atlas/index.html#skills/5017)或[风雪冰天](../dist/atlas/index.html#skills/5004)进入，点「起光」「强光」「衰减」「收尾」可以暂停比较。右栏小窗显示原片，主画面可切换录像机位、自由镜头和全景。

[四主角特技对照表](STUNT-CALIBRATION.md) 记录 5501 至 5524 的录像区间、出手与命中时刻。先看[膝裂](../dist/atlas/index.html#skills/5503)，点右栏的「蓄力」「飞行」「命中」观察挂点和轨迹。[本机分镜对照页](.local/stunts/direction/index.html)可按招式查看 96 个阶段。

- **角色**　点云天河，在右栏选「飞羽箭」，可看到 T01 专用造型、动作和特效。点角色贴图可以放大查看。
- **动画**　按角色名、模型号、动作号或关联技能搜索。「带特效」只列已经解析出脚本的动作。点击事件可暂停到相应时刻，点击「隐藏特效」可单看姿势。
- **特效**　输入 `H_TY01_2` 查看受击效果，或搜「冰咒」。可暂停后聚焦当前特效，查看原始节点、贴图及关联技能。镜头示意中金色为相机，青色为注视点。
- **技能**　仙术、特技和效果参数分栏。「查看数据库原值」保留原始字段，包含废弃条目。按角色切换施放者只出现在有多个已匹配动作的条目中。
- **场景**　M01 战场从洞内打开。搜索「青鸾峰」选 Q01 查看小屋与石阶。右栏点选 NPC 可定位到原始坐标并在有模型时放入一个角色。左栏「分区」可切换同地图的不同数据集。

鼠标左键旋转，右键平移，滚轮缩放。空格播放或暂停，上下键切换条目。场景内双击地面靠近，WASD 移动，Shift 加速。「复位」回到预设镜头，放大后按 Esc 返回。浏览器前进、后退可返回关联项。

## 技能音效与镜头

五系仙术 5000–5029 使用本机《仙剑四仙术展示》的前 5,053 帧。按录像中的施术者选取 Z07 动作，在 ATK 事件启动目标脚本和音效。共 45 个原版 WAV、85 个触发时点。群体技能按目标复制画面，声音只调度一次。小窗没有声音，音效来自本地游戏数据。超出原片的音效保留尾声，小窗停在末帧。单独查看 Z07 时不默认指定一种仙术。

录像中施术者和站位由画面辨认。用本地 WAV 与录像单声道音轨做互相关定位，再按出手姿势、特效与切镜校对。重复采样、帧率和剪辑有偏差，不能用音轨峰值直接替代视觉起点。六段特殊机位分别用于风雪冰天、流星火雨、炼狱火海、雷动九天、风卷尘生和星沉地动，其他招式保持原片的战斗广角。每招的录像帧号、拟合参数和演示阵容见 `src/atlas/magic.mjs`。复苏和隐身是预览表现，不参与战斗结算。

在[落星式](../dist/atlas/index.html#skills/5502)底部点「音效 关」即可开启。播放中首次开启会从头重播，暂停时开启会保留位置。切换条目时保留开关和音量，刷新后默认静音。右栏「原版音效」可以调节音量，展开「触发时间与文件」后点某一行可暂停到对应时刻，再按播放试听。没有有效事件的条目不显示开关。

四主角 5501–5524 全部有音效，共用 69 个 WAV，按同一时刻同一文件合并后共 174 次触发。按各条目的默认动作统计，132 条仙术、145 条特技、21 条效果参数能匹配声音。仅覆盖 EFT 的 `Sound3DObject` 和 `PlaySound3DTask`，未加入配乐、对白或自行猜配的音效。播放采用居中混音，未还原原版空间声场。

图鉴按技能脚本的启动时刻、嵌套播放及慢动作换算声音触发点。单次声音保留自然尾音，循环声音按父效果的停止时刻或演示上限结束。手动倍速同时改变画面和音效速率。落星式有 26 次触发，3.20 秒开始播放 WE177，5.40–6.30 秒每隔 0.10 秒触发一次 WE187，期间还有另外两种命中声。

四主角 24 招均提供「录像机位」和「自由镜头」。默认按录像拟合的机位播放，拖动或缩放即转自由观察，点「全景」看完整站位，「复位」恢复录像机位。右栏小窗显示同一动作阶段对应的本地原片，时间和帧号属于录像。下方按钮使用图鉴时间，点击可暂停，拖动时间轴可前后对比。烟雨夺魂见原片第 1743 帧，1763 帧之后原片已切走，后两个时点仅按脚本展示。

## 覆盖及解释

| 类别 | 已接入 | 边界 |
| --- | --- | --- |
| 角色 | 302 套主 DFF，包括同人不同造型、敌人和 NPC | 未核实名字的用模型号。部分骨架以首帧替代剪切姿势，108 复用共享贴图，495 缺图使用底色，右栏注明。未普遍装配独立武器和阴影 |
| 角色动画 | 1,614 段 ANM 全部写入 GLB，128 段能由事件关联特效 | AMF 时间与 AMD 同标签参数合并。未将地图物件或特效模型自身的 ANM 算为角色动作 |
| 特效 | 499 EFT、100 HEF。457 个 EFT 有贴图或模型可供近似渲染，100 个 HEF 用示意轨迹，38 条为镜头示意，4 条仅参数 | H_215 至 H_218 的 JL 模型未找到。H_213 跳过 hudie.dff 的 6、7 号异常子网格。其余脚本也可能缺失局部模型，页面列出引用 |
| 技能 | 143 条 Magic、218 条 Stunt、700 条 Skill 参数 | 132 条仙术、152 条特技和 24 条参数记录可产生时间轴。无独立表现的保留数据库信息，不用别的招式补位 |
| 场景 | 40 张战场、214 张探索 BSP，共 3,232,906 个三角形 | 仅静态网格、双 UV、顶点色和近似光照。部分漫反射或光照贴图缺失。水面、瀑布、天空、动态物件、碰撞、脚本、剧情和原版镜头未完整还原 |
| 分区 | 328 条，213 条精确映射，113 条使用候选父图，2 条只显示记录 | Q07/N01 和 Q09/N04 未匹配。点位仅供检查。单个 NPC 优先用 C01，朝向和动作未按剧情执行 |

飞羽箭的 `101T01/T01` 在 0 秒触发 `H_TY01.1`，脚本 ATK 在 1.5 秒触发目标侧 `H_TY01_2` 示意。目标位置由预览器指定，挂点不存在时使用根节点。其他技能由数据库、主角特技编号段、怪物技能槽及实际动作文件共同匹配。未找到独立攻击时刻的目标效果从起点演示。仙术的 ANIMATION 字段有时直接指向特效，已对目标字段的重复引用去重。

特效预览按可达对象的等待、显隐、位置、缩放、旋转和颜色任务采样。粒子、条带、闪电、模型、嵌套播放、混合与序列帧只模拟部分语义。持续任务取有限演示窗口，视觉脚本上限 60 秒。未执行伤害或完整原版相机控制。脚本有时间轴只表示能采样，无法保证每一帧可见或与原作一致。

## 构建与验证

使用项目锁定依赖、Python 3.12、NumPy、Pillow、既有 `input/original` 和 `input/scene-original`，以及单独参考仓库 `OpenPAL4/tools/portable` 下的数据库与特效读取器。沿用 `docs/BSP-INVENTORY.json` 和 `docs/SCENE-MATRIX.json`。构建依赖不会成为页面的运行依赖。

```powershell
npm ci --offline --ignore-scripts --no-audit --no-fund
npm run build:atlas
python -B tools/atlas_reference.py
python -B tools/build_atlas.py --ui
npm run test:atlas
node tools/atlas_sound_browser.mjs
node tools/stunt_browser.mjs --reference
node tools/atlas_direction_browser.mjs
node tools/atlas_direction_report.mjs
node tools/atlas_magic_browser.mjs
node tools/atlas_direction_browser.mjs --magic
node tools/atlas_direction_report.mjs --magic
node tools/atlas_browser.mjs --all --cameras
python -B -m unittest discover -s tests -p 'test_*.py' -q
```

录像小窗为可选构建项。`atlas_reference.py` 用 OpenCV 按分辨率和总帧数区分两份 30 fps MP4。特技 1444 × 1080 共 5478 帧，仙术 1152 × 720 共 10888 帧，后者只取前 5053 帧。各自按 60 帧一包生成本地无声对照，运行 `build_atlas.py --ui` 后生效。小窗缓存当前招式已访问的包，按拖动方向预读相邻包，解码成功后再换画面。没有录像时跳过抽帧、`atlas_magic_browser.mjs` 和两项 `atlas_direction_report.mjs`，特技检查不加 `--reference`。双机位和时间轴仍然可用。

音效构建额外读取本机 `gamedata/PALSound`，安装目录变更时设置 `PAL4_GAMEDATA` 指向 gamedata。已有特效构建产物时，单独运行 `python -B tools/atlas_sound.py` 和 `python -B tools/build_atlas.py` 即可。262 份脚本的 678 条声音事件引用 188 个 WAV，按需打包到本机 `dist/atlas/sounds`。其中 H_113 所引用的 WE217.wav 原始 PCM 全为零，保留静音。图鉴运行时无需 Steam 安装目录。

仅改界面时运行 `python -B tools/build_atlas.py --ui`。浏览器检查沿用项目 `docs/.local/browser-test` 内的 playwright-core，Chrome 路径可经 CHROME_PATH 指定。图鉴使用项目锁定的 Three.js 和浏览器 WebGL，未作 Astra 战斗运行时验收。

- `tools/atlas_actors.py`、`atlas_worlds.py`、`atlas_fx.py` 分别生成按需加载的本地资源。`tools/build_atlas.py` 生成索引、离线模块和页面。目录含构建缓存，本机约 3.87 GiB。
- `tools/pal4_bsp.py` 以扇区位置和顶点编号共同索引。旧预览跨扇区复用了材质内的编号，产生长三角形。回归测试逐角核对 M01 的 3,041 个三角形。
- `tests/atlas.test.mjs` 检查全部 GLB 动作名和轨道、链接、分区和飞羽箭触发时刻。浏览器已逐项加载 302 套模型、599 条脚本和 254 张地图。增补镜头示意后另测 38 条镜头脚本，并抽查跨页跳转、分区、窄屏和 NPC。
- [云天河](.local/atlas/actors-101.jpg) · [飞羽箭](.local/atlas/skills-5501.jpg) · [冰咒](.local/atlas/skills-5000.jpg) · [M01](.local/atlas/worlds-w000.jpg) · [青鸾峰](.local/atlas/worlds-w099.jpg) · [NPC 定位](.local/atlas/npc.jpg)。这些是本地浏览器抽样截图。尚未逐段肉眼验收全部动画或与原作逐帧比对。
