#!/usr/bin/env node
// 装好以后做的事：install.sh（Mac）、install.ps1（Windows）最后运行它。图标坏了、程序挪了地方，也可以单独运行：node setup.mjs
//   1. 确认有能用的命令行 AI：Mac 上是 Claude Code；Windows 上是 Antigravity（agy）或 Claude Code，登录了
//   2. 做「Vibe Learning」图标：Mac 在「应用程序」里做应用（mac/make-app.mjs），桌面放一个指向它的快捷方式；
//      Windows 在桌面和开始菜单放快捷方式（win/make-shortcut.mjs）。程序装在 Antigravity 的插件文件夹里时，顺便登记成插件
//   3. 打开它：服务在后台开起来，浏览器打开首页
//   4. 打印几句用法
// 测试用的环境变量：VIBE_LEARNING_APP_DIR（图标放哪；Windows 上是开始菜单里放哪）、VIBE_LEARNING_DESKTOP（快捷方式放哪）、
// VIBE_LEARNING_NO_OPEN（不打开）、VIBE_LEARNING_GEMINI_CONFIG（Antigravity 的 config.json 在哪）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NAME = 'Vibe Learning';
const WIN = process.platform === 'win32';
const DATA = process.env.VIBE_LEARNING_HOME || process.env.VISUAL_LEARNING_HOME || path.join(os.homedir(), '.vibe-learning');
const PORT = Number(process.env.VIBE_LEARNING_PORT || process.env.VISUAL_LEARNING_PORT) || 4178;
const DESKTOP = process.env.VIBE_LEARNING_DESKTOP || path.join(os.homedir(), 'Desktop');
const notes = [];

if (!WIN && process.platform !== 'darwin') {
  console.error('Vibe Learning 目前只支持 Mac 和 Windows。');
  process.exit(1);
}

// 1. 命令行 AI：和 serve.mjs 一样，先找 PATH，再找常见的安装位置
function findZcode() {
  const envPath = process.env.VIBE_LEARNING_ZCODE;
  if (envPath && fs.existsSync(envPath)) return envPath;
  const home = os.homedir();
  const cands = WIN
    ? [
        path.join(process.env.ProgramFiles || 'C:\\Program Files', 'ZCode', 'resources', 'glm', 'zcode.cjs'),
        'D:\\Program Files\\ZCode\\resources\\glm\\zcode.cjs',
        path.join(process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'Programs', 'ZCode', 'resources', 'glm', 'zcode.cjs'),
        path.join(process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'ZCode', 'resources', 'glm', 'zcode.cjs'),
      ]
    : ['/Applications/ZCode.app/Contents/Resources/glm/zcode.cjs', path.join(home, 'Applications', 'ZCode.app', 'Contents', 'Resources', 'glm', 'zcode.cjs')];
  for (const p of cands) {
    try { if (fs.statSync(p).isFile()) return p; } catch { /* 没有 */ }
  }
  return '';
}
function findCli(name) {
  const home = os.homedir();
  const exts = WIN ? String(process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean) : [''];
  const extra = WIN
    ? [path.join(process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'agy', 'bin'), path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'npm'), path.join(home, '.local', 'bin')]
    : [path.join(home, '.local', 'bin'), path.join(home, '.claude', 'local'), '/opt/homebrew/bin', '/usr/local/bin'];
  for (const d of [...String(process.env.PATH || '').split(path.delimiter), ...extra]) {
    const dir = d.trim().replace(/^"(.*)"$/, '$1');
    for (const e of dir ? exts : []) {
      const f = path.join(dir, name + e);
      try { if (fs.statSync(f).isFile()) return f; } catch { /* 没有 */ }
    }
  }
  if (name === 'zcode') return findZcode();
  return '';
}
const quiet = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000, windowsHide: true };
const zcode = findCli('zcode');
const agy = WIN ? findCli('agy') : '';
const claude = findCli('claude');
const want = String(process.env.VIBE_LEARNING_AGENT || '').toLowerCase();
const agent = want === 'zcode' && zcode ? 'zcode'
  : want === 'claude' && claude ? 'claude'
  : want === 'agy' && agy ? 'agy'
  : WIN
    ? (zcode ? 'zcode' : agy ? 'agy' : claude ? 'claude' : '')
    : (claude ? 'claude' : zcode ? 'zcode' : agy ? 'agy' : '');
