# 全地图原始入口索引

[全地图独立制图与阻塞索引](MAPS.md) · [总进度](README.md) · [系统待办](SYSTEM-REQUESTS.md)

本页由本机 `input/scene-original/core/scenedata` 的 EVF/GOB 记录和原 CSB 函数名生成，逐地图列出初始化函数和脚本触发来源，便于接入时定位。**它不是可达性证明，也不是完成数。** NPC 直接交互、计时器和脚本间接入口不在 `story_routes.triggers` 的完整索引范围，仍需逐项核对。

- 214 行对应 214 份 BSP；`Q03/XN03Y` 有两份 BSP，共享同一组 scenedata 入口，所以入口行按两份 BSP 各列一次。
- 读取方式：按原版 Scene 表把一个 BSP 目录展开到所有共享该 BSP 的分段（如 BSP `M06/1` 的 `1a`–`1e`，`Q04/CN05` 的 `CN05a`–`c`）；若分段本身另有独立 BSP 目录（如 `N02Y`、`Q01Y`），不把它重复算入日间目录。EVF 为 `.evf` 文件偏移，GOB 为 `GameObjs.gob` 文件偏移。初始化按 `<组>_<分段>_init` 忽略大小写匹配原 CSB 函数名（存在时列出）；一个 BSP 目录对应多个分段时全部列出。初始化由 `giArenaLoad` 进入，不是玩家可点的按钮。
- 注意：`maps-all.json` 的 `triggers` 数只直接查 BSP 同名 scenedata 目录，不完全包含共用 BSP 的子分段；旧 `story:scan` 的 118 条初始化清单也漏了 7 条大小写不同的初始化（见系统待办）。完整入口以本页按 Scene 表展开的结果为准。
- 分支测试条件：先由真实前序事件使 `queue.json` 出现该状态，再用 `Program(flags)` 展开确认走出非空且输出场景已登记；`--story` 只能作静态探针，不能当正常存档。当前只有 Q01、M01 的已登记条件有可达入口；包括 M02、M03 在内共 77 个场景已登记但其余分组没有路线，其他地图仅完成静态制图，**没有虚假传送**。

## M01

- `M01/1`（1.bsp）：`M01_1_init`（场景初始化）；`ev_M01_1_4`（1.evf@4 → `func1004`）；`ev_M01_1_5`（1.evf@1079 → `func1001`）；`ev_M01_1_6`（1.evf@2154 → `func2002`）；`ev_M01_1_7`（1.evf@3229 → `func2003`）。
- `M01/2`（2.bsp）：`ev_M01_2_0`（2.evf@4 → `func1002`）。
- `M01/3`（3.bsp）：`M01_3_init`（场景初始化）；`ev_M01_1_4`（3.evf@4 → `func1004`）。

## M02

- `M02/1`（1.bsp）：`M02_1_init`（场景初始化）；`ev_M02_1_4`（1.evf@4 → `func1003`）；`LinkObj01`（GameObjs.gob@100 → `func1001`）。
- `M02/3`（3.bsp）：`M02_3_init`（场景初始化）；`ev_M02_3_1`（3.evf@4 → `func1004`）；`linkobj1`（GameObjs.gob@6717 → `func1002`）。

## M03

- `M03/1`（1.bsp）：`M03_1_init`（场景初始化）；`ev_M03_1_6`（1.evf@7840 → `func1003`）；`ev_M03_1_7`（1.evf@8915 → `func1004`）；`ev_M03_1_8`（1.evf@9990 → `func2002`）；`ev_M03_1_13`（1.evf@11065 → `func1001`）。
- `M03/1Y`（1Y.bsp）：`M03_1Y_init`（场景初始化）；`ev_M03_1Y_6`（1Y.evf@7840 → `func2003`）。
- `M03/3`（3.bsp）：`M03_3_init`（场景初始化）；`ev_M03_3_8`（3.evf@4 → `func2005`）；`ev_M03_3_5`（3.evf@3258 → `func8001`）；`ev_M03_3_9`（3.evf@7248 → `func8001`）；`ev_M03_3_11`（3.evf@11031 → `func8001`）；`ev_M03_3_13`（3.evf@15871 → `func8001`）；`ev_M03_3_15`（3.evf@20127 → `func8001`）；`ev_M03_3_18`（3.evf@24383 → `func8001`）；`ev_M03_3_20`（3.evf@28375 → `func8001`）；`ev_M03_3_22`（3.evf@32383 → `func8001`）；`ev_M03_3_25`（3.evf@36391 → `func8001`）；`ev_M03_3_28`（3.evf@40135 → `func8001`）；`ev_M03_3_31`（3.evf@44447 → `func8001`）；`ev_M03_3_33`（3.evf@48495 → `func8001`）；`ev_M03_3_35`（3.evf@52807 → `func8001`）；`ev_M03_3_37`（3.evf@57119 → `func8001`）；`ev_M03_3_39`（3.evf@62167 → `func8001`）；`ev_M03_3_41`（3.evf@66703 → `func8001`）；`ev_M03_3_2`（3.evf@68571 → `func1002`）；`ev_M03_3_322`（3.evf@70174 → `func3001`）；`ev_M03_3_362`（3.evf@71251 → `func3001`）；`ev_M03_3_42`（3.evf@72328 → `func1005`）。

## M04

- `M04/1`（1.bsp）：`M04_1_init`（场景初始化）；`transDir01`（1.evf@4 → `func7002`）；`transRan01`（1.evf@1079 → `func7001`）；`transRan02`（1.evf@2154 → `func7001`）；`transRan03`（1.evf@3229 → `func7001`）；`transDir02`（1.evf@4304 → `func7007`）；`transDir03`（1.evf@5395 → `func7008`）；`transRan04`（1.evf@6470 → `func7001`）；`transRan05`（1.evf@7545 → `func7001`）；`transRan06`（1.evf@8620 → `func7001`）；`transDir04`（1.evf@12078 → `func7009`）；`transRan07`（1.evf@13153 → `func7001`）；`transRan08`（1.evf@14228 → `func7001`）；`transRan09`（1.evf@15303 → `func7001`）；`transDir05`（1.evf@16378 → `func7006`）；`transRan10`（1.evf@17453 → `func7001`）；`transDir06`（1.evf@18528 → `func7004`）；`transRan11`（1.evf@19603 → `func7001`）；`transRan12`（1.evf@20678 → `func7001`）；`transDir07`（1.evf@21753 → `func7003`）；`transRan13`（1.evf@22828 → `func7001`）；`transRan14`（1.evf@23903 → `func7001`）；`transDir08`（1.evf@24978 → `func7010`）；`transRan15`（1.evf@26053 → `func7001`）；`ev_M04_1_30`（1.evf@27144 → `func2002`）；`ev_M04_1_0`（1.evf@36247 → `func1001`）。

## M05

- `M05/1`（1.bsp）：`M05_1_init`（场景初始化）；`ev_M05_1_0`（1.evf@4 → `func1002`）；`ev_M05_1_3`（1.evf@2663 → `func1003`）；`ev_M05_1_5`（1.evf@4002 → `func2003`）；`ev_M05_1_6`（1.evf@5077 → `func2004`）；`ev_M05_1_7`（1.evf@7800 → `func2005`）；`ev_M05_1_13`（1.evf@8875 → `func1004`）；`tengman`（GameObjs.gob@35312 → `func1001`）。

## M06

- `M06/1`（1.bsp）：`M06_1A_init`（场景初始化）；`M06_1B_init`（场景初始化）；`M06_1C_init`（场景初始化）；`M06_1D_init`（场景初始化）；`M06_1E_init`（场景初始化）；`1a/ev_M06_1_0`（1a/1A.evf@4 → `func1001`）；`1a/ladder`（1a/GameObjs.gob@7576 → `func1025`）；`1a/light01_f`（1a/GameObjs.gob@9086 → `func7001`）；`1b/ev_M06_1_0`（1b/1B.evf@4 → `func1003`）；`1b/ev_M06_1_2`（1b/1B.evf@1663 → `func1005`）；`1b/ev_M06_1_3`（1b/1B.evf@3322 → `func2001`）；`1b/ladder`（1b/GameObjs.gob@9566 → `func1002`）；`1c/ev_M06_1_0`（1c/1C.evf@4 → `func1017`）；`1c/ev_M06_1_3`（1c/1C.evf@1663 → `func1019`）；`1c/ladder`（1c/GameObjs.gob@8304 → `func1014`）；`1c/light1_f`（1c/GameObjs.gob@9773 → `func7005`）；`1c/light2_f`（1c/GameObjs.gob@11244 → `func7006`）；`1d/ladder`（1d/GameObjs.gob@8283 → `func1016`）；`1e/ladder`（1e/GameObjs.gob@7687 → `func1020`）。
- `M06/2`（2.bsp）：`M06_2A_init`（场景初始化）；`M06_2B_init`（场景初始化）；`M06_2C_init`（场景初始化）；`M06_2D_init`（场景初始化）；`M06_2E_init`（场景初始化）；`2a/ev_M06_2_1`（2a/2A.evf@4 → `func1007`）；`2a/ev_M06_2_2`（2a/2A.evf@1663 → `func1009`）；`2a/ev_M06_2_7`（2a/2A.evf@5445 → `func2002`）；`2a/ladder`（2a/GameObjs.gob@9018 → `func1004`）；`2a/light1_f`（2a/GameObjs.gob@13951 → `func7002`）；`2a/light2_f`（2a/GameObjs.gob@15462 → `func7003`）；`2b/ev_M06_2_3`（2b/2B.evf@4 → `func1013`）；`2b/ev_M06_2_4`（2b/2B.evf@1663 → `func1011`）；`2b/ladder`（2b/GameObjs.gob@7609 → `func1010`）；`2c/ev_M06_2_3`（2c/2C.evf@4 → `func1015`）；`2c/ladder`（2c/GameObjs.gob@4578 → `func1012`）；`2d/ev_M06_2_5`（2d/2D.evf@4 → `func1023`）；`2d/ev_M06_2_6`（2d/2D.evf@1663 → `func1021`）；`2d/ladder`（2d/GameObjs.gob@7994 → `func1018`）；`2d/light1_f`（2d/GameObjs.gob@12927 → `func7008`）；`2d/light2_f`（2d/GameObjs.gob@14398 → `func7009`）；`2d/light3_f`（2d/GameObjs.gob@15869 → `func7010`）；`2e/ladder`（2e/GameObjs.gob@6843 → `func1022`）。
- `M06/3`（3.bsp）：`M06_3A_init`（场景初始化）；`M06_3B_init`（场景初始化）；`3a/ladder`（3a/GameObjs.gob@3929 → `func1006`）；`3b/ladder`（3b/GameObjs.gob@4456 → `func1008`）。
- `M06/4`（4.bsp）：`M06_4_init`（场景初始化）；`ev_M06_4_1`（4.evf@4 → `func2003`）；`ladder`（GameObjs.gob@8750 → `func1024`）。

## M07

