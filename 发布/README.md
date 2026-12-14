# 发布（release）

此目录存放打包产物，由「每日简报」任务在检测到版本落后时自动生成（`汇界原型_v*.zip`）。

打包内容 = `原型/index.html` + `原型/style.css` + `原型/game.js`。

手动打包：在 `原型` 目录执行

```powershell
Compress-Archive -Path 'index.html','style.css','game.js' -DestinationPath '../发布/汇界原型_v<版本>.zip'
```
