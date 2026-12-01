---
name: vibe-learning
description: 打开 Vibe Learning：一个在本机网页里学东西的小程序，问一句，AI 边讲边画一张图讲给你听。用户说「/vibe-learning」「打开 Vibe Learning」「打开学习页」「我想学 X」「用 Vibe Learning 学 X」「Vibe Learning 怎么用」「更新 Vibe Learning」「让 Vibe Learning 能读我电脑上的文件」「Vibe Learning 打不开 / 报错」「卸载 Vibe Learning」时使用。
---

# Vibe Learning

这个 SKILL.md 所在的文件夹就是整个程序：Windows + ZCode 上一般是 `~/.agents/skills/vibe-learning`（或 `~/.zcode/skills/vibe-learning`）；Mac 上一般是 `~/.claude/skills/vibe-learning`。学是在浏览器的网页里学，你（ZCode / Antigravity / Claude Code）只负责打开、更新、修问题。跟用户说话用中文、用大白话，不讲技术细节，除非他问。

下面的命令里，`$VL` 指这个文件夹，`$NODE` 指 Node：有 `node` 命令就用它，没有就用 `~/.vibe-learning/_node/bin/node`（Windows 上是 `~\.vibe-learning\_node\node.exe`）。Windows 上在 Git Bash 或 PowerShell 里运行；在 PowerShell 里 `curl` 要写成 `curl.exe`。

## 打开

```
"$NODE" "$VL/serve.mjs"
```

它会在后台开好本机服务（`http://127.0.0.1:4178`），再在浏览器里打开首页。Mac 上也可以 `open -a "Vibe Learning"`。桌面图标坏了，运行 `"$NODE" "$VL/setup.mjs"` 重新做图标、打开首页。

打开以后，用一两句话告诉他首页在浏览器里开好了。他是第一次用、或者问怎么用，照下面「怎么用」讲给他。

## 我想学 X

先照「打开」把服务开起来，等 `curl -s --noproxy '*' http://127.0.0.1:4178/__vl`（Windows PowerShell 用 `curl.exe`）有回应，再替他开一个项目（`<他的原话>` 照原样放进 JSON）：

Mac / Git Bash（确保 UTF-8 发送中文，不要在 Windows cmd/PowerShell 里直接用 `curl -d` 传中文）：

```
node -e 'fetch("http://127.0.0.1:4178/api/new",{method:"POST",headers:{"Content-Type":"application/json; charset=utf-8","Origin":"http://127.0.0.1:4178"},body:JSON.stringify({q:process.argv[1]})}).then(r=>r.text()).then(console.log)' "<他的原话>"
```

Windows PowerShell：

```
$body = @{ q = '<他的原话>' } | ConvertTo-Json -Compress
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:4178/api/new -ContentType 'application/json; charset=utf-8' -Headers @{ Origin = 'http://127.0.0.1:4178' } -Body ([Text.Encoding]::UTF8.GetBytes($body))
```

拿到 `slug` 后在浏览器里打开 `http://127.0.0.1:4178/<slug>/?ask=<他的原话，URL 编码>`（Mac：`open "<地址>"`；Windows：`Start-Process "<地址>"` 或 `rundll32 url.dll,FileProtocolHandler "<地址>"`），页面会自己开始回答这句话。告诉他回答在浏览器里。

## 怎么用（讲给他听）

- 在首页写一句想学的东西，按回车。AI 一边讲一边画图；有先后的事，图会分几页，点「下一步」往下翻。
- 哪一段没看懂，用鼠标选中它，点「问 AI」，问答会挂在旁边；还能在旁边接着追问，或者点开成一整页。
- 想看看自己懂没懂：鼠标移到回答上，点右上角的复述图标，用自己的话讲一遍，AI 会把他讲的画出来、帮他改对。改好的图能收进首页的「思维模型」。
- 用的是他自己 ZCode（或 Antigravity / Claude Code）配置的模型和额度，支持在首页或学习页右上角直接切换模型与思考力度。学习记录只存在这台电脑的 `~/.vibe-learning/` 里。

## 更新

Mac：

```
bash "$VL/install.sh"
```

Windows（PowerShell）：

```
irm https://raw.githubusercontent.com/like-attract/vibe-learning/main/install.ps1 | iex
```

