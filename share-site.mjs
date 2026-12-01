#!/usr/bin/env node
// 把某个学习项目的静态分享页打包并发布到 ZCode Sites。
// 用法：node share-site.mjs <slug>
// 设计：整个 Vibe Learning 共用 1 个 ZCode Site（vibe-learning-share），每个分享的学习项目放在 /<slug>/index.html，
// 既不占用多站点配额，又能多次分享且原有链接持续有效；页面由云端 static-server.mjs 托管，支持多人并发访问。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SLUG, courseSlugOf, listTopics, renderCourseShareHtml, renderShareHtml } from './render.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = process.env.VIBE_LEARNING_HOME || process.env.VISUAL_LEARNING_HOME || path.join(os.homedir(), '.vibe-learning');

export function findZcodeSitePlugin() {
  const cands = [];
  if (process.env.VIBE_LEARNING_ZCODE_SITE) cands.push(process.env.VIBE_LEARNING_ZCODE_SITE);
  const home = os.homedir();
  const cacheDir = path.join(home, '.zcode', 'cli', 'plugins', 'cache', 'zcode-plugins-official', 'zcode-site');
  try {
    const vers = fs.readdirSync(cacheDir).sort().reverse();
    for (const v of vers) cands.push(path.join(cacheDir, v, 'skills', 'site-deploy'));
  } catch { /* 没有缓存版本 */ }
  const bundledRoots = [
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'ZCode', 'resources', 'glm', 'packages', 'zcode-site-plugin', 'skills', 'site-deploy'),
    'D:\\Program Files\\ZCode\\resources\\glm\\packages\\zcode-site-plugin\\skills\\site-deploy',
    path.join(process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'Programs', 'ZCode', 'resources', 'glm', 'packages', 'zcode-site-plugin', 'skills', 'site-deploy'),
    '/Applications/ZCode.app/Contents/Resources/glm/packages/zcode-site-plugin/skills/site-deploy',
  ];
  cands.push(...bundledRoots);
  for (const dir of cands) {
    const cli = dir.endsWith('.mjs') ? dir : path.join(dir, 'scripts', 'zcode-site.mjs');
    const skillDir = dir.endsWith('.mjs') ? path.dirname(path.dirname(dir)) : dir;
    try {
      if (fs.statSync(cli).isFile()) return { cli, skillDir };
    } catch { /* 继续找 */ }
  }
  return null;
}

export function hasZcodeSiteSession() {
  return Boolean(process.env.ZCODE_OFFICIAL_ENDPOINT?.trim() && process.env.ZCODE_OFFICIAL_ENDPOINT_TOKEN?.trim());
}

function runSiteCli(cli, args, cwd) {
  return new Promise((resolve, reject) => {
    execFile(process.execPath, [cli, ...args], { cwd, env: process.env, windowsHide: true, timeout: 180000, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      const lines = String(stdout || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const parsed = [];
      for (const l of lines) {
        try { parsed.push(JSON.parse(l)); } catch { /* 忽略非 JSON 行 */ }
      }
      const last = parsed[parsed.length - 1];
      if (!err) return resolve({ parsed, last });
      let errObj = null;
      const errLines = String(stderr || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      for (let i = errLines.length - 1; i >= 0; i--) {
        try { errObj = JSON.parse(errLines[i])?.error; if (errObj) break; } catch { /* 继续 */ }
      }
      const e = new Error(errObj?.message || String(stderr || err.message || 'ZCode Sites 调用失败').trim());
      e.code = errObj?.code || 'SITE_ERROR';
      e.hint = errObj?.hint || '';
      e.data = errObj?.data;
      e.exitCode = err.code;
      reject(e);
    });
  });
}

function readJson(f) {
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; }
}

function prepareStage(slug, rootDir, plugin, opts = {}) {
  const projectDir = path.join(rootDir, slug);
  const topic = readJson(path.join(projectDir, 'topic.json'));
  if (!SLUG.test(slug) || !topic) {
    throw new Error(`找不到学习项目：${slug}`);
  }
  const scope = opts.scope === 'course' && topic.course ? 'course' : 'topic';
  const courseId = topic.course?.id || topic.course?.name || '';
  const courseSlug = courseSlugOf(topic.course);

  const siteRoot = path.join(rootDir, '_site');
  const stageDir = path.join(siteRoot, 'stage');
  const distDir = path.join(stageDir, 'dist');
  fs.mkdirSync(distDir, { recursive: true });

  // 1. start.sh（严格 LF 换行，确保云端 Linux 容器正常执行）
  const startSh = [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    'cd "$(dirname "${BASH_SOURCE[0]}")"',
    'export SPA_FALLBACK=0',
    'export PORT="${PORT:-3000}"',
    'exec node static-server.mjs dist',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(stageDir, 'start.sh'), startSh, 'utf8');

  // 2. static-server.mjs（优先复制官方模板）
  const tplServer = path.join(plugin.skillDir, 'templates', 'static-server.mjs');
  fs.copyFileSync(tplServer, path.join(stageDir, 'static-server.mjs'));

  // 3. 根路径 index.html：确保 GET / 稳定返回 200，同时不暴露其他已分享页面列表
  const indexPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexPath)) {
    fs.writeFileSync(indexPath, [
      '<!DOCTYPE html>',
      '<html lang="zh-CN">',
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<title>Vibe Learning 分享空间</title>',
      '<body style="margin:0;min-height:100vh;display:grid;place-items:center;font-family:-apple-system,BlinkMacSystemFont,\'PingFang SC\',\'Microsoft YaHei\',sans-serif;background:#F2F4F7;color:#465363">',
      '<div style="text-align:center;padding:32px;background:#fff;border:1px solid #DCE1E7;border-radius:14px;max-width:420px">',
      '<h1 style="margin:0 0 8px;font-size:20px;color:#16202B">Vibe Learning</h1>',
      '<p style="margin:0;font-size:14px;line-height:1.6">这是 Vibe Learning 静态学习页托管空间，请通过具体学习页链接访问。</p>',
      '</div>',
      '</body>',
      '</html>',
      '',
    ].join('\n'), 'utf8');
  }

  let episodeCount = 1;
  if (scope === 'course' && courseId && courseSlug) {
    const episodes = listTopics(rootDir).filter((t) => t.course && t.course.id === courseId);
    episodeCount = episodes.length;
    const courseDir = path.join(distDir, '_course', courseSlug);
    fs.mkdirSync(courseDir, { recursive: true });
    fs.writeFileSync(path.join(courseDir, 'index.html'), renderCourseShareHtml(rootDir, courseId), 'utf8');
    const backCourseUrl = `../_course/${courseSlug}/`;
    for (const ep of episodes) {
      const epHtml = renderShareHtml(path.join(rootDir, ep.slug), { courseUrl: backCourseUrl });
      if (!epHtml) continue;
      const epDir = path.join(distDir, ep.slug);
      fs.mkdirSync(epDir, { recursive: true });
      fs.writeFileSync(path.join(epDir, 'index.html'), epHtml, 'utf8');
    }
  } else {
    const hasCoursePage = courseSlug && fs.existsSync(path.join(distDir, '_course', courseSlug, 'index.html'));
    const shareHtml = renderShareHtml(projectDir, hasCoursePage ? { courseUrl: `../_course/${courseSlug}/` } : {});
    if (!shareHtml) throw new Error(`生成静态页失败：${slug}`);
    const pageDir = path.join(distDir, slug);
    fs.mkdirSync(pageDir, { recursive: true });
    fs.writeFileSync(path.join(pageDir, 'index.html'), shareHtml, 'utf8');
  }

  return { siteRoot, stageDir, scope, courseSlug, episodeCount };
}

