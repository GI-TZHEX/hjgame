# 《汇界 The Intercept》Q 版 chibi 统一美术包（assets/q）

> 新任务：统一 Q 版 chibi 画风重生成 8 个角色 + 角色立绘。**只写 `原型/assets/q/` 与 `原型/assets/_work/`，未动旧 `assets/*.png`、`game.js`、`index.html`、`style.css`、测试。**
> 切换方式：把加载目录从 `assets/` 换成 `assets/q/`（manifest 键名结构一致，另加 `portrait_hero`、`portrait_boss` 两个键）。

## 产出（10 个 PNG + manifest + README）

### 8 张 chibi 精灵：512×512，真透明 RGBA，四周约 5% 留白（实测内容 bbox 距边 25–26px）
统一语言：约 2–3 头身 super-deformed、粗黑描边、平涂 cel shading、贴纸感、青绿 × 橙红霓虹点缀；白/灰底生成 → 颜色键控泛洪 → 内部颜色外渗 → 高斯 alpha 蒙版 → 居中裁方形 → 512×512（`_work/q_cutout.py`）。

| 键名 | 文件 | 选用 raw（seed） | 画面内容 / 配色 |
|---|---|---|---|
| `hero` | `hero.png` | `raw/hero_c.png`（20261290） | 青绿兜帽 + 红色整脸面罩、深灰近黑紧身战斗服、青色电路线与红橙节点；右手斜持红白发光能量剑，站立。青绿×橙红主色。 |
| `enemy_chaser` | `enemy_chaser.png` | `raw/enemy_chaser_c.png`（20261292） | 红发刺猬头红头巾暴徒，咧嘴狞笑，红夹克黑内搭，双手抡起一根占满画面的巨型狼牙棒，黑裤红鞋，前冲姿态。红×黑×青蓝棒身。 |
| `enemy_shooter` | `enemy_shooter.png` | `raw/enemy_shooter_c.png`（20261294） | 超大圆头盔蓝色重甲兵（橙红肩甲/镶边、荧光黄绿护目镜、青色耳灯），一手提着紫橙配色的大号能量枪；矮壮 Q 版。蓝×橙×青。 |
| `enemy_mage` | `enemy_mage.png` | `raw/enemy_mage_d.png`（20261297） | 紫尖顶大魔女帽 + 橙发橙眼臭脸小魔女，紫袍；举一根顶端是橙色太阳法球的法杖，身周有暖黄光晕。紫×橙×荧黄。 |
| `enemy_assassin` | `enemy_assassin.png` | `raw/enemy_assassin_c.png`（20261298） | 洋红兜帽 + 飘带、黑底白/青电路纹紧身衣；一橙一青异色眼（世界线重影感）；双持两把橙红发光弯刃，前倾跃步。洋红×橙×青。 |
| `enemy_tank` | `enemy_tank.png` | `raw/enemy_tank_b.png`（20261270） | 超大头棕褐重甲巨汉：橙色 V 形发光面罩、胸口橙色核心、两臂熔岩橙发光巨拳、粗短腿重靴；双拳紧握蹲站，压迫感 Q 版。棕×橙×黄。 |
| `enemy_boss` | `enemy_boss.png` | `raw/enemy_boss_b.png`（20261272） | 青绿镜像「投影·你」：与主角同款青绿兜帽、青橙双色面罩/双青眼、青绿围巾、黑色身体+青色电路；双持洋红霓虹能量刃，悬浮前倾（双侧刀刃展开）。青绿×橙×洋红。 |
| `enemy_enchanter` | `enemy_enchanter.png` | `raw/enemy_enchanter_b.png`（20261274） | Q 版金色附魔师：金色太阳射线光环 + 金冠 + 金色长卷发、黑底橙金眼、金橙符文长袍（带青色宝石/青纹）、金色权杖、另一手托金色圣杯/魔球。金×橙×青。 |