- `M07/1`（1.bsp）：`M07_1_init`（场景初始化）；`temp`（1.evf@4 → `func1001`）；`ev_M07_1_1`（1.evf@1073 → `func1031`）；`ev_M07_1_4`（1.evf@2148 → `func2002`）；`huaRongDoor01_ev`（1.evf@3223 → `func7001`）。
- `M07/10`（10.bsp）：`M07_10A_init`（场景初始化）；`M07_10B_init`（场景初始化）；`M07_10C_init`（场景初始化）；`10a/ev_M07_10_0`（10a/10a.evf@4 → `func1008`）；`10b/ev_M07_10_0`（10b/10b.evf@4 → `func1016`）；`10c/ev_M07_10_0`（10c/10c.evf@4 → `func1018`）。
- `M07/11`（11.bsp）：`M07_11A_init`（场景初始化）；`M07_11B_init`（场景初始化）；`11a/ev_M07_11_0`（11a/11a.evf@4 → `func1006`）；`11b/ev_M07_11_0`（11b/11b.evf@4 → `func1022`）。
- `M07/2`（2.bsp）：`M07_2_init`（场景初始化）；`ev_M07_2_0`（2.evf@4 → `func2002`）；`temp`（2.evf@1079 → `func1002`）；`ev_M07_2_4`（2.evf@2148 → `func1007`）；`ev_M07_2_5`（2.evf@3239 → `func1005`）；`ev_M07_2_8`（2.evf@4314 → `func1003`）；`huaRongDoor02_ev`（2.evf@5389 → `func7002`）。
- `M07/3`（3.bsp）：`M07_3_init`（场景初始化）；`temp`（3.evf@4 → `func1004`）；`temp2`（3.evf@1073 → `func1009`）。
- `M07/4`（4.bsp）：`M07_4_init`（场景初始化）；`temp2`（4.evf@4 → `func1010`）；`temp11`（4.evf@1074 → `func1011`）；`ev_M07_4_3`（4.evf@2145 → `func1013`）；`ev_M07_4_4`（4.evf@3220 → `func2003`）。
- `M07/5`（5.bsp）：`M07_5_init`（场景初始化）；`ev_M07_5_0`（5.evf@4 → `func1012`）；`ev_M07_5_1`（5.evf@1079 → `func1015`）；`ev_M07_5_2`（5.evf@2154 → `func1017`）；`ev_M07_5_3`（5.evf@3229 → `func1019`）；`ev_M07_5_4`（5.evf@4304 → `func1021`）；`huaRongDoor03_ev`（5.evf@5379 → `func7003`）。
- `M07/6`（6.bsp）：`M07_6_init`（场景初始化）；`temp1`（6.evf@4 → `func1020`）；`ev_M07_6_3`（6.evf@1074 → `func7005`）；`ev_M07_6_1`（6.evf@2149 → `func2004`）；`ev_M07_6_4`（6.evf@3224 → `func2004`）；`ev_M07_6_5`（6.evf@4299 → `func2004`）；`NO006_key`（GameObjs.gob@7392 → `func7004`）；`bigBoom`（GameObjs.gob@8688 → `func7006`）。
- `M07/7`（7.bsp）：`M07_7_init`（场景初始化）；`ev_M07_7_0`（7.evf@4 → `func1024`）；`ev_M07_7_1`（7.evf@1079 → `func1025`）。
- `M07/8`（8.bsp）：`M07_8_init`（场景初始化）；`ev_M07_8_3`（8.evf@4 → `func1026`）；`ev_M07_8_4`（8.evf@1095 → `func1014`）；`ev_M07_8_6`（8.evf@2170 → `func1027`）。
- `M07/9`（9.bsp）：`M07_9_init`（场景初始化）；`ev_M07_9_1`（9.evf@4 → `func1028`）；`ev_M07_9_2`（9.evf@1079 → `func1029`）。

## M08

- `M08/1`（1.bsp）：`M08_1_init`（场景初始化）；`ev_M08_1_2`（1.evf@4 → `func1001`）；`ev_M08_1_3`（1.evf@1079 → `func1003`）；`ev_M08_1_12`（1.evf@8556 → `func1002`）；`ev_M08_1_14`（1.evf@10160 → `func1011`）；`ev_M08_1_13`（1.evf@11764 → `func2004`）；`ev_M08_1_15`（1.evf@12840 → `func2004`）；`ctrl01`（1.evf@18176 → `func7001`）。
- `M08/2`（2.bsp）：`M08_2_init`（场景初始化）；`ev_M08_2_0`（2.evf@4 → `func1004`）；`ev_M08_2_1`（2.evf@1079 → `func1005`）；`ctrl01`（2.evf@4280 → `func7002`）；`ctrl02`（2.evf@5999 → `func7003`）；`cameraChange1_0`（2.evf@7686 → `func7005`）；`cameraChange2_0`（2.evf@8766 → `func7006`）；`cameraChange1_1`（2.evf@10126 → `func7005`）；`cameraChange2_2`（2.evf@11206 → `func7006`）；`cameraChange1_3`（2.evf@12286 → `func7005`）；`cameraChange2_3`（2.evf@13382 → `func7006`）；`map01`（2.evf@26024 → `func7500`）；`map02`（2.evf@27094 → `func7501`）。
- `M08/3`（3.bsp）：`M08_3_init`（场景初始化）；`ev_M08_3_1`（3.evf@4 → `func1006`）；`ev_M08_3_2`（3.evf@1079 → `func1007`）；`ctrlA_1`（3.evf@2154 → `func7007`）；`ctrlA_2`（3.evf@3842 → `func7008`）；`ctrlB_1`（3.evf@7688 → `func7010`）；`ctrlB_2`（3.evf@9408 → `func7011`）；`cameraChange0_1`（3.evf@11096 → `func7005`）；`cameraChange1_1`（3.evf@12316 → `func7006`）；`cameraChange0_2`（3.evf@14204 → `func7005`）；`cameraChange1_2`（3.evf@15284 → `func7006`）；`cameraChange0_3`（3.evf@17452 → `func7005`）；`cameraChange1_3`（3.evf@18548 → `func7006`）；`map01`（3.evf@33086 → `func7500`）；`map02`（3.evf@34156 → `func7501`）。
- `M08/4`（4.bsp）：`M08_4_init`（场景初始化）；`ev_M08_4_1`（4.evf@4 → `func1008`）；`ev_M08_4_2`（4.evf@1079 → `func1009`）；`ctrlB`（4.evf@2154 → `func7003`）；`ctrlA_1`（4.evf@5966 → `func7013`）；`ctrlA_2`（4.evf@7686 → `func7014`）；`ctrlA_3`（4.evf@9374 → `func7015`）；`cameraChange0_1`（4.evf@11094 → `func7005`）；`cameraChange1_1`（4.evf@12826 → `func7006`）；`cameraChange0_2`（4.evf@14310 → `func7005`）；`cameraChange1_2`（4.evf@15670 → `func7006`）；`map01`（4.evf@33888 → `func7500`）；`map02`（4.evf@34958 → `func7501`）。
- `M08/5`（5.bsp）：`M08_5_init`（场景初始化）；`ev_M08_5_2`（5.evf@4 → `func1010`）；`ev_M08_5_1`（5.evf@1079 → `func2002`）。

## M09

- `M09/1`（1.bsp）：`M09_1_init`（场景初始化）；`ev_M09_1_4`（1.evf@4 → `func1002`）；`ev_M09_1_2`（1.evf@1079 → `func1003`）。
- `M09/2`（2.bsp）：`M09_2_init`（场景初始化）；`ev_M09_2_0`（2.evf@4 → `func1004`）；`ev_M09_2_1`（2.evf@1079 → `func1005`）；`ev_M09_2_2`（2.evf@2154 → `func2002`）。
- `M09/3`（3.bsp）：`M09_3_init`（场景初始化）；`ev_M09_3_0`（3.evf@4 → `func1001`）；`ev_M09_3_1`（3.evf@1079 → `func1006`）；`ev_M09_3_3`（3.evf@2154 → `func3001`）；`ev_M09_3_41`（3.evf@3229 → `func3001`）。

## M10

- `M10/1`（1.bsp）：`M10_1_init`（场景初始化）；`ev_M10_1_3`（1.evf@4 → `func1001`）；`wineIsAll`（1.evf@2191 → `func7002`）；`ev_M10_1_4`（1.evf@3913 → `func2007`）；`ev_M10_1_5`（1.evf@4988 → `func2008`）；`ev_M10_1_6`（1.evf@6063 → `func2009`）；`mario001`（GameObjs.gob@10295 → `func7006`）；`mario002`（GameObjs.gob@11563 → `func7005`）；`wine001`（GameObjs.gob@14338 → `func7001`）；`wine002`（GameObjs.gob@15605 → `func7001`）；`wine003`（GameObjs.gob@16872 → `func7001`）；`wine004`（GameObjs.gob@18139 → `func7001`）；`wine005`（GameObjs.gob@19406 → `func7001`）；`wine006`（GameObjs.gob@20673 → `func7001`）；`wine007`（GameObjs.gob@21940 → `func7001`）；`wine008`（GameObjs.gob@23207 → `func7001`）；`wine009`（GameObjs.gob@24474 → `func7001`）；`wine010`（GameObjs.gob@25741 → `func7001`）；`wine011`（GameObjs.gob@27008 → `func7001`）；`wine012`（GameObjs.gob@28275 → `func7001`）；`wine013`（GameObjs.gob@29542 → `func7001`）；`wine014`（GameObjs.gob@30809 → `func7001`）；`wine015`（GameObjs.gob@32076 → `func7001`）；`wine016`（GameObjs.gob@33343 → `func7001`）；`wine017`（GameObjs.gob@34610 → `func7001`）；`wine018`（GameObjs.gob@35877 → `func7001`）；`wine019`（GameObjs.gob@37144 → `func7001`）；`wine020`（GameObjs.gob@38411 → `func7001`）；`wine021`（GameObjs.gob@39678 → `func7001`）；`wine022`（GameObjs.gob@40945 → `func7001`）；`wine023`（GameObjs.gob@42212 → `func7001`）；`wine024`（GameObjs.gob@43479 → `func7001`）；`wine025`（GameObjs.gob@44746 → `func7001`）；`wine026`（GameObjs.gob@46013 → `func7001`）；`wine027`（GameObjs.gob@47280 → `func7001`）；`wine028`（GameObjs.gob@48547 → `func7001`）；`wine029`（GameObjs.gob@49814 → `func7001`）；`wine030`（GameObjs.gob@51081 → `func7001`）；`wine031`（GameObjs.gob@52348 → `func7001`）；`wine032`（GameObjs.gob@53615 → `func7001`）；`wine033`（GameObjs.gob@54882 → `func7001`）；`wine034`（GameObjs.gob@56149 → `func7001`）；`wine035`（GameObjs.gob@57416 → `func7001`）；`wine036`（GameObjs.gob@58683 → `func7001`）；`wine037`（GameObjs.gob@59950 → `func7001`）；`wine038`（GameObjs.gob@61217 → `func7001`）；`wine039`（GameObjs.gob@62484 → `func7001`）；`wine040`（GameObjs.gob@63751 → `func7001`）；`wine041`（GameObjs.gob@65018 → `func7001`）；`wine042`（GameObjs.gob@66285 → `func7001`）；`wine043`（GameObjs.gob@67552 → `func7001`）；`wine044`（GameObjs.gob@68819 → `func7001`）；`wine045`（GameObjs.gob@70086 → `func7001`）；`wine046`（GameObjs.gob@71353 → `func7001`）；`wine047`（GameObjs.gob@72620 → `func7001`）；`wine048`（GameObjs.gob@73887 → `func7001`）；`wine049`（GameObjs.gob@75154 → `func7001`）；`wine050`（GameObjs.gob@76421 → `func7001`）；`wine051`（GameObjs.gob@77688 → `func7001`）；`wine052`（GameObjs.gob@78955 → `func7001`）；`wine053`（GameObjs.gob@80222 → `func7001`）；`wine054`（GameObjs.gob@81489 → `func7001`）；`wine055`（GameObjs.gob@82756 → `func7001`）；`wine056`（GameObjs.gob@84023 → `func7001`）；`wine057`（GameObjs.gob@85290 → `func7001`）；`wine058`（GameObjs.gob@86557 → `func7001`）；`wine059`（GameObjs.gob@87824 → `func7001`）；`wine060`（GameObjs.gob@89091 → `func7001`）；`wine061`（GameObjs.gob@90358 → `func7001`）；`wine062`（GameObjs.gob@91625 → `func7001`）；`wine063`（GameObjs.gob@92892 → `func7001`）；`wine064`（GameObjs.gob@94159 → `func7001`）；`wine065`（GameObjs.gob@95426 → `func7001`）；`wine066`（GameObjs.gob@96693 → `func7001`）；`wine067`（GameObjs.gob@97960 → `func7001`）；`wine068`（GameObjs.gob@99227 → `func7001`）；`wine069`（GameObjs.gob@100494 → `func7001`）；`wine070`（GameObjs.gob@101761 → `func7001`）；`wine071`（GameObjs.gob@103028 → `func7001`）；`wine072`（GameObjs.gob@104295 → `func7001`）；`wine073`（GameObjs.gob@105562 → `func7001`）；`wine074`（GameObjs.gob@106829 → `func7001`）；`wine075`（GameObjs.gob@108096 → `func7001`）；`wine076`（GameObjs.gob@109363 → `func7001`）；`wine077`（GameObjs.gob@110630 → `func7001`）；`wine078`（GameObjs.gob@111897 → `func7001`）；`wine079`（GameObjs.gob@113164 → `func7001`）；`wine080`（GameObjs.gob@114431 → `func7001`）；`wine081`（GameObjs.gob@115698 → `func7001`）；`wine082`（GameObjs.gob@116965 → `func7001`）；`wine083`（GameObjs.gob@118232 → `func7001`）；`wine084`（GameObjs.gob@119499 → `func7001`）；`wine085`（GameObjs.gob@120766 → `func7001`）；`wine086`（GameObjs.gob@122033 → `func7001`）；`wine087`（GameObjs.gob@123300 → `func7001`）；`wine088`（GameObjs.gob@124567 → `func7001`）；`wine089`（GameObjs.gob@125834 → `func7001`）；`wine090`（GameObjs.gob@127101 → `func7001`）；`wine091`（GameObjs.gob@128368 → `func7001`）；`wine092`（GameObjs.gob@129635 → `func7001`）；`wine093`（GameObjs.gob@130902 → `func7001`）；`wine094`（GameObjs.gob@132169 → `func7001`）；`wine095`（GameObjs.gob@133436 → `func7001`）；`wine096`（GameObjs.gob@134703 → `func7001`）；`wine097`（GameObjs.gob@135970 → `func7001`）；`wine098`（GameObjs.gob@137237 → `func7001`）；`wine099`（GameObjs.gob@138504 → `func7001`）；`wine100`（GameObjs.gob@139771 → `func7001`）；`wine101`（GameObjs.gob@141038 → `func7001`）；`wine102`（GameObjs.gob@142305 → `func7001`）；`wine103`（GameObjs.gob@143572 → `func7001`）；`wine104`（GameObjs.gob@144839 → `func7001`）；`wine105`（GameObjs.gob@146106 → `func7001`）；`wine106`（GameObjs.gob@147373 → `func7001`）；`wine107`（GameObjs.gob@148640 → `func7001`）；`wine108`（GameObjs.gob@149907 → `func7001`）；`wine109`（GameObjs.gob@151174 → `func7001`）。
- `M10/10`（10.bsp）：`M10_10_init`（场景初始化）；`tip`（10.evf@4 → `func7020`）；`JA01`（GameObjs.gob@248 → `func7016`）；`JA02`（GameObjs.gob@1750 → `func7017`）；`JA03`（GameObjs.gob@3252 → `func7018`）。

