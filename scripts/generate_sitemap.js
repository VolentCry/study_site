'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const BASE_URL = 'https://my-neshkola.ru';
const SITEMAP_PATH = path.join(ROOT, 'sitemap.xml');
const ROBOTS_PATH = path.join(ROOT, 'robots.txt');

const ROOT_PAGES = [
  'index.html',
  'diagnostic.html',
  'about.html',
  'bank_tasks.html',
  'tasks_catalog.html',
  'tasks/tasks.html',
];

const SCAN_DIRS = ['pages', 'math_moduls', 'inf_moduls', 'tasks'];

function toPosix(relPath) {
  return relPath.split(path.sep).join('/').replace(/^\/+/, '');
}

function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function urlToRelPath(url) {
  if (!url.startsWith(BASE_URL)) return null;
  let rel = url.slice(BASE_URL.length).replace(/^\/+/, '');
  if (rel === '') return 'index.html';
  return rel;
}

function relPathToUrl(relPath) {
  const posix = toPosix(relPath);
  if (posix === 'index.html') return `${BASE_URL}/`;
  return `${BASE_URL}/${posix}`;
}

function parseExistingPriorities() {
  const priorities = new Map();
  if (!fs.existsSync(SITEMAP_PATH)) return priorities;
  const xml = fs.readFileSync(SITEMAP_PATH, 'utf8');
  const urlBlocks = xml.match(/<url>[\s\S]*?<\/url>/g) || [];
  for (const block of urlBlocks) {
    const locMatch = block.match(/<loc>\s*([^<]+?)\s*<\/loc>/);
    const prioMatch = block.match(/<priority>\s*([^<]+?)\s*<\/priority>/);
    if (!locMatch) continue;
    const rel = urlToRelPath(locMatch[1]);
    if (rel && prioMatch) {
      priorities.set(rel, prioMatch[1]);
    }
  }
  return priorities;
}

function parseRobotsDisallow() {
  const rules = [];
  if (!fs.existsSync(ROBOTS_PATH)) return rules;
  const content = fs.readFileSync(ROBOTS_PATH, 'utf8');
  let inStarBlock = false;
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const sep = line.indexOf(':');
    if (sep === -1) continue;
    const key = line.slice(0, sep).trim().toLowerCase();
    const val = line.slice(sep + 1).trim();
    if (key === 'user-agent') {
      inStarBlock = val === '*';
    } else if (inStarBlock && key === 'disallow' && val) {
      rules.push(val);
    }
  }
  return rules;
}

function isDisallowed(relPath, rules) {
  const urlPath = relPath === 'index.html' ? '/' : `/${toPosix(relPath)}`;
  for (const rule of rules) {
    if (rule.endsWith('/')) {
      if (urlPath.startsWith(rule)) return true;
    } else if (urlPath === rule || urlPath.startsWith(`${rule}/`)) {
      return true;
    }
  }
  return false;
}

function hasNoindex(absPath) {
  const html = fs.readFileSync(absPath, 'utf8');
  const head = html.slice(0, 8000);
  return /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(head);
}

function isEmptyFile(absPath) {
  return fs.statSync(absPath).size === 0;
}

function walkHtmlFiles(dirPath, acc = []) {
  if (!fs.existsSync(dirPath)) return acc;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkHtmlFiles(full, acc);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) {
      acc.push(toPosix(path.relative(ROOT, full)));
    }
  }
  return acc;
}

function getDefaultPriority(relPath) {
  if (relPath === 'index.html') return '1.0';
  if (relPath === 'diagnostic.html') return '0.95';
  if (/oge_task_\d+_trainer\.html$/i.test(relPath) || /oge_calc_trainer\.html$/i.test(relPath)) {
    return '0.8';
  }
  if (/\/index\.html$/i.test(relPath)) return '0.8';
  if (/^tasks\/.*\/theory\.html$/i.test(relPath)) return '0.7';
  if (/^tasks\/.*\/task\d+\.html$/i.test(relPath)) return '0.6';
  return '0.75';
}

