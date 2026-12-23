# 18 · 队友 Agent 上手指南（汇界 · 逆命 v2）

> 给新加入的**队友**和他的 **AI agent** 看。
> 读完这份，你的 agent 应该能在 10 分钟内：克隆 → 跑过全部测试 → 读懂代码地图 → 提出第一条可做的改动。

---

## 0. 给队友 AI 的开场 Prompt（整段复制粘贴）

```text
你是《汇界 · 逆命》v2 的协作开发 agent（负责人是 lead，通过项目所有者对接）。

仓库：https://github.com/GI-TZHEX/hjgame
（如果 clone 需要权限：请向 lead 要 zip 或请 lead 加 collaborator）
本地目录约定：仓库根目录下有 原型/v2/（当前版本）、设定集/（文档）。

先读这 5 个文件（10 分钟）：
1) 设定集/17-项目介绍.md      —— 项目是什么
2) 设定集/18-队友Agent上手指南.md —— 本文件
3) 原型/v2/README.md          —— 操作/玩法/基线
4) 原型/v2/QA_report_v2.md + QA_recheck_v2.md —— 上次审阅发现过什么
5) 设定集/15-v2-逆命-设计.md   —— 核心体验→机制映射、调参历史

必须遵守的硬规则：
- 只改 原型/v2/ 与 设定集/ ；绝对不要动 原型/ 根目录的 v1 文件（旧版保留）。
- 改完必须按顺序跑（在 原型/v2/ 下）：
  node --check data.js && node --check game.js
  node dev_smoke_test.js     → 必须 ALL_V2_OK
  node dev_stress_test.js    → 必须 errors=0
  如果改了数值/机制：再跑 node dev_bot_test.js（5 源器×10 局），别让胜率/时长严重跑偏。
- 每个新机制 / 新刻印 / 新聚变必须补一条 smoke 测试断言（console.log('XXX_OK')），否则不要提交。
- 每次改动都在 原型/审计日志.md 追加一条（版本号 V2.x + 改了什么）；机制/数值变化同步 原型/v2/README.md 与 设定集/15 的文档。
- 不许削弱三根支柱：① 血线蹦迪（命线/险境/燃血/低容错）② 靠技巧（闪避/擦弹/蓄力/前摇可读）③ 可讨论的聚变与构筑。不许做「一秒清屏秒杀怪」。
- 每日挑战相关随机：选项只能用 this.drnd()，刷怪只能用 this.srnd()，且不得依赖玩家站位（否则换站位就不同，QA 曾报过）。
- 不开新坑、不引入 npm 依赖 / 框架 / 构建；纯 HTML+Canvas+JS 保持零依赖。
- 提交信息用 feat(v2): … / fix(v2): … / docs: …；建议开分支 feat/v2-xxx 做，完成并自测后合 main。
- 不确定的数值/设计先写进「问题清单」问 lead，不要默默大改。

第一个任务（先只做到这里）：
克隆 → 跑通全部测试 → 起本地服务器玩一局 → 写 3 条以内「体感问题 + 想做的改动」交回给 lead。
等 lead 派活后再写代码。
```

---

## 1. 环境与起步

**需要**：Node.js ≥ 18（验证于 v22.9.0）、一个现代浏览器（Chrome）。无需 npm install（零依赖）。
可选：Python 3（起静态服务器）。

```bash
git clone https://github.com/GI-TZHEX/hjgame.git
cd hjgame/原型/v2
node --check data.js && node --check game.js
node dev_smoke_test.js        # 期望最后一行：ALL_V2_OK
node dev_stress_test.js       # 期望：V2_STRESS_DONE errors=0
node dev_bot_test.js          # 5 源器×10 局，约 1–2 分钟
node dev_bot_test.js random   # 随机选卡版
# 起本地试玩（在仓库根目录）：
python -m http.server 8765 --directory 原型
# → 浏览器打开 http://localhost:8765/v2/
```
> 测试脚本用 `__dirname` 定位文件，从任意 cwd 跑都行；但 `cd 原型/v2` 最省事。
> 服务器用任意静态服务器都行（也可直接双击 `原型/v2/index.html`，但建议走 http）。
> 局域网试玩（lead 机器）：http://192.168.1.162:8765/v2/