if (!agent) {
  console.error(WIN
    ? '找不到 ZCode、Antigravity（agy）或 Claude Code（claude）。先装好其中一个并登录，再运行一次。'
    : '找不到 Claude Code（claude）或 ZCode。先装好其中一个并登录，再运行一次。');
  process.exit(1);
}
const APPNAME = agent === 'zcode' ? 'ZCode' : agent === 'agy' ? 'Antigravity' : 'Claude Code';
if (agent === 'zcode') {
  console.log(`已检测到 ZCode：${zcode}`);
} else if (agent === 'agy') {
  // 没登录时 agy models 会报错
  try { execFileSync(agy, ['models'], quiet); } catch (e) {
    notes.push(/auth|log ?in|credential/i.test(String(e.stderr ?? '') + String(e.stdout ?? ''))
      ? 'Antigravity 的命令行还没登录：在终端运行 agy，照提示登录一次，再回来用。'
      : '没能确认 Antigravity 的命令行能用：在终端运行 agy 试试，能聊天就行。');
  }
} else {
  try {
    const st = JSON.parse(execFileSync(claude, ['auth', 'status'], { ...quiet, stdio: ['ignore', 'pipe', 'ignore'], shell: WIN && /\.cmd$/i.test(claude) }));
    if (st && st.loggedIn === false) notes.push('Claude Code 还没登录：在终端运行 claude，照提示登录一次，再回来用。');
  } catch { /* 老版本没有这条命令，不管它 */ }
}

// 2. 图标
fs.mkdirSync(DATA, { recursive: true });
if (WIN) {
  try {
    execFileSync(process.execPath, [path.join(HERE, 'win', 'make-shortcut.mjs')], { stdio: 'inherit', windowsHide: true });
  } catch {
    notes.push(`快捷方式没做好。可以运行 node "${path.join(HERE, 'serve.mjs')}" 打开首页。`);
  }
  registerPlugin();
} else {
  const APP_DIR = process.env.VIBE_LEARNING_APP_DIR || (writable('/Applications') ? '/Applications' : path.join(os.homedir(), 'Applications'));
  const APP = path.join(APP_DIR, NAME + '.app');
  fs.mkdirSync(APP_DIR, { recursive: true });
  execFileSync(process.execPath, [path.join(HERE, 'mac', 'make-app.mjs'), APP_DIR], { stdio: 'inherit' });
  // 桌面快捷方式：一个指向图标的链接；那里已经有别的同名东西就不动
  const link = path.join(DESKTOP, NAME);
  try {
    let st = null;
    try { st = fs.lstatSync(link); } catch { /* 没有 */ }
    if (st && st.isSymbolicLink()) fs.unlinkSync(link);
    if (!st || st.isSymbolicLink()) {
      fs.symlinkSync(APP, link);
      console.log(`桌面上放了快捷方式：${link}`);
    } else console.log(`桌面上已经有一个「${NAME}」，没有动它。`);
  } catch {
    notes.push(`桌面上的快捷方式没放上（没有权限）。可以在「应用程序」里找到 ${NAME}，把它拖到桌面或程序坞。`);
  }
  process.env.VL_APP = APP;
}

// 3. 打开：服务开起来（代码更新过就重启），再打开浏览器
let up = false;
if (!process.env.VIBE_LEARNING_NO_OPEN) {
  try {
    if (WIN) execFileSync(process.execPath, [path.join(HERE, 'serve.mjs')], { stdio: 'ignore', windowsHide: true, timeout: 30000 });
    else execFileSync('/usr/bin/open', [process.env.VL_APP]);
    for (let i = 0; i < 60 && !up; i++) {
      try { up = (await (await fetch(`http://127.0.0.1:${PORT}/__vl`, { signal: AbortSignal.timeout(500) })).json()).app === 'vibe-learning'; } catch { /* 还没起来 */ }
      if (!up) await new Promise((r) => setTimeout(r, 250));
    }
  } catch { /* 下面说 */ }
  if (!up) notes.push(`首页没能自动打开。点一下「${NAME}」图标试试；还不行，看日志 ${path.join(DATA, 'server.log')}。`);
}