function getGitDatesMap() {
  const dates = new Map();
  try {
    const out = execFileSync(
      'git',
      ['-c', 'core.quotepath=false', 'log', '--no-renames', '--name-only', '--pretty=format:__DATE__:%cs'],
      { cwd: ROOT, encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 }
    );
    let currentDate = null;
    for (const rawLine of out.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('__DATE__:')) {
        const candidate = line.slice('__DATE__:'.length).trim();
        currentDate = /^\d{4}-\d{2}-\d{2}$/.test(candidate) ? candidate : null;
      } else if (currentDate) {
        const norm = line.replace(/\\/g, '/');
        if (!dates.has(norm)) {
          dates.set(norm, currentDate);
        }
      }
    }
  } catch (err) {
    console.warn('[sitemap] Warning: git log unavailable, falling back to mtime:', err.message);
  }
  return dates;
}

function getDirtyFilesSet() {
  const dirty = new Set();
  try {
    const out = execFileSync(
      'git',
      ['-c', 'core.quotepath=false', 'status', '--porcelain'],
      { cwd: ROOT, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
    );
    for (const rawLine of out.split(/\r?\n/)) {
      if (rawLine.length < 4) continue;
      let filePart = rawLine.slice(3).trim();
      const arrowIdx = filePart.indexOf(' -> ');
      if (arrowIdx !== -1) filePart = filePart.slice(arrowIdx + 4).trim();
      filePart = filePart.replace(/^"|"$/g, '').replace(/\\/g, '/');
      if (filePart) dirty.add(filePart);
    }
  } catch {
    // Ignore if git status cannot run
  }
  return dirty;
}

function formatMtimeDate(absPath) {
  const d = fs.statSync(absPath).mtime;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function main() {
  const existingPriorities = parseExistingPriorities();
  const disallowRules = parseRobotsDisallow();
  const gitDates = getGitDatesMap();
  const dirtyFiles = getDirtyFilesSet();

  const candidateSet = new Set();
  for (const rel of existingPriorities.keys()) {
    if (fs.existsSync(path.join(ROOT, rel))) candidateSet.add(rel);
  }
  for (const rel of ROOT_PAGES) {
    if (fs.existsSync(path.join(ROOT, rel))) candidateSet.add(rel);
  }
  for (const dir of SCAN_DIRS) {
    for (const rel of walkHtmlFiles(path.join(ROOT, dir))) {
      candidateSet.add(rel);
    }
  }

  const entries = [];
  const excluded = [];
  let gitCount = 0;
  let mtimeCount = 0;

  for (const rel of candidateSet) {
    const absPath = path.join(ROOT, rel);
    if (isEmptyFile(absPath)) {
      excluded.push(`${rel} (empty)`);
      continue;
    }
    if (isDisallowed(rel, disallowRules)) {
      excluded.push(`${rel} (robots.txt)`);
      continue;
    }
    if (hasNoindex(absPath)) {
      excluded.push(`${rel} (noindex)`);
      continue;
    }

    let lastmod;
    if (!dirtyFiles.has(rel) && gitDates.has(rel)) {
      lastmod = gitDates.get(rel);
      gitCount++;
    } else {
      lastmod = formatMtimeDate(absPath);
      mtimeCount++;
    }

    const priority = existingPriorities.get(rel) || getDefaultPriority(rel);
    entries.push({
      loc: relPathToUrl(rel),
      lastmod,
      priority,
      priorityNum: parseFloat(priority),
      isNew: !existingPriorities.has(rel),
    });
  }

  entries.sort((a, b) => {
    if (b.priorityNum !== a.priorityNum) return b.priorityNum - a.priorityNum;
    return a.loc.localeCompare(b.loc);
  });

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const item of entries) {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(item.loc)}</loc>`);
    lines.push(`    <lastmod>${item.lastmod}</lastmod>`);
    lines.push(`    <priority>${item.priority}</priority>`);
    lines.push('  </url>');
  }

  lines.push('</urlset>');
  lines.push('');

  fs.writeFileSync(SITEMAP_PATH, lines.join('\n'), 'utf8');

  const added = entries.filter((e) => e.isNew);
  console.log(`Generated sitemap.xml: ${entries.length} URLs (git dates: ${gitCount}, mtime fallback: ${mtimeCount})`);
  if (excluded.length) {
    console.log(`Excluded (${excluded.length}): ${excluded.join(', ')}`);
  }
  if (added.length) {
    console.log(`Added new URLs (${added.length}):`);
    for (const e of added) console.log(`  + ${e.loc} (${e.lastmod}, p=${e.priority})`);
  }
}

main();
