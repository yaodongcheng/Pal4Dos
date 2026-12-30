# Pal4Dos

用 Astra 做一场可重复游玩的三维仙侠战术战斗。角色和技能以用户提供的《仙剑奇侠传四》素材为基础，允许适当调整材质。场景由 Astra 自主构建，战斗机制参考《神界：原罪 2》。项目名中的 DOS 指 Divinity: Original Sin。

**2026-12-30 · P03.2 松溪渡已可本机游玩。** 双击 [dist/Pal4Dos.html](dist/Pal4Dos.html) 离线运行。开局按 3 点木桥对面的归邪，左键点地走位，空格结束行动。按 R 回全景，按住 Alt 查看血条，点击小地图定位。右上角「?」打开战法，可调速、切换材质、关闭出手跟随或自动对战。含本机游戏资产，仅供本地研发。

## 从源码开始

仓库仅保存源码、测试、文档和离线代码依赖。原版游戏数据、生成的 HTML 和截图只在构建过的本机存在。新环境先读[复现步骤和研发经验](docs/LESSONS.md)。只想核对战斗规则时，安装 Node.js 22.14 或更高版本后即可运行以下命令。

```powershell
npm ci --offline --ignore-scripts --no-audit --no-fund
node --test tests/battle.test.mjs
```

## 文档

- [战斗操作、构建与验证记录](docs/P03-BATTLE.md)含实测截图、依赖说明和当前限制。

- [研发进展与下一步](docs/PROGRESS.md)记录已确认的方向、待验证事项和拟议里程碑。
- [角色资产核查](docs/P01-ACTOR.md)记录本机资源、OpenPAL4 源码证据、测试命令和验收条件。
- [原始资源提取](docs/P01-EXTRACTION.md)记录 CPK 读取方法、已解出的五包角色相关资源、校验证据和未完成边界。
- [原版招式 UI 与飞羽箭特效资源](docs/P01-UI-EFFECTS.md)记录新解的 ui.cpk 514 个文件、原版战斗操作栏与招式图标、H_TY01_2.eft 依赖和资源级对照样本。
- [角色原生预览](docs/P01-PREVIEW.md)记录四名主角的本地 HTML 三维查看器、DFF/ANM 到 GLB 的预览转换、运行方法与未覆盖范围。
- [开发约定](AGENTS.md)说明项目与 Astra、OpenPAL4 的边界。

本机的 [OpenPAL4](https://github.com/betesla/OpenPAL4/tree/d9eb73104880cbe98c31d486777d3ac1dbec2fda) 是独立克隆的参考仓库。依赖版本和来源见[第三方说明](THIRD_PARTY.md)。本项目用 `npm run build` 生成战场和离线单页，调试多文件版可执行 `npm start`。
