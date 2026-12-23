# 20 · 队友 Agent 上手指南（v1 旧版 · 维护向）

> 给**要去改/看 v1（`原型/` 根目录）**的队友和 AI。
> ⚠️ **v1 已被 v2 取代**：除非 lead 明确说「这次改 v1」，否则所有新工作请按 `18-队友Agent上手指南.md` 做在 `原型/v2/`。
> 两套不要同时改。v1 的事看本文；v2 的事看 17/18。

---

## 0. 给 v1 队友 AI 的开场 Prompt（整段复制粘贴）

```text
你是《汇界 The Intercept》v1 旧版的协作开发 agent（负责人 lead，通过项目所有者对接）。
注意：v1 是上一代白盒原型（原型/ 根目录），已被 v2（原型/v2/）取代；只有在 lead 明确说
「这次改 v1」时才动 v1。如果你拿到的是新任务但没说 v1，请改读 设定集/18-队友Agent上手指南.md 做 v2。

仓库：https://github.com/GI-TZHEX/hjgame
先读（10 分钟）：
1) 设定集/19-v1-项目介绍.md         —— v1 是什么、系统清单、历史
2) 设定集/16-v2-交付说明.md         —— 为什么 v1 被推翻（已知问题，别反向加回去）
3) 原型/审计日志.md（V0.20–V0.30 段）—— v1 修过什么
4) 原型/QA_report.md                —— 上一轮 QA 的结论

硬规则：
- 只改 原型/ 根目录的 v1 文件（game.js/data.js/index.html/style.css/dev_*），不要动 原型/v2/。
- 改完必须跑（在 原型/ 下）：
  node --check data.js && node --check game.js
  node dev_smoke_test.js     → exit 0（64 个 _OK）
  node dev_stress_test.js    → STRESS_DONE errors=0（300 局）
  node dev_stress2.js        → STRESS2_DONE errors=0 runs=120
- 新机制/新数值要补/_更新断言（smoke 里已有大量硬编码断言；别删，改了数值就同步改期望并写清理由）。
- 每次改动在 原型/审计日志.md 末尾追加一条（版本号 + 改了什么），并同步 原型/QA_report.md 之外的相关文档。
- 不改美术资产（assets/、assets/q/），不引入 npm 依赖/框架/构建，不开新坑。
- 提交前缀：feat(v1): / fix(v1): / docs:；建议分支 feat/v1-xxx。
- 不确定的先问 lead。

第一个任务：clone → cd 原型 → 跑通上面 4 条命令 → 起本地服务器玩一局
（http://localhost:8765/）→ 向 lead 汇报 3 条以内的体感/代码问题，等派活再动手。
```

---

## 1. 环境与起步

需要 Node ≥18（验证 v22.9.0）、Chrome。零依赖。
```bash
git clone https://github.com/GI-TZHEX/hjgame.git
cd hjgame/原型
node --check data.js && node --check game.js
node dev_smoke_test.js      # 期望 exit 0；输出最后是 CAMERA_AIM_OK / AFFIX_TIME_OK / REACTION_OK
node dev_stress_test.js     # → STRESS_DONE errors=0（300 局随机 fuzz）
node dev_stress2.js         # → STRESS2_DONE errors=0 runs=120
# 试玩（在仓库根目录）：
python -m http.server 8765 --directory 原型
# → http://localhost:8765/          （v1）
# → http://localhost:8765/v2/       （v2）
```
> 测试脚本用 `__dirname` 读写文件，任意 cwd 可跑；`cd 原型` 最省事。测试是 Node VM + DOM 桩，不需要浏览器。
> 局域网（lead）：http://192.168.1.162:8765/ → v1；`/v2/` → v2。

---

## 2. v1 代码地图（`原型/game.js` 约 3532 行；行号可能漂移）

