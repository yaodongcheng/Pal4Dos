# P01 · 原版招式 UI 与飞羽箭特效资源

2026-12-30 · [研发进展](PROGRESS.md) · [原始资源提取](P01-EXTRACTION.md) · [打开资源对照样本](../dist/ui-effect-sample/index.html) · [样本数据](../dist/ui-effect-sample/data.json)

## 这次补了什么

上一轮只解了五个角色相关归档。本轮另把本机原版 `ui.cpk` **整包**解到 Git 忽略的 `input/ui-original/`，并做了一个**素材级**的 `101 飞羽箭` 对照样本：原版战斗操作栏的拼合图、原版招式图标、原始 Stunt 行，以及 `H_TY01_2.eft` 的贴图与依赖。

这不是原版 UI 实机截图，也没有实现 EFT 粒子/时间轴回放。它用来确认“原文件里到底有什么、原名是什么、飞羽箭用哪一枚图标、特效依赖是否齐全”。原版 UI / 特效仍未接入当前战斗原型。

## ui.cpk 解包

在项目根目录执行：

```powershell
python tools/extract_pal4_assets.py --archive ui.cpk --output input/ui-original
python tools/extract_pal4_assets.py --check --output input/ui-original
python tools/build_ui_effect_sample.py
```

- 输出目录：`input/ui-original/ui/`；独立清单：`input/ui-original/manifest.json`。原五个包的 `input/original/manifest.json` 没有改动。
- **547 条索引记录 = 514 个文件 + 33 个目录**；解码后 **95,054,475 字节（90.65 MiB）**；`ui.cpk` 源文件 92,405,369 字节。
- `ui.cpk` SHA-256：`a81ae971616af98dd8550100bc9607fd2f4238a097f2ea1db55f24754bee7522`，与既有包哈希一致。
- 成员类型：268 PNG、63 XML、53 `.skin`、43 `.seqimage`、33 `.imageset`、19 DDS、10 `.font`、5 `.xsd`，以及 DFF、字体、LookNFeel、Scheme 等。
- OpenPAL4 的 `PackageReader::ListEntries` 探针与本地 `CpkArchive` 的 **547/547 条**记录（类型、hash、parent_hash）相等；用 `PackageReader::CopyTo` 复读 6 个成员，SHA-256 与本项目解出的文件一致：`CombatOver.PNG`、`layouts/CombatActionConsoleWindow.xml`、`imagesets/gy0.png`、`imagesets/jingquedianji0.png`、`sequence_images/tejianniu.seqimage`、`imagesets/Imageset.xsd`。
- `python tools/extract_pal4_assets.py --check --output input/ui-original` 通过：514 个文件、95,054,475 字节、1 个源归档，无缺失/大小/哈希不符。
- 仍未提取：`2d.cpk`、音频（`WE100.wav` 单独从安装目录核对并复制到样本，未整包解出 PALSound）、视频、场景和脚本包。

## 原版 “技能栏” 是哪张图

**布局**：`ui/layouts/CombatActionConsoleWindow.xml`。`StaticControlPanel` 的原版区域为左 554、上 152、右 734、下 325，即 180×173。背景引用 `set:kuang20 image:jinengkuang`；六个按钮都在 `jingquedianji0` 图集，各有 normal / highlight / pushed / disabled 状态：

| 按钮节点 | 含义 | 常态图集切片 |
| --- | --- | --- |
| BtnArticle | 道具 | set:jingquedianji0 image:wupinanniu1 |
| BtnAttack | 攻击 | set:jingquedianji0 image:zhangdou1 |
| BtnFlee | 逃跑 | set:jingquedianji0 image:taopao1 |
| BtnDefend | 防御 | set:jingquedianji0 image:fanyu1 |
| BtnMagic | 仙术 | set:jingquedianji0 image:shuanniu1 |
| BtnStunt | 特技 | set:jingquedianji0 image:jineng1 |

`BtnStunt` 的四个状态依次是 `jineng1`（常态，58×59）、`jineng2`（高亮/选中）、`jineng3`（按下）、`jineng4`（禁用），切片坐标都在 `ui/imagesets/jingquedianji_0.imageset`，源图 `jingquedianji0.png`。样本里的 `assets/action_console_normal.png` 是按原 XML 的坐标、原图集切片和 alpha 合成的 180×173 拼合图；`action_console_stunt_highlight.png` 只把 `BtnStunt` 换成高亮图。

点击特技按钮后使用的布局是 `ui/layouts/CombatStuntSelectWindow.xml`：外部窗口框引用 `duihuakuang0/zhangdoukuan`（313×243），左上徽章 `zuoxia0/tejia`（58×59），列表悬停行 `gy0/xuanzhekuang`（270×36），列表本身由 OpenPAL4 `combat_stunt_select_window.cpp` 的 `UpdateStuntList` 动态填充，XML 里没有逐招式的大图。

## “招式图标”的实情

原版战斗特技列表**没有每个招式一张独立插画**。OpenPAL4 反编译对应的 `CombatStuntSelectWindow::UpdateStuntList`（`game/core/combat/combat_stunt_select_window.cpp`）按 `Stunt.AI_CMD_TYPE` 选择 `gy0` 图集里三枚 **11×11** 小图标：

| 图标名 | 原版条件 | gy0 切片（x,y,w,h） | 四主角 Stunt 条数 |
| --- | --- | --- | ---: |
| skillattack | type 0 | 1005, 88, 11, 11 | 14 |
| skillcure | type 2 | 850, 91, 11, 11 | 1 |
| skillbuff | 其它可显示类型 | 1005, 99, 11, 11 | 9 |

