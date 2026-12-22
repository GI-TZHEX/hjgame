# QA 报告 — 汇界 · 逆命 v2.0（独立审阅）

- 时间：2026-12-23 03:52–04:05
- 基准：`game.js` SHA-256 `910ED35EF993C4F9…` / 1464 行 / mtime 03:51:53；`data.js` `A7384A2DBFBBC9C7…` / 104 行 / 03:50:10；`README.md` 03:52:06；`dev_*` 见文末。
- 方式：只读审阅 + 运行自带 4 条测试 + 自写临时 VM 动态脚本（复用 `dev_smoke_test.js` 的 DOM 桩，`g.update(1/60)` 驱动；含 180 帧 DPS 对照、种子对照、Boss 死亡窗口、状态切换、聚变逐条验证）。临时脚本在 `%TEMP%/qa_v2`（已清理），**只新增了本报告**。
- 说明：`v2` 是全新实现；以下行号对应当前基准，函数名比行号更稳。

---

## 0. 结论速览

- **自带测试全部通过**：`node --check data.js/game.js` OK；`dev_smoke_test.js` → `ALL_V2_OK`（exit 0）；`dev_stress_test.js` → `errors=0`；`dev_bot_test.js` 默认 50/50 胜、`random` 48/50 胜。
- **但核心体验宣传有 2 个“地基级”问题**：
  1. **刻印叠加完全没生效**（`calc()` 只按每个刻印加一次），所以“24 刻印可叠 / 无限构筑 / 力×3+沸腾×2+锐眼×3 一拳 1559”不成立；“可叠”目前是空话。
  2. **右键轻点/连点重击可绕过攻击冷却**（按住→松开无 `atkCd` 门槛），零蓄力重击本身是 2–3 倍普攻伤害：实测连点重击 DPS 是普攻的 **4.0×（铳）/ 5.5×（杖）/ 8.5×（回旋刃）**；蓄力机制形同虚设。
- 另外 **每日种子不同步**（刷怪与后续三选一随玩家站位变化）、**星刃重击贴脸必空**、**重击爆炸字段从未被读取**、**残响大招命中可回满能量→F 连发**、**血怒未生效且全员免费获得受伤 +35% 伤害**、**残响保命时间 +0.4s/层实际 +0.12s/层** 等，详见下。
- 已逐条验证有效的：命线、险境、燃血、极限闪避、擦弹、残响基础效果、汇界坍缩、敌意沸腾、Boss 两阶段与死亡窗口、16 条聚变（逐条）、状态机（title/choice/play/over/paused）、`finish` 幂等等。**测试覆盖有盲区**：自带测试没测叠层、重击/蓄力、重击爆炸、wlv 冷却、保命时长、血怒门控、跨站位每日、星刃重击；bot 从不用右键/E → 基线完全没覆盖蓄力与燃血。

---

## 1. 【阻断】刻印叠加失效——`calc()` 未乘层数

**现象 / 复现**
- 任意可叠刻印选到第 2、3 层后无额外效果。直接探针（`p.up.power=3; recalcFusions(false); calc()`）：
  - `power=3` → `st.dmg = 1.25`（应为 1.75；只加了 1 次 +25%）
  - `boil=2` 且生命 30 → `st.dmg = 1.30`（应为 1.60；只加了 1 次 +0.3）
  - `crit=3` → `st.crit = 0.15`（应为 0.45）
  - `haste=2` → `st.rate = 1.20`（应为 1.40）
  - `explode/burn/arc/bounce = 2` → `12 / 1 / 1 / 2`（应为 24 / 2 / 2 / 4）
- 只有 `thread / vigor / pact 的 maxHp` 在 `chooseCard()` 里按层数处理（game.js:475-481），其余数值全走 `calc()`。

**根因**
- `calc()`（game.js:299-318）：
  ```js
  for (const id in p.up) {
    const def = this.upById[id]; ...
    for (const k in fx) { ... s[k] = (s[k] || 0) + fx[k]; }
  }
  ```
  只遍历 key 一次，**没有 `* (p.up[id] || 0)`**（也没有按层循环）。`s.frost` 同样只做真值判断（见 §3.2）。

**影响（直接推翻宣传）**
- README「**刻印可以叠加**」「**无限构筑**」「力×3 + 沸腾×2 + 血怒 + 玻璃大炮 + 锐眼×3 + 背水」全部不成立。
- `ONE_PUNCH_OK 1559` 是用 `p.wlv=5; p.up={power:3, boil:2, bloodrage:1, glass:1, crit:3, backwater:1}`（smoke 直接赋值）打出来的；探针显示该配置实际 **st.dmg=2.25、st.crit=0.15**——即 3 层力=1 层、2 层沸腾=1 层、3 层锐眼=1 层。1559 是“每样只吃第一层 + 全员免费血怒(+0.35)”凑出来的，不是文案里的 build。
- 修好叠层后，同配置伤害会显著超过 1559（预估 2100+），`ONE_PUNCH` 等基线需要重新调。

