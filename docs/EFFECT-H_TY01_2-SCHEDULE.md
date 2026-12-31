# H_TY01_2 · 60Hz 任务调度采样

按 `GomTaskContainer::Update` 的等待→运行→结束 phase 与 wait_mode 1/2/3 规则模拟；只算时间，不应用对象状态。

## H_TY01_2 · 63 帧 / 1.05 秒

| object | task | start(s) | finish(s) |
| ---: | --- | ---: | ---: |
| 0 | PlayEffectTask | 0.016667 | 0.033333 |
| 0 | StopEffectTask | 1.033333 | 1.050000 |
| 0 | MessageTask | 0.016667 | 0.033333 |
| 1 | PlaySound3DTask | 0.016667 | 0.033333 |

## H_TY01_2.1 · 75 帧 / 1.25 秒

| object | task | start(s) | finish(s) |
| ---: | --- | ---: | ---: |
| 0 | ShowobjTask | 0.016667 | 0.033333 |
| 0 | ScaleTask | 0.016667 | 0.333333 |
| 0 | ChangeColorTask | 0.116667 | 0.333333 |
| 0 | HideobjTask | 0.333333 | 0.350000 |
| 1 | ShowobjTask | 0.016667 | 0.033333 |
| 1 | ScaleTask | 0.016667 | 0.233333 |
| 1 | ChangeColorTask | 0.016667 | 0.333333 |
| 1 | HideobjTask | 0.333333 | 0.350000 |
| 2 | ShowobjTask | 0.016667 | 0.033333 |
| 2 | ScaleTask | 0.016667 | 0.333333 |
| 2 | ChangeColorTask | 0.016667 | 0.233333 |
| 2 | HideobjTask | 0.233333 | 0.250000 |
| 3 | ShowobjTask | 0.016667 | 0.033333 |
| 3 | ScaleTask | 0.016667 | 0.233333 |
| 3 | HideobjTask | 0.233333 | 0.250000 |
| 4 | ShowobjTask | 0.016667 | 0.033333 |
| 4 | ScaleTask | 0.016667 | 0.233333 |
| 4 | ChangeColorTask | 0.116667 | 0.333333 |
| 4 | HideobjTask | 0.333333 | 0.350000 |
| 5 | ShowobjTask | 0.016667 | 0.033333 |
| 5 | RumpShahdowTask | 0.033333 | 0.350000 |
| 5 | ScaleTask | 0.016667 | 0.333333 |
| 5 | RotateTask | 0.016667 | 0.333333 |
| 5 | ChangeColorTask | 0.216667 | 0.433333 |
| 5 | HideobjTask | 0.433333 | 0.450000 |
| 6 | ShowobjTask | 0.116667 | 0.133333 |
| 6 | DecressTask | 0.233333 | 1.233333 |
| 6 | HideobjTask | 1.233333 | 1.250000 |
