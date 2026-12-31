# 法术特效文件全量图结构解析

2026-12-30 · [法术入口清单](SPELL-INVENTORY.md) · [数据 JSON](EFFECT-GRAPH-INVENTORY.json) · [解析工具](../tools/inventory_effect_graphs.py)

第五轮继续推进法术侧：不再只对数据库名字查文件，而是用 OpenPAL4 现有 EFT/HEF 只读解析器，对 `input/original/Effect/script/` 的**全部 599 个特效文件**逐个实际读出节点树。本轮仍未实现粒子渲染。

## 全量结果

- **599/599 个文件解析成功（0 错误）**：499 `.eft`、100 `.hef`，每个文件都完整消费到 EOF。
- 共 **94,130 个节点**、84,284 个时间/生命周期数值字段。
- 节点最多的类型：Object 10,488；ShowobjTask 8,173；HideobjTask 4,968；ChangeColorTask 4,710；ScaleTask 3,413；RtkPrtStdAtomicObject 2,946；Effect 1,919；PlayEffectTask 1,426；StripObject 1,442；EffectObject 1,420；CylinderObject 1,017；BillBordObject 996；PlaySound3DTask 686；MessageTask 361 等（完整 Top30 见 JSON）。
- `Attr_EffectObject_Label` 引用 1,401 次全部是本文件内嵌套的 `Effect` 标签；没有需要外部 EFT 文件才能解析的标签，也没有未解析标签。此前把子标签算作外部依赖是单文件样本清单的粗分类，本全量表按实际树内标签重分类。
- 纹理属性引用 **9,619 次**。2,523 次值为占位符 `未设置`，3 次指向 `HY\\113 拷贝.png`（未在提取的 Effect 贴图中找到）；其余 7,093 次均能按原图集文件名（`.png` 与 `.dds` 同名规则）找到文件。未设置占位不算缺失特效，但 `HY\\113 拷贝.png` 仍是待核实项。

## 复现

```powershell
python tools/inventory_effect_graphs.py
python -m unittest tests.test_spell_inventory -q
```

## 边界

本表证明了全量特效文件的任务树、节点类型、时间字段和贴图引用可被现有只读解析器完整读出；**没有执行任务时间轴、没有解析/实现粒子绘制、发射器、混合、挂点或命中事件**。下一步需要把任务树与 `SPELL-INVENTORY` 的 45 个 Magic 唯一目标、58 个 Stunt 唯一目标建立可追踪映射，并开始用真实 EFT/HEF 数据驱动渲染。
