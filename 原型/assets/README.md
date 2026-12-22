# 《汇界 The Intercept》美术素材（assets）

由美工（art）用本机 ComfyUI 生成，11/11 全部产出。**只新增了 `原型/assets/` 目录，未改动 game.js / index.html / style.css / dev_smoke_test.js。**

## 模型与工作流

- **模型**：`NoobAI-XL-v1.1.safetensors`（SDXL anime checkpoint，Danbooru 标签提示词），未使用 LoRA / ControlNet。
- **启动**：`D:\工作\ComfyUI_windows_portable\python_embeded\python.exe -s ComfyUI\main.py --windows-standalone-build --listen 127.0.0.1 --port 8188 --disable-auto-launch`（后台运行，API `http://127.0.0.1:8188`）。
- **工作流**（`_work/gen.py` 直接走 ComfyUI `/prompt` API）：`CheckpointLoaderSimple` → `CLIPTextEncode`(正/负) ×2 → `KSampler`（`dpmpp_2m` + `karras`，28 步，CFG 6.0，denoise 1.0）→ `VAEDecode` → `SaveImage`。背景 1344×768，角色 896×896。每张约 4–25 秒（RTX 4090）。
- **采样/提示词**：`_work/jobs_wave1..4.json`（含每张 seed）；全部原始输出保存在 `raw/`。
- **角色抠图**：`_work/cutout.py`。角色先在近白底（白/近白、或纯薄荷绿底）上生成 → 边缘种子颜色距离泛洪 → 内部颜色外渗（避免白边）→ 高斯 alpha 蒙版 → 裁方形 → 512×512 RGBA 透明 PNG。`enemy_shooter` 抠自薄荷绿底，`enemy_boss` 抠自近黑底，其余抠自近白底。
- **背景处理**：`_work/postprocess.py`。1344×768 等比缩放居中裁切到目标尺寸，叠加轻微压暗/暗角/上下渐变（便于 UI 文字与游戏元素可见），未改画面内容。原始未处理版在 `raw/`。
- **复现**：`python _work/gen.py _work/jobs_waveN.json` 重新生成；`python _work/cutout.py` 重新抠图；`python _work/postprocess.py` 重做背景后处理。

## 最终交付（manifest 映射）

| 键名 | 文件 | 尺寸 / 透明 | 画面内容 | seed |
|---|---|---|---|---|
| `menu_bg` | `menu_bg.png` | 1200×675，不透明 RGB | 橙红黄昏天空下层层叠叠的浮空赛博奇幻巨城：三层层叠的浮岛/尖塔、青绿霓虹高楼、金色法阵，青绿×橙色调；上下加暗渐变+暗角，中心略压暗便于叠标题/按钮。无文字无人物。 | 20261223 |
| `hero` | `hero.png` | 512×512，**透明 RGBA** | 青绿色兜帽主角：深色装甲紧身衣、黑底青白发光面罩、握斜指左上的青色能量剑，站姿，青绿描边赛博忍者风。 | 20261241 |
| `enemy_chaser` | `enemy_chaser.png` | 512×512，**透明 RGBA** | 红色暴徒（Q版）：红头巾/红夹克、黑背心，高举狼牙棒、另一手链锤尖刺球，咧嘴坏笑、马步。 | 20261254 |
| `enemy_shooter` | `enemy_shooter.png` | 512×512，**透明 RGBA** | 蓝色持枪士兵：蓝色装甲+粉紫护目镜，蹲姿端长管能量步枪朝左。 | 20261226 |
| `enemy_mage` | `enemy_mage.png` | 512×512，**透明 RGBA** | 紫色术士/魔女：超大尖顶帽、黑脸发光粉紫眼、紫黑长袍、紫色水晶法杖与粉色魔法球，前倾施法姿态。 | 20261243 |
| `enemy_assassin` | `enemy_assassin.png` | 512×512，**透明 RGBA** | 洋红刺客（Q版）：洋红兜帽+围巾、黑紧身衣、青眼，双持两把弯曲的洋红发光刀刃，跃步前冲。 | 20261253 |
| `enemy_tank` | `enemy_tank.png` | 512×512，**透明 RGBA** | 棕褐重装：古铜/棕褐重甲巨汉，左臂大圆盾（无锤），胸口橙色发光核心、护臂/护膝橙色符文，小头盔橙眼，站姿。 | 20261245 |
| `enemy_boss` | `enemy_boss.png` | 512×512，**透明 RGBA** | 青绿镜像「投影·你」：黑色兜帽身影（与主角同款发光青眼/青色胸核/青色电路纹），俯冲前奔，一道巨大的青→黄月牙斩击能量弧。 | 20261246 |
| `enemy_enchanter` | `enemy_enchanter.png` | 512×512，**透明 RGBA** | 金色附魔师（Q版）：金色太阳光环、金冠、金长发、黑脸金眼、金白符文长袍、金法杖，张臂施法。 | 20261247 |
| `bg_zone1` | `bg_zone1.png` | 1200×680，不透明 RGB | 雨夜赛博街道：空无一人的湿滑反光巷道、青蓝主调 + 洋红/橙色霓虹招牌符文、远景雨雾灭点；已压暗+暗角。无文字无人物。 | 20261224 |
| `bg_zone2` | `bg_zone2.png` | 1200×680，不透明 RGB | 室内赛博奇幻竞技场/教堂：对称拱廊、高窗投下紫粉光、地面中央青色水晶方尖碑+巨大青色法阵、两侧青色符文碑；已压暗+暗角。无文字无人物。 | 20261232 |

