# 代码来源与依赖

| 组件 | 版本与用途 | 说明 |
| --- | --- | --- |
| Astra | `@astra/engine` 0.33.0，项目锁定的运行库 | 当前使用 `vendor/astra-engine-0.33.0.tgz`，保留旧包用于历史复查，未纳入引擎工作树、研究样例或资源库。包的使用范围由引擎权利人决定 |
| Three.js | 0.188.0，WebGL、glTF 和预览控制器 | [MIT 原文](licenses/Three-MIT.txt) · [OrbitControls 来源及校验](src/preview/vendor/README.md)。包内含本项目使用的模块子集 |
| OpenPAL4 | [参考提交 d9eb731](https://github.com/betesla/OpenPAL4/tree/d9eb73104880cbe98c31d486777d3ac1dbec2fda) | 项目自有代码采用 [GPL-3.0-or-later](licenses/GPL-3.0.txt)，详细范围见[上游说明](https://github.com/betesla/OpenPAL4/blob/d9eb73104880cbe98c31d486777d3ac1dbec2fda/docs/LICENSING.md) |
| miniLZO | 2.09，OpenPAL4 使用的压缩库 | Copyright (C) 1996–2015 Markus Franz Xaver Johannes Oberhumer. All Rights Reserved. [GPL-2.0-or-later](licenses/GPL-2.0.txt) |

## 移植记录

2026-12-30，Pal4Dos 将 OpenPAL4 的部分包读取、角色和动画读取实现改写为 Python，按本项目的本地资料核对与 GLB 转换需求裁剪。对应源文件为 [pal4_cpk.py](tools/pal4_cpk.py) 和 [pal4_rw.py](tools/pal4_rw.py)，各文件开头列出了上游路径。这两份移植遵循 GPL-3.0-or-later，涉及 miniLZO 的部分保留其上游声明。相关程序不提供担保。预览和 UI 样本工具还会调用单独克隆的 OpenPAL4 中的数据库、特效读取脚本。

## 仓库边界

以上说明对应所列组件。仓库不附原版游戏资源、原版客户端、玩家数据或生成的含资源页面。文档引用本机路径是为了复现开发过程。重新生成的演示包含本机游戏素材，应留在本机。