**期望的测试输出（节选）**
```
START_OK spawns->enemies=7
ATTACK_OK dmg=36 kills=1
THREAD_OK hp=35 threads=0
...
QA_FIX_OK
QA_RECHECK_OK
ONE_PUNCH_OK dmg=2113
ONE_PUNCH_REAL_OK dmg=1061
DAILY_OK frost,glass,homing spawns=7
ALL_V2_OK
```
（共 27 个 `_OK`。测试是 Node VM + DOM 桩，不启浏览器也能跑。）

---

## 2. 代码地图（`原型/v2/game.js`，约 1470 行；行号可能随改动漂移）

| 区块 | 关键方法（约行号） | 说明 |
|---|---|---|
| 构造/资源/输入 | `constructor`(18) `loadAssets`(44) `bindInput`(62) `bindTouch`(94) `sfx`(148) | 单类 `Game`；`window.__game` |
| 标题/帮助 | `showTitle`(192) `showHelp`(243) | 屏幕 HTML 由 `showTitle/showChoice/showEnd` 生成 |
| 开一局 | `todayKey`(263) `drnd/srnd`(267) `startRun`(270) | `startRun(wid, daily)` → 重置全部状态 → `startWave(0)` |
| 数值 | `calc`(302) `recalcFusions`(323) | **`this.st`** 每帧计算：把 `p.up` 的 fx 按层数汇总 + 聚变加成 + 险境 |
| 能量/回复 | `addEnergy`(340) `heal`(346) | `addEnergy` 里 `ultLockT>0` 直接 return |
| 波次 | `randSpawnPos`(357) `startWave`(379) `spawnEnemy`(407) `checkWave`(424) `onWaveClear`(428) | 缩圈 `insets` 在 startWave；`spawns` 是出生预警队列 |
| 三选一 | `cardInfo`(435) `synergyText`(442) `rollChoices`(453) `showChoice`(461) `chooseCard`(487) `skipChoice`(506) `afterChoice`(511) | 淬炼=wlv+1；跳过我方回 20 血；选完 `recalcFusions(true)` |
| 玩家移动/蓄力 | `tryDash`(523) `checkPerfectDodge`(541) `checkGraze`(558) `updatePlayer`(572) | 蓄力门槛 50%；蓄力/闪避可叠加 |
| 攻击 | `basicAttack`(623) `releaseHeavy`(671) `doSwing`(710) | 4 把原武器 + 回旋刃；每种源器三段都在这 |
| 子弹 | `spawnBullet`(734) `updateBullets`(740) `bulletHit`(827) `aoe`(838) `chainLightning`(846) | 见下「子弹字段」 |
| 伤害/击杀 | `dealDamage`(790) `killEnemy`(859) | **多数命中效果在 dealDamage 里**（爆裂/灼烧/冰结/雷引/吸血） |
| 玩家受伤 | `hurt`(880) `onLethal`(898) | 受伤上限/命线/险境都在这里；**别绕过 hurt 直接扣 p.hp** |
| 敌人 AI | `updateEnemies`(920) | 一个 switch：chaser/add、shooter、mage、tank/elite、boss；前摇字段 `state='windup'|'aim'`、`aimT`、`fireT` |
| 其它 | `updateEBullets` `updateTeles` `updatePickups` `updateEffects` `burnBlood`(1096) `castUlt`(1112) | E 燃血；F 残响（按源器分支） |
| 结算 | `finish`(1154) `showEnd`(1170) | 写存档、今日最佳、再入/回标题 |
| 主循环/渲染 | `raf`(1195) `update`(1206) `drawUnit`(1239) `render`(1250) `updateHud`(约1400) | `hitStop` 冻结 update；相机没有（固定竞技场） |

`data.js`：`D.weapons`（源器）/ `D.upgrades`（刻印）/ `D.fusions`（聚变：need + desc）/ `D.enemies` / `D.waves` / 常量 `edgeFrac=.40`、`hitCapFrac=.30`。

**子弹字段**：`dmg`（基础值，`dealDamage` 里乘 `st.dmg` 和暴击）、`pierce`、`bounce`、`homing`、`boomerang`(boomOut/boomSpeed)、`explode`（**每颗只爆一次**：`b.exploded`）、`split`（tier0 命中分裂 2 枚 tier1）、`burn/frost/arc`（读 st 的等级）、`ult` 无。`spawnBullet(o)` 默认值里 `explode:0`（爆裂刻印走 dealDamage 的 st.explode）。