**建议**
- `s[k] += fx[k] * (p.up[id] || 1)`（布尔/特殊 fx 分开处理，`thread/maxHp` 继续走 chooseCard）；给 `power/haste/crit` 明确是否允许无限层，并同步 README。
- 加测试：`power=2 → 1.5`、`crit=2 → .30`、`explode=2 → 24` 等；重新跑 bot/一拳基线。
- （另：`血怒` 的 `fx.bloodrage` 完全没被使用，见 §2.3。）

---

## 2. 【阻断 / 高】战斗系统漏洞（蓄力、残响、血怒、星刃）

### 2.1【阻断】右键轻点/连点重击绕过冷却；零蓄重击就有 2–3 倍伤害
- **复现**：`startRun(wid)` 清场，假人（`tank`、`hp=1e9`、`speed=0`、`stunT=999`）放在射程内，鼠标瞄准；180 次 `g.update(1/60)`：
  - 「左键按住」 vs 「右键隔帧 down/up（轻点连发）」，复用同一假人/位置：
  - **铳**：basic 220 vs tap **875**（4.0×），26 次 `releaseHeavy` 中 **25 次发生在 `atkCd>0` 时**（最小 atkCd 0.076）
  - **杖**：140 vs **777**（5.5×），30 次中 29 次在冷却中
  - **回旋刃**：312 vs **2642**（8.5×），26 次中 25 次在冷却中
  - **拳**：84 vs 100（假人被第 3 击击退导致 basic 虚低；但 30 次 release 中 29 次在冷却中；单次零蓄 tap=50 伤害 @atkCd .242，对照 basic 22 @ .22 → 约 2.1× DPS）
  - **星刃**：basic 28 vs tap **0**（星刃重击打空，见 2.5）；release 同样 29/30 在冷却中。
  - 单次“几乎零蓄”重击实测：拳 50、铳 35、杖 21（单目标，其余 4 枚落随机点）、回旋刃 160（来回 2 段）。
- **根因**（game.js:591-601 / 651-684）：
  - `updatePlayer` 中 `if (this.mouse.right) { if (!p.charging) { p.charging = true; p.chargeT = 0; } ... }` —— **开始蓄力不看 `atkCd`**；
  - `else if (p.charging) { ... this.releaseHeavy(...); }` —— **释放重击也不看 `atkCd`**（`releaseHeavy` 里设的 `p.atkCd = w.interval*1.1` 只有 `basicAttack` 入口会检查）。
  - 零蓄 cf≈0.02 时 `base*(2.2+cf*4.5)`（拳）/ `base*3`（铳）/ `base*(2.0+cf*3.6)+3发`（刃）/ `base*(3+cf*4)`（回旋刃）就已经 2.2–3× 普攻，冷却却只有 1.1× 间隔。
- **影响**：最优解变成“右键高频轻点”，蓄力/时机/风险全被绕过；配叠层修好会更爆。
- **建议**：
  1. `releaseHeavy` 入口加 `if (p.atkCd > 0) return`（或至少 `p.charging` 起始要求 `atkCd<=0`，且释放后重击冷却不可被下一次 down/up 跳过）；
  2. 零蓄重击伤害压到 ≤1×（或设最低蓄力阈值，如 `chargeT < chargeMax*0.3` 不放重击/只放弱击）；让满蓄才有 5–7×；
  3. 加回归测试：连续隔帧 tap 1 秒的伤害不应显著高于普攻；`release` 次数 ≤ 冷却允许次数。

### 2.2【高】残响大招给自身充能 → 多目标时 F→F 连发 + 连续无敌
- **复现**：`startRun('fist')`，在玩家 80px 内放 9 / 12 / 17 个 180HP 小怪，能量=100：`castUlt()` 后能量立刻回到 **100**，可以继续 `castUlt()` → **共 3 次**（前两次清场，第三次空放）；`blade` 对 12 个目标 → **4 次**。每次 `invulnT=1.2` 刷新。
- **根因**：`castUlt()` 先 `p.energy=0`（game.js:1090），随后 `aoe()` → `dealDamage()` → `this.addEnergy(dmg * 0.12)`（:777）；`killEnemy()` 还 `addEnergy(3)`（:837）；**大招期间没有任何禁止回能/上限**。9 个目标 ×95 伤 ×0.12 = 102.6 → 直接满。若有「险境 +25% 回能」或「蓄能 +30%」，更少目标就能回满。
- **影响**：`F` 满槽 → 清场 → 又满槽 → 又 F，全部无敌；第 7 波（6 暴徒+2 重装+1 精英 = 9 个近战单位）近身时必触发；“残响之后还能再攒能量”的提示变成无限连发漏洞。
- **建议**：大招伤害不计能（v1 的 `ultCasting` 思路），或每次大招最多返还固定值（如 ≤30），或回能只取非大招伤害；加测试：对 12 目标放 F 后 `energy < 100`。