## M11

- `M11/1`（1.bsp）：`M11_1_init`（场景初始化）；`ev_M11_1_0`（1.evf@4 → `func1001`）；`ev_M11_1_1`（1.evf@1079 → `func1002`）；`invalidArea1`（1.evf@5645 → `func7002`）；`invalidArea2`（1.evf@6862 → `func7002`）；`invalidArea3`（1.evf@8219 → `func7002`）；`invalidArea4`（1.evf@9436 → `func7002`）。

## M12

- `M12/1`（1.bsp）：`M12_1_init`（场景初始化）；`ev_M12_1_0`（1.evf@4 → `func1002`）；`ev_M12_1_2`（1.evf@1079 → `func1001`）；`story01`（1.evf@2154 → `func7001`）；`ev_M12_1_3`（1.evf@3754 → `func3001`）。

## M13

- `M13/1`（1.bsp）：`M13_1_init`（场景初始化）；`ev_M13_1_2`（1.evf@4 → `func2002`）；`ev_M13_1_3`（1.evf@1871 → `func1003`）；`goBack`（1.evf@9534 → `func7002`）；`ev_M13_1_44`（1.evf@83890 → `func3003`）。

## M14

- `M14/1`（1.bsp）：`M14_1_init`（场景初始化）；`ev_M14_1_1`（1.evf@4 → `func2002`）；`ev_M14_1_2`（1.evf@1095 → `func1001`）；`ev_M14_1_3`（1.evf@2170 → `func1003`）。
- `M14/2`（2.bsp）：`M14_2_init`（场景初始化）；`ev_M14_2_1`（2.evf@4 → `func1002`）；`ev_M14_2_2`（2.evf@1607 → `func1004`）。
- `M14/3`（3.bsp）：`M14_3_init`（场景初始化）；`ev_M14_3_1`（3.evf@2391 → `func1005`）；`MO001`（GameObjs.gob@5242 → `func2004`）。

## M15

- `M15/1`（1.bsp）：`M15_1_init`（场景初始化）；`ev_M15_1_3`（1.evf@4 → `func1001`）；`ev_M15_1_161`（1.evf@19811 → `func2002`）；`ev_M15_1_19`（1.evf@20888 → `func1003`）；`ev_M15_1_30`（1.evf@34295 → `func3001`）；`A`（1.evf@42948 → `func7001`）；`B`（1.evf@44630 → `func7002`）；`D`（1.evf@46312 → `func7004`）；`ctrlC_2`（GameObjs.gob@58891 → `func7003`）；`ctrlE_2`（GameObjs.gob@61687 → `func7005`）。
- `M15/2`（2.bsp）：`M15_2_init`（场景初始化）；`ev_M15_2_4`（2.evf@4 → `func1002`）；`ev_M15_2_21`（2.evf@1079 → `func2003`）；`ev_M15_2_35`（2.evf@36488 → `func1004`）；`map01`（2.evf@44155 → `func7501`）；`map02`（2.evf@45225 → `func7501`）；`map03`（2.evf@46823 → `func7500`）；`map04`（2.evf@48421 → `func7500`）；`F`（2.evf@50019 → `func7006`）；`H`（2.evf@51701 → `func7008`）；`ctrlG_2`（GameObjs.gob@74489 → `func7007`）；`ctrlI_2`（GameObjs.gob@77246 → `func7009`）；`trans19`（GameObjs.gob@134214 → `func7007`）。

## M16

- `M16/1`（1.bsp）：`M16_1_init`（场景初始化）；`ev_M16_1_0`（1.evf@4 → `func2002`）；`tomb01`（GameObjs.gob@58259 → `func7001`）；`tomb02`（GameObjs.gob@58868 → `func7002`）；`tomb03`（GameObjs.gob@59517 → `func7003`）。

## M17

- `M17/1`（1.bsp）：`M17_1_init`（场景初始化）；`ev_M17_1_2`（1.evf@4 → `func1001`）；`ev_M17_1_3`（1.evf@1079 → `func1009`）。
- `M17/2`（2.bsp）：`M17_2_init`（场景初始化）；`ev_M17_2_0`（2.evf@4 → `func1002`）；`ev_M17_2_3`（2.evf@1079 → `func1003`）；`ev_M17_2_2`（2.evf@2154 → `func1008`）；`ev_M17_2_4`（2.evf@3229 → `func1010`）。
- `M17/3`（3.bsp）：`M17_3_init`（场景初始化）；`ev_M17_3_0`（3.evf@4 → `func1004`）；`ev_M17_3_1`（3.evf@1079 → `func1005`）。
- `M17/4`（4.bsp）：`M17_4_init`（场景初始化）；`ev_M17_4_0`（4.evf@4 → `func1006`）；`ev_M17_4_1`（4.evf@1079 → `func1007`）。
- `M17/5`（5.bsp）：`M17_5_init`（场景初始化）；`ev_M17_5_1`（5.evf@4 → `func1011`）；`ev_M17_5_11`（5.evf@1079 → `func2002`）；`closeDoor`（5.evf@2155 → `func7002`）。

## M18

- `M18/1`（1.bsp）：`M18_1_init`（场景初始化）；`ev_M18_1_6`（1.evf@3205 → `func1001`）；`ev_M18_1_5`（1.evf@5920 → `func1002`）；`cover01`（GameObjs.gob@1224 → `func7006`）。

## M19

- `M19/1`（1.bsp）：`M19_1_init`（场景初始化）；`ev_M19_1_1`（1.evf@4 → `func1001`）；`ev_M19_1_3`（1.evf@1079 → `func1003`）；`ev_M19_1_41`（1.evf@5344 → `func3001`）。
- `M19/2`（2.bsp）：`M19_2_init`（场景初始化）；`ev_M19_2_1`（2.evf@4 → `func1002`）；`ev_M19_2_2`（2.evf@1079 → `func2002`）。

## M20

- `M20/1`（1.bsp）：`M20_1_init`（场景初始化）；`ev_M20_1_1`（1.evf@4 → `func1002`）；`ev_M20_1_3`（1.evf@1079 → `func1001`）；`ev_M20_1_4`（1.evf@4552 → `func2006`）。
- `M20/1Y`（1Y.bsp）：`M20_1Y_init`（场景初始化）；`ev_M20_1_1`（1Y.evf@4 → `func1003`）；`ev_M20_1_3`（1Y.evf@1080 → `func1004`）；`ev_M20_1Y_5`（1Y.evf@4554 → `func2002`）。

## Q01

- `Q01/N01`（N01.bsp）：`Q01_N01_init`（场景初始化）；`ev_Q01_N01_1`（N01.evf@4 → `func1002`）；`ev_Q01_N01_3`（N01.evf@1083 → `func2099`）；`MO002`（GameObjs.gob@668 → `func2002`）；`MO003`（GameObjs.gob@1359 → `func2002`）。
- `Q01/N02`（N02.bsp）：`ev_Q01_N02_0`（N02.evf@4 → `func1003`）；`ev_Q01_N02_7`（N02.evf@2154 → `func2099`）。
- `Q01/N02Y`（N02Y.bsp）：`ev_Q01_N02Y_0`（N02Y.evf@4 → `func1009`）；`ev_Q01_N02Y_2`（N02Y.evf@2415 → `func2099`）。
- `Q01/N03`（N03.bsp）：`ev_Q01_N03_0`（N03.evf@4 → `func1005`）。
- `Q01/N03Y`（N03Y.bsp）：`ev_Q01_N03Y_0`（N03Y.evf@4 → `func1011`）。
- `Q01/Q01`（Q01.bsp）：`Q01_Q01_init`（场景初始化）；`ev_Q01_Q01_1`（Q01.evf@4 → `func1001`）；`ev_Q01_Q01_5`（Q01.evf@1611 → `func1006`）；`ev_Q01_Q01_4`（Q01.evf@2690 → `func2006`）；`ev_Q01_Q01_7`（Q01.evf@4297 → `func1007`）；`ev_Q01_Q01_8`（Q01.evf@5376 → `func2007`）；`ev_Q01_Q01_6`（Q01.evf@6471 → `func1004`）；`ev_Q01_Q01_12`（Q01.evf@17773 → `func2013`）；`1`（GameObjs.gob@196 → `func1012`）；`2`（GameObjs.gob@846 → `func1013`）。
- `Q01/Q01Y`（Q01Y.bsp）：`ev_Q01_Q01_1`（Q01Y.evf@4 → `func1008`）；`ev_Q01_Q01_5`（Q01Y.evf@1612 → `func1006`）；`ev_Q01_Q01_6`（Q01Y.evf@3764 → `func1010`）；`ev_Q01_Q01Y_9`（Q01Y.evf@15068 → `func2015`）；`ev_Q01_Q01Y_10`（Q01Y.evf@16429 → `func2016`）；`1`（GameObjs.gob@80 → `func1012`）；`2`（GameObjs.gob@731 → `func1013`）。

## Q02

