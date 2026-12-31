# 仙术 / 特技特效入口全量清点

2026-12-30 · [研发进展](PROGRESS.md) · [数据 JSON](SPELL-INVENTORY.json) · [飞羽箭原始特效样本](P01-UI-EFFECTS.md)

本轮暂停 BSP 几何的继续实现，先把法术侧的“要对上哪些原版特效”做成全量入口表。只查数据库和 Effect 脚本文件名，**未解析具体 EFT 任务、未播放、未接运行时**。

## 数据库规模

| 表 | 行数 | 关键结果 |
| --- | ---: | --- |
| Magic | 143 | `TARGET_EF` 非空 126 条、45 个唯一名，126/126 在 `Effect/script` 中有同名 EFT/HEF；无缺失。`EFFECT` 全为空。|
| Stunt | 218 | `TARGET_EF` 非空 121 条、58 个唯一名，120/121 直接命中；**1 个未命中 `H_483_X01`**，对应 ID 15079「开山斧」，同目录只有近似名 `H_483_X01.1.eft`（未确认是否同效），需后续按原加载规则核实。|
| Skill | 700 | `EF` 4 条中 3 条同名命中（缺 `H_TY05_3`，需核实）、`EF1` 22 条全部命中；`BIND` / `BIND1` 是挂点名。它们与法术状态/触发的关系未解析。|

`Magic.ANIMATION` 有 135 条非空、31 个唯一名，**未把它当特效文件字段检查**：其中一部分与 TARGET_EF 同名，另有 X01–X04 等角色动作名（是否来自 PALActor 的 ANM 需再核对）。`Magic.EFFECT` 全空，当前字段证据指向 `TARGET_EF`，不要凭空把 `ANIMATION` 全当特效。

`Stunt.AI_CMD_TYPE` 分布：{'3': 24, '0': 84, '1': 84, '2': 16, '4': 4, '5': 6}；四名主角的 25 条中有 24 条进入原版 Stunt 列表（猎兽 type 3 被跳过），此前已在 [P01-UI-EFFECTS.md](P01-UI-EFFECTS.md) 记录。

## 下一阶段

1. 按原始 `TARGET_EF` 引用解析 EFT/HEF 的依赖（纹理、子效果、声音）并提取发射器/任务时间轴。
2. 先做 FlyArrow `H_TY01_2.eft` 之外的通用 EFT 解析器：不能只硬编码一个样本；需覆盖 Magic 的 45 个唯一目标和 Stunt 的 58 个唯一目标（含上述 1 个待核实名）。
3. 另核实 `Magic.ANIMATION` 的 X01–X04 与角色动作/模型的关系，不把“未命中 Effect/script”误报为缺失特效。

## 证据边界

`SPELL-INVENTORY.json` 列出 Magic 的 143 条入口（ID、NAME、ATTACHED_SKILL、ANIMATION、EFFECT、TARGET_EF、TARGET_BIND）及 Stunt/Skill 汇总。它只证明入口名和文件名层面的对应；**没有新实现任何法术播放，也没有把占位/自绘当原版**。
