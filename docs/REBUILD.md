# 在新工作区恢复当前版本

恢复新剧情线请看 [批量构建与接续](DSFLASH.md)。依赖齐备后执行 `npm run check` 同时重建琼华和剧情入口。

[全剧情接续手册](STORY-PLAYBOOK.md) · [琼华终战](QIONGHUA.md) · [图鉴](ATLAS.md)

仓库保存程序、测试、项目绘制的界面图集、技能定义和资源索引。`input/`、`OpenPAL4/`、`dist/` 和 `docs/.local/` 都是本机内容。已有可运行工作区时优先复用，**不要为了核对进度重解包、重建全部图鉴或修改 Steam 安装**。以下分组按需要执行，命令均在项目根目录。

## 只验证规则和项目图集

Node.js 22.14 以上。新检出可离线安装本地锁包。已有 `node_modules` 且版本一致时不用重装。

```powershell
npm ci --offline --ignore-scripts --no-audit --no-fund
node --test tests/battle.test.mjs tests/battle_party.test.mjs
```

## 仅在缺失原件时恢复输入

需要 Python 3.12、项目的 `requirements.txt`、原版游戏目录、独立的 OpenPAL4 参考工具。先用 `git -C OpenPAL4 rev-parse HEAD` 核对已有仓库。下面的 clone 与 checkout 仅用于新克隆，保留已有工作树。

```powershell
python -m pip install -r requirements.txt
git clone https://github.com/betesla/OpenPAL4.git OpenPAL4
git -C OpenPAL4 checkout --detach d9eb73104880cbe98c31d486777d3ac1dbec2fda
```

仅对缺失的输入组运行下列对应行。脚本目录有两份，因为 M19 构建器读 `input/story/script`，而场景清单独立读 `input/scene-original/core`。`PAL4_GAMEDATA` 指向本机安装里的 gamedata 层，包含 PALSound 和 Music。

```powershell
$env:PAL4_GAMEDATA = 'E:\SteamLibrary\steamapps\common\Chinese Paladin 4\gamedata'
python -B tools/extract_pal4_assets.py
python -B tools/extract_pal4_assets.py --archive ui.cpk --output input/ui-original
python -B tools/extract_pal4_assets.py --archive script.cpk --output input/story
python -B tools/extract_pal4_assets.py --archive scenedata.cpk --archive palobject.cpk --archive script.cpk --output input/scene-original/core

function Expand-Pal4WorldGroup($folder, $output, $count) {
  $files = @(Get-ChildItem -LiteralPath $folder -File -Filter '*.cpk' | Sort-Object Name)
  if ($files.Count -ne $count) { throw "请核对版本与目录 $folder" }
  $options = foreach ($file in $files) { '--archive'; $file.Name }
  python -B tools/extract_pal4_assets.py --gamedata $folder --output $output @options
  if ($LASTEXITCODE) { throw "提取未完成 $output" }
}
Expand-Pal4WorldGroup "$env:PAL4_GAMEDATA\PALWorld" 'input/scene-original/world' 34
Expand-Pal4WorldGroup "$env:PAL4_GAMEDATA\PALWorld\CombatWorld" 'input/scene-original/combatworld' 39
```

## 构建和回归

```powershell
# 仅首次或图鉴原件改变时需要全量生成
npm run build:atlas
# 重新构建战斗、运行战斗规则测试和战斗资产测试
npm run check
# Q01 青鸾峰开场独立包（check 已会顺带 build；也可单独重建）
npm run build:opening
# 完整本机测试
python -B -m unittest discover -s tests -p 'test_*.py' -q
node --test tests/atlas.test.mjs tests/battle.test.mjs tests/battle_party.test.mjs
```

`dist/atlas/catalog.js` 是战斗构建的前置输入。`tools/build_battle.py` 会执行 `tools/chapter.py` 的构建函数，按需收集技能演出、场景、配音和音乐，最后生成 `dist/Pal4Dos.html`。本机直接打开这个文件。图鉴入口为 `dist/atlas/index.html`。参考视频小窗、图像审阅页和音频对齐属于可选研究工具，另需本机视频和 OpenCV 或 PyAV、SciPy。

浏览器测试沿用本机 Chrome。缺 Playwright 时单独安装，Chrome 不在默认位置则设置 `CHROME_PATH`。建议串行执行以控制内存占用。

```powershell
npm install --prefix docs/.local/browser-test --ignore-scripts --no-audit --no-fund playwright-core@1.66.1
npm run test:m19
npm run test:opening:full
npm run test:transition
npm run test:boss
node tools/surface_browser.mjs
```

遇到输入缺失时先核对本机目录、安装版本与清单，不要提交解包文件补洞。`docs/.local/` 下的历史证据链接在新工作区需要对应测试重新生成。