- `Q02/N02`（N02.bsp）：`ev_Q02_N02_0`（N02.evf@4 → `func1002`）。
- `Q02/N03`（N03.bsp）：`ev_Q02_N03_0`（N03.evf@4 → `func1004`）。
- `Q02/N05`（N05.bsp）：`ev_Q02_N05_0`（N05.evf@4 → `func1006`）。
- `Q02/N06`（N06.bsp）：`ev_Q02_N06_1`（N06.evf@4 → `func1008`）。
- `Q02/N07`（N07.bsp）：`ev_Q02_N07_0`（N07.evf@4 → `func1010`）。
- `Q02/N08`（N08.bsp）：`N08/ev_Q02_N08_0`（N08/N08.evf@4 → `func1012`）；`N08/ev_Q02_N08_2`（N08/N08.evf@1083 → `func1013`）；`N08a/ev_Q02_N08_0`（N08a/N08a.evf@4 → `func1012`）；`N08a/ev_Q02_N08_2`（N08a/N08a.evf@1071 → `func1013`）。
- `Q02/N10`（N10.bsp）：`Q02_N10b_init`（场景初始化）；`N10a/ev_Q02_N10_0`（N10a/N10a.evf@4 → `func1016`）；`N10b/ev_Q02_N10_0`（N10b/N10b.evf@4 → `func1018`）；`N10c/ev_Q02_N10_0`（N10c/N10c.evf@4 → `func1020`）；`N10d/ev_Q02_N10_0`（N10d/N10d.evf@4 → `func1022`）。
- `Q02/Q02`（Q02.bsp）：`Q02_Q02_init`（场景初始化）；`ev_Q02_Q02_0`（Q02.evf@4 → `func1023`）；`ev_Q02_Q02_1`（Q02.evf@1083 → `func1019`）；`ev_Q02_Q02_2`（Q02.evf@2162 → `func1021`）；`ev_Q02_Q02_3`（Q02.evf@3241 → `func1005`）；`ev_Q02_Q02_4`（Q02.evf@4320 → `func1007`）；`ev_Q02_Q02_6`（Q02.evf@5399 → `func1017`）；`ev_Q02_Q02_7`（Q02.evf@6478 → `func1011`）；`ev_Q02_Q02_8`（Q02.evf@7557 → `func1001`）；`ev_Q02_Q02_9`（Q02.evf@8636 → `func1003`）；`ev_Q02_Q02_10`（Q02.evf@9715 → `func1015`）；`ev_Q02_Q02_11`（Q02.evf@10795 → `func1009`）；`ev_Q02_Q02_14`（Q02.evf@11875 → `func1024`）；`ev_Q02_Q02_13`（Q02.evf@13219 → `func2002`）；`ev_Q02_Q02_22`（Q02.evf@21595 → `func2004`）。

## Q03

- `Q03/Q03S`（Q03S.bsp）：`Q03_Q03S_init`（场景初始化）；`ev_Q03_Q03S_0`（Q03S.evf@4 → `func1060`）；`ev_Q03_Q03S_1`（Q03S.evf@1085 → `func1037`）；`ev_Q03_Q03S_3`（Q03S.evf@2166 → `func1015`）；`ev_Q03_Q03S_4`（Q03S.evf@3247 → `func1017`）；`ev_Q03_Q03S_5`（Q03S.evf@4344 → `func1019`）；`ev_Q03_Q03S_6`（Q03S.evf@5425 → `func1001`）；`ev_Q03_Q03S_7`（Q03S.evf@6506 → `func1003`）；`ev_Q03_Q03S_8`（Q03S.evf@7587 → `func1061`）；`ev_Q03_Q03S_10`（Q03S.evf@8668 → `func1027`）；`ev_Q03_Q03S_11`（Q03S.evf@9750 → `func1005`）；`ev_Q03_Q03S_12`（Q03S.evf@10832 → `func1035`）；`ev_Q03_Q03S_13`（Q03S.evf@11914 → `func1033`）；`ev_Q03_Q03S_14`（Q03S.evf@12996 → `func1031`）；`ev_Q03_Q03S_15`（Q03S.evf@14078 → `func1029`）；`ev_Q03_Q03S_16`（Q03S.evf@15160 → `func1007`）；`ev_Q03_Q03S_17`（Q03S.evf@16242 → `func1021`）；`ev_Q03_Q03S_18`（Q03S.evf@17324 → `func1023`）；`ev_Q03_Q03S_19`（Q03S.evf@18406 → `func1025`）；`4100`（Q03S.evf@19488 → `func4023`）；`ev_Q03_Q03S_22`（Q03S.evf@20600 → `func2001`）；`ev_Q03_Q03S_23`（Q03S.evf@21978 → `func2002`）；`ev_Q03_Q03S_24`（Q03S.evf@23060 → `func2002`）；`ev_Q03_Q03S_25`（Q03S.evf@24142 → `func2002`）；`ev_Q03_Q03S_27`（Q03S.evf@25224 → `func1068`）；`ev_Q03_Q03S_35`（Q03S.evf@32526 → `func1059`）；`ev_Q03_Q03S_32`（Q03S.evf@33608 → `func2014`）；`ev_Q03_Q03S_36`（Q03S.evf@34690 → `func2015`）；`ev_Q03_Q03S_37`（Q03S.evf@36068 → `func2016`）；`ev_Q03_Q03S_38`（Q03S.evf@37446 → `func2017`）；`MO005`（GameObjs.gob@1801 → `func2003`）。
- `Q03/Q03X`（Q03X.bsp）：`Q03_Q03X_init`（场景初始化）；`Q03X/ev_Q03_Q03X_0`（Q03X/Q03X.evf@4 → `func1038`）；`Q03X/ev_Q03_Q03X_3`（Q03X/Q03X.evf@1085 → `func1047`）；`Q03X/ev_Q03_Q03X_4`（Q03X/Q03X.evf@2166 → `func1039`）；`Q03X/ev_Q03_Q03X_6`（Q03X/Q03X.evf@3247 → `func1041`）；`Q03X/ev_Q03_Q03X_7`（Q03X/Q03X.evf@4328 → `func1043`）；`Q03X/ev_Q03_Q03X_8`（Q03X/Q03X.evf@5409 → `func1051`）；`Q03X/ev_Q03_Q03X_9`（Q03X/Q03X.evf@6490 → `func1053`）；`Q03X/ev_Q03_Q03X_11`（Q03X/Q03X.evf@7571 → `func1055`）；`Q03X/ev_Q03_Q03X_12`（Q03X/Q03X.evf@8653 → `func1057`）；`Q03X/ev_Q03_Q03X_14`（Q03X/Q03X.evf@9735 → `func2010`）；`Q03X/ev_Q03_Q03X_15`（Q03X/Q03X.evf@10833 → `func2010`）；`Q03X/ev_Q03_Q03X_17`（Q03X/Q03X.evf@11915 → `func1049`）；`Q03X/ev_Q03_Q03X_18`（Q03X/Q03X.evf@13013 → `func2018`）；`Q03X/ev_Q03_Q03X_19`（Q03X/Q03X.evf@14111 → `func2019`）；`Q03X/ev_Q03_Q03X_13`（Q03X/Q03X.evf@15193 → `func2007`）。
- `Q03/SN01`（SN01.bsp）：`ev_Q03_SN01_0`（SN01.evf@4 → `func1002`）。
- `Q03/SN03`（SN03.bsp）：`ev_Q03_SN03_0`（SN03.evf@4 → `func1004`）。
- `Q03/SN05`（SN05.bsp）：`ev_Q03_SN05_0`（SN05.evf@4 → `func1006`）。
- `Q03/SN06`（SN06.bsp）：`ev_Q03_SN06_0`（SN06.evf@4 → `func1008`）；`ev_Q03_SN06_2`（SN06.evf@1085 → `func1009`）；`ev_Q03_SN06_3`（SN06.evf@2166 → `func1064`）；`camCol`（SN06.evf@4842 → `func8001`）；`camCol1`（SN06.evf@6444 → `func8002`）。
- `Q03/SN07`（SN07.bsp）：`ev_Q03_SN07_0`（SN07.evf@4 → `func1010`）；`ev_Q03_SN07_1`（SN07.evf@1061 → `func1011`）；`ev_Q03_SN07_2`（SN07.evf@2118 → `func1013`）。
- `Q03/SN08`（SN08.bsp）：`SN08a/ev_Q03_SN08_0`（SN08a/SN08a.evf@4 → `func1012`）；`SN08b/ev_Q03_SN08_0`（SN08b/SN08b.evf@4 → `func1014`）。
- `Q03/SN09`（SN09.bsp）：`SN09a/ev_Q03_SN09_0`（SN09a/SN09a.evf@4 → `func1016`）；`SN09a/ev_Q03_SN09_1`（SN09a/SN09a.evf@1085 → `func1018`）；`SN09b/ev_Q03_SN09_0`（SN09b/SN09b.evf@4 → `func1022`）；`SN09b/ev_Q03_SN09_1`（SN09b/SN09b.evf@1085 → `func1024`）。
- `Q03/SN10`（SN10.bsp）：`SN10a/ev_Q03_SN10_0`（SN10a/SN10a.evf@4 → `func1020`）；`SN10b/ev_Q03_SN10_0`（SN10b/SN10b.evf@4 → `func1026`）。
- `Q03/SN11`（SN11.bsp）：`SN11a/ev_Q03_SN11_0`（SN11a/SN11a.evf@4 → `func1028`）；`SN11b/ev_Q03_SN11_0`（SN11b/SN11b.evf@4 → `func1030`）；`SN11c/ev_Q03_SN11_0`（SN11c/SN11c.evf@4 → `func1032`）；`SN11d/ev_Q03_SN11_0`（SN11d/SN11d.evf@4 → `func1034`）；`SN11e/ev_Q03_SN11_0`（SN11e/SN11e.evf@4 → `func1036`）。
- `Q03/XN01`（XN01.bsp）：`ev_Q03_XN01_0`（XN01.evf@4 → `func1040`）。
- `Q03/XN02`（XN02.bsp）：`ev_Q03_XN02_0`（XN02.evf@4 → `func1042`）。
- `Q03/XN03`（XN03.bsp）：`ev_Q03_XN03_0`（XN03.evf@4 → `func1044`）；`ev_Q03_XN03_2`（XN03.evf@1085 → `func2013`）。
- `Q03/XN03Y`（XN03Y.bsp）（与另一份 `Q03/XN03Y` BSP 共用 scenedata；本行来源 `XN03Y.bsp`）：`Q03_XN03Y_init`（场景初始化）；`ev_Q03_XN03_0`（XN03Y.evf@4 → `func1065`）；`ev_Q03_XN03Y_1`（XN03Y.evf@1086 → `func2099`）。
- `Q03/XN03Y`（XN03Y_1.bsp）（与另一份 `Q03/XN03Y` BSP 共用 scenedata；本行来源 `XN03Y_1.bsp`）：`Q03_XN03Y_init`（场景初始化）；`ev_Q03_XN03_0`（XN03Y.evf@4 → `func1065`）；`ev_Q03_XN03Y_1`（XN03Y.evf@1086 → `func2099`）。
- `Q03/XN04`（XN04.bsp）：`ev_Q03_XN04_0`（XN04.evf@4 → `func1048`）。
- `Q03/XN04Y`（XN04Y.bsp）：无 EVF/GOB 脚本入口，仅静态审计。
- `Q03/XN05`（XN05.bsp）：`ev_Q03_XN05_0`（XN05.evf@4 → `func1050`）。
- `Q03/XN06`（XN06.bsp）：`ev_Q03_XN06_0`（XN06.evf@4 → `func1052`）。
- `Q03/XN07`（XN07.bsp）：`ev_Q03_XN07_0`（XN07.evf@4 → `func1054`）。
- `Q03/XN08`（XN08.bsp）：`ev_Q03_XN08_0`（XN08.evf@4 → `func1056`）。
- `Q03/XN09`（XN09.bsp）：`ev_Q03_XN09_0`（XN09.evf@4 → `func1058`）。

## Q04

