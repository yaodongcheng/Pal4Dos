# 松溪渡研发经验与复现

> 本页记录早期原型。当前 M19 请使用[新工作区恢复与验证](REBUILD.md)，构建前需要图鉴和剧情输入。

2026-12-30 · P03.2 · [当前进展](PROGRESS.md) · [战场操作及实测](P03-BATTLE.md)

**先把一名角色的一次出手从输入跑到伤害结算。** 云天河飞羽箭同时覆盖了独立特技骨架、手持武器、事件时间、远程飞行、视线、双甲、镜头复位和界面预览。以后改动其中任何一环，先复测这个例子，再看完整对战。

## 一、新工作区如何恢复

### 仅检查战斗逻辑

需要 Node.js 22.14 或以上。在仓库根目录运行以下命令。两个 npm 依赖都由锁文件指向 `vendor/` 的本地包，无需 Astra 工作树、Steam、OpenPAL4 或游戏素材。

```powershell
npm ci --offline --ignore-scripts --no-audit --no-fund
node --test tests/battle.test.mjs
```

### 恢复本机演示

使用 Python 3.12。本地已有符合[输入清单](P01-EXTRACTION.md)的 `input/original/` 时，直接从安装 Python 依赖跳到 `npm run check`。需要从自己的安装恢复时，先按本机位置设置 `PAL4_GAMEDATA`。只读取本机资料，不把游戏安装目录设成输出目录。

```powershell
python -m pip install -r requirements.txt
$env:PAL4_GAMEDATA = 'E:\SteamLibrary\steamapps\common\Chinese Paladin 4\gamedata'
python -B tools/extract_pal4_assets.py
python -B tools/extract_pal4_assets.py --check
npm run check
```

浏览器打开 `dist/Pal4Dos.html` 即可离线调试。多文件模式运行 `npm start` 后打开 [127.0.0.1:19483](http://127.0.0.1:19483/)。`dist/battle/` 中的 GLB 会复用较新的缓存，复现转换差异时优先用全新检出和相同输入。替换输入时保留旧清单供核对。

### 可选的角色预览、UI 样本和完整测试

独立预览要读招式数据库，UI 样本还要读特效结构。两者依赖指定版本的 OpenPAL4 工具。以下克隆命令只用于新工作区，已有独立克隆时用 `git -C OpenPAL4 rev-parse HEAD` 核对版本并保留本地改动。

```powershell
git clone https://github.com/betesla/OpenPAL4.git OpenPAL4
git -C OpenPAL4 checkout --detach d9eb73104880cbe98c31d486777d3ac1dbec2fda
python -B tools/build_preview.py
python -B tools/build_preview.py --check-files
python -B tools/extract_pal4_assets.py --archive ui.cpk --output input/ui-original
python -B tools/extract_pal4_assets.py --check --output input/ui-original
python -B tools/build_ui_effect_sample.py
python -B -m unittest discover -s tests
```

浏览器测试使用本机 Chrome。首次使用单独安装测试依赖，默认 Chrome 路径可用环境变量 `CHROME_PATH` 覆盖。第一条测试加载战场，第二条测试使用上面生成的独立预览。

```powershell
npm install --prefix docs/.local/browser-test --ignore-scripts --no-audit --no-fund playwright-core@1.66.1
npm run test:browser
node tools/check_astra_pose.mjs
```

## 二、哪些经验值得保留

| 遇到的问题 | 本项目的处理 | 下次先验证什么 |
| --- | --- | --- |
| 查看器里能动，进战场可能变形 | 按 glTF 的 skin.joints 排序，逐骨核对父级、逆绑定和坐标空间。Three.js 读取非均匀轨道，按各自时间重采样，Astra 写姿势和挂点 | 保留原始差异。15 套骨架中 13 套初测有像素差异，统一四元数归一化后，对照帧才全部一致。见[骨骼实验](P01-ASTRA-POSE.md) |
| 特技播放后武器或姿势错位 | 用武器握把定义局部变换。云天河射箭换 101T01 专用骨架，完毕切回 101。其他角色按数据库映射动作 | 观察出手前、释放、回待机三帧，同时检查挂点数量及武器显隐 |
| 伤害与画面时机脱节 | 从 AMF/AMD 中读取部分事件，优先使用 ATK，缺失时回退到显隐标记或定时点。Astra 处理飞行，命中只结算一次 | 核对飞羽箭先击穿 31 点物甲，生命 74→67，法甲仍为 12，行动点 4→2。目标预览只包含直接命中 |
| 点击路径和实际耗点不一致 | 悬停、点击和 AI 共用 Battle.plan。用同一高度场处理桥面、坡地和视线，移动费用按路径累计后取整 | 开局射箭后走到近端桥面坐标 (-2, 0)，剩余 1 AP。不可达目标应保持原 AP |
| 帧率、暂停和战斗回合相互干扰 | 水面、粒子按画面时间播放，地表伤害与寿命由动作、进入危险区域、轮次驱动 | 检查停留、倍速、冻结隔电、借机攻击、托管获胜和玩家全跳过败北，分开记录逻辑与显示 |
| 参考视频被按钮遮挡 | 只测量能看见的边界。以 1093×616 为参照，按 1920×1080 复核，再单测 390×844 的可见性 | 记录 DOM 几何与截图。小于 3 个参考像素的阈值针对所选锚点。下沿按 11 项操作另排，窄屏用两行 |
| 摄像机复位后偶发点错角色 | 镜头变化后先更新世界矩阵，测试等待渲染帧再用真实投影定位。手动输入可取消跟随 | 对比开火前后半径、小地图定位、近景、回全景与边缘目标遮挡 |
| 图标和特效文件容易误读 | 原版招式列表按类型共用 3 枚图标。飞羽箭 EFT 有 98 个节点，7 条贴图引用指向 6 个 DDS | [UI 与飞羽箭样本](P01-UI-EFFECTS.md)只证明资源可读。重建效果前还需核对发射器、时间轴、混合模式和绑定位置 |

## 三、交接时检查

- **代码和引擎**　游戏持有规则、角色映射、场景与镜头参数。Astra 0.27.0 通过锁包提供通用计算。更新版本要连同锁文件和实际调用一起验证，旧包不覆盖。
- **存储边界**　`src/`、`tools/`、`tests/`、文档和两个锁包进 Git。游戏原始数据、GLB、截图、离线 HTML、依赖安装目录和独立 OpenPAL4 工作树留在本机。第三方文件见[来源记录](../THIRD_PARTY.md)。
- **验收边界**　完整素材环境下核对 Node 测试、Python 测试及跳过数。无头 Chrome 使用 SwiftShader，只能说明演示在该环境可运行。用户手感、美术、独立显卡性能、完整原作特效和声音仍待验证。P04 暂未启动。
