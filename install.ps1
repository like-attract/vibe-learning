# Vibe Learning：在 Windows 上安装，或者更新到最新。
#
#   irm https://raw.githubusercontent.com/like-attract/vibe-learning/main/install.ps1 | iex
#
# 本地已经有这个文件时：Get-Content -Raw -Encoding UTF8 install.ps1 | iex
# （文件不带 BOM：带了 irm | iex 会把第一行认错；Windows PowerShell 5.1 用 -File 运行会把中文读成乱码，所以别用 -File）
#
# 做的事：
#   1. 确认这台电脑上装了 ZCode、Antigravity（agy）或 Claude Code（claude）
#   2. 把程序放到 ~\.agents\skills\vibe-learning\（ZCode / Claude Code / Codex 会自动识别其中的 SKILL.md）
#   3. 找一个 18 版以上的 Node；没有就下载官方的一份，只放在 ~\.vibe-learning\_node\，不动系统
#   4. 运行 setup.mjs：桌面和开始菜单放 Vibe Learning 快捷方式、打开首页
# 学习记录在 ~\.vibe-learning\，更新时不动。不需要管理员权限。
#
# 测试用的环境变量（平时不用）：VIBE_LEARNING_SOURCE（从本地文件夹装，不下载）、VIBE_LEARNING_DIR（装到哪）、
# VIBE_LEARNING_HOME（数据目录）、VIBE_LEARNING_APP_DIR、VIBE_LEARNING_DESKTOP、VIBE_LEARNING_NO_OPEN、
# VIBE_LEARNING_GEMINI_CONFIG、VIBE_LEARNING_NODE_DOWNLOAD、VIBE_LEARNING_ZCODE

