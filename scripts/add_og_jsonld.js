'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE_URL = 'https://my-neshkola.ru';
const DEFAULT_OG_IMAGE = `${BASE_URL}/assets/images/main_page/block_1.jpg`;
const SITEMAP_PATH = path.join(ROOT, 'sitemap.xml');

function decodeHtml(str) {
  return String(str || '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resolveAbsUrl(relFile, assetRef) {
  if (/^https?:\/\//i.test(assetRef)) return assetRef;
  if (assetRef.startsWith('/')) return `${BASE_URL}${assetRef}`;
  const fileDir = path.dirname(path.join(ROOT, relFile));
  const resolved = path.resolve(fileDir, assetRef);
  const relFromRoot = path.relative(ROOT, resolved).split(path.sep).join('/');
  return `${BASE_URL}/${relFromRoot}`;
}

function parseSitemapEntries() {
  const xml = fs.readFileSync(SITEMAP_PATH, 'utf8');
  const blocks = xml.match(/<url>[\s\S]*?<\/url>/g) || [];
  const entries = [];
  for (const block of blocks) {
    const loc = (block.match(/<loc>\s*([^<]+?)\s*<\/loc>/) || [])[1];
    const lastmod = (block.match(/<lastmod>\s*([^<]+?)\s*<\/lastmod>/) || [])[1] || '2026-12-29';
    if (!loc || !loc.startsWith(BASE_URL)) continue;
    const rawRel = loc.slice(BASE_URL.length).replace(/^\/+/, '');
    const rel = rawRel === '' ? 'index.html' : rawRel;
    entries.push({ loc, rel, lastmod });
  }
  return entries;
}

function inferLevel(rel) {
  if (/10_11|ten_eleven/i.test(rel)) return '10–11 класс';
  if (/math_1_3|mental_math_1_3/i.test(rel)) return '1–3 класс';
  if (/1_4/i.test(rel)) return '1–4 класс';
  if (/math_4|english_4/i.test(rel)) return '4 класс';
  if (/math_5|_5_/i.test(rel)) return '5 класс';
  if (/math_6|_6_/i.test(rel)) return '6 класс';
  if (/math_7|seven_grade/i.test(rel)) return '7 класс';
  if (/math_8|eight_grade/i.test(rel)) return '8 класс';
  if (/math_9|oge|nine_grade|inf_moduls/i.test(rel)) return '9 класс (ОГЭ)';
  return '1–11 класс';
}

function inferBreadcrumbs(rel, title, canonicalUrl) {
  const items = [{ name: 'НЕШкола', item: `${BASE_URL}/` }];
  const cleanTitle = title.replace(/\s*[·|—–-]\s*НЕШкола.*$/i, '').trim() || title;

  if (rel === 'index.html') return items;

  if (rel.startsWith('math_moduls/')) {
    items.push({ name: 'Математика', item: `${BASE_URL}/pages/maths/math_9.html` });
    if (/oge/i.test(rel)) {
      items.push({ name: 'ОГЭ', item: `${BASE_URL}/pages/maths/oge_roadmap.html` });
    }
  } else if (rel.startsWith('inf_moduls/')) {
    items.push({ name: 'Информатика (ОГЭ)', item: `${BASE_URL}/pages/informatics.html` });
  } else if (rel.startsWith('pages/maths/') && !/^pages\/maths\/math_[^/]*\.html$/i.test(rel)) {
    items.push({ name: 'Математика', item: `${BASE_URL}/pages/maths/math_9.html` });
  } else if (rel.startsWith('pages/physics/simulations/')) {
    items.push({ name: 'Физика', item: `${BASE_URL}/pages/physics.html` });
    items.push({ name: 'Симуляции', item: `${BASE_URL}/pages/physics/all_simulations.html` });
  } else if (rel.startsWith('pages/physics/') && rel !== 'pages/physics.html') {
    items.push({ name: 'Физика', item: `${BASE_URL}/pages/physics.html` });
    if (/oge/i.test(rel) && rel !== 'pages/physics/oge.html') {
      items.push({ name: 'ОГЭ', item: `${BASE_URL}/pages/physics/oge.html` });
    }
  } else if (rel.startsWith('pages/informatics/')) {
    items.push({ name: 'Информатика', item: `${BASE_URL}/pages/informatics.html` });
  } else if (rel.startsWith('pages/astronomy/')) {
    items.push({ name: 'Астрономия', item: `${BASE_URL}/pages/astronomy.html` });
  } else if (rel.startsWith('pages/chemistry/')) {
    items.push({ name: 'Химия', item: `${BASE_URL}/pages/chemistry.html` });
  } else if (rel.startsWith('pages/quantum_physics/')) {
    items.push({ name: 'Квантовая физика', item: `${BASE_URL}/pages/quantum_physics.html` });
  }

  items.push({ name: cleanTitle, item: canonicalUrl });
  return items;
}

function buildJsonLd(entry, title, description) {
  const { loc, rel, lastmod } = entry;
  const provider = {
    '@type': 'EducationalOrganization',
    name: 'НЕШкола',
    url: BASE_URL,
  };

  if (rel === 'index.html') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'EducationalOrganization',
          name: 'НЕШкола',
          url: `${BASE_URL}/`,
          description,
          inLanguage: 'ru',
        },
        {
          '@type': 'WebSite',
          name: 'НЕШкола',
          url: `${BASE_URL}/`,
          description,
          inLanguage: 'ru',
          publisher: { '@type': 'Organization', name: 'НЕШкола', url: `${BASE_URL}/` },
        },
      ],
    };
  }

  const breadcrumbs = inferBreadcrumbs(rel, title, loc);
  const breadcrumbNode = {
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((b, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: b.name,
      item: b.item,
    })),
  };

  if (rel === 'about.html') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'AboutPage',
          name: title,
          description,
          url: loc,
          inLanguage: 'ru',
          dateModified: lastmod,
          about: provider,
        },
        breadcrumbNode,
      ],
    };
  }

  const isCollection = [
    'diagnostic.html',
    'bank_tasks.html',
    'tasks_catalog.html',
    'tasks/tasks.html',
    'pages/all_tools.html',
    'pages/physics/all_simulations.html',
    'pages/physics/tasks/index.html',
    'pages/physics/games/index.html',
  ].includes(rel);

  if (isCollection) {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: title,
          description,
          url: loc,
          inLanguage: 'ru',
          isAccessibleForFree: true,
          dateModified: lastmod,
          publisher: provider,
        },
        breadcrumbNode,
      ],
    };
  }

  const isCourseHub =
    /^pages\/maths\/math_[^/]+\.html$/i.test(rel) && !/lesson/i.test(rel) ||
    [
      'pages/maths/oge_roadmap.html',
      'pages/maths/oge_marathon_line.html',
      'pages/physics.html',
      'pages/physics/oge.html',
      'pages/informatics.html',
      'pages/chemistry.html',
      'pages/astronomy.html',
      'pages/english_4.html',
    ].includes(rel);

  if (isCourseHub) {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Course',
          name: title.replace(/\s*[·|—–-]\s*НЕШкола.*$/i, '').trim() || title,
          description,
          url: loc,
          inLanguage: 'ru',
          isAccessibleForFree: true,
          educationalLevel: inferLevel(rel),
          provider,
        },
        breadcrumbNode,
      ],
    };
  }

  let resourceType = 'Learning resource';
  if (/trainer|exam|sprint|practice|quiz/i.test(rel)) resourceType = 'Practice problem';
  else if (/simulations/i.test(rel)) resourceType = 'Interactive simulation';
  else if (/lesson/i.test(rel)) resourceType = 'Lesson';
  else if (/games/i.test(rel)) resourceType = 'Educational game';

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LearningResource',
        name: title.replace(/\s*[·|—–-]\s*НЕШкола.*$/i, '').trim() || title,
        description,
        url: loc,
        inLanguage: 'ru',
        isAccessibleForFree: true,
        educationalLevel: inferLevel(rel),
        learningResourceType: resourceType,
        dateModified: lastmod,
        provider,
      },
      breadcrumbNode,
    ],
  };
}

