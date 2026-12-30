# P01 原始角色资源提取

2026-12-30 · [研发进展](PROGRESS.md) · [角色资产核查](P01-ACTOR.md)

## 结论

已从本机原版 `gamedata` 的五个角色相关归档解出全部成员，解码后写入被 Git 忽略的 `input/original/`，并生成 `input/original/manifest.json`（逐文件路径、字节数、SHA-256 和来源偏移）。**这些是原始格式的 DFF、ANM、位图、事件/动作元数据及数据库，不是 Astra 可加载的模型，也不是交付件。** 本轮没有改动游戏安装目录，没有修改 OpenPAL4，也没有把 Steam 目录或 OpenPAL4 变成运行时依赖。

OpenPAL4 的公开 README 负责构建、运行和测试，**没有一键批量提取角色或导出 GLB/FBX 的命令**。可用的是它已经验证过的原包读取与角色解析代码：

- [`PackageReader`](../OpenPAL4/game/core/resources/package.cpp) 读取 RST 索引、包内名称、压缩成员并校验范围；`CopyTo` 是通用原样提取入口。
- [`ArenaSource::ReadOriginalActorResource`](../OpenPAL4/game/core/scene/arena_source.cpp) 从原包读出一份角色的 DFF、DFF 引用的位图和动画目录；阴影走独立的 `ReadOriginalShadowActorResource`。
- [`ReadOriginalActor`](../OpenPAL4/game/core/characters/original_actor.cpp) 解析骨架、蒙皮、几何、材质和纹理引用；[`ReadOriginalAnimation`](../OpenPAL4/game/core/characters/original_animation.cpp) 解析 ANM 轨道。
- [`ACTOR_FORMAT.md`](../OpenPAL4/docs/runtime/ACTOR_FORMAT.md) 说明当前生产路径是原包直读，P4AR 只是历史运行时传输格式。公开仓库里的 `export_ui.cpp` 仅处理 UI。

本轮复刻了第一层的原包读取：[`tools/pal4_cpk.py`](../tools/pal4_cpk.py) 把 OpenPAL4 的索引校验、Block TEA 和 LZO1X 规则改为只读 Python 实现，[`tools/extract_pal4_assets.py`](../tools/extract_pal4_assets.py) 负责落盘和清单。后续新增的预览转换能把四名主角、六名主要首领及其招式专用模型写成浏览器 GLB，见 [HTML 角色预览](P01-PREVIEW.md)；仍未接入 Astra。

## 已提取范围

默认选取五个角色相关归档，整包解出，不做角色白名单筛选。这样既覆盖四名可操作角色，也保留全部 NPC/怪物角色、武器、材质库和技能特效候选。

| 归档 | 文件 | 目录 | 解码后字节数 | 解码后 MiB | 内容 |
| --- | ---: | ---: | ---: | ---: | --- |
| PALActor.cpk | 4,157 | 302 | 802,646,026 | 765.46 | 311 DFF（含 101/103/105/106 等全部角色目录）、1,614 ANM、624 AMF、131 AMD、302 TAB、299 DB、545 DDS、329 PNG |
| palweapon.cpk | 291 | 70 | 12,550,631 | 11.97 | 70 DFF、79 PNG、69 DB、41 EFF、32 SCL |
| MatFX.cpk | 25 | 4 | 982,902 | 0.94 | 反射、双纹理和着色器数据，含 18 PNG、4 DDS |
| database.cpk | 3 | 0 | 691,339 | 0.66 | Pal4db.db、shopdb.db、combatDb.db |
| Effect.cpk | 1,098 | 60 | 47,643,507 | 45.44 | 499 EFT、100 HEF、324 DDS、62 PNG、56 DB、51 DFF 等 |
| **合计** | **5,574** | **436** | **864,514,405** | **824.47** | 5 个归档 |

`PALActor.cpk` 的 302 个目录是整包内容，包含人物、NPC、怪物及变体资源，并不都是可操作角色。用 OpenPAL4 自带的只读数据库解析器核对解出的 `Pal4db.db`：28 张表，`Role` 表 4 行分别为 `1001/101 云天河`、`1002/103 韩菱纱`、`1003/106 柳梦璃`、`1004/105 慕容紫英`；同库还有 396 行 `UpgradeData`、188 行 `Equip`、143 行 `Magic`、218 行 `Stunt`、700 行 `Skill`。原始输出目录按归档名为顶层：`PALActor/`、`palweapon/`、`MatFX/`、`database/`、`Effect/`。

