# EFT 运行时实现计划（第 45 轮）

2026-12-30 · [图结构](EFFECT-GRAPH-INVENTORY.md) · [任务配对](EFFECT-PLANS-SUMMARY.json) · [H_TY01_2 计划](EFFECT-H_TY01_2-PLAN.json) · [参考 EFFECT_TASKS](../OpenPAL4/docs/runtime/EFFECT_TASKS.md)

## 已确定的事实（来自原文档/OpenPAL4 记录）

- EFT 有根 `Effect` 与嵌套 `Effect`；对象模板在 `OxnList`，`ObjectList` 引用被创建的实例，`TaskParamList` 与 `TaskList` 逐项配对，`TaskId` 指向对象下标。
- 每个对象拥有自己的有序任务集。不能把全效果展开成“按绝对时间点设置最终姿态”：`GomTaskContainer` 按等待/开始/更新/结束阶段推进。
- 参考文档 `EFFECT_TASKS.md` 的 H_077 证明：Show/Hide 控制视觉对象与播放；`Scale_Result=0` 时 `Scale_x/y/z` 是每秒变化量；ChangeColor 的 alpha 任务按参数更新；等待模式 1–3 和负预期时间的无限运行需要保留。
- H_TY01_2 的根层 4 个任务调用嵌套 Effect；嵌套层 7 个对象、28 个任务，所以实际执行应先在根层进入 `PlayEffectTask`，再调度 H_TY01_2.1 的对象。

## 下一步实现顺序

1. Python/JS 共用只读计划：从 `Effect` 取 ObjectList/ OxnList 模板 / 任务序列；不要在 UI 里重新猜配对。
2. 先做确定性状态采样（`t=0..duration`）：支持 Showobj、Hideobj 的可见性；Scale 的逐秒增量/绝对结果；ChangeColor 的 RGBA 插值；Rotate 与 Position；对不支持类明确报错，不能 silent skip。
3. H_TY01_2 根层 PlayEffect 进入嵌套；先验证 7 个对象的状态曲线与任务起止时间；再用真实 BillBoard（两张贴图）、Strip（条带）、RtkPrtStdAtomic（粒子）逐步接 Three.js。HEF 的 hook 体系留到之后。
4. 每个任务类型都要有原包样本对照（最小 H_TY01_2；随后 Magic 45 个目标）；只按确定性采样做单元测试，随机参数与回放状态另行核对。
5. 最后才接角色模型挂点、AMF/AMD 命中事件、特效对象/伤害同步。目前全部未实现。

## 明确未做

没有任何 EFT 任务被执行。`dist/effect-plan/H_TY01_2.html` 只是读取计划的任务表；没有粒子、条带、贴图运动、命中事件或声音的运行时播放。

## 第 51 轮：ChangeColor 更新函数核对

`OpenPAL4/game/core/effects/change_color_animation.cpp` 的 `UpdateAnimation` 明确把 RGBA 四个通道各保存为浮点累计量：每帧 `current += slope * effective_elapsed`，`slope=(end-start)/duration`，写回颜色时按 `round(255*value)` 截到 byte。正常完成时 `FinishAnimation` 写终点颜色并清目标；还有 rollback、time bias、随机 duration 分支，不能简化为只有一次线性渐变。H_TY01_2 样本的 `Attr_Task_ChangeColor_Alpha` 与对象初始 alpha 不自动相等，起始颜色需按任务配置的初始化路径确认，不能把字段直接当最终 RGBA。实现颜色采样前下一步应先读取 LoadConfig/InitializeProgress 的初值来源，并只有在不使用 rollback/随机 bias 的确定性子集上先接。