### 2.3【高】血怒：卡面效果没生效，但全员受伤后白拿 +35% 伤害
- **复现**：不选血怒，`hurt(10)` 后 `calc()` → **st.dmg=1.35**（`bloodrageT=4`，`st.bloodrage=0`）；选了血怒、未受伤 → st.dmg=1（只占卡位，无被动）。`aegis` 探针里也意外出现 2.15（= 1 + 沸腾 0.3 + 不屈 0.5 + 白拿血怒 0.35）。
- **根因**：`hurt()` 总是 `p.bloodrageT = 4`（:862）；`calc()` 里 `if (p.bloodrageT > 0) s.dmg += 0.35;`（:310）**不看 `s.bloodrage` / `p.up.bloodrage`**；`data.js:59` 的血怒 `fx:{bloodrage:1}` 除 `fury` 聚变条件外从未被读取。
- **影响**：血怒卡是死牌（只用于开「狂血」）；同时所有玩家受击后 4 秒 +35% 伤害 = 隐藏的全局增伤，暗中拉低难度；`ONE_PUNCH` 的伤害也算进了这 0.35。
- **建议**：`if (s.bloodrage && p.bloodrageT > 0) s.dmg += 0.35`（或 `p.up.bloodrage`）；同步 `fury`；再重跑一拳/build 数值。

### 2.4【高】每日挑战种子不同步：刷怪位置与“后续三选一”随玩家站位变化
- **复现**（`g.startRun('fist', true)`，先清场到三选一，固定选同一个 `wlvup`）：
  - A：玩家在默认 (640,461) 选卡；B：选卡前把玩家挪到 (170,610) 再选。
  - 第 1 次三选一：A=B=`wlvup,crit,explode` ✓（此时选项已掷完）
  - **第 2 波刷怪**：A 首只 `421,304`，B 首只 `398,424`，后续整串不同 ✗
  - **第 2 次三选一**：A=`ult,burn,frost`，B=`wlvup,bounce,haste` ✗
  - 对照：A 与 C（都默认站位）两波刷怪与两轮选项完全一致 ✓ → 不是非确定性，是站位影响。
- **根因**：`randSpawnPos()`（game.js:352-360）用 `drnd()` 抽点，同时用**玩家当前位置**做 `<250` 拒绝重抽（:355）与 `spawns` 碰撞；`startWave`（:380）在选卡后、玩家可处于任意位置时调用它 → 抽签次数不同 → 同一个 `drnd` 流被消耗的行数不同 → 后面 `rollChoices()`（:439-440）拿到的选项也变了。
- **影响**：README「三选一选项、刷怪位置与所有人相同」不成立；只有第 1 波（玩家必然在初始点）能对上。`dev_smoke_test.js` 的 DAILY 段只在“默认站位 + 只比第 1 次选项”下测（300-313 行），所以没抓到。
- **建议**：刷怪点只由种子决定（不要因玩家站位拒绝/重抽；可预先在 `startRun` 用 `drnd()` 算好每波坐标，或按 `seed+waveIdx` 派生子流）；选项用独立 RNG 流（`seed+choice+waveIdx`）。验收：两个每日档，用不同走位+相同选卡，1–8 波刷怪与全部选项都应一致。

### 2.5【高】星刃蓄力重击「斩月」贴脸必空 + 穿过敌人
- **复现**：`startRun('blade')`，假人放在正前方不同距离，`releaseHeavy(1)` 后跑 80 帧：
  - 60px → **0**；120px → **0**；180px → **0**；240px → 349；260px → 349；320px → 349。
