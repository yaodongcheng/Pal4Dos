# P01 角色资产核查

2026-12-30 更新 · [研发进展](PROGRESS.md)

**待解决的问题**　确认一个完整角色样本能否在 Astra 中保留模型、材质、骨架、动作与武器关系。当前已完成安装文件核对、参考源码阅读、基础测试和原包原始资源提取（见[原始资源提取](P01-EXTRACTION.md)）；另有独立 [HTML 三维预览](P01-PREVIEW.md)，可以查看四名主角、六名主要首领及其贴图、动作、招式和基础统计数据。HTML 预览不是 Astra 接入；目前没有在 Astra 中运行的角色、武器挂点验证或战斗实拍。

## 1. 本机资料

- 工作目录为 `D:\AstraProjects\Pal4Dos`。参考仓库为 [betesla/OpenPAL4](https://github.com/betesla/OpenPAL4)，本机 `main` 提交 `d9eb73104880cbe98c31d486777d3ac1dbec2fda`。本机路径链接依赖这份独立克隆。
- 用户指定的游戏目录为 `E:\SteamLibrary\steamapps\common\Chinese Paladin 4`。以下文件均在 `gamedata` 下。首次清点未发现散装 DFF、ANM、FBX、GLB 或 glTF。未改动游戏安装目录，未将原版包复制到工程。
- 逐文件计算 SHA-256，与 [OpenPAL4 原版清单](../OpenPAL4/tools/portable/pal4_original_cpks.py)核对。首次记录的五包核查已补入 UI 包。以下为便于识别的前 12 位，实际比较使用完整哈希。

| 文件 | 字节数 | SHA-256 前缀 | 核对 |
| --- | ---: | --- | --- |
| PALActor.cpk | 534641644 | f6e21ad2feac | 一致 |
| palweapon.cpk | 12605154 | 75a7bc62e9b7 | 一致 |
| Effect.cpk | 16736993 | ea9edf4bcfc4 | 一致 |
| MatFX.cpk | 1969839 | c877b02309d1 | 一致 |
| database.cpk | 1277861 | b093dc0cf3d8 | 一致 |
| ui.cpk | 92405369 | a81ae971616a | 一致 |

本轮又按 OpenPAL4 `PackageReader` 的索引、TEA 和 LZO1X 规则，从 `PALActor.cpk`、`palweapon.cpk`、`MatFX.cpk`、`database.cpk`、`Effect.cpk` 解出 5,574 个文件到被 Git 忽略的 `input/original/`，并生成了带逐文件 SHA-256 的 `manifest.json`。归档成员索引与 OpenPAL4 `PackageReader::ListEntries` 全量一致，内容另用其 `CopyTo` 抽样对照。范围为角色相关原包，不包含 UI、音频、视频、场景包和脚本包。详见[原始资源提取](P01-EXTRACTION.md)。

## 2. 参考源码能证明什么

| 入口 | 已看到的实现 | 仍待验证 |
| --- | --- | --- |
| [角色资源加载](../OpenPAL4/game/core/scene/arena_source.cpp) | `ReadOriginalActorResource` 和动画资源组织 | 本机目标角色的实际组成和缺件 |
| [人物模型](../OpenPAL4/game/core/characters/original_actor.cpp) | DFF、HAnim 层级、蒙皮骨索引、权重与逆绑定矩阵 | 实际顶点数、骨数、骨序与坐标转换 |
| [战斗动画查询](../OpenPAL4/game/core/characters/actor_manager_combat_animation_lookup.cpp) | 按动作名查找 ANM | 每段动作的时长、位移、循环与命中帧 |
| [角色动作与贴图](../OpenPAL4/game/core/characters/player_action.cpp) | 角色模型字段和表情贴图切换 | 材质槽、透明排序、表情还原 |
| [武器运行接口](../OpenPAL4/game/core/characters/native_player_weapon_runtime.h) | 武器相关效果的创建与清理接口 | 握点、方向与动作切换时的对齐 |
| [仙术数据结构](../OpenPAL4/game/core/session/game_data_magic_registry.cpp) | 五行、目标、关联技能、动作、施法特效、目标特效和绑定字段 | 对应数据值和战术规则映射 |
| [UI 导出工具](../OpenPAL4/tools/ui/rmlui/export_ui.cpp) | 有归档枚举、成员复制逻辑，默认目录面向 UI | 没有验证它可以交付带蒙皮和动作的角色。公开仓库中未找到现成完整角色 GLB/FBX 导出流程 |

此前仅凭没有散装角色文件就转向木偶过早。OpenPAL4 具有原版资源读取能力。角色包的索引受保护，目前尚无已验证的可直接用于 Astra 的角色输入。源码许可与素材使用范围分别核对，见 [OpenPAL4 许可说明](../OpenPAL4/docs/LICENSING.md)。

OpenPAL4 的公开 README 给出构建和测试入口，没有一键批量提取或角色 GLB/FBX 导出命令。`PackageReader::CopyTo` 是通用原样提取接口；角色专用解析在 `ArenaSource::ReadOriginalActorResource` 中读取 DFF、DFF 引用的位图和 ANM 目录，再由 `ReadOriginalActor`、`ReadOriginalAnimation` 转成内存中的角色和动作；`export_ui.cpp` 只处理界面。`docs/runtime/ACTOR_FORMAT.md` 也说明生产路径是原包直读，P4AR 是历史运行时传输格式，不是 Astra 可加载格式。本项目现在的 [CPK 读取工具](../tools/pal4_cpk.py)复刻了原包读取这一部分，并以编译 OpenPAL4 `package.cpp` 等源文件得到的探针作了交叉核对。

## 3. Astra 接入基线

本机 Astra 工作树版本 0.27.0，核查时 HEAD 为 `efe6f00`。Pal4Dos 的 `vendor/` 有一份 Astra 0.27.0 包和两份本机裁剪的 Three.js 0.188.0 候选包。前一份缺少 GLTFLoader 引用的 SkeletonUtils，后一份包含该文件。两份均未完成项目集成测试，尚未确定渲染依赖。

- [动画调用样本](../../Taikou3d/src/web/shared/character-render.mjs)使用固定骨架布局。复查父骨顺序、逆绑定与武器挂点，不能沿用样本的骨数和索引。
- [地形实现](../../../Astra/src/terrain.js)采用 Z 向上。接入前明确模型的朝向、比例和轴变换，渲染、移动和脚底高度使用一致坐标。
- [元素实验场](../../../Astra/examples/elements/index.html)与[自然环境示例](../../../Astra/examples/environment/index.html)可作为已有能力的对照。它们没有验证本项目的战斗和美术效果。

## 4. 已运行的独立测试

在 PowerShell 从项目根目录执行。2026-12-30 复测结果如下。

```powershell
Push-Location .\OpenPAL4
python -B -m unittest discover -s game/tests/routes -p 'test_*.py'
python -B tools/portable/test_audit_release.py
Pop-Location

Push-Location D:\Astra
node --test tests/standard.test.js tests/environment.test.js tests/elements.test.js tests/element-lab.test.js tests/animation.test.js tests/mesh-query.test.js tests/terrain.test.js
Pop-Location
```

OpenPAL4 路线助手 9/9、发行审计 6/6。路线助手包含对失败和重试的模拟，未运行真实剧情。Astra 44/44，零跳过，覆盖姿势与挂点、寻路、视线、地形、环境和元素等。以上均未使用 Pal4Dos 角色或战斗入口。

## 5. 首个样本的验收清单

以下条目仍以在 Astra 中可实际加载的样本为验收对象；原包解出和字节核对不计为画面或动作验收的通过。

- [ ] 记录可读取素材的来源、版本、格式、依赖和使用范围。区分模型、贴图、动画、武器和技能表现。样本建议为云天河。
- [ ] 记录面数、材质、骨骼层级、逆绑定、权重异常及动作清单。保留原始输入和材质调整前后的对照。
- [ ] 实机观察正面、双侧、背面、战术俯视和近景。检查脸、头发、衣物边缘、金属反射和接地阴影。
- [ ] 实播待机、行走、奔跑、攻击、施法、受击和死亡，记录缺失动作、根位移、脚滑、弓剑握点和切换异常。
- [ ] 记录真实加载入口、锁包版本、截图、帧时与未通过项。技术可运行和用户认可的美术效果分别签收。
