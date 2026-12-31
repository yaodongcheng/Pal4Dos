# 场景与地编资源全量清点

2026-12-30 · [研发进展](PROGRESS.md) · [数据清单](SCENE-INVENTORY.json)

这是全量场景还原长线目标的第一轮：**先把原包完整解出并建立清单**。尚未解析 BSP/GOB/EVF/CAM/NPC 内容，也未把任何新场景接入运行。

## 已解出的场景相关归档

| 组 | 归档 | 文件 | 目录 | 原归档字节 | 解码后字节 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 场景核心 | 3 | 3,408 | 679 | 112,870,048 | 140,988,415 |
| 室外世界 | 34 | 12,005 | 213 | 901,510,921 | 1,835,780,252 |
| 战斗世界 | 39 | 1,192 | 39 | 125,775,665 | 190,216,528 |
| **合计** | **76** | **16,605** | **931** | **1,140,156,634** | **2,166,985,195** |

- `core`：`scenedata.cpk`（1,958 文件，362 目录）、`palobject.cpk`（1,376 文件，317 目录）、`script.cpk`（74 `.csb` + 74 `.info`）。
- `world`：`PALWorld/*.cpk` 34 个（m01–m20、q01–q14 的室外世界）。
- `combatworld`：`PALWorld/CombatWorld/*.cpk` 39 个。
- 全部输出在 `input/scene-original/{core,world,combatworld}/`，各组独立 `manifest.json`；原版安装目录只读。
- 完整性：三组 `--check` 全部通过；`core` 3,408 文件、140,988,415 字节，`world` 12,005 文件、1,835,780,252 字节，`combatworld` 1,192 文件、190,216,528 字节。

## scenedata：328 个场景目录

`scenedata/` 下 34 个组共有 **328 个场景目录**、1958 个文件。每场景文件数 1–25。

| 内容 | 含该内容的场景数 | 原文件总数/备注 |
| --- | ---: | --- |
| 地面碰撞 `*_floor.dff` | 226 | 与 `*_wall.dff` 是 OpenPAL4 场景碰撞入口 |
| 墙面碰撞 `*_wall.dff` | 225 | 同上 |
| 事件体 `.evf` | 286 | 287 个文件 |
| 关卡物件 `GameObjs.gob` | 271 | 271 个文件 |
| NPC `npcInfo.npc` | 195 | 195 个文件 |
| 路径 `pathway.pwy` | 123 | 123 个文件 |
| 怪物 `mstInfo.mst` | 104 | 104 个文件 |
| 镜头 `.cam` | 99 | 286 个文件，单场景最多 16 |
| 小地图 | 84 | 含 `.def/.df/png` 的合计线索 |

扩展名总计：`dff 453`, `evf 287`, `cam 286`, `gob 271`, `npc 195`, `pwy 123`, `mst 104`, `png 92`, `df 84`, `def 56`。

按组场景数：`M01 3`, M02 2`, M03 3`, M04 1`, M05 1`, M06 16`, M07 16`, M08 5`, M09 3`, M10 2`, M11 1`, M12 1`, M13 1`, M14 3`, M15 2`, M16 1`, M17 5`, M18 1`, M19 2`, M20 2`, q01 7`, Q02 13`, Q03 33`, Q04 44`, Q05 15`, Q06 39`, Q07 8`, Q08 1`, Q09 31`, Q10 17`, Q11 10`, Q12 1`, Q13 17`, Q14 21`。

## PALWorld：213 个室外场景目录、214 个 BSP

34 个室外 CPK 解出 12,005 个文件；其中 10,590 DDS、472 DFF、214 BSP、211 DB、210 CFG、70 UVA、56 ANM、56 TAB、50 FLR。213 个场景目录的名称（忽略大小写）**全部**能在 scenedata 找到同名场景目录。

- 34 个室外包合计 213 个场景目录；`q03/XN03Y` 是唯一有两个 BSP 的目录（`XN03Y.bsp`、`XN03Y_1.bsp`）。
- 39 个战斗世界包（`PALWorld/CombatWorld`）解出 1,192 个文件、39 个目录、40 个 BSP（`m07d/M07D` 另有 `M07D_floor.bsp`）、1,023 DDS、43 DFF。
- scenedata 有 328 个目录，因此有 115 个 scenedata 目录没有同名室外目录（例如 `M06/1A`、`Q04/CN05a`）。这些目录里有 102 个无 `*_floor.dff`。**暂不判定为缺失或可复用**，需要后续用 Scene 表、脚本和 OpenPAL4 的加载逻辑核对它们的父子/入口关系。

## 数据库与目录的可疑差集（待核实，不是删除依据）

- `Scene` 表 291 行（TYPE 0=31, 1=194, 2=66）；与 scenedata 的 328 个目录按 `SCENE/SECTION` 小写匹配：284 行有目录，另有 7 行无同名目录。
- `scenedata` 有 44 个目录没有对应 `Scene` 行。可能是剧情/变体/辅助场景；本轮只登记，不删除也不猜测。
- `CombatScene` 表 58 行，指向 37 个不同 `COMBAT_SCENE`；战斗世界目录 39 个全部有对应行，另有 `m03b`, `m19c` 两个目录未被 CombatScene 行引用。

`docs/SCENE-INVENTORY.json` 含 76 个归档逐项 hash/大小、328 个场景目录的扩展名与功能标记，以及上述差集列表；可由以下命令重现：

```powershell
python tools/extract_pal4_assets.py --archive scenedata.cpk --archive palobject.cpk --archive script.cpk --output input/scene-original/core
# 各组 PALWorld 归档见 manifests；用 --check --gamedata <对应 PALWorld 目录> 校验
python tools/inventory_scene_assets.py
```

## 下一步（尚未开始）

第二轮已补上 BSP 世界头/分区计数校验（见 [BSP-INVENTORY.md](BSP-INVENTORY.md)）；材质/顶点/UV/碰撞树仍未解析。接下来做 BSP 几何与材质引用、GameObjs 摆放、EVF、CAM、NPC/怪物和路径，再接入浏览器场景查看器。法术特效全量入口枚举与 EFT/HEF 解析并列为下一类工作。

**边界**：本轮只完成全量解包、清单与数据库差集登记；BSP/GOB/EVF/CAM/路径等没有新解析器，也没有新增可运行场景或原版法术特效。