- **根因**（game.js:663-668）：`dist = 150 + cf*90` → 先把 `p.x/p.y` 瞬移 150–240px → 再用**位移前算好的 `p.face`** 做 `doSwing` 与 3 发剑气；敌人若在 150–240px 内，重击后已在玩家身后 → 挥砍与剑气全部向后落空。cf 越小 `dist` 越小，命中门槛也随之变化。
- **影响**：近战贴脸用重击（核心卖点「斩月」）白给、还可能把自己送进怪堆/弹幕；bot 只用左键，所以基线（星刃最快 69s）完全没暴露。
- **建议**：突进不要穿过目标（`dist = min(dist, max(0, d - 24 - r))` 或到最近敌人前停）；或位移后按新位置重新瞄准/双向判定；或剑气从原位置发出；加“40–240px 全距离命中”的回归。
- 另：`blade` 普通攻击的 46px lunge 也复用位移前 `face`（:615-622），**贴脸连打时会出现穿身后空挥**（180 帧假人平稳测试 basic 仅 28 伤）；建议同样处理。

### 2.6【高】重击的「爆炸」从未生效（`b.explode` 死字段）
- **复现**：
  - 铳 `releaseHeavy(0)`：`b.dmg=33, b.explode=25`，实际 `dealt=33`（应 58）；`cf=1`：`dmg=99, explode=70`，实际 **99**（应 169）。
  - 回旋刃重击 cf=0：`dealt=156` = 去/回 2×78；`explode=30` 没结算。
- **根因**：`releaseHeavy` 设置了 `explode`（:670 铳 `25+cf*45`，:673 回旋刃 `30+cf*30+st.explode`），`spawnBullet` 也带 `explode: st.explode||0`（:711），但 `bulletHit()`（:801-810）与 `updateBullets()` 碰撞分支（:745-757）**只调 `dealDamage` / 分裂，从没读 `b.explode`**；`dealDamage` 里只认玩家 stat 的 `st.explode`。全文件搜索 `b.explode` 仅赋值处。
- **影响**：源器说明「过载弹：穿透一切并爆炸」「断空：……并爆炸」不成立；`爆裂` 刻印本身走 `st.explode` 还有效，所以只坏“重击爆炸/弹体爆炸”。
- **建议**：在子弹命中（或首次命中/穿透每目标一次）处 `if (b.explode) { this.aoe(b.x, b.y, 70, b.explode); b.explode = 0; }`；注意别在 `bulletHit` 里对穿透多目标重复爆（可只在首次/或每次适当）；重测 0 蓄/满蓄伤害。

### 2.7【高】残响「保命时间 +0.4s/层」实际只有 +0.12s/层（最多 1.32s；修叠层后 1.44s）
- **复现**：`up.ult=1` → 能量 100，`castUlt()` → `invulnT=1.32`；`up.ult=2` → 仍 **1.32**（叠层 bug）；即使叠层修好，公式 `1.2 + 0.4*(st.ult)` = 1.2+0.4×0.6 = **1.44**。
- **根因**：`data.js:55` 的 `fx.ult = 0.3` 同时被当“伤害 +30%”与“保命 +0.4s”的倍率（game.js:1089 `gain = 1 + st.ult` 正确；:1091 却 `1.2 + 0.4 * (st.ult) = 1.2 + 0.12/层`）。README:46 / 帮助说「1.2~2s」。
- **建议**：保命时间改 `1.2 + 0.4 * (p.up.ult || 0)`（只算层数），或把卡面改成 +0.12s/层、README 改 1.2~1.44s。修叠层时一并回归。

---

## 3. 【中】机制与文案不一致 / 死卡 / 触屏

### 3.1 源器淬炼的「冷却 -5%/级」未实现
- `cardInfo('wlvup')`（game.js:419）写「伤害 +22%、冷却 -5%」。实测 `basicAttack` 后 `atkCd`：wlv1=0.1300，wlv5=0.1300；`releaseHeavy` 后：wlv1=0.1430，wlv5=0.1430。`wlv` 只用于 `base`（:606/653）与星刃 lunge（:617）。→ 要么按 `interval*(1-0.05*(wlv-1))` 同时作用 basic/heavy，要么删掉“冷却 -5%”。

### 3.2 冰结 ×2 没有任何额外效果（死叠层）
- `data.js:46` 允许 2 层；`dealDamage` 的 frost 块（:787-790）只看 `if (st.frost)`，减速幅度/冻结所需层数/时长完全一样：探针 frost×1 与 ×2 均 `{stunT:.85, slowF:.35, slowT:1.4}`；`st.frost` 数值只作真值。→ 二层请改成 2 层即冻/更强减速/延长，或 `max:1`。