function main() {
  const entries = parseSitemapEntries();
  let touched = 0;
  let fixedRelImg = 0;
  let addedOg = 0;
  let addedLd = 0;

  for (const entry of entries) {
    const abs = path.join(ROOT, entry.rel);
    if (!fs.existsSync(abs)) continue;

    const html = fs.readFileSync(abs, 'utf8');
    const headMatch = html.match(/<head[^>]*>[\s\S]*?<\/head>/i);
    if (!headMatch) continue;

    let head = headMatch[0];
    const origHead = head;
    const eol = html.includes('\r\n') ? '\r\n' : '\n';

    const title = decodeHtml((head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || 'НЕШкола');
    const description = decodeHtml(
      (head.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || [])[1] || ''
    );

    // Fix relative og:image and twitter:image URLs
    head = head.replace(
      /(<meta[^>]+(?:property=["']og:image["']|name=["']twitter:image["'])[^>]+content=["'])([^"']+)(["'][^>]*>)/gi,
      (full, pre, val, post) => {
        if (/^https?:\/\//i.test(val)) return full;
        fixedRelImg++;
        return `${pre}${resolveAbsUrl(entry.rel, val)}${post}`;
      }
    );

    const ogImgMatch = head.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
    const ogImgUrl = ogImgMatch ? ogImgMatch[1] : DEFAULT_OG_IMAGE;
    const ogType = entry.rel === 'index.html' ? 'website' : 'article';

    const insertions = [];
    const ensureOg = (prop, content) => {
      const re = new RegExp(`<meta[^>]+property=["']${prop}["']`, 'i');
      if (!re.test(head)) {
        insertions.push(`<meta property="${prop}" content="${escapeAttr(content)}" />`);
        return true;
      }
      return false;
    };
    const ensureTw = (name, content) => {
      const re = new RegExp(`<meta[^>]+name=["']${name}["']`, 'i');
      if (!re.test(head)) {
        insertions.push(`<meta name="${name}" content="${escapeAttr(content)}" />`);
        return true;
      }
      return false;
    };

    let ogAddedHere = false;
    if (ensureOg('og:type', ogType)) ogAddedHere = true;
    if (ensureOg('og:site_name', 'НЕШкола')) ogAddedHere = true;
    if (ensureOg('og:locale', 'ru_RU')) ogAddedHere = true;
    if (ensureOg('og:title', title)) ogAddedHere = true;
    if (description && ensureOg('og:description', description)) ogAddedHere = true;
    if (ensureOg('og:url', entry.loc)) ogAddedHere = true;
    if (ensureOg('og:image', ogImgUrl)) ogAddedHere = true;

    ensureTw('twitter:card', 'summary_large_image');
    ensureTw('twitter:title', title);
    if (description) ensureTw('twitter:description', description);
    ensureTw('twitter:image', ogImgUrl);

    if (ogAddedHere) addedOg++;

    if (!/application\/ld\+json/i.test(head)) {
      const ld = buildJsonLd(entry, title, description);
      insertions.push(
        `<script type="application/ld+json">${eol}${JSON.stringify(ld, null, 2).replace(/\n/g, eol)}${eol}  </script>`
      );
      addedLd++;
    }

    if (insertions.length) {
      const block = insertions.map((l) => `  ${l}`).join(eol) + eol;
      head = head.replace(/<\/head>/i, `${block}</head>`);
    }

    if (head !== origHead) {
      const updated = html.replace(headMatch[0], () => head);
      fs.writeFileSync(abs, updated, 'utf8');
      touched++;
    }
  }

  console.log({ touched, fixedRelImg, addedOg, addedLd });
}

main();