- `Q04/CN01`（CN01.bsp）：`ev_Q04_CN01_1`（CN01.evf@4 → `func1002`）。
- `Q04/CN01Y`（CN01Y.bsp）：`ev_Q04_CN01_1`（CN01Y.evf@4 → `func1098`）。
- `Q04/CN02`（CN02.bsp）：`ev_Q04_CN02_0`（CN02.evf@4 → `func1004`）。
- `Q04/CN03`（CN03.bsp）：`Q04_CN03_init`（场景初始化）；`ev_Q04_CN03_1`（CN03.evf@4 → `func1006`）；`ev_Q04_CN03_2`（CN03.evf@1085 → `func1064`）；`ev_Q04_CN03_3`（CN03.evf@2166 → `func1066`）；`ev_Q04_CN03_6`（CN03.evf@3247 → `func1007`）；`ev_Q04_CN03_7`（CN03.evf@4328 → `func1067`）。
- `Q04/CN03Y`（CN03Y.bsp）：`ev_Q04_CN03_1`（CN03Y.evf@4 → `func1082`）；`ev_Q04_CN03_2`（CN03Y.evf@1086 → `func1084`）；`ev_Q04_CN03_3`（CN03Y.evf@2168 → `func1086`）；`ev_Q04_CN03_6`（CN03Y.evf@3250 → `func1087`）；`ev_Q04_CN03_7`（CN03Y.evf@4332 → `func1089`）。
- `Q04/CN04`（CN04.bsp）：`ev_Q04_CN04_0`（CN04.evf@4 → `func1008`）；`ev_Q04_CN04_1`（CN04.evf@1085 → `func1068`）；`ev_Q04_CN04_2`（CN04.evf@2166 → `func1009`）；`ev_Q04_CN04_3`（CN04.evf@3247 → `func1011`）；`ev_Q04_CN04_4`（CN04.evf@4328 → `func1013`）。
- `Q04/CN04Y`（CN04Y.bsp）：`ev_Q04_CN04_0`（CN04Y.evf@4 → `func1088`）；`ev_Q04_CN04_1`（CN04Y.evf@1086 → `func1090`）；`ev_Q04_CN04_2`（CN04Y.evf@2168 → `func1091`）；`ev_Q04_CN04_3`（CN04Y.evf@3250 → `func1093`）；`ev_Q04_CN04_4`（CN04Y.evf@4332 → `func1095`）。
- `Q04/CN05`（CN05.bsp）：`Q04_CN05C_init`（场景初始化）；`CN05a/ev_Q04_CN05_0`（CN05a/CN05a.evf@4 → `func1010`）；`CN05b/ev_Q04_CN05_0`（CN05b/CN05b.evf@4 → `func1012`）；`CN05c/ev_Q04_CN05_0`（CN05c/CN05c.evf@4 → `func1014`）；`CN05Ya/ev_Q04_CN05_0`（CN05Ya/CN05Ya.evf@4 → `func1092`）；`CN05Yb/ev_Q04_CN05_0`（CN05Yb/CN05Yb.evf@4 → `func1094`）；`CN05Yc/ev_Q04_CN05_0`（CN05Yc/CN05Yc.evf@4 → `func1096`）。
- `Q04/CN05Y`（CN05Y.bsp）：`CN05Ya/ev_Q04_CN05_0`（CN05Ya/CN05Ya.evf@4 → `func1092`）；`CN05Yb/ev_Q04_CN05_0`（CN05Yb/CN05Yb.evf@4 → `func1094`）；`CN05Yc/ev_Q04_CN05_0`（CN05Yc/CN05Yc.evf@4 → `func1096`）。
- `Q04/CN06`（CN06.bsp）：`ev_Q04_CN06_0`（CN06.evf@4 → `func1016`）；`ev_Q04_CN06_1`（CN06.evf@1085 → `func1017`）。
- `Q04/CN07`（CN07.bsp）：`Q04_CN07_init`（场景初始化）；`ev_Q04_CN07_0`（CN07.evf@4 → `func1018`）。
- `Q04/CN08`（CN08.bsp）：`ev_Q04_CN08_0`（CN08.evf@4 → `func1020`）。
- `Q04/CN08Y`（CN08Y.bsp）：`ev_Q04_CN08_0`（CN08y.evf@4 → `func1080`）。
- `Q04/CN09`（CN09.bsp）：`ev_Q04_CN09_0`（CN09.evf@4 → `func1022`）。
- `Q04/CN09Y`（CN09Y.bsp）：`ev_Q04_CN09_0`（CN09Y.evf@4 → `func1078`）。
- `Q04/CN101`（CN101.bsp）：`ev_Q04_CN101_0`（CN101.evf@4 → `func1024`）；`ev_Q04_CN101_1`（CN101.evf@1103 → `func1025`）。
- `Q04/CN102`（CN102.bsp）：`ev_Q04_CN102_0`（CN102.evf@4 → `func1026`）。
- `Q04/CN11`（CN11.bsp）：`Q04_CN11_init`（场景初始化）；`ev_Q04_CN11_0`（CN11.evf@4 → `func1028`）。
- `Q04/CN11Y`（CN11Y.bsp）：`ev_Q04_CN11_0`（CN11.evf@4 → `func1028`）；`ev_Q04_CN11_0`（CN11Y.evf@4 → `func1076`）。
- `Q04/CN12`（CN12.bsp）：`ev_Q04_CN12_2`（CN12.evf@4 → `func1030`）。
- `Q04/CN13`（CN13.bsp）：`CN13a/ev_Q04_CN13_0`（CN13a/CN13a.evf@4 → `func1032`）；`CN13b/ev_Q04_CN13_0`（CN13b/CN13b.evf@4 → `func1034`）；`CN13d/ev_Q04_CN13_0`（CN13d/CN13d.evf@4 → `func1038`）。
- `Q04/CN14`（CN14.bsp）：`CN14a/ev_Q04_CN14_0`（CN14a/CN14a.evf@4 → `func1040`）；`CN14b/ev_Q04_CN14_0`（CN14b/CN14b.evf@4 → `func1042`）。
- `Q04/CN22`（CN22.bsp）：`Q04_CN22_init`（场景初始化）；`ev_Q04_CN13_0`（CN22.evf@4 → `func1036`）。
- `Q04/HN01`（HN01.bsp）：`Q04_HN01_init`（场景初始化）；`ev_Q04_HN01_0`（HN01.evf@4 → `func1050`）。
- `Q04/HN03`（HN03.bsp）：`HN03a/ev_Q04_HN03_0`（HN03a/HN03a.evf@4 → `func1052`）；`HN03b/ev_Q04_HN03_0`（HN03b/HN03b.evf@4 → `func1054`）；`HN03c/ev_Q04_HN03_0`（HN03c/HN03c.evf@4 → `func1056`）。
- `Q04/HN04`（HN04.bsp）：`ev_Q04_HN04_0`（HN04.evf@4 → `func1058`）。
- `Q04/Q04C`（Q04C.bsp）：`Q04_Q04C_init`（场景初始化）；`ev_Q04_Q04C_0`（Q04C.evf@4 → `func1046`）；`ev_Q04_Q04C_1`（Q04C.evf@1085 → `func1015`）；`ev_Q04_Q04C_2`（Q04C.evf@2166 → `func1001`）；`ev_Q04_Q04C_3`（Q04C.evf@3247 → `func1003`）；`ev_Q04_Q04C_4`（Q04C.evf@4328 → `func1005`）；`ev_Q04_Q04C_6`（Q04C.evf@5409 → `func1019`）；`ev_Q04_Q04C_7`（Q04C.evf@6490 → `func1021`）；`ev_Q04_Q04C_10`（Q04C.evf@7587 → `func1023`）；`ev_Q04_Q04C_11`（Q04C.evf@8669 → `func1027`）；`ev_Q04_Q04C_12`（Q04C.evf@9751 → `func1029`）；`ev_Q04_Q04C_13`（Q04C.evf@10833 → `func1031`）；`ev_Q04_Q04C_15`（Q04C.evf@11931 → `func1033`）；`ev_Q04_Q04C_16`（Q04C.evf@13029 → `func1035`）；`ev_Q04_Q04C_17`（Q04C.evf@14127 → `func1037`）；`ev_Q04_Q04C_18`（Q04C.evf@15209 → `func1039`）；`ev_Q04_Q04C_19`（Q04C.evf@16307 → `func1041`）；`ev_Q04_Q04C_20`（Q04C.evf@17389 → `func1063`）；`ev_Q04_Q04C_21`（Q04C.evf@18487 → `func1065`）；`ev_Q04_Q04C_23`（Q04C.evf@19569 → `func1059`）；`ev_Q04_Q04C_24`（Q04C.evf@20667 → `func2002`）；`ev_Q04_Q04C_25`（Q04C.evf@21765 → `func2002`）；`ev_Q04_Q04C_26`（Q04C.evf@22847 → `func2002`）；`ev_Q04_Q04C_27`（Q04C.evf@23945 → `func2008`）；`ev_Q04_Q04C_28`（Q04C.evf@25027 → `func2008`）；`ev_Q04_Q04C_29`（Q04C.evf@26125 → `func2008`）；`ev_Q04_Q04C_32`（Q04C.evf@29371 → `func1072`）；`ev_Q04_Q04C_22`（Q04C.evf@31791 → `func1047`）；`ev_Q04_Q04C_36`（Q04C.evf@38447 → `func2012`）；`ev_Q04_Q04C_37`（Q04C.evf@39529 → `func2013`）；`ev_Q04_Q04C_38`（Q04C.evf@40611 → `func2014`）；`ev_Q04_Q04C_40`（Q04C.evf@44881 → `func1099`）；`ev_Q04_Q04C_41`（Q04C.evf@45963 → `func1100`）；`ev_Q04_Q04C_401`（Q04C.evf@47045 → `func3001`）；`ev_Q04_Q04C_411`（Q04C.evf@49504 → `func3002`）；`ev_Q04_Q04C_431`（Q04C.evf@51699 → `func3004`）。
- `Q04/Q04CY`（Q04CY.bsp）：`Q04_Q04CY_init`（场景初始化）；`ev_Q04_Q04C_2`（Q04CY.evf@1078 → `func1097`）；`ev_Q04_Q04C_4`（Q04CY.evf@3234 → `func1081`）；`ev_Q04_Q04C_6`（Q04CY.evf@4316 → `func1079`）；`ev_Q04_Q04C_7`（Q04CY.evf@5398 → `func1077`）；`ev_Q04_Q04C_11`（Q04CY.evf@7571 → `func1075`）；`ev_Q04_Q04C_20`（Q04CY.evf@16243 → `func1083`）；`ev_Q04_Q04C_21`（Q04CY.evf@17342 → `func1085`）；`ev_Q04_Q04C_23`（Q04CY.evf@18441 → `func1059`）；`ev_Q04_Q04CY_28`（Q04CY.evf@27344 → `func1074`）；`ev_Q04_Q04CY_27`（Q04CY.evf@28692 → `func2009`）；`ev_Q04_Q04CY_36`（Q04CY.evf@29776 → `func2010`）；`ev_Q04_Q04CY_31`（Q04CY.evf@30860 → `func2011`）。
- `Q04/Q04H`（Q04H.bsp）：`ev_Q04_Q04H_0`（Q04H.evf@4 → `func1048`）；`ev_Q04_Q04H_2`（Q04H.evf@1085 → `func1060`）；`ev_Q04_Q04H_3`（Q04H.evf@2166 → `func1049`）；`ev_Q04_Q04H_4`（Q04H.evf@3247 → `func1057`）；`ev_Q04_Q04H_5`（Q04H.evf@4328 → `func1061`）；`ev_Q04_Q04H_6`（Q04H.evf@5409 → `func1055`）；`ev_Q04_Q04H_7`（Q04H.evf@6490 → `func1051`）；`ev_Q04_Q04H_8`（Q04H.evf@7571 → `func1053`）。
- `Q04/Q04HY`（Q04HY.bsp）：`Q04_Q04HY_init`（场景初始化）；`ev_Q04_Q04HY_0`（Q04HY.evf@4 → `func2004`）；`ev_Q04_Q04HY_1`（Q04HY.evf@1087 → `func2004`）；`ev_Q04_Q04HY_11`（Q04HY.evf@14502 → `func1073`）；`ev_Q04_Q04HY_13`（Q04HY.evf@15586 → `func1069`）。

## Q05