### 3.3 「单次受伤 ≤30% 最大生命」实现正确，但在 100HP 常规数值下**永不触顶**
- `hurt()` 的 `Math.min(dmg, p.maxHp*0.30)`（:858）有效（smoke `hurt(9999)` → hp70）。但全敌人最大原始单发：精英落锤 24、重装 22、术士圈 16、射手/ Boss 弹 10、接触 9.9–18、坍缩 9；即使玻璃大炮 +20% → 精英 28.8 < 30。只有压最大生命（血契 ×2 → maxHp 70，30%=21；或玻璃+契约）才可能触顶。
- 也就是说“不会暴毙”实际靠的是敌人单发本来就 ≤24%；30% 上限是空保险。若想让它成为可感知的“血线护盾”，设计一发 >30% 的重击（Boss 冲撞/精英落锤）并让上限兜底；否则文档可弱化。**不算 bug，但与宣传体验有落差。**

### 3.4 触屏：没有暂停/退出按钮；`touch.on` 不可逆
- `bindTouch()`（:94-144）只绑定 `tbAttack/tbCharge/tbDash/tbUlt/tbBurn` 5 个按钮；`index.html:33-41` 只有 5 个；无 Esc 的手机/平板 **无法暂停、无法中途回标题/放弃**（只能打完/死或刷新丢局；存档只在 `finish` 时写）。README 的触屏段也只列 5 键。
- `window touchstart → activate()` 把 `touch.on=true` 一次后永不复位（:99）；混合设备（触屏笔记本）摸一下屏后鼠标瞄准永久失效、自动瞄准接管（`updatePlayer` :566-571）。建议：加暂停/退出触屏按钮；`touch.on` 允许鼠标移动/点击时切回（或提供切换）。
- 其余触屏逻辑：左半屏摇杆、`touch.id` 单指保护、按钮 `stopPropagation`、`touchend/cancel` 清理、`touch.mx/my` 复位；代码看是可靠的（未做真实触摸事件注入）。

### 3.5 其它文案 / 实现小偏差
- **射手“三连”**：README:67 写三连，代码 `for (k=-2..2)` 实际 **5 发扇形**（:930）。改文案或改 3。
- **第 7 波安全区**：README:68 写约 600×280；实测各波 = `1208×596 / 1148×536 / 1068×456 / 988×376 / 908×296 / 828×280 / 768×280 / 708×280` → 第 7 波 **768×280**（Boss 波 708×280）。
- **狂血时长**：data.js:78 写「受伤后 3 秒」；实际沿用 `bloodrageT=4`（:862）→ 4 秒。
- **背水**：「暴击伤害 ×2.5」——暴击基础 ×2，`critMul` 设为 2.5 实为 +25% 暴击伤害，不是 ×2.5；作为聚变偏弱。
- **一拳超人可达性**：README:63 的「力×3+沸腾×2+血怒+玻璃大炮+锐眼×3+背水 + wlv5」需 3+2+1+1+3＋4 次 wlvup = **14 次选择**；单局最多 **7 次**（wave1–7 清波后各 1 次，wlvup 还只 70% 概率替换出现）。smoke 的 ONE_PUNCH 是直接赋值 `p.wlv=5; p.up={...}`，不是可达路线。即使叠层修好，这套“满配”也要 14 次选择才凑得出；建议 README 标“测试台配置”或调整选择次数/卡池；可达的“一拳”需约 5–6 次选择（wlvup+power+boil+glass+crit+背水 → 必暴击满蓄 950 血精英）。
- **README 统计/基线漂移**：写「dev_smoke 26 项」，实际打印 23 个 `_OK`（+`ALL_V2_OK` 共 24 行）；bot 基线写 staff 9/10、minHp 23 等，本次默认 50/50（staff 10/10），`random` 为 48/50（gun 9/10、staff 9/10）；bot 用 `Math.random`，基线是样本而非确定值，建议标“一次样本”。
- **`blur` 时正在蓄力**：`blur` 清 `mouse.right` + `paused=true`（:90），但不清 `p.charging`；按 Esc 恢复后 `updatePlayer` 会立刻 `releaseHeavy`（自动甩出当前蓄力）。低危但意外；建议 blur 里一并清 charging/chargeT，或暂停时保留 `mouse.right` 状态。
- **极限闪避判定包含“贴到敌人身体”**（:527 `e.r+p.r+14`），不要求敌人真的在出招；dash 穿过怪即触发 +12 能量/慢动作/必暴击。低危；与「弹/一次攻击本来会打中你」的描述略宽。
- **坍缩伤害**走 `hurt(9)`，受 0.55s 无敌帧影响：实测场外 6 秒只结算 6 次（-54 HP），并顺带 +30 能量、触发 4s 血怒（免费 +35%）；若“持续掉血”预期是每 0.5s 一跳，实际约 0.83s/跳。可接受，注明即可。