会下载最新版、重新做图标、重启服务，学习记录不动。跑完把最后那段「装好了」的话照着告诉他。

## 让它能读电脑上的文件

页面上的 AI 默认只读得到每个学习项目自己的文件夹。他想让它讲自己电脑上的代码、软件、设置时，先用一句话说清：打开以后它能读这台电脑上的所有文件；它也会上网查资料，网页里万一藏着骗 AI 的话，可能被骗去读私人文件。他同意了，在 `~/.vibe-learning/settings.json` 里写 `{"readAnywhere": true}`（文件已经有别的内容就只加这一项），下一次提问起生效。想关掉，删掉这一项。

## 发布学习页到 ZCode Sites（静态分享链接）

如果用户说「把某某学习页发布到 ZCode Sites / ZCode 网页」或者页面里点分享提示需要 ZCode 会话凭证：
1. 先说明：这会把该学习项目的问答和图表打包发布到他的公开 ZCode Sites 静态托管站点（所有分享页共用 `vibe-learning-share` 站点、按 `/<slug>/` 区分），确认后执行；
2. 若不知道 `slug`，先查 `~/.vibe-learning/*/topic.json` 找到对应标题的 `slug`；
3. 运行（单集不加 `--course`，整套多集课程加 `--course`）：

```
"$NODE" "$VL/share-site.mjs" <slug> [--course]
```

成功会输出 `pageUrl`（例如 `https://vibe-learning-share-xxxx.zcode.site/<slug>/`），直接发给用户即可。另外，如果用户想在网页里直接一键发布，可以在 ZCode 里先运行 `"$NODE" "$VL/serve.mjs" stop` 再运行 `"$NODE" "$VL/serve.mjs"`，让后台服务继承当前 ZCode 会话的凭证。

## 出问题

- **点图标没反应、首页打不开**：运行 `"$NODE" "$VL/serve.mjs"` 看它说什么；日志在 `~/.vibe-learning/server.log`，Windows 上点图标的输出还在 `~/.vibe-learning/launch.log`。端口被占了，告诉他是哪个程序占的（Mac：`lsof -i :4178`；Windows：`Get-NetTCPConnection -LocalPort 4178` 看 `OwningProcess`，再 `Get-Process -Id <它>`）。
- **页面上说「找不到 zcode / agy / claude」**：ZCode 安装路径不在常见目录时，可在环境变量 `VIBE_LEARNING_ZCODE` 指定 `zcode.cjs` 路径后重启服务，或运行 `"$NODE" "$VL/setup.mjs"` 重新做图标。
- **页面上说「没有登录」**：让他在 ZCode（或终端里的 `agy` / `claude`）完成模型与账号登录。
- **页面上说「被挡住了」**：AI 去读项目以外的文件，这一次回答就停了。换个问法再问；要它读别处的文件，照上面「让它能读电脑上的文件」做。
- **页面上说「模型用不了」**：在页面右上角切一个可用的模型，或者删掉 `~/.vibe-learning/settings.json` 里的 `model` 这一项。
- **想换用哪个 AI**：在 `~/.vibe-learning/settings.json` 里写 `"agent": "zcode"`、`"agent": "agy"` 或 `"agent": "claude"`，下一次提问起生效。
- **页面上说「连不上 ZCode / Claude / Antigravity」**：先看 ZCode 自己能不能正常对话。上网要开代理的话，让他打开代理；改过代理环境变量后先运行 `"$NODE" "$VL/serve.mjs" stop`，再重新打开。
- **用量到上限**：等额度恢复再问，或在页面右上角切换其他可用模型。

## 卸载

先 `"$NODE" "$VL/serve.mjs" stop`，再删掉：Mac 上是「应用程序」里的 `Vibe Learning.app`、桌面上的「Vibe Learning」快捷方式和 `$VL` 这个文件夹；Windows 上是桌面和开始菜单里的「Vibe Learning」快捷方式、`~\.vibe-learning\launch.vbs` 和 `$VL` 这个文件夹。删之前把要删的东西列给他看。学习记录在 `~/.vibe-learning/`，要不要删问他。

## 改它

想改页面、回答的样子，或者换成别的 AI，在 `$VL` 里开一个 ZCode / Claude Code 会话，先读 `AGENTS.md`。