// 4. 用法
const say = WIN ? '在 ZCode、Antigravity 或 Claude Code 里说' : '在 ZCode 或 Claude Code 里说';
console.log(`
✓ Vibe Learning 装好了。${up ? '浏览器里已经打开了首页。' : ''}

以后怎么打开
  · 点桌面上的「${NAME}」${WIN ? '（开始菜单里也有）' : '（「应用程序」里也有，可以拖到程序坞）'}
  · 或者${say}「打开 Vibe Learning」（或打 /vibe-learning）

怎么用
  1. 在首页写一句想学的东西，按回车。AI 一边讲一边画图；有先后的事，图会分几页，点「下一步」往下翻。
  2. 哪一段没看懂，用鼠标选中它，点「问 AI」，问答会挂在旁边。
  3. 想看看自己懂没懂：鼠标移到回答上，点右上角的复述图标，用自己的话讲一遍，AI 会把你讲的画出来，帮你改对。

要知道的
  · 用的是你自己 ${APPNAME} 的额度。${agent === 'claude' ? '每个回答都用 Opus 认真想，' : '每个回答都认真想、画图，'}比平时聊天花得多。
  · 学习记录只存在这台电脑上（${DATA.replace(os.homedir(), '~')}）。
  · AI 只读得到每个学习项目自己的文件夹。想让它讲你电脑上的代码、软件，${say}「让 Vibe Learning 能读我电脑上的文件」。
  · 更新：${say}「更新 Vibe Learning」。
${notes.length ? '\n还要注意\n' + notes.map((n) => '  · ' + n).join('\n') + '\n' : ''}`);

function writable(dir) {
  try { fs.accessSync(dir, fs.constants.W_OK); return true; } catch { return false; }
}

// 仅当装在 Antigravity 的插件文件夹里（.../plugins/<插件>/skills/vibe-learning/）时才写入 plugin.json 与 config.json；
// 若装在 ~/.agents/skills/vibe-learning 或 ~/.zcode/skills/vibe-learning，ZCode / Claude Code / Codex 会直接按 SKILL.md 识别。
function registerPlugin() {
  if (path.basename(path.dirname(HERE)) !== 'skills') return;
  const plugin = path.dirname(path.dirname(HERE));
  if (path.basename(path.dirname(plugin)) !== 'plugins') return;
  const name = path.basename(plugin);
  try {
    const meta = JSON.parse(fs.readFileSync(path.join(HERE, 'win', 'plugin.json'), 'utf8'));
    fs.writeFileSync(path.join(plugin, 'plugin.json'), JSON.stringify({ ...meta, name }, null, 2) + '\n');
    fs.mkdirSync(path.join(plugin, 'assets'), { recursive: true });
    fs.copyFileSync(path.join(HERE, 'win', 'logo.png'), path.join(plugin, 'assets', 'logo.png'));
    const conf = process.env.VIBE_LEARNING_GEMINI_CONFIG || path.join(path.dirname(path.dirname(plugin)), 'config.json');
    let c = {};
    try { c = JSON.parse(fs.readFileSync(conf, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    if (c.plugins?.[name]?.enabled !== true) {
      c.plugins = { ...(c.plugins ?? {}), [name]: { ...(c.plugins?.[name] ?? {}), enabled: true } };
      fs.writeFileSync(conf, JSON.stringify(c, null, 2) + '\n');
    }
    console.log(`登记成了 Antigravity 插件：${plugin}`);
    notes.push('Antigravity 开着的话，重新打开它，插件才会出现。');
  } catch (e) {
    notes.push(`没能登记成 Antigravity 插件（${e.message}）。不影响用桌面图标打开。`);
  }
}