---

## 4. 平衡 / 体验目标核对

### 4.1 bot 基线（本次实测，10 局/源器）
| 源器 | 默认 胜 | 默认 均时 | 最低血(均) | 结束血(均) | ≤35 结束 | random 胜 | random 最低血 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 崩拳 | 10/10 | 97s | 65 | 90 | 1 | 10/10 | 52 |
| 星刃 | 10/10 | 69s | 48 | 84 | 0 | 10/10 | 45 |
| 脉冲铳 | 10/10 | 116s | 37 | 75 | 1 | 9/10 | 36 |
| 星杖 | 10/10 | 107s | 49 | 67 | 2 | 9/10 | 35 |
| 回旋刃 | 10/10 | 105s | 60 | 80 | 0 | 10/10 | 62 |

- 默认 **50/50**、random **48/50**：完美瞄准+绕圈+有弹就闪的 bot 接近全胜。“血线蹦迪”在 bot 上只明显出现在**铳/杖**（minHp 37/49、lowEnds 1–2；random 4/2 次 ≤35）；拳/回旋刃最低血仍 52–65，很少濒死。真人不完美，会更吃力；但若目标是“血线蹦迪”，当前 30% 上限+命线+0.55s iframe+低单发伤害让崩拳/回旋刃偏安稳。建议在 bot 统计里加“HP<40% 的回合占比/次数”，并按反馈微调（如提高后期单发或减少回血）。
- 时长 69–119s、8 波，节奏 OK；星刃明显最快（部分因为 lunge 贴脸 + 普攻高频；但重击 bug 与贴脸空挥仍在）。

### 4.2 武器 / 聚变 / 套路
- **崩拳**：重击 40–180px 命中（40–60 还会吃 110 范围冲击波 224 伤），220px 外空；普攻 3 击击退 70 会让木桩式连打掉目标（设计如此）。OK。
- **星刃**：普攻 DPS 高、lunge 贴脸会空挥（见 2.5），重击贴脸全空（2.5）——需要修；修后可能偏强，同时要关注 240px 突进。
- **脉冲铳**：重击「过载弹」爆炸缺失（2.6）→ 实际比文案弱；bot 耗时最长（116s）。
- **星杖**：重击 5 枚陨星：只有 1 个敌人时 4 枚落随机点（实测单目标仅 21 伤），对群才发挥；符合“陨星”设计，可接受。
- **回旋刃**：重击爆炸缺失；来回两段伤害正常（smoke `BOOMERANG_OK hits=2 dmg=52`）。
- **聚变逐条验证**（全部 16 条：均能触发且效果生效，详见 §5）：
  - 有效且体感清晰：蜂群（分裂子弹 bounce=2）、超导（冻结目标雷击 12→24）、星落（追踪子体）、血月（+0.2 dmg/rate in edge）、疾风（dash 后 rate→1.6）、血魔（leech 4% + 溢出盾 20/30）、冰爆（24 AoE）、雷暴（3 击触发 vs 4）、雷引/焰蚀/爆裂/殉爆/过载、回响（25 能量）、燕返（+35% crit）、连锁（+1 目标）、疯狂（fury +30% rate，4s）。
  - **偏弱/受 bug 影响**：背水（暴击 2→2.5，仅 +25% 暴伤）；不屈（+50% dmg 5s 正常，但被“免费血怒”稀释）；狂血依赖死卡血怒（见 2.3）；回响的 25 能量在“F 自充能”漏洞下无意义。
  - **风/星落/殉爆**已复核：wind `windT=1.5` 后 rate 1.6；starfall 子体 homing；detonate 近邻 burn 传播 + 灼烧死亡 60 范围 22 爆（smoke 测传播，代码 `killEnemy` 有 22 爆）。
- **「魔法导弹」（星杖+追踪+分裂→星落）**：**2 次选择**即可达成（homing+split），追踪弹命中分裂 2 枚追踪子体（探针 + smoke 均过）——可达、成立，是 v2 最好的 build 之一。
- **「万剑归宗」（星刃 3 击剑气 + 分裂/弹射/雷引/焰蚀）**：可达成（4 次选择：split/bounce/arc/burn → 蜂群+过载）；3 击剑气走 `spawnBullet` 吃这些属性；没有单独测 3 击，但代码路径一致。
- **「一拳超人」**：如 §3.5 所述——满配 14 次选择**不可达**；"简化拳"（wlvup+power+boil+glass+crit+背水，必暴击满蓄）约 6 次可达；叠层修好后需重调。另“必须靠极限闪避拿 critReady 才必暴击”，实际也可靠 15% 锐眼随机暴击。
- **无限构筑**：单局只有 7 次选择，且叠层失效（§1）→ 目前既不“无限”也不“可叠”；修复叠层后建议把 power/haste/crit 的无限层当成卖点写清（或设上限）。
- **“能一直无敌/无限连发/无限能量”**：已证实的只有**残响自充能连发**（§2.2）；另 `dash` 贴怪可稳定 +12/次（cd 0.9→0.72），但不足以无限；`burnBlood` 生命成本 + `vampire` 溢出盾（skip 回 20→满血时变 20 盾，上限 30）是可控 synergy；未发现其它无条件无限能量。