---

## 3. 常见改动 recipe

### 加一个刻印（upgrade）
1. `data.js` → `D.upgrades` 加 `{ id, name, tag, desc, fx, max? }`。
2. 若引入**新字段**：`calc()` 的 `s` 默认对象里加该字段（否则 `s.x` undefined → NaN 风险）；在需要的地方读 `st.x`。
3. 新机制若走命中：在 `dealDamage()` 的 `if (!o.aoe)` 块、`bulletHit()`、或 `killEnemy()` 处理。
4. `dev_smoke_test.js` 补断言（如 `XXX_OK`）+ 跑 smoke。
5. 注意：`p.up[id]` 是层数；`calc()` 自动 `fx[k]*层数`。`maxHp/thread` 是**例外**（在 `chooseCard` 里直接加减）。
6. 如果要参与聚变：在 `D.fusions` 里加 need。

### 加一条聚变
1. `data.js` → `D.fusions`：`{ id, name, need:[a,b], desc }`。`recalcFusions()` 自动判定 need 全有；解锁时 banner/sfx/存档。
2. 效果位置按类型：**数值类** → `calc()`（如 `backwater → critMul=2.5`、`fury → rate+0.3`、`bloodmoon`）；**命中类** → `dealDamage` / `bulletHit` / `chainLightning` / `killEnemy`；**大招类** → `castUlt`（如 `echo` 末尾 `p.energy=max(…,25)`）；**冲刺类** → `tryDash`（如 `wind → p.windT=1.5`）。
3. `dev_smoke_test.js` 补：前置刻印赋值 → `g.recalcFusions(false)` → must(fusions.X) → 验证实际效果（参考 FUSION_FX_OK / DEEP_FUSION_OK）。
4. 标题页图鉴自动按 `D.fusions` 生成（16→N 会自己多格子）；README/设计文档同步条数。

### 加一个源器
1. `data.js` → `D.weapons`（`interval,dmg,speed,r,chargeMax,kind,heavy,ult,name,color,desc,tag,skill`）—— 标题页按钮自动生成。
2. `game.js`：`basicAttack()` 加分支（照抄 blade/boomerang 结构）；`releaseHeavy()` 加分支；`castUlt()` 加分支。
3. 若要做特殊弹道（如回旋刃）：在 `spawnBullet` 传标志，在 `updateBullets` 里处理（参考 boomerang 块）；渲染在 `render()` 的子弹循环里加分支（可选）。
4. 测试：`dev_smoke_test.js` 加 `XXX_OK`；`dev_bot_test.js` 的 `['fist',...]` 数组与 `dev_stress_test.js` 的 `[..][run % 5]` 加进去。

### 加敌人
1. `data.js` → `D.enemies`（hp/r/speed/dmg/sprite 需在 `assets/q` 有图，或用已有 sprite 复用）+ `D.waves` 的 comp。
2. `updateEnemies()`：加 `else if (e.type === 'xxx')` 分支 —— 用 `e.aimT`/`e.state` 做前摇（参考 shooter / tank）。
3. 若要 AoE/弹幕：`this.teles.push({x,y,r,t,dur,dmg})`（红圈）或 `this.ebullets.push({...dmg,t:0})`。
4. 前摇绘制：`render()` 里已有（windup 红线、aim 瞄准线）；新类型要自己补一条。
5. 记得 `dev_stress_test.js` 跑一遍（它随机打）。

### 调难度（改完必须跑 bot）
- 敌人数值：`data.js` `D.enemies`（hp / dmg / speed）；波次：`D.waves`（comp 数量）
- `D.edgeFrac`（0.40 险境线）、`D.hitCapFrac`（0.30 单次伤害上限）、`D.reviveFrac`（0.35）
- 坍缩：`startWave()` 里 `insets = [0,30,70,110,150,190,220,250]`；伤害在 `update` 的 collapse 块（`hurt(7)`）
- 狂暴：`updateEnemies` 开头 `(this.waveTime||0) > 22`
- 能量：`dealDamage` 里 `addEnergy(dmg * 0.14)`；`addEnergy` 里 edge×1.25
- 血包：`killEnemy` 里 `Math.random() < 0.07`
- 目标：bot 默认 45/50 左右、minHp 5–30、一局 90–110s；不要一改就变 10/10 或 0/10。

