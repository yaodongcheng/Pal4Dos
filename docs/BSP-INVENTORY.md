# BSP 世界头与分区全量校验

2026-12-30 · [场景资源总清单](SCENE-INVENTORY.md) · [BSP JSON](BSP-INVENTORY.json) · [解析器](../tools/pal4_bsp.py)

第二、三轮在完整解包的基础上开始读二进制：`tools/pal4_bsp.py` 移植了 OpenPAL4 `bsp_scene.cpp` 的 RenderWare chunk 框、世界头、材质数量、平面/分区叶节点计数校验，以及 `SectorLayout` 的 sector 顶点/三角面载荷边界校验。**会读取并验证顶点浮点、法线/颜色/UV 层布局、三角面索引和材质窗口引用，但不保留这些数组、未解析材质名及碰撞树，也没有渲染任何 BSP。**

## 全量结果

254 个 BSP（室外 `PALWorld` 214、`CombatWorld` 40）全部通过：叶子节点的三角面、顶点与平面/分区数量逐项等于世界头声明；共 288,475,225 字节。

| 合计/边界 | 值 |
| --- | ---: |
| 三角面 | 3,232,906 |
| 顶点（BSP sector 记录） | 5,139,949 |
| 平面节点 | 9,090 |
| 分区节点（sector） | 9,344 |
| 材质窗口 | 33,843 |
| 最大树深 | 20 |
| 最少三角面 | 48（combatworld/m07d/M07D/M07D_floor.bsp） |
| 最多三角面 | 128,233（world/m19/1/1.bsp） |

UV 层布局：250 个有 2 层，4 个有 1 层。世界 flags 以 1,073,873,113 为主（242 个），另有四个值；JSON 记录每个 BSP 的 flags。所有 254 个 BSP 的计数对照来自 `tools/pal4_bsp.py` 的实际遍历，而不是只读头字段。全部 9,344 个 sector 的载荷长度为 210,020,208 字节；按 flags 推出的 normals/colors/UV 布局与每个 sector 的实际长度全部一致（`fallback_layouts=0`），所有三角面索引、材质窗口引用和顶点浮点值都通过边界检查。

已复核 OpenPAL4 文档的已知标尺 **Q01/Q01**：83 平面、84 分区、19,764 三角面、29,365 顶点，单文件 1,670,964 字节；解析结果一致。反例：截断的 BSP 被 `BspError` 拒绝。

## 工具与测试

- 运行 `python tools/pal4_bsp.py` 生成 [BSP-INVENTORY.json](BSP-INVENTORY.json)，其中逐文件记录路径、字节数、三角面、顶点、平面、分区、材质窗口数、flags、最大树深和边界。
- [tests/test_pal4_bsp.py](../tests/test_pal4_bsp.py) 3 项：Q01 已知值、全量汇总/内部一致、截断拒绝；全量 Python 测试当前 29 项通过。

## 边界与下一步

第六轮又补上材质扩散贴图名读取：遍历每个 BSP 的 RpMaterial 表，从 texture chunk 的字符串读贴图名（当前只读 diffuse name，不读 mask/lightmap/UV 动画）。254 个 BSP 共得到 **2,980 个唯一贴图名**，每个 BSP 至少读出 1 个；Q01/Q01 的 139 个材质窗口读出 33 个唯一扩散贴图名（含 `s01b`、`dimian_all`、`qiang` 等）。JSON 每个 BSP 增加 `material_texture_names` 与全局 `unique_material_texture_names`。

第八轮已为 Q01/Q01 接入真实 diffuse DDS：33 个非空贴图名全部在本场景目录找到 DDS，139 个材质组中 138 组有贴图（一组贴图名为空），Pillow 解码到 `dist/bsp-preview/textures/`；无头 Chrome 已加载出绿色地形/岩壁纹理并截图 `docs/.local/bsp-preview-q01-textured.png`。首次空白来自单次 render 早于异步贴图加载，`setAnimationLoop` 后正常。

边界：当前只接 Q01 的 diffuse，未处理 mask、lightmap、UV 动画、原版光照或 collision plugin；其余 253 个 BSP 的网格与贴图尚未接到浏览器。下一阶段需要把这些逐场景接起来，再解析 `GameObjs.gob`、EVF、CAM、NPC 与路径。