---

## 5. 已验证通过（本次动态 / 只读复核）

- **数据宣称**：5 源器（fist/blade/gun/staff/boomerang）、24 刻印、16 聚变（16 个 need 的 id 均存在）、8 波、6 敌人+Boss（chaser/shooter/mage/tank/elite/add/boss）全部核对一致。
- **自带测试**：`node --check data.js && game.js` 通过；`dev_smoke_test.js` → `ALL_V2_OK`（exit 0，23 个机制 OK + ALL；含 SKIP_CHOICE_OK）；`dev_stress_test.js` 80 局 → `V2_STRESS_DONE errors=0`；`dev_bot_test.js` 默认 50/50、random 48/50（表见 §4.1）。
- **命线**：初始 1 条；致命伤→消耗→hp=35、无敌 2.6s、清弹、击退 120、+25 能量、`aegisT` 若有不屈；`EBULLET_REVIVE_OK`（同一帧多颗弹不崩）；`thread` 刻印 +1 且 `onLethal` 可再次触发（代码）。无命线时 `hurt(999)` → over，`finish` 幂等。
- **险境 <40%**：boil/frenzy/血月 生效（`st.dmg=1.55` smoke；血月探针 1.5/1.5）；HUD `hpBox.edge` + 红边心跳（代码）。
- **燃血 E**：hp 100→91、energy 0→26、boilT=3、`st.edge=true`；hp 不足 `cost+8` 时拒绝、满能量拒绝（smoke + 代码）；不会烧死自己。
- **极限闪避**：dash 无敌帧内 hit → `dodges++`、+12 能量、`slowT=0.34`、`critReady=true`、`swallowT=1.5`（smoke 验证能量/慢动作；代码验证必暴击）；每 dash 只奖励一次。
- **擦弹**：ebullet 擦过 +2（刻印×2/范围×1.4）；每颗只算一次；smoke GRAZE_OK。
- **残响 F**：满 100 才放；清空 `ebullets`、回 6、无敌、5 源器各自效果均造成伤害（smoke ULT_OK；`fist` 175 范围 95+击退、`blade` 230 范围 72+8 弹、`gun` 24 弹、`boomerang` 10 柄、`staff` 6 陨星）；`echo` 返还 25。
- **汇界坍缩**：safe 逐波 `1208×596 → 1148×536 → 1068×456 → 988×376 → 908×296 → 828×280 → 768×280 → 708×280`；第 3 波场外 6s：hp 100→46（6 跳 ×9，受 iframe 影响），能量 0→30；安全区内 6s hp 不变。✓ 生效（数值见 §3.5 注释）。
- **敌意沸腾**：`waveTime=19` 时 chaser speed 150→195，`_enrageDone=true`，只触发一次（代码）。✓
- **Boss 两阶段 & 死亡竞态**：7 波后 `startWave(7)` 生成 4500HP Boss；50% 进 phase 2（banner、cd 缩短）；环弹/5 连扇形/冲撞/召残影（phase 1 为环+扇形+召唤，冲撞仅 phase 2）；**击杀 Boss** → `victoryT=1.5`、`invulnT=2.5`、清 `ebullets`；窗口内玩家受击被无敌挡住，20 帧后仍 play、hp 100；1.5s 后 `over/won=true`，未出现“Boss 死但玩家也死”竞态。✓
- **状态机**：`over → startRun` 重置（wlv=1、state play、wave 0）；`over → showTitle`（player=null、state title）；`title → showHelp → showTitle`；`paused=true` 时 `raf` 不进 update（time 冻结），取消后恢复；`finish()` 二次调用不重复计数；`startRun` 清空 paused/choice/enemies/子弹等。`choice` 只能通过选卡/跳过离开（`chooseCard` 校验 state；`skipChoice` 回 20 血并进下一波）；`Esc` 只在 play 切换暂停。未发现死锁。
- **聚变逐条**（除 smoke 已测的 wind/starfall/overload/detonate/backwater/echo/fury/swallow/stormchain 外，本次补测）：
  - swarm：分裂子体 `bounce=2`（2 个子体）✓
  - supercon：冻结目标雷击 24 vs 普通 12 ✓
  - bloodmoon：edge 时 dmg/rate 1.3→1.5 ✓
  - aegis：断线后 `aegisT=5`、dmg +0.5（探针 2.15 中含免费血怒 0.35）✓
  - vampire：leech .04（2%×2）、溢出 20→盾 20、到 30 封顶 ✓
  - iceburst：杀掉冻结敌人 → 邻近 -24 ✓
  - storm：3 击触发雷引（无聚变需 4 击）✓
  - wind：dash 后 rate=1.6（1+.2 haste+.4）✓
  - 其余 9 条见 smoke FUSION_FX_OK / DEEP_FUSION_OK（overload 消耗 burn + 70 范围 22；detonate 传播 burn；starfall 追踪子体；backwater critMul 2.5；echo ≥25；fury rate+0.3；swallow crit+0.35；stormchain 存在）— 均生效，唯 backwater 偏弱。