## 透明背景说明

- **8 张角色立绘（hero + 7 敌人）均为真正的透明背景 512×512 RGBA PNG**，可直接 `ctx.drawImage` / `<img>` 叠加在场景上；统一做了 5.5% 画布留白、内容居中方形裁切，按同一显示尺寸绘制即可保持相对大小。
- **3 张背景（menu_bg / bg_zone1 / bg_zone2）为不透明 RGB**，已按目标尺寸裁切并压暗。原始未处理版在 `raw/`。
- 抠图为自动颜色键控+alpha 蒙版，非手工像素级精修：半透明发光（如能量剑光晕）被保留为不透明/半透明实体，极少量边缘可能有 1–2px 软边。已在深色/浅色两种底上目检：`_work/preview_sprites_dark.png`、`_work/preview_sprites_light.png`（8 张当前选用立绘的联系表）。
- 未做镜像翻转；所有角色面朝观者或略侧，武器方向见上表（shooter 枪朝左；hero 剑指左上；boss 斩击在左下方）。游戏内需要朝右时可 `ctx.scale(-1,1)` 翻转。

## 尝试与取舍（成功/失败）

- **全部 11 个键成功**，无缺图、无文字/水印（负向提示词含 `text, watermark, signature, logo`）。
- 共生成 20 张原始候选（均在 `raw/`）：首轮 4 张 + 第二轮 7 张 + 白底变体 7 张 + 重试 4 张（刺客/暴徒各 2 个新 seed）。
- 被弃用的候选：`raw/hero.png`（青色背景难抠，改用白底 `hero_w.png`）、`raw/enemy_boss.png`（青底速度线，改用动态更强的 `enemy_boss_w.png`）、`raw/enemy_chaser_w.png`（紫白三角背景难抠 + 非Q版）、`raw/enemy_chaser_w3.png`（人物过小）、`raw/enemy_assassin_w.png`（无武器、偏幽灵）、`enemy_assassin_w2.png`（单刀+白面具，被双刀版 w3 取代；其透明成品另存 `_work/alt_enemy_assassin_w2.png` 备用）、`raw/enemy_mage.png`（深底优雅但难抠）、`raw/enemy_tank.png`（有火焰/重复小人）、`raw/enemy_enchanter.png`（金色边框），以及其余未采用的白底/绿底变体。
- 生成过程中没有失败/超时；ComfyUI 8188 仍在后台运行（可 `Stop-Process -Id 18228` 关闭，若 PID 已变按进程名查找）。

## 其他文件

- `raw/`：ComfyUI 原始 896×896 / 1344×768 PNG（未抠图、未裁切、未压暗），可作备用或重新处理。
- `_work/`：生成/抠图/后处理脚本（`gen.py` / `cutout.py` / `postprocess.py`）、jobs 配置、统计脚本、QA 联系表（`preview_sprites_dark.png` / `preview_sprites_light.png`）、备选刺客透明图 `alt_enemy_assassin_w2.png`。
- `manifest.json`：键名 → 文件名 映射，可直接 `fetch('assets/manifest.json')`。