- `Q05/N01`（N01.bsp）：`Q05_N01b_init`（场景初始化）；`N01a/ev_Q05_N01_0`（N01a/N01a.evf@4 → `func1002`）；`N01b/ev_Q05_N01_0`（N01b/N01b.evf@4 → `func1004`）；`N01c/ev_Q05_N01_0`（N01c/N01c.evf@4 → `func1006`）。
- `Q05/N02`（N02.bsp）：`Q05_N02_init`（场景初始化）；`ev_Q05_N02_0`（N02.evf@4 → `func1008`）；`ev_Q05_N02_1`（N02.evf@1083 → `func1001`）；`ev_Q05_N02_2`（N02.evf@2178 → `func1003`）；`ev_Q05_N02_3`（N02.evf@3257 → `func1005`）。
- `Q05/N03`（N03.bsp）：`ev_Q05_N03_0`（N03.evf@4 → `func1010`）。
- `Q05/N04`（N04.bsp）：`ev_Q05_N04_1`（N04.evf@4 → `func1012`）。
- `Q05/N05`（N05.bsp）：`Q05_N05a_init`（场景初始化）；`Q05_N05b_init`（场景初始化）；`Q05_N05c_init`（场景初始化）；`N05a/ev_Q05_N05_0`（N05a/N05a.evf@4 → `func1014`）；`N05b/ev_Q05_N05_0`（N05b/N05b.evf@4 → `func1016`）；`N05c/ev_Q05_N05_0`（N05c/N05c.evf@4 → `func1018`）；`N05d/ev_Q05_N05_0`（N05d/N05d.evf@4 → `func1020`）。
- `Q05/N06`（N06.bsp）：`ev_Q05_N06_0`（N06.evf@4 → `func1022`）；`ev_Q05_N06_1`（N06.evf@1071 → `func1024`）。
- `Q05/Q05`（Q05.bsp）：`Q05_Q05_init`（场景初始化）；`ev_Q05_Q05_0`（Q05.evf@4 → `func1019`）；`ev_Q05_Q05_2`（Q05.evf@1083 → `func1027`）；`ev_Q05_Q05_3`（Q05.evf@2162 → `func1017`）；`ev_Q05_Q05_5`（Q05.evf@3241 → `func1011`）；`ev_Q05_Q05_6`（Q05.evf@4320 → `func1021`）；`ev_Q05_Q05_7`（Q05.evf@5399 → `func1023`）；`ev_Q05_Q05_8`（Q05.evf@6478 → `func1013`）；`ev_Q05_Q05_9`（Q05.evf@7557 → `func1015`）；`ev_Q05_Q05_11`（Q05.evf@8636 → `func1009`）；`ev_Q05_Q05_12`（Q05.evf@9732 → `func1007`）；`ev_Q05_Q05_13`（Q05.evf@10812 → `func1028`）；`ev_Q05_Q05_24`（Q05.evf@32127 → `func1025`）；`ev_Q05_Q05_26`（Q05.evf@33223 → `func1026`）；`ev_Q05_Q05_37`（Q05.evf@48263 → `func4100`）。
- `Q05/Q05P`（Q05P.bsp）：`Q05_Q05P_init`（场景初始化）；`ev_Q05_Q05_0`（Q05P.evf@4 → `func1019`）；`ev_Q05_Q05_2`（Q05P.evf@1083 → `func1027`）；`ev_Q05_Q05_3`（Q05P.evf@2163 → `func1017`）；`ev_Q05_Q05_5`（Q05P.evf@3242 → `func1011`）；`ev_Q05_Q05_6`（Q05P.evf@4321 → `func1021`）；`ev_Q05_Q05_7`（Q05P.evf@5400 → `func1023`）；`ev_Q05_Q05_8`（Q05P.evf@6479 → `func1013`）；`ev_Q05_Q05_9`（Q05P.evf@7558 → `func1015`）；`ev_Q05_Q05_11`（Q05P.evf@8637 → `func1009`）；`ev_Q05_Q05_12`（Q05P.evf@9717 → `func1007`）；`ev_Q05_Q05P_14`（Q05P.evf@11870 → `func1025`）；`ev_Q05_Q05P_16`（Q05P.evf@12952 → `func1026`）。

## Q06

- `Q06/Q06H`（Q06H.bsp）：`Q06_Q06H_init`（场景初始化）；`ev_Q06_Q06H_2`（Q06H.evf@4 → `func1072`）；`ev_Q06_Q06H_31`（Q06H.evf@1085 → `func2099`）。
- `Q06/Q06J`（Q06J.bsp）：`Q06_Q06J_init`（场景初始化）；`ev_Q06_Q06J_1`（Q06J.evf@4 → `func1066`）；`ev_Q06_Q06J_5`（Q06J.evf@2686 → `func2030`）；`ev_Q06_Q06J_4`（Q06J.evf@4559 → `func2031`）；`ev_Q06_Q06J_51`（Q06J.evf@7801 → `func4100`）。
- `Q06/Q06JH`（Q06JH.bsp）：`Q06_Q06JH_init`（场景初始化）。
- `Q06/Q06Q`（Q06Q.bsp）：`Q06_Q06Q_init`（场景初始化）；`ev_Q06_Q06Q_7`（Q06Q.evf@4 → `func1069`）；`ev_Q06_Q06Q_37`（Q06Q.evf@2158 → `func1065`）；`ev_Q06_Q06Q_38`（Q06Q.evf@3240 → `func1067`）；`ev_Q06_Q06Q_39`（Q06Q.evf@4322 → `func1070`）；`ev_Q06_Q06Q_40`（Q06Q.evf@5404 → `func1053`）；`ev_Q06_Q06Q_45`（Q06Q.evf@6486 → `func1071`）；`ev_Q06_Q06Q_46`（Q06Q.evf@37212 → `func2101`）；`ev_Q06_Q06Q_47`（Q06Q.evf@38294 → `func2006`）；`ev_Q06_Q06Q_48`（Q06Q.evf@39376 → `func2007`）；`ev_Q06_Q06Q_49`（Q06Q.evf@40986 → `func2008`）；`ev_Q06_Q06Q_0`（Q06Q.evf@54860 → `func1001`）；`ev_Q06_Q06Q_1`（Q06Q.evf@56469 → `func1003`）；`ev_Q06_Q06Q_9`（Q06Q.evf@58078 → `func1031`）；`ev_Q06_Q06Q_11`（Q06Q.evf@59687 → `func1027`）；`ev_Q06_Q06Q_12`（Q06Q.evf@61297 → `func1029`）；`ev_Q06_Q06Q_13`（Q06Q.evf@62907 → `func1017`）；`ev_Q06_Q06Q_15`（Q06Q.evf@64517 → `func1019`）；`ev_Q06_Q06Q_16`（Q06Q.evf@66127 → `func1021`）；`ev_Q06_Q06Q_17`（Q06Q.evf@67737 → `func1023`）；`ev_Q06_Q06Q_44`（Q06Q.evf@69347 → `func1025`）；`ev_Q06_Q06Q_19`（Q06Q.evf@70957 → `func1015`）；`ev_Q06_Q06Q_20`（Q06Q.evf@72567 → `func1013`）；`ev_Q06_Q06Q_21`（Q06Q.evf@74177 → `func1011`）；`ev_Q06_Q06Q_22`（Q06Q.evf@75787 → `func1009`）；`ev_Q06_Q06Q_23`（Q06Q.evf@77397 → `func1007`）；`ev_Q06_Q06Q_24`（Q06Q.evf@79007 → `func1049`）；`ev_Q06_Q06Q_25`（Q06Q.evf@80617 → `func1051`）；`ev_Q06_Q06Q_26`（Q06Q.evf@82227 → `func1033`）；`ev_Q06_Q06Q_27`（Q06Q.evf@83837 → `func1035`）；`ev_Q06_Q06Q_28`（Q06Q.evf@85447 → `func1037`）；`ev_Q06_Q06Q_29`（Q06Q.evf@87057 → `func1039`）；`ev_Q06_Q06Q_30`（Q06Q.evf@88667 → `func1041`）；`ev_Q06_Q06Q_31`（Q06Q.evf@90277 → `func1043`）；`ev_Q06_Q06Q_32`（Q06Q.evf@91887 → `func1045`）；`ev_Q06_Q06Q_33`（Q06Q.evf@93497 → `func1047`）；`ev_Q06_Q06Q_34`（Q06Q.evf@95107 → `func1061`）；`ev_Q06_Q06Q_35`（Q06Q.evf@96189 → `func1063`）；`ev_Q06_Q06Q_36`（Q06Q.evf@97799 → `func1055`）；`ev_Q06_Q06Q_42`（Q06Q.evf@99409 → `func1059`）；`ev_Q06_Q06Q_73`（Q06Q.evf@102611 → `func1084`）；`ev_Q06_Q06Q_75`（Q06Q.evf@104485 → `func1083`）；`ev_Q06_Q06Q_76`（Q06Q.evf@106359 → `func1085`）；`ev_Q06_Q06Q_77`（Q06Q.evf@108233 → `func1086`）；`ev_Q06_Q06Q_78`（Q06Q.evf@110107 → `func1087`）；`ev_Q06_Q06Q_175`（Q06Q.evf@113314 → `func3003`）；`ev_Q06_Q06Q_741`（Q06Q.evf@114925 → `func3004`）；`ev_Q06_Q06Q_751`（Q06Q.evf@116536 → `func3006`）；`burning01`（GameObjs.gob@1305 → `func7001`）；`burning02`（GameObjs.gob@2855 → `func7002`）；`burning03`（GameObjs.gob@4405 → `func7003`）；`burning04`（GameObjs.gob@5914 → `func7004`）。
- `Q06/Q06QY`（Q06QY.bsp）：`Q06_Q06QY_init`（场景初始化）；`ev_Q06_Q06Q_37`（Q06QY.evf@27950 → `func2105`）；`ev_Q06_Q06Q_38`（Q06QY.evf@29033 → `func1080`）；`ev_Q06_Q06Q_39`（Q06QY.evf@30116 → `func2104`）；`ev_Q06_Q06Q_45`（Q06QY.evf@33349 → `func1082`）；`ev_Q06_Q06QY_55`（Q06QY.evf@64076 → `func2013`）；`ev_Q06_Q06Q_9`（Q06QY.evf@78756 → `func1073`）；`ev_Q06_Q06Q_12`（Q06QY.evf@80366 → `func1075`）；`ev_Q06_Q06Q_22`（Q06QY.evf@81977 → `func1077`）；`ev_Q06_Q06QY_71`（Q06QY.evf@85190 → `func1085`）；`ev_Q06_Q06QY_72`（Q06QY.evf@87066 → `func1086`）；`ev_Q06_Q06QY_73`（Q06QY.evf@88942 → `func1084`）；`ev_Q06_Q06QY_74`（Q06QY.evf@90818 → `func1083`）；`ev_Q06_Q06QY_75`（Q06QY.evf@92694 → `func1087`）；`ev_Q06_Q06QY_711`（Q06QY.evf@95904 → `func3002`）；`ev_Q06_Q06QY_7112`（Q06QY.evf@98629 → `func2103`）；`burning01`（GameObjs.gob@6033 → `func7001`）；`burning02`（GameObjs.gob@7542 → `func7002`）；`burning03`（GameObjs.gob@9051 → `func7003`）；`burning04`（GameObjs.gob@10560 → `func7004`）。
- `Q06/Q06S`（Q06S.bsp）：`ev_Q06_Q06S_2`（Q06S.evf@4 → `func1068`）。
- `Q06/Q06SY`（Q06SY.bsp）：`ev_Q06_Q06S_2`（Q06SY.evf@4 → `func1081`）。
- `Q06/QN01`（QN01.bsp）：`ev_Q06_QN01_0`（QN01.evf@4 → `func1002`）。
- `Q06/QN02`（QN02.bsp）：`ev_Q06_QN02_0`（QN02.evf@4 → `func1004`）。
- `Q06/QN03`（QN03.bsp）：`Q06_QN03_init`（场景初始化）；`QN03/ev_Q06_QN03_0`（QN03/QN03.evf@4 → `func1006`）。
- `Q06/QN04`（QN04.bsp）：`ev_Q06_QN04_0`（QN04.evf@4 → `func1008`）。
- `Q06/QN05`（QN05.bsp）：`Q06_QN05_init`（场景初始化）；`ev_Q06_QN05_0`（QN05.evf@4 → `func1010`）；`ev_Q06_QN05_1`（QN05.evf@1085 → `func2004`）。
- `Q06/QN05Y`（QN05Y.bsp）：`ev_Q06_QN05_0`（QN05y.evf@4 → `func1078`）；`ev_Q06_QN05Y_2`（QN05y.evf@1086 → `func2011`）。
- `Q06/QN06`（QN06.bsp）：`ev_Q06_QN06_0`（QN06.evf@4 → `func1012`）。
- `Q06/QN07`（QN07.bsp）：`QN07a/ev_Q06_QN07_0`（QN07a/QN07a.evf@4 → `func1014`）；`QN07b/ev_Q06_QN07_0`（QN07b/QN07b.evf@4 → `func1016`）。
- `Q06/QN08`（QN08.bsp）：`QN08a/ev_Q06_QN07_0`（QN08a/QN08a.evf@4 → `func1018`）；`QN08b/ev_Q06_QN08_1`（QN08b/QN08b.evf@4 → `func1020`）；`QN08c/ev_Q06_QN08_1`（QN08c/QN08c.evf@4 → `func1022`）。
- `Q06/QN09`（QN09.bsp）：`QN09a/ev_Q06_QN09_0`（QN09a/QN09a.evf@4 → `func1024`）；`QN09b/ev_Q06_QN09_0`（QN09b/QN09b.evf@4 → `func1026`）。
- `Q06/QN10`（QN10.bsp）：`ev_Q06_QN10_0`（QN10.evf@4 → `func1028`）。
- `Q06/QN11`（QN11.bsp）：`ev_Q06_QN11_0`（QN11.evf@4 → `func1030`）。
- `Q06/QN11Y`（QN11Y.bsp）：`ev_Q06_QN11_0`（QN11y.evf@4 → `func1076`）。
- `Q06/QN12`（QN12.bsp）：`ev_Q06_QN12_0`（QN12.evf@4 → `func1032`）。
- `Q06/QN12Y`（QN12Y.bsp）：`ev_Q06_QN12_0`（QN12y.evf@4 → `func1074`）。
- `Q06/QN13`（QN13.bsp）：`ev_Q06_QN13_1`（QN13.evf@4 → `func1034`）；`ev_Q06_QN13_2`（QN13.evf@1085 → `func1036`）。
- `Q06/QN14`（QN14.bsp）：`ev_Q06_QN14_0`（QN14.evf@4 → `func1038`）；`ev_Q06_QN14_1`（QN14.evf@1085 → `func1040`）。
- `Q06/QN15`（QN15.bsp）：`ev_Q06_QN14_0`（QN15.evf@4 → `func1042`）；`ev_Q06_QN14_1`（QN15.evf@1085 → `func1044`）。
- `Q06/QN16`（QN16.bsp）：`ev_Q06_QN14_0`（QN16.evf@4 → `func1046`）；`ev_Q06_QN14_1`（QN16.evf@1085 → `func1048`）。
- `Q06/QN17`（QN17.bsp）：`ev_Q06_QN14_0`（QN17.evf@4 → `func1050`）；`ev_Q06_QN14_1`（QN17.evf@1085 → `func1052`）。
- `Q06/QN18`（QN18.bsp）：`ev_Q06_QN18_0`（QN18.evf@4 → `func1054`）。
- `Q06/QN19`（QN19.bsp）：`ev_Q06_QN19_0`（QN19.evf@4 → `func1056`）。
- `Q06/QN20`（QN20.bsp）：`ev_Q06_QN20_0`（QN20.evf@4 → `func1060`）。
- `Q06/QN21`（QN21.bsp）：`ev_Q06_QN21_0`（QN21.evf@4 → `func1062`）。
- `Q06/QN22`（QN22.bsp）：`ev_Q06_QN22_0`（QN22.evf@4 → `func1064`）。

