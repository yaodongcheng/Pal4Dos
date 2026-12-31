# 仙剑四 · 原窗口页签与文字

## 总纲 V1.0 界面图册

[离线图册](.local/V1-UI.html)　·　[逐页开发索引](ui/V1-INDEX.md)　·　[设计总纲](COMBAT-DESIGN.md)

199 个画面分为 176 个设计样稿和 23 张项目历史留档。按左右方向键翻页，按姓名、技能名或编号检索。点「看大图」隐藏图册目录，Esc 返回。每个画面有固定链接、对应章节和相关状态。交付开发时请附具体链接。

| 开发范围 | 建议核对顺序 | 落地要求 |
|---|---|---|
| 人物与装备 | [属性](.local/V1-UI.html#hero0) → [武的来源](.local/V1-UI.html#origin) → [换装](.local/V1-UI.html#gear) → [注灵](.local/V1-UI.html#forge) | 武防速运灵只读。换装列明损失的招式和注灵变化。 |
| 成长 | [四人感悟](.local/V1-UI.html#talent0) → [首发对照](.local/V1-UI.html#try) → [重置](.local/V1-UI.html#reset) | 每人三支，每支三阶。感悟和仙灵点分别记账。 |
| 行囊与仙术 | [剑匣](.local/V1-UI.html#gift) → [入包](.local/V1-UI.html#picked) → [书册提示](.local/V1-UI.html#study) → [右键菜单](.local/V1-UI.html#confirm) → [已学](.local/V1-UI.html#learned) → [换人缺书](.local/V1-UI.html#missing) | 区分个人已学和全队藏书。缺父术、缺累计、缺点、神不足和快捷栏满分别提示。 |
| 战场 | [待命](.local/V1-UI.html#idle) → [雷咒](.local/V1-UI.html#shock) → [移开队友](.local/V1-UI.html#safe) → [战报](.local/V1-UI.html#history) | 保留队列、罗盘、头像、六颗行动珠和原快捷栏。核对定力、精气神、友伤和传导路线。 |
| 状态与环境 | [地面检查](.local/V1-UI.html#land) → [未破定](.local/V1-UI.html#cold) → [首领抗控](.local/V1-UI.html#ice) → [清醒](.local/V1-UI.html#clear) | 地面、空气和人物状态独立。分清破定、控制与免疫。 |
| 剧情与结算 | [历史与跳过](.local/V1-UI.html#talklog) → [入场](.local/V1-UI.html#seam) → [参战名单](.local/V1-UI.html#spectate) → [战果](.local/V1-UI.html#won) → [回到对白](.local/V1-UI.html#ending) | 跳过与重试不得重复发放物品和成长。 |
| 逐招与演出 | [落星式](.local/V1-UI.html#skill5502) → [蓄力](.local/V1-UI.html#charge) → [脱离](.local/V1-UI.html#release) → [命中](.local/V1-UI.html#hit) → [收束](.local/V1-UI.html#fade) | 逐招页来自第 11 章。演出阶段用既有剑技静帧举例，未逐招播放动画或音频。 |

**证据范围**　设计样稿沿用原窗口与战斗样式，在图册内切换预设场景。人物、五灵、战斗可采用不同等级的独立示例。图册不写存档、不结算战斗。部分规则用日志书页说明，历史留档可能仍有旧双甲。25 条专属记录含被动，另有 30 条仙术和 12 条敌方记录。敌方暂用相近图标，原表待核项保留。浏览器检查不代替美术评阅或用户验收。

**本机重建**　保留本地素材、历史留档和采样缓存。在项目根运行 `python -B docs/ui/atlas.py` 生成内嵌素材的离线 HTML，再运行 `node docs/ui/verify.mjs` 输出索引和抽样截图。更新原窗口模板时先运行 `python docs/ui/build.py` 和 `node docs/ui/extract.mjs`。需要重取战场与模型时用本机战斗包运行 `node docs/ui/capture-art.mjs`。图册和截图仅保存在本机。

### 学书交互与投放

[琼华实机](.local/books/menu.jpg)沿用背包物品右键菜单。第一项学习技能并显示学习者，下方为转交、可用时的拆分、取消。不可学时首项禁用，列出原因。五灵页只查看，K 管理技能。主线不沿用琼华剑匣和开局发书配置。

图册中的 [剑匣入包](.local/V1-UI.html#picked) 可在同一页连续试学两招，先学冰咒再学雨润。该页采用琼华 10 点预算。其余页面按各自状态独立展示，切页不继承试点操作。图册与琼华共用 [学习条件](../src/battle/learning.mjs)，取材于 [原表字段](HERO-SKILLS.json)。

## 先前的原窗口试演

[打开人物页](ui/index.html#i)　·　[感悟](ui/index.html#g)　·　[五灵](ui/index.html#k)　·　[特技](ui/index.html#t)　·　[状态](ui/index.html#s)　·　[卷云台战斗](ui/index.html#b)　·　[十组同坐标对照](.local/ui/compare.html#9)

**用户要求**　保留项目已有的战术游戏界面风格和控件布局。新规则优先放进原有页签、条目、提示和战报。独立暗色三栏稿已打回，不作为实现依据。当前为原窗口试演，尚待评阅。

## 保持哪些控件

沿用 [真实窗口](../src/battle/windows.mjs)、[窗口样式](../src/battle/windows.css)、[战斗 HUD](../src/battle/hud.mjs) 和 [战斗样式](../src/battle/battle.css)。试演没有附加样式表。人物窗与物品栏贴左右两侧，中央露出战场。保留姓名栏、银色页签、装备预览与四个槽位、七类图标、全部、整理、排序、分包折叠和每行 11 格。角色原有旋转与查看立绘操作保持。

| 原位置 | 新页签 | 纸面文字和操作 |
|---|---|---|
| 1 | 属性 | 武、防、速、运、灵只读。悬停看作用。纸面下方列精气神和定力上限、移动与点数。正式接入后在原提示里按等级、装备、注灵、临时状态列来源。 |
| 2 | 感悟 | 每人三支入门选择，沿用行末小加减键。悬停看被动条件和收益。试算可以退点，完整分支见总纲第 06 章。 |
| 3 | 五灵 | 列水、火、雷、风、土与已习仙术。只读个人投入与仙灵点，背包分类只筛选物品。 |
| 4 | 特技 | 列本人招式、被动和原招气耗。悬停看战术作用。 |
| 5 | 状态 | 列本场实际精、行动、装备、控制和增减状态。过渡期保留实战实际使用的物甲与法甲。 |

## 战斗提示

保留左侧队伍、顶部行动序列、目标框、罗盘、资源槽、六颗行动珠、菜单、翻页、29 格快捷栏和结束回合。用已有技能浮窗写原招气耗或神耗，瞄准时在招式和 AP 旁增加同一条短文。没有额外确认卡或常驻试算面板。

正式切换总纲规则时，原资源框下层保留精，上方两槽显示气和神。定力放入原有目标详情与状态行。费用与命中收益分开显示。例「雷咒　2 AP　神 59 → 34」，「玄霄　精 −144　破定」，有连通水路时沿用现有落点警示「传导将伤及韩菱纱 48 精」。首领控制显示实际后果，明细移入战报。以上是待接入文字规格，先迁移结算再切换字段，不能把现有护甲数值改名冒充新资源。

## 本轮核对与限制

- [人物页](.local/ui/paper-person.jpg)和[瞄准](.local/ui/paper-battle.jpg)来自本机战斗包。十级样例用于展示纸面与感悟，装备栏标明「本场精」。感悟试算、原招气神费用尚不影响战斗，琼华战斗仍用 AP、双甲与记忆槽。学书已接入仙灵点与前置检查，见[实机操作](BATTLE-UI.md)。
- [退稿复盘](.local/ui/audit.html#7)中原独立稿属性行高 65 px，技能首格 x=166。现在 1920 × 1080 实测属性行高 31 px，首格 x=329。左右面板宽 676 px，属性纸起点 (19,272)，装备区起点 (338,233)。既有窗口的材质、排布和交互为基准，参考作品探索态血条只对照外框。
- 复查顺序为 [整屏滑杆](.local/dos/index.html)、[历史局部裁框](.local/craft/index.html)、[新稿同裁框](.local/ui/compare.html)。原图用于静态样式，[录屏抽帧](.local/design-review/frames22.jpg)用于观察瞄准、释放、悬停和检查。几何合格只证明坐标与控件，没有美术验收含义。
- 重建需要本机已构建的 `dist/battle`、Chrome、原项目的 Playwright 和历史对照页。依次运行 `python -B docs/ui/build.py`、`node docs/ui/check.mjs`、`node docs/ui/compare.mjs`。试演复用项目打包工具，离线产物与对照图存于 `docs/.local/ui/`，不分发本机资源。