### 2 张立绘：512×768 不透明 RGB，深色霓虹底（非透明）
| 键名 | 文件 | 选用 raw（seed） | 画面内容 |
|---|---|---|---|
| `portrait_hero` | `portrait_hero.png` | `raw/portrait_hero_b.png`（20261281） | 半身立绘：青绿兜帽赛博忍者，灰色机械面甲 + 橙红发光双眼，双手握青→粉渐变发光能量刃横于身前；背景是赛博夜城霓虹楼群 + 橙红/青色边缘光，粗黑描边+精致赛璐璐上色（2:3 竖构图）。 |
| `portrait_boss` | `portrait_boss.png` | `raw/portrait_boss_a.png`（20261282） | 半身立绘：「投影·你」——青绿兜帽 + 青橙红故障风机械面具（青色中缝、橙红裂纹、青色发光眼），背景是红青数据电路/故障网格；更强的青绿×橙红对比，压迫感镜像 Boss。 |

> 立绘为深色霓虹底 RGB（按需求允许「透明或深色底」），直接可作开场/对话/角色选择的大卡；如需透明立绘可后续再抠。原始 768×1152 在 `raw/`，已等比缩到 512×768。

## 模型 / 工作流 / 复现

- **模型**：`NoobAI-XL-v1.1.safetensors`（SDXL anime），ComfyUI `http://127.0.0.1:8188`（本轮复用仍在运行的进程 PID 18228，未重启）。
- **工作流**：`CheckpointLoaderSimple` → `CLIPTextEncode` 正/负 ×2 → `KSampler`（`dpmpp_2m` + `karras`，CFG 6.0，denoise 1.0）→ `VAEDecode` → `SaveImage`。
  - chibi 精灵：896×896，28 步；**统一 style 词**：`chibi, super deformed, 2 head proportions, huge head, tiny body, stubby limbs`（首轮为 2.5 head/短肢）`+ thick black outlines, bold lineart, flat colors, cel shading, sticker style, cyberpunk, neon glow, teal and orange-red color scheme, isolated on pure white background, no shadow`。
  - 立绘：768×1152，30 步；`chibi style, detailed character portrait, upper body, bust shot, ... drama rim light, detailed shading, game key art`。
- **脚本**：`_work/gen_q.py`（jobs：`_work/jobs_q1.json` 首轮 16 张、`_work/jobs_q2.json` 重试 10 张、`_work/jobs_q_portrait.json` 立绘 4 张）、`_work/q_selection.json`、`_work/q_cutout.py`、`_work/q_run.py`、`_work/q_verify.py`。共生成 30 张候选，全部保存在 `q/raw/`。
- **抠图**：`q_cutout.py` 在上一版基础上加了「只保留显著连通前景（<最大块 8–12% 的碎块丢弃）」以剔除模型偶发的迷你重复小人；其余流程同旧版（背景色距离泛洪 + 封闭口袋填充 + 内部颜色外渗防白边 + 高斯 alpha + 方形裁切）。
- **复现**：`python _work/gen_q.py _work/jobs_q2.json` → 改 `_work/q_selection.json` → `python _work/q_cutout.py`。

## QA（深浅底联系表 + 透明占比 / 白边自检）

- **深底联系表**：`E:\projects\games\原型\assets\_work\q_work\preview_sprites_dark.png`（4×2，1680×840，深蓝棋盘格）
- **浅底联系表**：`E:\projects\games\原型\assets\_work\q_work\preview_sprites_light.png`（4×2，1680×840，浅灰蓝底，用于查白边/残留底）
- **立绘预览**：`E:\projects\games\原型\assets\_work\q_work\preview_portraits.png`（两张 512×768 并排）
- **透明自检**（`_work/q_verify.py` 结果）：