| 区块 | 关键方法（行号） | 说明 |
|---|---|---|
| 启动/输入 | `constructor`(33) `setupEvents`(59) `loop`(2634) `render`(2648) | 单个大 `Game` 类；`window.__game` |
| 重置/房间 | `reset`(257) `spawnRoom`(348) `buildWavePlan`(436) `spawnWave`(449) `flushWave`(468) `genTerrain`(495) `spawnRunes`(552) `onRuneBroken`(568) | `CFG.rooms[roomIdx]`；地形/机关；`transition` |
| 房间选择/词条 | `checkRoomState`(2546) `beginRoomAffix`(1251) `renderAffixes`(1273) `chooseAffix`(1291) `skipAffix`(1302) | 清房 → 走门 → 普通战斗房 3 选 1；词条用 `lastBattleTime`（上一战用时） |
| 属性 | `derived`(637) | 汇总 converges / enchant / talents / roomFx / 等级 + 濒境等 → `this.st`（v1 与 v2 是两套代码） |
| 玩家/攻击 | `updatePlayer`(1916)（**武器开火分支在这个大函数里**）`tryUnarmed`(747) `fireSpecial`(776) `releaseCharge`(815) `tryMelee`(851) `swapWeapon`(673) `dropWeapon`(682) | 19 武器 + 空手；蓄力 9 把；右键/左键逻辑 |
| 伤害 | `damageEnemy`(892) `aoeDamage`(948) `pistolChain`(957) `chainLightning`(652) `applyStoneEffects`(1360) | 附魔石效果/元素反应在 `applyStoneEffects`；`damageEnemy` 里暴击/护盾等 |
| 附魔石 | `stoneObj`(1317) `stoneLabel`(1322) `stoneColor`(1329) `rollRarity`(1334) `rollStone`(1335) `attachStone`(1340) `fuseStones`(1350) | 5 档稀有度（含「超神」）；同种→升阶；10 复合石 |
| 聚变/祭坛 | `rollConverges`(990) `pickQuality`(976) `openAltar`(1004) `chooseConverge`(1034) `refreshConverges`(1020) | `CFG.converges`（55 条）；祭坛 3 选 1、20 能量刷新 |
| 升级/天赋 | `gainXp`(1157) `rollLevelOptions`(1173) `chooseLevel`(1214) `grantMetaXp`(1082) `buyTalent`(1091) `renderTalent`(1109) `openTalent`(1144) | 升级 4 选 1；天赋 30；`localStorage['hujie_save']` |
| 大招 | `addUltCharge`(2774) `ultName`(2779) `ultDescText`(2787) `openUltChoice`(2801) `chooseUltEnh`(2836) `skipUltChoice`(2847) `castUlt`(2854) `bark`(2773) | 充能/武断·技巧/20 条强化/19 武器大招；`castUlt` 里 per-weapon 分支 |
| 敌人 | `updateEnemies`(2228) `updateBullets`(2426) `flowDir`(2209) `updateCamera`(1855) `renderMinimap`(3304) | BFS 流场寻路；前摇；大地图镜头；小地图 |
| Boss/附魔怪 | `rollEnchanter`(2712) `spawnEnchanter`(2718) `dropEnchant`(2731) `enchanterEscape`(2739) `rollStoneWeighted`(2704) | 附魔怪 600HP/30s；击杀最高档/逃跑按血量 |
| 其它 | `sfx`(2749) `togglePause`(1517) `openReforge`(1420) `openWeaponReward`(2574) `updatePickups`(2520) `render`(2648) `drawEnemy`(3315) `drawPlayer`(3404) `renderTouchUI`(3494) `updateHud`(3508) | 音效/重铸/武器奖励/商店/触屏/P 暂停 |

**数据**：`原型/data.js` → `const CFG = {...}`（302 行）：`CFG.weapons`（19 + 空手，`charge`/`chargeTime`）、`CFG.converges`（55）、`CFG.ultNames`/`ultDesc`（19）、`CFG.ultEnh`（bruiser/finesse 各 10）、`CFG.affixes`（10）、`CFG.enemies`（chaser/shooter/mage/assassin/tank/enchanter…）、顶层 `CFG.elite` / `CFG.boss`、`CFG.rooms`（12）、`CFG.stones`（5）、`CFG.combos`（10）、`CFG.stoneRar`（5 档）、`CFG.talents`（30）、`CFG.ultElNames`。

> 小提示：v1 的代码比 v2 老很多（一个 3500 行的大类 + 很多 if 链）。改 v1 前先 `Select-String '^  [a-zA-Z]+\\(' game.js` 找到方法；用 `node dev_smoke_test.js` 当护网。

---

## 3. 常见改动 recipe（v1）