export async function deployToZcodeSite(slug, rootDir = DEFAULT_ROOT, opts = {}) {
  const plugin = findZcodeSitePlugin();
  if (!plugin) throw Object.assign(new Error('本机未找到 ZCode Sites 插件（zcode-site）。'), { code: 'NO_PLUGIN' });
  if (!hasZcodeSiteSession()) {
    throw Object.assign(
      new Error('当前服务不是从 ZCode 会话启动的，缺少 ZCode Sites 会话凭证。请在 ZCode 对话里说「把当前学习页发布到 ZCode 网页」，或先在 ZCode 里说「重启 Vibe Learning」后再点发布。'),
      { code: 'NO_SESSION', needsZcodeSession: true },
    );
  }

  const { siteRoot, stageDir, scope, courseSlug, episodeCount } = prepareStage(slug, rootDir, plugin, opts);

  // 本地启动健康检查（若当前环境缺少 bash 则会返回 skipped，不影响云端部署）
  const chk = await runSiteCli(plugin.cli, ['check', stageDir, '--port', '13178'], siteRoot);
  if (chk.last?.status !== 'live' && chk.last?.status !== 'skipped') {
    throw new Error(`本地静态服务检查未通过：${JSON.stringify(chk.last || {})}`);
  }

  const bindingFile = path.join(siteRoot, '.zcode-site.json');
  const deployArgs = ['deploy', stageDir, '--quiet'];
  if (!fs.existsSync(bindingFile)) {
    const listed = await runSiteCli(plugin.cli, ['list'], siteRoot);
    const sites = Array.isArray(listed.last?.sites) ? listed.last.sites : [];
    const existing = sites.find((s) => String(s?.url || '').includes('vibe-learning-share') || s?.name === 'Vibe Learning Share');
    if (existing?.id) {
      deployArgs.push('--site', existing.id);
    } else if (!sites.length) {
      deployArgs.push('--new', '--name', 'Vibe Learning Share', '--prefix', 'vibe-learning-share');
    } else {
      const usage = await runSiteCli(plugin.cli, ['usage'], siteRoot).catch(() => null);
      const limit = usage?.last?.sites?.limit ?? 1;
      if (sites.length >= limit) {
        throw new Error(`你的 ZCode Sites 当前方案最多允许 ${limit} 个站点，且已有其他站点「${sites[0].name}」（${sites[0].url}），暂不自动覆盖。`);
      }
      deployArgs.push('--new', '--name', 'Vibe Learning Share', '--prefix', 'vibe-learning-share');
    }
  }

  const res = await runSiteCli(plugin.cli, deployArgs, siteRoot);
  const siteUrl = String(res.last?.url || '').replace(/\/+$/, '');
  if (!siteUrl) throw new Error('发布完成但未返回站点地址。');
  const episodeUrl = `${siteUrl}/${encodeURIComponent(slug)}/`;
  const pageUrl = scope === 'course' && courseSlug ? `${siteUrl}/_course/${encodeURIComponent(courseSlug)}/` : episodeUrl;
  return { ok: true, scope, episodeCount, siteId: res.last?.siteId || '', deploymentId: res.last?.deploymentId || '', siteUrl, pageUrl, episodeUrl };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  const isCourse = args.includes('--course');
  const slug = args.find((a) => !a.startsWith('-'));
  if (!slug) {
    console.error('用法：node share-site.mjs <slug> [--course]');
    process.exit(1);
  }
  deployToZcodeSite(slug, DEFAULT_ROOT, { scope: isCourse ? 'course' : 'topic' })
    .then((out) => console.log(JSON.stringify(out, null, 2)))
    .catch((e) => {
      console.error(JSON.stringify({ ok: false, code: e.code || 'ERROR', message: e.message, hint: e.hint || '' }, null, 2));
      process.exit(1);
    });
}