---

## 4. 协作规约（重要）

1. **别动 v1**：`原型/game.js`、`原型/index.html` 等是旧版；只改 `原型/v2/` + `设定集/`（+ `原型/审计日志.md`）。
2. **分支**：`feat/v2-xxx`（或 `fix/v2-xxx`）→ 自测 → 合 `main`。push 前 `git pull --rebase`，避免覆盖别人。
3. **提交信息**：`feat(v2): …` / `fix(v2): …` / `docs: …` / `test(v2): …`。
4. **每次改动 4 件套**：代码 → 测试断言 → 文档（README/设计/审计）→ commit。
5. **测试红了就停**：不要为了过测试去删断言/放宽断言（除非是它过时了——在 commit 里写清楚为什么）。
6. **数值改动要贴 bot 前后对比**（胜率/minHp/时长/各源器）。
7. **不确定就问 lead**（通过项目所有者转达）：「这个改动会不会破坏血线蹦迪？要不要削弱？」别默默改核心体验。
8. **别引入**：npm 依赖、框架、构建步骤、远程资源加载（离线可玩）、大图/大音频。
9. **文案**：中文；README/UX 文案里数字必须与实际一致（QA 抓到过 18 秒 vs 22 秒、1559 vs 2113 这种）。
10. **别动** `原型/assets/q/` 的图（美术产线 ComfyUI 另外维护）；需要新图找 lead/art。

### 提交前 checklist
```
[ ] cd 原型/v2 && node --check data.js && node --check game.js
[ ] node dev_smoke_test.js      → ALL_V2_OK
[ ] node dev_stress_test.js     → errors=0
[ ] 改了数值/机制 → node dev_bot_test.js（贴前后数据）
[ ] 新机制有 _OK 断言
[ ] README / 设定集 / 审计日志 已更新
[ ] git diff 只涉及 原型/v2、设定集、（审计日志）
```

---

## 5. 现状基线（`a31c13f`，供你判断有没有改坏）

- 冒烟 `ALL_V2_OK` · 27 个 `_OK`
- fuzz 80 局 → 0 errors
- bot 默认 45/50（拳 9/10·90s·minHp33｜刃 9/10·74s·13｜铳 9/10·102s·19｜杖 8/10·103s·19｜回旋刃 10/10·93s·38）；随机 45/50
- 性能 update ≈ 0.065ms/帧（60 敌 + 100 弹）
- 今日挑战：同一天同选项/同刷怪（与站位无关）
- QA 审阅 `QA_report_v2.md` 的 8 条硬伤已修、`QA_recheck_v2.md` 复核通过，二轮 4 条残留也修了

## 6. 已知限制 / 适合接手的 TODO
- 只有 1 个 Boss（投影·你）、1 套 8 波；**没有无尽模式**
- 没有局外成长/天赋/解锁（有意先做纯技巧与构筑）
- 叙事很轻（无开场演出、无角色台词）；BGM 未做（用户说先不要音乐）
- 触屏是简化版（自动瞄准，无双摇杆）；未做「退出到标题」按钮
- 没有真实玩家数据 —— QA/bot 只是代理
- 可做方向：新源器 / 新敌人 / 新聚变 / 每日挑战榜单 / 无尽 / Boss 多样 / 局外 / 成就
- 旧版 v1 的资产（15 个武器、技能石、词条、地图等）可作参考，但**不要直接搬回来**，先过「三根支柱」这一关

## 7. 联络 & 文档索引
- 项目介绍：`设定集/17-项目介绍.md`
- 设计说明：`设定集/15-v2-逆命-设计.md`；旧版批判→回应：`设定集/16-v2-交付说明.md`
- 完整审计：`原型/审计日志.md`（V0.20 → V2.9）
- 路线图：`设定集/13-迭代路线图_一周到一年.md`
- QA 历史：`原型/v2/QA_report_v2.md`、`QA_recheck_v2.md`
- 试玩：http://192.168.1.162:8765/v2/ ；仓库：https://github.com/GI-TZHEX/hjgame