## Q07

- `Q07/N02`（N02.bsp）：`Q07_N02_init`（场景初始化）；`ev_Q07_N03_0`（N02.evf@4 → `func1004`）。
- `Q07/N03`（N03.bsp）：`Q07_N03b_init`（场景初始化）；`Q07_N03c_init`（场景初始化）；`N03a/ev_Q07_N03_0`（N03a/N03a.evf@4 → `func1006`）；`N03b/ev_Q07_N03_0`（N03b/N03b.evf@4 → `func1008`）；`N03c/ev_Q07_N03_0`（N03c/N03c.evf@4 → `func1010`）。
- `Q07/Q07`（Q07.bsp）：`Q07_Q07_init`（场景初始化）；`ev_Q07_Q07_1`（Q07.evf@4 → `func1003`）；`ev_Q07_Q07_2`（Q07.evf@1083 → `func1005`）；`ev_Q07_Q07_3`（Q07.evf@2162 → `func1007`）；`ev_Q07_Q07_4`（Q07.evf@3241 → `func1012`）；`ev_Q07_Q07_5`（Q07.evf@4320 → `func1009`）；`ev_Q07_Q07_6`（Q07.evf@5399 → `func1013`）；`ev_Q07_Q07_8`（Q07.evf@6478 → `func1011`）。

## Q08

- `Q08/Q08`（Q08.bsp）：`Q08_Q08_init`（场景初始化）；`ev_Q08_Q08_0`（Q08.evf@4 → `func2004`）；`ev_Q08_Q08_2`（Q08.evf@1083 → `func1001`）。

## Q09

- `Q09/N01`（N01.bsp）：`N01/ev_Q09_N01_0`（N01/N01.evf@4 → `func1002`）；`N01/ev_Q09_N01_1`（N01/N01.evf@1083 → `func1003`）；`N01/ev_Q09_N01_2`（N01/N01.evf@2162 → `func1005`）；`N01Y/ev_Q09_N01_0`（N01Y/N01Y.evf@4 → `func1002`）；`N01Y/ev_Q09_N01_1`（N01Y/N01Y.evf@1083 → `func1003`）；`N01Y/ev_Q09_N01_2`（N01Y/N01Y.evf@2162 → `func1005`）。
- `Q09/N02`（N02.bsp）：`N02a/ev_Q09_N02_0`（N02a/N02a.evf@4 → `func1004`）；`N02b/ev_Q09_N02_0`（N02b/N02b.evf@4 → `func1006`）。
- `Q09/N03`（N03.bsp）：`ev_Q09_N03_1`（N03.evf@4 → `func1008`）。
- `Q09/N05`（N05.bsp）：`N05/ev_Q09_N05_0`（N05/N05.evf@4 → `func1010`）；`N05Y/ev_Q09_N05_0`（N05Y/N05Y.evf@4 → `func1010`）。
- `Q09/N06`（N06.bsp）：`Q09_N06_init`（场景初始化）；`ev_Q09_N06_2`（N06.evf@4 → `func1012`）。
- `Q09/N09`（N09.bsp）：`Q09_N09c_init`（场景初始化）；`N09a/ev_Q09_N09_0`（N09a/N09a.evf@4 → `func1014`）；`N09b/ev_Q09_N09_0`（N09b/N09b.evf@4 → `func1016`）；`N09c/ev_Q09_N09_0`（N09c/N09c.evf@4 → `func1018`）。
- `Q09/N10`（N10.bsp）：`Q09_N10b_init`（场景初始化）；`N10a/ev_Q09_N10_1`（N10a/N10a.evf@4 → `func1020`）；`N10a/ev_Q09_N10_2`（N10a/N10a.evf@1083 → `func1022`）；`N10b/ev_Q09_N10_1`（N10b/N10b.evf@4 → `func1024`）；`N10b/ev_Q09_N10_2`（N10b/N10b.evf@1083 → `func1026`）。
- `Q09/N11`（N11.bsp）：`Q09_N11a_init`（场景初始化）；`N11a/ev_Q09_N11_0`（N11a/N11a.evf@4 → `func1028`）；`N11b/ev_Q09_N11_0`（N11b/N11b.evf@4 → `func1030`）。
- `Q09/Q09`（Q09.bsp）：`Q09_Q09_init`（场景初始化）；`ev_Q09_Q09_0`（Q09.evf@4 → `func1015`）；`ev_Q09_Q09_1`（Q09.evf@1083 → `func1013`）；`ev_Q09_Q09_2`（Q09.evf@2162 → `func1001`）；`ev_Q09_Q09_3`（Q09.evf@3241 → `func1031`）；`ev_Q09_Q09_4`（Q09.evf@4320 → `func1007`）；`ev_Q09_Q09_5`（Q09.evf@5399 → `func1011`）；`ev_Q09_Q09_6`（Q09.evf@6478 → `func1017`）；`ev_Q09_Q09_7`（Q09.evf@7573 → `func1021`）；`ev_Q09_Q09_8`（Q09.evf@8652 → `func1019`）；`ev_Q09_Q09_9`（Q09.evf@9731 → `func1027`）；`ev_Q09_Q09_10`（Q09.evf@10810 → `func1023`）；`ev_Q09_Q09_11`（Q09.evf@11890 → `func1029`）；`ev_Q09_Q09_12`（Q09.evf@12970 → `func1025`）；`ev_Q09_Q09_13`（Q09.evf@14050 → `func1009`）；`ev_Q09_Q09_14`（Q09.evf@15130 → `func1033`）；`ev_Q09_Q09_15`（Q09.evf@16210 → `func1034`）；`ev_Q09_Q09_16`（Q09.evf@17290 → `func1035`）；`ev_Q09_Q09_18`（Q09.evf@18370 → `func1036`）。
- `Q09/Q09Y`（Q09Y.bsp）：`ev_Q09_Q09_2`（Q09Y.evf@2148 → `func1001`）；`ev_Q09_Q09_7`（Q09Y.evf@7531 → `func1021`）；`ev_Q09_Q09_8`（Q09Y.evf@8610 → `func1019`）；`ev_Q09_Q09_9`（Q09Y.evf@9690 → `func1027`）；`ev_Q09_Q09_10`（Q09Y.evf@10770 → `func1023`）；`ev_Q09_Q09_11`（Q09Y.evf@11850 → `func1029`）；`ev_Q09_Q09_12`（Q09Y.evf@12931 → `func1025`）；`ev_Q09_Q09_13`（Q09Y.evf@14012 → `func1009`）；`ev_Q09_Q09_16`（Q09Y.evf@17238 → `func1035`）；`ev_Q09_Q09_18`（Q09Y.evf@18318 → `func1036`）。

## Q10

- `Q10/N01`（N01.bsp）：`ev_Q10_N01_0`（N01.evf@4 → `func1002`）。
- `Q10/N02`（N02.bsp）：`ev_Q10_N02_0`（N02.evf@4 → `func1004`）。
- `Q10/N03`（N03.bsp）：`ev_Q10_N03_0`（N03.evf@4 → `func1006`）。
- `Q10/N04`（N04.bsp）：`ev_Q10_N04_0`（N04.evf@4 → `func1008`）。
- `Q10/N05`（N05.bsp）：`Q10_N05_init`（场景初始化）；`ev_Q10_N05_0`（N05.evf@4 → `func1030`）；`ev_Q10_N05_2`（N05.evf@1347 → `func1010`）；`ev_Q10_N05_7`（N05.evf@2690 → `func1032`）；`ev_Q10_N05_8`（N05.evf@4297 → `func1034`）。
- `Q10/N06`（N06.bsp）：`N06a/ev_Q10_N07_0`（N06a/N06a.evf@4 → `func1012`）；`N06b/ev_Q10_N06_0`（N06b/N06b.evf@4 → `func1014`）；`N06c/ev_Q10_N06_0`（N06c/N06c.evf@4 → `func1016`）；`N06d/ev_Q10_N06_0`（N06d/N06d.evf@4 → `func1018`）。
- `Q10/N07`（N07.bsp）：`N07a/ev_Q10_N07_0`（N07a/N07a.evf@4 → `func1020`）；`N07b/ev_Q10_N07_0`（N07b/N07b.evf@4 → `func1022`）；`N07c/ev_Q10_N07_0`（N07c/N07c.evf@4 → `func1024`）；`N07d/ev_Q10_N07_0`（N07d/N07d.evf@4 → `func1026`）；`N07e/ev_Q10_N07_0`（N07e/N07e.evf@4 → `func1028`）。
- `Q10/Q10`（Q10.bsp）：`Q10_Q10_init`（场景初始化）；`ev_Q10_Q10_0`（Q10.evf@4 → `func1011`）；`ev_Q10_Q10_1`（Q10.evf@1611 → `func1013`）；`ev_Q10_Q10_3`（Q10.evf@3218 → `func1015`）；`ev_Q10_Q10_4`（Q10.evf@4297 → `func1005`）；`ev_Q10_Q10_5`（Q10.evf@5376 → `func1029`）；`ev_Q10_Q10_6`（Q10.evf@6455 → `func1009`）；`ev_Q10_Q10_7`（Q10.evf@7550 → `func1033`）；`ev_Q10_Q10_8`（Q10.evf@8629 → `func1031`）；`ev_Q10_Q10_10`（Q10.evf@10811 → `func1019`）；`ev_Q10_Q10_11`（Q10.evf@11891 → `func1021`）；`ev_Q10_Q10_12`（Q10.evf@12971 → `func1023`）；`ev_Q10_Q10_13`（Q10.evf@14051 → `func1001`）；`ev_Q10_Q10_14`（Q10.evf@15131 → `func1003`）；`ev_Q10_Q10_15`（Q10.evf@16211 → `func1017`）；`ev_Q10_Q10_16`（Q10.evf@17291 → `func1025`）；`ev_Q10_Q10_17`（Q10.evf@18371 → `func1027`）；`ev_Q10_Q10_18`（Q10.evf@19451 → `func1035`）；`ev_Q10_Q10_19`（Q10.evf@20531 → `func2002`）；`ev_Q10_Q10_20`（Q10.evf@22139 → `func2003`）；`ev_Q10_Q10_27`（Q10.evf@25171 → `func1036`）；`ev_Q10_Q10_22`（Q10.evf@26251 → `func1037`）；`ev_Q10_Q10_24`（Q10.evf@27595 → `func1038`）；`ev_Q10_Q10_26`（Q10.evf@28675 → `func1039`）；`ev_Q10_Q10_28`（Q10.evf@29755 → `func1041`）；`ev_Q10_Q10_30`（Q10.evf@30835 → `func1040`）。

