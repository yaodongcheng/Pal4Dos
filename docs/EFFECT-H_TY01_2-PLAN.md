# H_TY01_2 EFT 时间轴/任务结构计划

2026-12-30 · [EFT 图清单](EFFECT-GRAPH-INVENTORY.md) · [JSON](EFFECT-H_TY01_2-PLAN.json)

只从原 EFT 读取对象/任务参数，尚未实现任务执行或渲染。

## H_TY01_2 · 2 objects / 4 tasks

| object index | 对象标签 | 类型 |
| ---: | --- | --- |
| 0 | rq | EffectObject |
| 1 | 001 | Sound3DObject |

任务类型：PlayEffectTask×1, StopEffectTask×1, MessageTask×1, PlaySound3DTask×1
## H_TY01_2.1 · 7 objects / 28 tasks

| object index | 对象标签 | 类型 |
| ---: | --- | --- |
| 0 | tdt | StripObject |
| 1 | tdt.1 | StripObject |
| 2 | tdt.2 | StripObject |
| 3 | ggb | BillBordObject |
| 4 | ggb2 | BillBordObject |
| 5 | tdt1 | StripObject |
| 6 | lz3.2 | RtkPrtStdAtomicObject |

任务类型：ShowobjTask×7, ScaleTask×6, ChangeColorTask×5, HideobjTask×7, RumpShahdowTask×1, RotateTask×1, DecressTask×1