- **其它**：`burnBlood` 后 boilT 使 `st.edge` 为真（不选沸腾也能触发险境判定/红边）；`chooseCard` 处理 maxHp/thread；`pact`/`vigor` 逐层生效；`recalcFusions` 发现新聚变写入 `save.fusions` 并 toast/banner；`finish` 写 runs/wins/best/embers/fusions/daily 并 `saveNow`；`showEnd` 重开保留 `wid` 与 `daily`（同种子）；`loadSave` 容错；`localStorage` 异常被捕获。
- **稳定性**：自带 80 局 stress 0 error；`fuzz`（本次随机 180 帧×多武器、多种状态）无 NaN/异常；`node --check` 通过。

---

## 6. 建议修复顺序（给 lead）

1. **`calc()` 叠层**（§1）→ 重跑 ONE_PUNCH/bot；这是“无限构筑”的地基。
2. **重击冷却/零蓄伤害**（§2.1）→ 加 `atkCd` 门槛与最低蓄力；重测 5 武器重击。
3. **残响自充能**（§2.2）→ 大招伤害不回能/封顶；否则 F 连发。
4. **每日种子**（§2.4）→ 刷怪与选项脱离玩家位置/独立 RNG 流；补跨站位回归。
5. **血怒门控**（§2.3）→ 去掉全员白拿、让卡生效；重调数值。
6. **星刃重击穿身**（§2.5）与 **b.explode 未读取**（§2.6）→ 两个很具体的代码缺陷。
7. **残响保命时长**（§2.7）、**wlv 冷却**（§3.1）、**冰结 2 层**（§3.2）；文案 `三连/600×280/26项/bot 基线` 一起校对。
8. 触屏补暂停/退出 + touch/mouse 切换；考虑让 30% 上限真正被触发、提升“血线蹦迪”体感（当前 bot 拳/回旋刃最低血仍 52–65）。
9. 补测试盲区：叠层、重击（冷却/爆炸/贴脸）、每日跨站位、保命时长、血怒门控、wlv 冷却、冰结 2 层、Boss 竞态、pause/blur；bot 加入右键/E 的使用。

---

### 附：临时脚本复现要点（均已清理，可按描述重建）
- 公共：`vm.runInContext(data+game)`，DOM 桩同 `dev_smoke_test.js` 前 55 行；`g.startRun(wid)` 后手动清 `spawns/enemies/ebullets/teles`；假人 = `spawnEnemy('tank', x, y)` 后设 `hp=maxHp=1e9, speed=0, stunT=999`。
- 叠层：`p.up.power=3; recalcFusions(false); calc(); g.st.dmg`。
- 重击连点：每帧交替 `g.mouse.right = (i%2===0)`，`g.mouse.x/y` 指假人，`g.dealt` 统计 180 帧；`releaseHeavy` 包一层计数并在 `p.atkCd>0.02` 时计数。
- 每日：两次 `startRun('fist', true)`，清场 `update(0.7)` 到 choice，固定 `chooseCard(choices[0])`，一次选卡前把 `player.x/y` 挪到 (170,610)，比对 `spawns` 与下一轮 `choices`。
- Boss 竞态：`waveIdx=7; startWave(7)` → 等 Boss → `dealDamage(boss, 99999, {crit:true})` → 检查 `invulnT≥2.5`、窗口内 `update` 仍 play、最终 `over/won`。
- 聚变：见本报告 §5 每条的触发条件（如 supercon：`e.stunT=1` 后 `chainLightning` 比较 24 vs 12）。