| 文件 | 尺寸/模式 | alpha=0 占比 | 全不透明占比 | 四角 alpha | 内容 bbox 边距（px） |
|---|---|---|---|---|---|
| hero.png | 512² RGBA | 72.1% | 25.1% | 0/0/0/0 | 左26 上25 右27 下25 |
| enemy_chaser.png | 512² RGBA | 76.9% | 20.7% | 0/0/0/0 | 左82 上25 右83 下26 |
| enemy_shooter.png | 512² RGBA | 53.6% | 44.0% | 0/0/0/0 | 左43 上25 右43 下25 |
| enemy_mage.png | 512² RGBA | 72.1% | 24.0% | 0/0/0/0 | 左25 上38 右26 下38 |
| enemy_assassin.png | 512² RGBA | 78.3% | 18.2% | 0/0/0/0 | 左96 上25 右97 下25 |
| enemy_tank.png | 512² RGBA | 56.2% | 41.6% | 0/0/0/0 | 左44 上25 右44 下25 |
| enemy_boss.png | 512² RGBA | 79.7% | 18.1% | 0/0/0/0 | 左25 上90 右25 下90 |
| enemy_enchanter.png | 512² RGBA | 65.6% | 30.4% | 0/0/0/0 | 左55 上25 右55 下25 |
| portrait_hero.png | 512×768 RGB | — | — | — | 不透明深色底 |
| portrait_boss.png | 512×768 RGB | — | — | — | 不透明深色底 |

深浅底目检：8 张均无白边/灰边、无底块残留、无重复小人；每张 alpha 0 占 53–80%、四角全透明。个别高亮/白色元素（hero 剑身白芯、enchanter 白脸、chaser 眼白）是角色本体保留不透明，不是抠图残留。

## 取舍与备选（`q/raw/`）

- 首轮 16 张中：`hero_b`（青绿兜帽+橙围巾+异色双剑，2.5 头身、深灰底）、`enemy_chaser_a`（更写实 4 头身）、`enemy_assassin_a`（Q 版但拿枪不是双刀）、`enemy_mage_b`（黑底霓虹超 Q，但漂浮法阵/黑底难抠）、`enemy_tank_a`、`enemy_boss_a`（红晶爆炸背景）、`enemy_enchanter_a` 等未选。
- 重试 10 张（jobs_q2）解决首轮「不够 Q / 武器不对 / 重影」：最终选 `hero_c`、`chaser_c`、`shooter_c`、`mage_d`、`assassin_c`。
- 立绘候选：hero 选 `portrait_hero_b`（带刀半身+夜城，`portrait_hero_a` 是双色眼特写）；boss 选 `portrait_boss_a`（故障面具+电路底，`portrait_boss_b` 是偏人脸的兜帽红眼版）。
- **备选可换**：`q/raw/hero_b.png`（更细的青绿兜帽+橙围巾+双剑 Q 版，深灰底）、`q/raw/enemy_assassin_a.png`（Q 版手枪版）、`q/raw/enemy_mage_b.png`（黑底霓虹法阵版）、`q/raw/enemy_boss_a.png`（红晶爆炸动态版）。
- 未被选中的候选都在 `q/raw/`（30 张）与 `_work/q_work/`；旧版 `assets/*.png` 原封未动，可随时回退。

## 给整合方的提示

- `q/` 内文件名与旧 `assets/` 相同（8 敌人 + hero），manifest 额外多 `portrait_hero`、`portrait_boss`；可直接切换目录。
- 角色统一按 512×512 画框居中、约 5% 留白；同尺寸绘制即可保持比例（tank/shooter/enchanter 视觉体量更大，boss 因双刃展开实际内容更高）。`enemy_boss` 内容垂直居中（上下 90px 留白），如按脚底对齐可 `drawImage` 时 y 偏移。
- `enemy_shooter` 枪朝左上方；`hero` 剑斜指左下；`enemy_boss` 双刃左右展开。需要朝右可水平翻转。
- 立绘是 2:3（512×768）不透明深底：适合放角色选择大卡 / 对话立绘框 / 开场；裁成 1:1 头像可 `drawImage(img, 0, 0, 512, 512)` 取上半身。若要透明立绘需要再做抠图（本轮未做）。
- 角色均朝观者，站位统一；无文字、无水印。