# 整个脚本包在函数里：用 irm … | iex 运行时，出错只结束这个函数，不关掉用户的 PowerShell 窗口
function Install-VibeLearning {
  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue'
  try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

  $Repo = 'like-attract/vibe-learning'
  $Branch = 'main'
  $Dir = if ($env:VIBE_LEARNING_DIR) { $env:VIBE_LEARNING_DIR } else { Join-Path $HOME '.agents\skills\vibe-learning' }
  $Data = if ($env:VIBE_LEARNING_HOME) { $env:VIBE_LEARNING_HOME } else { Join-Path $HOME '.vibe-learning' }
  $NodeMajor = 22

  function Step($s) { Write-Host "`n> $s" }
  function Fail($s) { throw "没装好：$s" }
  # 一个文件夹的内容照搬到另一个（多的删掉），不带 .git 和 local
  function Mirror($from, $to) {
    New-Item -ItemType Directory -Force -Path $to | Out-Null
    robocopy $from $to /MIR /XD .git local vibe-LearningData /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { Fail "复制文件失败：$from -> $to" }
    $global:LASTEXITCODE = 0
  }

  # ---------- 1. 命令行 AI ----------
  Step '检查 ZCode / Antigravity / Claude Code'
  $zcode = (Get-Command zcode -ErrorAction SilentlyContinue).Source
  if (-not $zcode) {
    foreach ($c in @(
      $env:VIBE_LEARNING_ZCODE,
      (Join-Path $env:ProgramFiles 'ZCode\resources\glm\zcode.cjs'),
      'D:\Program Files\ZCode\resources\glm\zcode.cjs',
      (Join-Path $env:LOCALAPPDATA 'Programs\ZCode\resources\glm\zcode.cjs'),
      (Join-Path $env:LOCALAPPDATA 'ZCode\resources\glm\zcode.cjs')
    )) { if (-not $zcode -and $c -and (Test-Path $c)) { $zcode = $c } }
  }
  $agy = (Get-Command agy -ErrorAction SilentlyContinue).Source
  if (-not $agy) { $c = Join-Path $env:LOCALAPPDATA 'agy\bin\agy.exe'; if (Test-Path $c) { $agy = $c } }
  $claude = (Get-Command claude -ErrorAction SilentlyContinue).Source
  if (-not $claude) { foreach ($c in @((Join-Path $HOME '.local\bin\claude.exe'), (Join-Path $env:APPDATA 'npm\claude.cmd'))) { if (-not $claude -and (Test-Path $c)) { $claude = $c } } }
  if (-not $zcode -and -not $agy -and -not $claude) {
    Fail '这台电脑上找不到 ZCode、Antigravity（agy）或 Claude Code（claude）。先装好其中一个并登录，再运行一次。'
  }
  foreach ($c in @($zcode, $agy, $claude)) { if ($c) { Write-Host "  找到了：$c" } }

  # ---------- 2. 程序 ----------
  Step '下载 Vibe Learning'
  if ((Test-Path $Dir) -and -not (Test-Path (Join-Path $Dir 'serve.mjs'))) { Fail "$Dir 已经有别的东西了（不是 Vibe Learning）。挪走它再运行一次。" }
  $git = (Get-Command git -ErrorAction SilentlyContinue).Source
  if ($env:VIBE_LEARNING_SOURCE) {
    Mirror $env:VIBE_LEARNING_SOURCE $Dir
    Write-Host "  从 $env:VIBE_LEARNING_SOURCE 复制好了"
  } elseif ((Test-Path (Join-Path $Dir '.git')) -and $git) {
    & $git -C $Dir pull --ff-only --quiet
    if ($LASTEXITCODE -ne 0) { Fail "$Dir 里的文件改过，没法自动更新。用 git 自己合并一下，或者删掉这个文件夹再装。" }
    Write-Host '  更新好了'
  } elseif (-not (Test-Path $Dir) -and $git) {
    New-Item -ItemType Directory -Force -Path (Split-Path $Dir) | Out-Null
    & $git clone --quiet --depth 1 -b $Branch "https://github.com/$Repo.git" $Dir
    if ($LASTEXITCODE -ne 0) { Fail '下载失败，看看网络（上 GitHub 要开代理的话，先打开代理）。' }
    Write-Host '  下载好了'
  } else {
    # 没有 git：下载压缩包
    $tmp = Join-Path ([IO.Path]::GetTempPath()) ('vl-' + [Guid]::NewGuid())
    New-Item -ItemType Directory -Path $tmp | Out-Null
    try {
      try { Invoke-WebRequest -UseBasicParsing "https://codeload.github.com/$Repo/zip/refs/heads/$Branch" -OutFile (Join-Path $tmp 'src.zip') }
      catch { Fail '下载失败，看看网络（上 GitHub 要开代理的话，先打开代理）。' }
      Expand-Archive (Join-Path $tmp 'src.zip') (Join-Path $tmp 'src')
      $src = Get-ChildItem (Join-Path $tmp 'src') -Directory | Select-Object -First 1
      if (-not $src -or -not (Test-Path (Join-Path $src.FullName 'serve.mjs'))) { Fail '下载下来的东西不对。' }
      Mirror $src.FullName $Dir
    } finally { Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue }
    Write-Host '  下载好了'
  }

  # ---------- 3. Node ----------
  Step '检查 Node'
  function NodeOk($n) {
    if (-not $n -or -not (Test-Path $n)) { return $false }
    try { return [int](& $n -p "process.versions.node.split('.')[0]" 2>$null) -ge 18 } catch { return $false }
  }
  $node = $null
  if (-not $env:VIBE_LEARNING_NODE_DOWNLOAD) {
    foreach ($n in @((Join-Path $Data '_node\node.exe'), (Get-Command node -ErrorAction SilentlyContinue).Source)) { if (-not $node -and (NodeOk $n)) { $node = $n } }
  }
  if (-not $node) {
    $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }
    $tmp = Join-Path ([IO.Path]::GetTempPath()) ('vl-node-' + [Guid]::NewGuid())
    New-Item -ItemType Directory -Path $tmp | Out-Null
    $got = $null
    # 官方源连不上时，换国内的镜像（内容一样，下面会对校验码）
    foreach ($base in @("https://nodejs.org/dist/latest-v$NodeMajor.x", "https://npmmirror.com/mirrors/node/latest-v$NodeMajor.x")) {
      Write-Host "  没有合适的 Node，从 $(([Uri]$base).Host) 下载一份（只给 Vibe Learning 用）"
      try {
        $sums = (Invoke-WebRequest -UseBasicParsing "$base/SHASUMS256.txt" -TimeoutSec 60).Content
        if ($sums -is [byte[]]) { $sums = [Text.Encoding]::UTF8.GetString($sums) }
        $line = ($sums -split "`n") | Where-Object { $_ -match "\s(node-v[\d.]+-win-$arch\.zip)\s*$" } | Select-Object -First 1
        if (-not $line) { continue }
        $want, $file = ($line.Trim() -split '\s+')
        $zip = Join-Path $tmp $file
        Invoke-WebRequest -UseBasicParsing "$base/$file" -OutFile $zip -TimeoutSec 900
        if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $want.ToUpper()) { Write-Host '  校验码对不上，换一个源'; continue }
        $got = $zip; break
      } catch { continue }
    }
    if (-not $got) { Fail 'Node 下载失败，看看网络。也可以自己从 https://nodejs.org 装好 Node，再运行一次。' }
    Expand-Archive $got (Join-Path $tmp 'x')
    $inner = Get-ChildItem (Join-Path $tmp 'x') -Directory | Select-Object -First 1
    $dest = Join-Path $Data '_node'
    if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
    New-Item -ItemType Directory -Force -Path $Data | Out-Null
    Move-Item $inner.FullName $dest
    Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
    $node = Join-Path $dest 'node.exe'
    if (-not (NodeOk $node)) { Fail "Node 装上了却运行不了：$node" }
  }
  Write-Host "  用这个：$node（$(& $node -v)）"

  # ---------- 4. 快捷方式、插件、打开 ----------
  Step '做快捷方式，打开首页'
  & $node (Join-Path $Dir 'setup.mjs')
  if ($LASTEXITCODE -ne 0) { Fail '上面那一步出错了。' }
}

try { Install-VibeLearning } catch {
  Write-Host "`n$($_.Exception.Message)" -ForegroundColor Red
  # 作为文件运行（powershell -File install.ps1）时给出失败的退出码；irm | iex 时不退出，免得关掉窗口
  if ($MyInvocation.MyCommand.Path) { exit 1 }
}
