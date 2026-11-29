#!/usr/bin/env node
// Windows 上做「Vibe Learning」快捷方式，对应 Mac 的 mac/make-app.mjs。
//   node win/make-shortcut.mjs
// 1. 在数据目录写 launch.vbs：不弹黑框地运行 node serve.mjs（服务没开就在后台开起来，再打开首页）。
//    里面记着现在的 node 和这个文件夹的位置；打不开时弹一个提示框，说去哪看日志
// 2. 桌面和开始菜单里放「Vibe Learning.lnk」，指向它，图标是 win/icon.ico。名字不要改：改了，用户桌面上的快捷方式会失效
// 测试用的环境变量：VIBE_LEARNING_HOME（数据目录）、VIBE_LEARNING_DESKTOP（桌面）、VIBE_LEARNING_APP_DIR（开始菜单里放哪）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);
const NAME = 'Vibe Learning';
const DATA = process.env.VIBE_LEARNING_HOME || process.env.VISUAL_LEARNING_HOME || path.join(os.homedir(), '.vibe-learning');
fs.mkdirSync(DATA, { recursive: true });

// VBScript 的字符串：引号写两遍
const vbs = (s) => '"' + String(s).replaceAll('"', '""') + '"';
const launcher = path.join(DATA, 'launch.vbs');
const log = path.join(DATA, 'launch.log');
const command = `cmd /d /c ""${process.execPath}" "${path.join(ROOT, 'serve.mjs')}" >> "${log}" 2>&1"`;
const env = ['VIBE_LEARNING_HOME', 'VIBE_LEARNING_PORT', 'VIBE_LEARNING_AGENT', 'VIBE_LEARNING_ZCODE', 'VIBE_LEARNING_MODEL', 'VIBE_LEARNING_EFFORT', 'ZCODE_DATA_BASE_DIR', 'ZCODE_BUILTIN_PROVIDER_CONFIG_FILE', 'ZCODE_BUILTIN_PROVIDER_BUNDLED_CONFIG_FILE', 'ZCODE_PERSONAL_PROVIDER_CONFIG_FILE'].filter((k) => process.env[k]);
fs.writeFileSync(launcher, '\ufeff' + [
  "' Vibe Learning：桌面快捷方式运行它。不弹黑框地运行 node serve.mjs，服务没开就在后台开起来，再在浏览器里打开首页。",
  "' 由 win/make-shortcut.mjs 生成，程序挪了地方就再运行一次 node setup.mjs",
  'Set sh = CreateObject("WScript.Shell")',
  ...env.map((k) => `sh.Environment("Process")(${vbs(k)}) = ${vbs(process.env[k])}`),
  `code = sh.Run(${vbs(command)}, 0, True)`,
  `If code <> 0 Then MsgBox ${vbs('Vibe Learning 没能打开。看看这个文件里写了什么：')} & vbCrLf & ${vbs(log)}, 48, ${vbs(NAME)}`,
  '',
].join('\r\n'), 'utf16le');

// 快捷方式：用 PowerShell 调 WScript.Shell 做，路径从环境变量传，免得转义
const ps = String.raw`
$ProgressPreference = 'SilentlyContinue'
$sh = New-Object -ComObject WScript.Shell
$dirs = @()
$dirs += $(if ($env:VL_DESKTOP) { $env:VL_DESKTOP } else { [Environment]::GetFolderPath('Desktop') })
$dirs += $(if ($env:VL_MENU) { $env:VL_MENU } else { [Environment]::GetFolderPath('Programs') })
foreach ($d in $dirs) {
  New-Item -ItemType Directory -Force -Path $d | Out-Null
  $f = Join-Path $d ($env:VL_NAME + '.lnk')
  $l = $sh.CreateShortcut($f)
  $l.TargetPath = Join-Path $env:SystemRoot 'System32\wscript.exe'
  $l.Arguments = '"' + $env:VL_LAUNCHER + '"'
  $l.WorkingDirectory = $env:VL_ROOT
  $l.IconLocation = $env:VL_ICON + ',0'
  $l.Description = '问一句，AI 边讲边画一张图讲给你听'
  $l.Save()
  Write-Output $f
}`;
const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'ignore'],
  windowsHide: true,
  env: { ...process.env, VL_NAME: NAME, VL_LAUNCHER: launcher, VL_ROOT: ROOT, VL_ICON: path.join(HERE, 'icon.ico'), VL_DESKTOP: process.env.VIBE_LEARNING_DESKTOP || '', VL_MENU: process.env.VIBE_LEARNING_APP_DIR || '' },
});
for (const f of out.split(/\r?\n/).filter(Boolean)) console.log(`做好了快捷方式：${f}`);