最初这五包没有提取 UI、音频、视频、场景包、脚本包和 `palobject.cpk`。`Effect.cpk` 是整包，其中的环境或机关特效不自动归属某个角色；这是为后续技能表现保留候选输入，不代表已完成技能映射。**稍后已另行把 `ui.cpk` 整包解到 `input/ui-original/`**（514 个文件、33 个目录、95,054,475 字节，独立清单 `input/ui-original/manifest.json`），并做了 101 飞羽箭的原版图标/特效资源对照，见 [P01-UI-EFFECTS.md](P01-UI-EFFECTS.md)；其余包仍未提取。

## 复现与证据

依赖 Python 3.9+（本机 3.12.2），无必需第三方包；有 `python-lzo` 时自动用作 LZO1X 加速器，否则走内置纯 Python 解码。默认游戏目录为 `E:\SteamLibrary\steamapps\common\Chinese Paladin 4\gamedata`，可用环境变量 `PAL4_GAMEDATA` 或 `--gamedata` 覆盖。

```powershell
python tools/extract_pal4_assets.py --list-only
python tools/extract_pal4_assets.py
python tools/extract_pal4_assets.py --check
python -m unittest discover -s tests -p 'test_*.py' -v
```

已核验的事实：

- 5 个源归档的 SHA-256 与既有包清单一致（前 12 位：`PALActor f6e21ad2feac`、`palweapon 75a7bc62e9b7`、`MatFX c877b02309d1`、`database b093dc0cf3d8`、`Effect ea9edf4bcfc4`）。完整值在本地 `manifest.json` 的 `archives` 中。
- 全量 6,010 个有效索引项（5,574 个文件 + 436 个目录）与编译 OpenPAL4 `package.cpp`、`package_tea.cpp`、`package_archive_index.cpp`、`package_archive.cpp` 和 miniLZO 得到的读取探针 `ListEntries` 对比一致。归档成员名称按 GBK 解码后写入路径；不影响原 CPK。
- 36 个跨五个归档的样本（共 59,103,332 字节）用 OpenPAL4 `PackageReader::CopyTo` 重新读出，与本项目写入文件的 SHA-256 全部一致；覆盖 DFF、PNG、DDS、ANM、AMF、AMD、TAB、EFT、HEF、EFF、数据库等，含 LZO 与两个原样成员（`102T06/102T06.dff`、`237/237.dff`）。
- 全量 `--check` 通过：5,574 个文件、864,514,405 字节、5 个源归档，无缺失、大小不符或哈希不符。7 项自动测试通过（读取器、LZO1X 向量、归档计数、101 模型读回、原样/LZO 两种编码和清单复核）。
- 对全部 432 个 DFF 和 1,617 个 ANM 做了外层 RenderWare 块边界检查（块类型分别为 `0x10`、`0x1b`，长度字段加 12 字节头等于文件大小）；488 个 PNG 和 873 个 DDS 的魔数检查通过。这不等同于完整 DFF/ANM 语义解析、面数统计或渲染验收。

## 边界与下一步

原始输出仍是原版渲染管线的输入：角色 DFF 的材质贴图引用、蒙皮、HAnim 骨架、独立阴影 DFF，以及按 `.tab`/`.amf`/`.amd` 组织的 ANM 都尚未按 Astra 的运行时要求接入。随后已为四名主角、六名主要首领及 101 的五个特技专用模型生成 HTML 预览 GLB，整理出面数、骨骼、动作和招式清单，并验证主 DFF/ANM/主贴图的浏览器呈现（见 [HTML 角色预览](P01-PREVIEW.md)）。尚未完成：Astra 可用的最终格式、独立阴影与武器挂点、AMF/AMD 事件、变形/UV 动画、Astra 实机加载与材质/动作/画面验收。P01 的清单仍未勾选，HTML 预览不能代替验收。

预览转换已用 [`pal4_rw.py`](../tools/pal4_rw.py) 和 [`pal4_glb.py`](../tools/pal4_glb.py) 验证了四名主角、六名主要首领及 101 特技专用模型的 DFF、主贴图、全部适用的 ANM 和 Stunt 映射：保留骨架、蒙皮、逆绑定矩阵、材质槽、UV 和命名动作，功能范围与限制见 [HTML 角色预览](P01-PREVIEW.md)。下一步是把这套输出（以及尚未加载的独立阴影、`palweapon/` 武器、`MatFX/` 材质和 AMF/AMD 事件）按 Astra 的实际格式与运行要求接入，并在 Astra 中检查绑定姿势、动作循环、武器握点、脚底接触、贴图方向和阴影；HTML 预览通过不替代这些检查。

本目录的原始包只在开发机上保存：`input/` 已被[根 `.gitignore`](../.gitignore) 忽略，不能进入发布包；提取工具与测试不含原版资产。OpenPAL4、Steam 安装目录和 Astra 工作树只在构建/核对时使用，不是玩家运行依赖。