## Q11

- `Q11/Q11W`（Q11W.bsp）：`Q11_Q11W_init`（场景初始化）；`ev_Q11_Q11W_0`（Q11W.evf@4 → `func1011`）；`ev_Q11_Q11W_1`（Q11W.evf@1085 → `func1013`）；`ev_Q11_Q11W_2`（Q11W.evf@2166 → `func1009`）；`ev_Q11_Q11W_3`（Q11W.evf@3247 → `func1003`）；`ev_Q11_Q11W_4`（Q11W.evf@4328 → `func1005`）；`ev_Q11_Q11W_6`（Q11W.evf@5409 → `func1007`）；`ev_Q11_Q11W_7`（Q11W.evf@6506 → `func1001`）；`ev_Q11_Q11W_8`（Q11W.evf@7587 → `func1018`）；`ev_Q11_Q11W_9`（Q11W.evf@8668 → `func1019`）；`ev_Q11_Q11W_10`（Q11W.evf@9749 → `func1020`）；`ev_Q11_Q11W_11`（Q11W.evf@10831 → `func1021`）；`ev_Q11_Q11W_14`（Q11W.evf@11913 → `func1015`）；`ev_Q11_Q11W_19`（Q11W.evf@16823 → `func2002`）。
- `Q11/Q11Z`（Q11Z.bsp）：`Q11_Q11Z_init`（场景初始化）；`ev_Q11_Q11Z_2`（Q11Z.evf@4 → `func1016`）；`ev_Q11_Q11Z_4`（Q11Z.evf@1085 → `func1017`）；`ev_Q11_Q11Z_1`（Q11Z.evf@3750 → `func2003`）。
- `Q11/WN01`（WN01.bsp）：`ev_Q11_WN01_0`（WN01.evf@4 → `func1002`）。
- `Q11/WN02`（WN02.bsp）：`ev_Q11_WN02_0`（WN02.evf@4 → `func1004`）。
- `Q11/WN03`（WN03.bsp）：`ev_Q11_WN03_0`（WN03.evf@4 → `func1006`）。
- `Q11/WN04`（WN04.bsp）：`ev_Q11_WN04_1`（WN04.evf@4 → `func1008`）。
- `Q11/WN05`（WN05.bsp）：`WN05a/ev_Q11_WN05_0`（WN05a/WN05a.evf@4 → `func1010`）；`WN05b/ev_Q11_WN05_0`（WN05b/WN05b.evf@4 → `func1012`）；`WN05c/ev_Q11_WN05_0`（WN05c/WN05c.evf@4 → `func1014`）。

## Q12

- `Q12/Q12`（Q12.bsp）：`Q12_Q12_init`（场景初始化）。

## Q13

- `Q13/N01`（N01.bsp）：`ev_Q13_N01_0`（N01.evf@4 → `func1002`）。
- `Q13/N02`（N02.bsp）：`ev_Q13_N02_0`（N02.evf@4 → `func1004`）。
- `Q13/N03`（N03.bsp）：`ev_Q13_N03_0`（N03.evf@4 → `func1006`）。
- `Q13/N041`（N041.bsp）：`ev_Q13_N041_0`（N041.evf@4 → `func1008`）；`ev_Q13_N041_1`（N041.evf@1073 → `func1009`）。
- `Q13/N042`（N042.bsp）：`ev_Q13_N042_0`（N042.evf@4 → `func1010`）。
- `Q13/N05`（N05.bsp）：`ev_Q13_N05_0`（N05.evf@4 → `func1012`）。
- `Q13/N06`（N06.bsp）：`ev_Q13_N06_0`（N06.evf@4 → `func1014`）。
- `Q13/N07`（N07.bsp）：`N07a/ev_Q13_N07_0`（N07a/N07a.evf@4 → `func1016`）；`N07b/ev_Q13_N07_0`（N07b/N07b.evf@4 → `func1018`）；`N07c/ev_Q13_N07_0`（N07c/N07c.evf@4 → `func1020`）。
- `Q13/N08`（N08.bsp）：`N08a/ev_Q13_N08_0`（N08a/N08a.evf@4 → `func1022`）；`N08b/ev_Q13_N08_0`（N08b/N08b.evf@4 → `func1024`）；`N08c/ev_Q13_N08_0`（N08c/N08c.evf@4 → `func1026`）；`N08d/ev_Q13_N08_0`（N08d/N08d.evf@4 → `func1028`）。
- `Q13/Q13`（Q13.bsp）：`Q13_Q13_init`（场景初始化）；`ev_Q13_Q13_0`（Q13.evf@4 → `func1029`）；`ev_Q13_Q13_1`（Q13.evf@1083 → `func1013`）；`ev_Q13_Q13_2`（Q13.evf@2162 → `func1001`）；`ev_Q13_Q13_3`（Q13.evf@3241 → `func1019`）；`ev_Q13_Q13_4`（Q13.evf@4320 → `func1027`）；`ev_Q13_Q13_6`（Q13.evf@5399 → `func1007`）；`ev_Q13_Q13_7`（Q13.evf@6478 → `func1025`）；`ev_Q13_Q13_8`（Q13.evf@7557 → `func1023`）；`ev_Q13_Q13_9`（Q13.evf@8636 → `func1003`）；`ev_Q13_Q13_10`（Q13.evf@9715 → `func1017`）；`ev_Q13_Q13_11`（Q13.evf@10795 → `func1011`）；`ev_Q13_Q13_12`（Q13.evf@11875 → `func1021`）；`ev_Q13_Q13_13`（Q13.evf@12955 → `func1005`）；`ev_Q13_Q13_14`（Q13.evf@14035 → `func1015`）；`ev_Q13_Q13_15`（Q13.evf@15115 → `func2002`）；`ev_Q13_Q13_43`（Q13.evf@20203 → `func1030`）；`ev_Q13_Q13_212`（Q13.evf@21283 → `func3001`）。

## Q14

- `Q14/BN01`（BN01.bsp）：`Q14_BN01_init`（场景初始化）；`ev_Q14_BN01_0`（BN01.evf@4 → `func1002`）。
- `Q14/BN02`（BN02.bsp）：`Q14_BN02_init`（场景初始化）；`ev_Q14_BN02_0`（BN02.evf@4 → `func1004`）。
- `Q14/BN03`（BN03.bsp）：`ev_Q14_BN03_0`（BN03.evf@4 → `func1006`）。
- `Q14/BN04`（BN04.bsp）：`ev_Q14_BN04_0`（BN04.evf@4 → `func1008`）。
- `Q14/BN05`（BN05.bsp）：`ev_Q14_BN05_0`（BN05.evf@4 → `func1010`）。
- `Q14/BN06`（BN06.bsp）：`Q14_BN06_init`（场景初始化）；`ev_Q14_BN06_1`（BN06.evf@4 → `func1012`）。
- `Q14/BN07`（BN07.bsp）：`Q14_BN07a_init`（场景初始化）；`Q14_BN07b_init`（场景初始化）；`Q14_BN07c_init`（场景初始化）；`Q14_BN07e_init`（场景初始化）；`BN07a/ev_Q14_BN07_0`（BN07a/BN07a.evf@4 → `func1014`）；`BN07b/ev_Q14_BN07_0`（BN07b/BN07b.evf@4 → `func1016`）；`BN07c/ev_Q14_BN07_0`（BN07c/BN07c.evf@4 → `func1018`）；`BN07d/ev_Q14_BN07_0`（BN07d/BN07d.evf@4 → `func1020`）；`BN07e/ev_Q14_BN07_0`（BN07e/BN07e.evf@4 → `func1022`）。
- `Q14/BN08`（BN08.bsp）：`Q14_BN08a_init`（场景初始化）；`Q14_BN08b_init`（场景初始化）；`Q14_BN08c_init`（场景初始化）；`BN08a/ev_Q14_BN08_4`（BN08a/BN08a.evf@4 → `func1024`）；`BN08b/ev_Q14_BN08_0`（BN08b/BN08b.evf@4 → `func1026`）；`BN08c/ev_Q14_BN08_0`（BN08c/BN08c.evf@4 → `func1028`）；`BN08d/ev_Q14_BN08_0`（BN08d/BN08d.evf@4 → `func1030`）。
- `Q14/LN01`（LN01.bsp）：`Q14_LN01_init`（场景初始化）；`ev_Q14_LN01_2`（LN01.evf@4 → `func1040`）。
- `Q14/Q14B`（Q14B.bsp）：`Q14_Q14B_init`（场景初始化）；`ev_Q14_Q14B_0`（Q14B.evf@4 → `func1023`）；`ev_Q14_Q14B_1`（Q14B.evf@1085 → `func1005`）；`ev_Q14_Q14B_2`（Q14B.evf@2166 → `func1025`）；`ev_Q14_Q14B_3`（Q14B.evf@3247 → `func1027`）；`ev_Q14_Q14B_4`（Q14B.evf@4328 → `func1003`）；`ev_Q14_Q14B_5`（Q14B.evf@5409 → `func1013`）；`ev_Q14_Q14B_7`（Q14B.evf@6490 → `func1015`）；`ev_Q14_Q14B_8`（Q14B.evf@7571 → `func1009`）；`ev_Q14_Q14B_9`（Q14B.evf@8652 → `func1017`）；`ev_Q14_Q14B_10`（Q14B.evf@9733 → `func1029`）；`ev_Q14_Q14B_11`（Q14B.evf@10815 → `func1032`）；`ev_Q14_Q14B_12`（Q14B.evf@11897 → `func1001`）；`ev_Q14_Q14B_13`（Q14B.evf@12979 → `func1019`）；`ev_Q14_Q14B_14`（Q14B.evf@14061 → `func1007`）；`ev_Q14_Q14B_15`（Q14B.evf@15143 → `func1021`）；`ev_Q14_Q14B_16`（Q14B.evf@16225 → `func1011`）；`ev_Q14_Q14B_19`（Q14B.evf@21033 → `func1036`）；`ev_Q14_Q14B_20`（Q14B.evf@22115 → `func1038`）；`ev_Q14_Q14B_21`（Q14B.evf@24837 → `func2010`）；`map03`（Q14B.evf@25919 → `func7502`）；`map04`（Q14B.evf@26992 → `func7501`）；`map02`（Q14B.evf@28065 → `func7500`）；`map01`（Q14B.evf@29138 → `func7501`）。
- `Q14/Q14L`（Q14L.bsp）：`ev_Q14_Q14L_0`（Q14L.evf@4 → `func1041`）；`ev_Q14_Q14L_2`（Q14L.evf@1101 → `func1037`）；`ev_Q14_Q14L_3`（Q14L.evf@3558 → `func1039`）。
- `Q14/Q14W`（Q14W.bsp）：`Q14_Q14W_init`（场景初始化）；`ev_Q14_Q14W_3`（Q14W.evf@1070 → `func1035`）。
