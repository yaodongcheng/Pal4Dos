# Pal4Dos 开发约定

先读 [上级 Astra 游戏工程约定](../AGENTS.md)、[项目说明](README.md) 和 [进展](docs/PROGRESS.md)。引擎同步遵循 [Astra 同步规则](../../Astra/docs/engine-plan.md#引擎与项目同步规则)。

- 开工和交接运行 `node D:\Astra\tools\astra.js status`。新增能力先查 `npm --prefix D:\Astra run search -- 关键词`，核对项目实际锁定版本、公开接口和已有样例。
- 游戏使用锁定包。通用能力或缺陷能独立测试时在 Astra 处理并回接验证。游戏规则、角色映射、参数和专属素材留在本项目。待提炼或待接入事项记在 [PROGRESS](docs/PROGRESS.md) 的 Astra 待办。
- `OpenPAL4/` 是独立参考仓库。保留其工作树，不把它、Steam 安装目录或 Astra 工作树作为游戏运行依赖。原始资料、测试素材和可交付内容分开管理。
- 分开记录源码发现、自动测试、实机画面和用户验收。角色替代方案未获确认，不用测试木偶代替角色验收。