另外，原版会**跳过 `AI_CMD_TYPE` 3 和 6** 的 Stunt。四名主角 25 条 Stunt 中：1 条被跳过（5500 猎兽，type 3，也无 ANM），其余 24 条进入原版列表。原版 Magic 选择窗口对仙术也使用同一套三类 `gy0` 图标，但它不是招式专属图标，本轮只解出了原文件，未接运行。

因此，“飞羽箭有独立原版图标”这句不准确：它在原版 Stunt 列表里显示的是 `skillattack` 的 11×11 小图标，旁边的名字文本由数据库读取填充；它的专属资源是 `101T01` 的 DFF/骨架、ANM T01 和 TARGET_EF `H_TY01_2`。样本将 3 枚图标都放大了展示，飞羽箭对应 `skillattack`。

## 飞羽箭原始 Stunt 行与特效

`Pal4db.db` 的 `Stunt` 表，ID **5501**：

| 字段 | 值 |
| --- | --- |
| NAME | 飞羽箭 |
| DESCRIPTION | 疾箭去势如虹，有破云之势。消耗10点气。 |
| AI_CMD_TYPE | 0 → skillattack |
| CONSUMED_RAGE | 10 |
| ANIMATION | T01 → 专用模型 101T01 |
| TARGET_EF | H_TY01_2 |
| TARGET_BIND | hook_ef_pos |
| EFFECT | 空 |

四名主角的 25 条 Stunt 中，**18 条**有非空 `TARGET_EF`，这 **18/18** 个名字都能在 `input/original/Effect/script/` 中找到同名 `.eft`。其余 6 条没有 TARGET_EF，1 条猎兽被原版列表跳过。完整映射（含图标、ANM、TARGET_EF）在样本的展开表和 `dist/ui-effect-sample/data.json`。

### H_TY01_2.eft（22,135 字节，SHA-256 `06d8636f7707a2d8bd8e7a7fdea5368034f39355a373ed5e0c88c9ecdbe409fd`）

用 OpenPAL4 现有 `tools/portable/effect_inventory.py` 的只读解析器：98 个节点、9 个 Object、2 个 `Effect` 节点、32 个任务参数。包含 7 个 `ShowobjTask`、7 个 `HideobjTask`、6 个 `ScaleTask`、5 个 `ChangeColorTask`，以及 `PlayEffectTask` / `StopEffectTask` / `PlaySound3DTask` / `MessageTask` / `RotateTask` / `DecressTask` / `RumpShahdowTask` 各 1。`MessageTask` 的 `Attr_Task_Message_What = ATK`。

它的引用已核对：

- **同文件嵌套**：`EffectObject` 下有第二个 `Effect` 节点标签 `H_TY01_2.1`。它是本文件内嵌套的子效果，不是缺失的独立 `.eft`；`effect_inventory.py` 把它列成同名依赖只是因为按标签扫了 `Attr_EffectObject_Label`。
- **贴图**：7 次 `Attr_*_Texture` 引用 → 6 个唯一文件；全部存在且 Pillow 可解码为 PNG。原 EFT 写 `.png`，包里实际文件是 `.dds`（按同名解析，未改原文件）：
  - `HY/FlareBrightOrange2.1.dds` 32×32
  - `HY/64.1.dds` 32×32
  - `HY/FlareBrightOrange.1.dds` 32×32
  - `HY/40.1.dds` 64×64（被 StripObject 引用两次）
  - `HY/60.dds` 64×64
  - `HY/b39a.dds` 32×32
- **声音**：`Sound3DObject.Attr_Sound3D_SoundFile = WE100.wav`。在安装目录 `gamedata/PALSound/WE100.wav` 存在，19,424 字节、RIFF WAVE 头有效、SHA-256 `ccbbc5aad87d40a8bf039390b6a677569ded11322e765d6b1668291e1c998d59`。音频包没有整包解出；样本只把这一条依赖复制到 `dist/ui-effect-sample/assets/WE100.wav`，可在对照页试听。

这些只证明读取/依赖成立；**没有**在浏览器里重现 H_TY01_2 的粒子、运动、混合、时间轴或命中时刻，也没有把原版 UI 改为运行时渲染。

## 对照样本

打开 [dist/ui-effect-sample/index.html](../dist/ui-effect-sample/index.html)。**这一页是单文件自包含**：CSS、16 张图片和 WAV 试听都以 data URI 内联，展开表默认打开，只请求 HTML 本身；不依赖预览器是否允许同目录图片子资源（此前外链图片在本地 HTML 预览器里会显示成破图）。重建命令：

```powershell
python tools/build_ui_effect_sample.py
python -m unittest tests.test_ui_effect_sample -v
```

样本包含：`action_console_normal.png` / 高亮版 / 按钮四状态切片；3 枚 11×11 图标放大图；从 DDS 解码的 6 个唯一 H_TY01_2 贴图（7 个切片引用）；WE100.wav 试听；完整 25 条 Stunt 图标表。`data.json` 记录每个切片坐标、按钮引用、依赖哈希、18 条 TARGET_EF 存在性和文件位置，供后续接入直接读。

页面已在无头 Chrome 检查：1440×1100、1024×900、390×844 无横向溢出，16 张内联图片全部加载、音频时长可读（0.44 s），`<details>` 可关闭再打开并显示 25 行，无控制台错误且只请求 HTML 本身。新增 3 项自动测试覆盖 ui.cpk 清单与大小、图标/飞羽箭映射、H_TY01_2 依赖和输出文件；当前全量 `python -m unittest discover -s tests -p 'test_*.py'` 为 **23 项通过**。

边界：本次只是提取与素材级对照；**未改**原版游戏、OpenPAL4 和 Astra，也未改当前 P03 战斗界面的自绘图标/演示特效。下一步若继续，才是把其中哪一项接入运行时。
