# Vibe Learning（Windows + ZCode 适配版）

> 本仓库基于 [Tasihi89/vibe-learning](https://github.com/Tasihi89/vibe-learning) 与 [kykouuz/vibe-learning](https://github.com/kykouuz/vibe-learning) 二次适配：新增对 **Windows + ZCode Agent** 的原生支持（通过 `zcode app-server` 流式驱动），同时保留了对 Antigravity（`agy`）、Claude Code（`claude`）及浏览器端模型/思考力度切换的完整支持。

想学什么，写一句话。AI 回答你的时候，会一边讲一边把背后的道理画成一张图：有哪几样东西、它们怎么连、背后是哪条规律。看懂了图，你就能自己往下推。

## Windows + ZCode 快速安装（推荐）

需要 Windows 10/11，并已安装、登录 **ZCode**（或 Antigravity / Claude Code）。

在 PowerShell 中运行：

```powershell
irm https://raw.githubusercontent.com/like-attract/vibe-learning/main/install.ps1 | iex
```

或从本地克隆后直接安装：

```powershell
git clone https://github.com/like-attract/vibe-learning.git
cd vibe-learning
Get-Content -Raw -Encoding UTF8 install.ps1 | iex
```

安装脚本会自动：
1. 检测本机的 ZCode（`zcode` / ZCode 桌面端内置 `zcode.cjs`）、Antigravity（`agy`）或 Claude Code（`claude`）；
2. 将程序与 `SKILL.md` 安装到 `~\.agents\skills\vibe-learning\`（ZCode / Claude Code / Codex 可直接通过 `/vibe-learning` 或自然语言唤起）；
3. 检查 Node.js 18+（若无则隔离安装到 `~\.vibe-learning\_node\`）；
4. 在桌面和开始菜单创建「Vibe Learning」快捷方式，并启动本地服务（`http://127.0.0.1:4178`）打开首页。

### ZCode 适配特性

- **零额外 API Key**：直接复用你本机 ZCode 已配置好的模型供应商与账号额度；
- **流式讲解与工具状态实时回传**：通过 `zcode app-server` 协议流式输出，支持在首页和学习页右上角直接切换 ZCode 中的任意可用模型与思考力度（`disabled` / `low` / `medium` / `high` / `xhigh` / `max`）；
- **安全边界隔离**：提问默认以项目目录和参考资料目录为工作区，不暴露命令行工具（`toolAllowlist` 白名单限制，禁止 `Bash` 等命令执行）；
- **可切换后端**：可在 `~\.vibe-learning\settings.json` 中设置 `"agent": "zcode"`、`"agy"` 或 `"claude"`，也可通过环境变量 `VIBE_LEARNING_ZCODE` 指定自定义 `zcode.cjs` 路径。

---

## 原版说明：Antigravity 对话内联插件（`plugin-inline/`）

- **直接在对话区看交互式步进图**：不用切出 Antigravity 到浏览器；支持「上一步 / 下一步 / 键盘左右键」逐页展开，也支持一键切到 **「看全图」**，以及 **点击放大灯箱** 细看细节，自动适配 Antigravity 浅色与深色主题。
- **极简顶栏 + 一键折叠**：看懂后点顶栏「折叠」把整张卡片收成一行，长对话保持清爽。
- **结合工作区源码「顺手学」**：读陌生仓库、理请求链路或排错时，AI 结合当前工作区真实源码画图，并附上源码胶囊和可点击的图内模块——点一下直接用 Antigravity 打开对应源码文件对照阅读。
- **划词标黄与就地追问**：在卡片正文或 SVG 图里划选没懂的片段，立刻弹出三键浮条：
  - **「一键讲讲」**：零打字直接围绕该片段展开画图追问；
  - **「附到输入框」**：把选中片段和锚点附到 Antigravity 底部输入框，方便你补充问题或粘贴报错；
  - **「标黄 / 取消标黄」**：即时落盘保存，重开对话仍在。
  - 已经追问过的片段会在原卡片底部出现追问芯片，点击即可在**原卡片底部抽屉就地回看**完整追问与步进图（零 AI 额度消耗）。
- **闭卷复述纠错**：点卡片顶栏 **「复述」** 盖住原回答（留有「偷看原回答」开关），用自己的话讲一遍，AI 会对比画出 **「你讲的模型」**（标红错处、虚线补漏）和 **「改对的模型」**（标黄改动）。
- **明确唤起、不打扰日常**：日常写代码、改 Bug、普通问答不会误弹卡片；仅在显式调用 `/vibe-learning-inline` 或明确要求画图学习时激活。
- **复用当前对话上下文与额度**：直接由当前 Antigravity 对话里的主 AI 驱动，无需单独配置 API Key 或另起后台无头进程；数据保存在插件专属目录（`${PLUGIN_DATA}`），与旧版浏览器数据目录 `~/.vibe-learning/` 彻底隔离。

## 在 Antigravity 中安装与使用

需要已安装 **Node.js 20+** 与 **Antigravity 图形客户端**（支持 MCP Apps）。

### 方式一：让 Antigravity 帮你装（推荐）

打开 Antigravity，直接发一句：

```text
帮我克隆并安装 https://github.com/kykouuz/vibe-learning 里的 plugin-inline 插件到本地 Antigravity 插件目录
```

### 方式二：手动从仓库构建并安装

```bash
git clone https://github.com/kykouuz/vibe-learning.git
cd vibe-learning/plugin-inline
npm install
npm run build
npm run install:local
```

安装脚本会把插件产物同步到 `~/.gemini/config/plugins/vibe-learning-inline/`（Windows 为 `%USERPROFILE%\.gemini\config\plugins\vibe-learning-inline\`）。安装完成后重启 Antigravity 或在 MCP Servers 设置中刷新 `vibe-learning-inline` 即可生效。

### 怎么用

直接在任意 Antigravity 对话里输入以下任意一句即可唤起内联学习卡片：

- `/vibe-learning-inline TCP 三次握手为什么必须三次？`
- `画步进图讲讲大模型是怎么一个字一个字吐出回答的`
- `帮我边讲边画这个项目里登录鉴权中间件是怎么一路流转的`

卡片渲染出来之后：

- **翻页 / 全图 / 放大**：点「下一步」或按键盘 `←` `→` 逐步看；点「看全图」一次看清；点图区域或右上角放大图标打开灯箱，`Esc` 关闭。
- **对照源码**：点击卡片底部的源码胶囊或图里绑定了文件的模块，直接在 Antigravity 打开该源码文件。
- **划词标黄与追问**：用鼠标拖选卡片文字或 SVG 里的字，选「一键讲讲」「附到输入框」或「标黄」；点卡片底部的追问芯片可在原卡片底部抽屉就地展开回看。
- **闭卷复述**：点卡片顶栏「复述」盖住原回答，用自己的话讲完提交，等待 AI 画出对比纠错图。

## 它是怎么运转的

```text
Antigravity 对话区 (Chat)
  ├── 主对话 AI（读取工作区代码 & SKILL.md，调用 vl_render_card / vl_render_retell / vl_read_topic）
  └── 内联卡片 iframe（ui://vibe-learning-inline/card.html，通过 MCP Apps 协议交互）
          │
          ▼ stdio (MCP Server)
plugin-inline/dist/server/server.mjs  ──▶  ${PLUGIN_DATA}/<主题slug>/topic.json & data/qa/*.json
```

- 详细插件说明与测试命令见 [`plugin-inline/README.md`](plugin-inline/README.md)。
- 本地验证命令（在 `plugin-inline/` 目录运行）：
  - `npm test`：使用临时 `--data_dir` 运行 MCP 协议与存储端到端测试（不碰真实数据）。
  - `npm run test:ui`：启动无头 Chrome 验证浅色与深色模式下的全部卡片交互与灯箱展示。

---

## 附：传统独立网页版（浏览器模式，历史保留）

仓库根目录仍保留着早期基于本地服务 `serve.mjs`（`127.0.0.1:4178`）与独立浏览器的网页版实现（支持 Mac `claude` 与 Windows `agy` 后端，以及网页端切换模型/思考力度）。如果你需要脱离 Antigravity 图形客户端单独在浏览器里使用：

- **Windows（PowerShell）**：
  ```powershell
  irm https://raw.githubusercontent.com/kykouuz/vibe-learning/main/install.ps1 | iex
  ```
- **Mac（终端）**：
  ```bash
  curl -fsSL https://raw.githubusercontent.com/kykouuz/vibe-learning/main/install.sh | bash
  ```

网页版数据默认保存在 `~/.vibe-learning/`（可通过 `VIBE_LEARNING_HOME` 修改），与 Antigravity 内联插件的 `${PLUGIN_DATA}` 互不干扰。网页版的设计记录见 [`docs/design.md`](docs/design.md)，维护约定见 [`AGENTS.md`](AGENTS.md)。

## 协议

[MIT](LICENSE)。页面用到的开源库（marked、DOMPurify、KaTeX）和它们的协议见 [`vendor/`](vendor/README.md)。