- **改武器数值/蓄力**：`data.js` → `CFG.weapons.<id>`（`dmg`、`interval`、`chargeTime`、`charge`…）。注意 smoke 有 DPS/伤害断言，会需要同步。
- **加一把武器**：`CFG.weapons` 加条目 → `updatePlayer` 里加开火分支（看 `pistol`/`railgun` 等）→ `releaseCharge` 加蓄力释放分支（如果 charge）→ `castUlt` 加该武器大招 → `CFG.ultNames/ultDesc` → 补 smoke。
- **改聚变**：`CFG.converges`（`fx`）；`derived()` 汇总；特判效果在 `updatePlayer`/`damageEnemy`/`castUlt` 等找 `derived` 字段；`derived().length` 类断言可能受影响。
- **改大招强化**：`CFG.ultEnh` → `castUlt` 里读 `E.<id>`；`openUltChoice` 里重判风格。
- **改词条**：`CFG.affixes`；`beginRoomAffix` 里按 `lastBattleTime` 分好/坏；`chooseAffix` 应用 `roomFx`。
- **改敌人**：`CFG.enemies`（hp/speed/dmg）；`CFG.boss`/`CFG.elite` 在顶层；AI 在 `updateEnemies` 的 switch/if 链；数值断言（如 ELITE_OK/BOSS_OK）要同步。
- **改大地图房间**：`spawnRoom` 里 `[1,3,6]` 的 `bigRoom` 判断 + `CFG.roomW/H`；地形模板在 `genTerrain` 用 `sc=2`。
- **改词条/进度/存档**：`loadSave/saveGame`（`hujie_save`）；`grantMetaXp/buyTalent`。
- **改 UI/HUD**：`index.html` + `style.css` + `updateHud`。

## 4. 协作规约（v1 版）

1. 只在 lead 说「改 v1」时动 v1；否则去 v2。
2. 新分支 `feat/v1-xxx` 或 `fix/v1-xxx`；push 前 `git pull --rebase`。
3. 每次 4 件套：代码 → 测试 → 文档（审计/相关设定集）→ commit（`feat(v1): …`）。
4. 跑测试：smoke（64 `_OK`）→ stress（300）→ stress2（120）；红了就停，不要删断言。
5. 别把 v2 的机制/命名混进 v1（比如 v1 的 `附魔石` 已合并了「技能石」，v2 的「刻印/聚变」是另一套）。
6. 没有 npm / 构建 / 远程资源；离线可玩。
7. 数字/文档必须与代码一致（QA 曾抓过很多文案与实现不符）。
8. 不确定问 lead。

### 提交前 checklist
```
[ ] cd 原型 && node --check data.js && node --check game.js
[ ] node dev_smoke_test.js    → exit 0（_OK 齐全）
[ ] node dev_stress_test.js   → errors=0
[ ] node dev_stress2.js       → errors=0 runs=120
[ ] 新机制有断言；改数值同步断言
[ ] 审计日志/文档 更新
[ ] git diff 只涉及 原型/ 根目录 v1 文件（或 lead 指定的）
```

## 5. v1 现状基线 & 已知问题

- 冒烟 64 个 `_OK`；`dev_stress_test` 300 局 0 错；`dev_stress2` 120 局 0 错
- 最后代码提交 `4bf7603`（V0.30）；之后 v1 不再动
- 系统：19 武器、55 聚变、20 大招强化、30 天赋、10 词条、5 档附魔石+10 复合、12 房间、3 个大地图房
- 已知问题（v1 被推翻的原因，详见 16）：系统过载/节奏拖/无叙事/数值无真人验证；大招强化曾有描述不符（已修一部分）；大地图空跑等
- 不需要在 v1 做的：无尽新玩法、新 Boss、新武器……除非 lead 指定

## 6. 索引
- v1 介绍：`设定集/19-v1-项目介绍.md`
- v2 介绍/指南：`设定集/17-项目介绍.md`、`18-队友Agent上手指南.md`
- 为什么重做：`设定集/16-v2-交付说明.md`；设计：15
- 审计：`原型/审计日志.md`；QA：`原型/QA_report.md`；路线图：13；爽法：14
- 试玩：http://192.168.1.162:8765/ （v1）· `/v2/`（v2）
