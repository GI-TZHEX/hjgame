# 迁移到 Mac 的操作清单

> 本文件随 git 仓库一起克隆，供 Mac 上的 DSH 或本人照着执行。
> 目标：把 `汇界原型` 项目 + 「每日简报」自动化完整迁到 Mac。

> **当前迁移包**：`汇界项目_Mac迁移_V0.18_20261216.zip`（内容：`原型/`、`设定集/` 全部文档、`生图工作流/`、`发布/README.md`、本文件；不含 `.git` 与 `设定集/废案` 大文件）。完整仓库（含历史与废案）地址：https://github.com/GI-TZHEX/hjgame

## 前置

- macOS，已装 **DSH**（DeepSeek Harness）并启用飞书插件
- **Node 22**：`brew install node@22`
- **Git**：macOS 自带
- 飞书自建应用凭证：`appId = cli_ab953fa54339dcc9`，`appSecret` 沿用之前配置过的那个（**凭据，勿提交进 git、勿外传**）
- 目标飞书群：`DSH report`，`chat_id = oc_07b3a71e27f4d90be8afb4aba1524a7b`（飞书云端，跨机器不变）

## 步骤

### ① 拉代码（二选一）

```bash
# A：从远程克隆（仓库已推送）
git clone https://github.com/GI-TZHEX/hjgame.git ~/projects/games

# B：直接把整个含 .git 的文件夹拷到 Mac
# （拷贝后：cd 到该目录即可）
```

### ② 验证代码自检

```bash
cd ~/projects/games/原型
node --check game.js      # 退出码须为 0
node dev_smoke_test.js    # 退出码须为 0
```

### ③ 配置飞书 CLI

用 DSH 飞书插件自带的 lark-cli：

```bash
lark-cli config init --app-id cli_ab953fa54339dcc9 --app-secret-stdin
# 然后粘贴 appSecret 并回车
```

验证能访问到目标群：

```bash
lark-cli im +chat-list --as bot --types group
# 应出现「DSH report」，chat_id = oc_07b3a71e27f4d90be8afb4aba1524a7b
```

### ④ 重建「每日简报」任务

- 工作目录：Mac 上的项目根目录（如 `~/projects/games`）
- 时间：每周一~五 09:00（Asia/Shanghai）
- 投递：`new_once`
- 提示词：用最新跨平台版，流程 = 收集 → 自检 → 修错 → 登记变更 → 版本落后重打包 → 推送到本群
- 首次运行会自动重打包出 `发布/汇界原型_v0.13.zip`

### ⑤ 验收

配置完成后先手动给群发一条测试消息，确认推送链路通：

```bash
lark-cli im +messages-send --as bot --chat-id 'oc_07b3a71e27f4d90be8afb4aba1524a7b' --markdown '迁移测试：Mac 飞书推送已通'
```

## 注意事项

- 「每日简报」任务和 lark-cli 配置**不在 git 仓库里**，Mac 上需按第 ③④ 步重建。
- 飞书侧（群、机器人、权限）都在云端，换机器**不用重新申请**，直接用同一 appId/Secret。
- `发布/*.zip` 和登录二维码被 `.gitignore` 忽略，Mac clone 后 `发布` 目录只有 `README.md`，第一次跑任务会自动补齐 zip。
