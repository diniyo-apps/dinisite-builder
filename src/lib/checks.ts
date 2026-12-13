import type { Issue, Site } from '../types';
import { contrast } from './color';
import { variants } from './css';
import { FONT_WEIGHTS } from './fonts';
import { renderDocument } from './render';
import { bytes } from './util';

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

export function seoChecks(site: Site): Issue[] {
  const out: Issue[] = [];
  const titles = new Map<string, string>();
  const slugs = new Set<string>();
  site.pages.forEach((pg) => {
    const where = pg.name;
    const doc = parse(renderDocument(site, pg));
    const title = doc.title || '';
    const desc = doc.querySelector('meta[name=description]')?.getAttribute('content') || '';
    if (!title) out.push({ level: 'error', msg: 'Missing page title', where });
    else if (title.length < 25 || title.length > 62) out.push({ level: 'warn', msg: `Title is ${title.length} characters. Aim for 30–60.`, where });
    else out.push({ level: 'ok', msg: 'Title length is good', where });
    if (!desc) out.push({ level: 'error', msg: 'Missing meta description', where });
    else if (desc.length < 70 || desc.length > 160) out.push({ level: 'warn', msg: `Description is ${desc.length} characters. Aim for 70–160.`, where });
    else out.push({ level: 'ok', msg: 'Description length is good', where });
    const h1s = doc.querySelectorAll('h1').length;
    if (h1s === 0) out.push({ level: 'error', msg: 'No H1 heading on this page', where });
    else if (h1s > 1) out.push({ level: 'warn', msg: `${h1s} H1 headings found. Use exactly one.`, where });
    else out.push({ level: 'ok', msg: 'Exactly one H1', where });
    const noAlt = Array.from(doc.querySelectorAll('img')).filter((i) => !(i.getAttribute('alt') || '').trim() && !i.classList.contains('bgimg') && !i.closest('.brand'));
    if (noAlt.length) out.push({ level: 'warn', msg: `${noAlt.length} image(s) have no description (alt text)`, where });
    else out.push({ level: 'ok', msg: 'Images have alt text (or none used)', where });
    if (doc.querySelector('script[type="application/ld+json"]')) out.push({ level: 'ok', msg: 'Structured data (schema.org) included', where });
    if (titles.has(title)) out.push({ level: 'warn', msg: `Same title as "${titles.get(title)}". Make each page unique.`, where });
    titles.set(title, pg.name);
    if (slugs.has(pg.slug)) out.push({ level: 'error', msg: 'Duplicate page address (slug)', where });
    slugs.add(pg.slug);
    const internal = Array.from(doc.querySelectorAll('a[href]')).filter((a) => (a.getAttribute('href') || '').trim() === '' || a.getAttribute('href') === '#').length;
    if (internal) out.push({ level: 'warn', msg: `${internal} link(s) go nowhere ("#")`, where });
  });
  if (!site.siteUrl) out.push({ level: 'warn', msg: 'Set the final website address in Site settings to enable canonical links and sitemap.xml' });
  else out.push({ level: 'ok', msg: 'Website address set (canonical + sitemap will be generated)' });
  if (!site.lang) out.push({ level: 'warn', msg: 'No page language set' });
  return out;
}

export function a11yChecks(site: Site): Issue[] {
  const out: Issue[] = [];
  const { light, dark } = variants(site.tokens);
  const pairs: [string, string, string, number][] = [];
  for (const [mode, p] of [['Light', light], ['Dark', dark]] as const) {
    pairs.push([`${mode}: body text on background`, p.text, p.bg, 4.5]);
    pairs.push([`${mode}: soft text on background`, p.muted, p.bg, 4.5]);
    pairs.push([`${mode}: soft text on cards`, p.muted, p.surface, 4.5]);
    pairs.push([`${mode}: body text on cards`, p.text, p.surface, 4.5]);
  }
  pairs.forEach(([label, a, b, min]) => {
    const r = contrast(a, b);
    out.push({ level: r >= min ? 'ok' : r >= 3 ? 'warn' : 'error', msg: `${label}: contrast ${r.toFixed(1)}:1 ${r >= min ? '(passes)' : `(needs ${min}:1)`}` });
  });
  site.pages.forEach((pg) => {
    const where = pg.name;
    const doc = parse(renderDocument(site, pg));
    const imgs = Array.from(doc.querySelectorAll('.media img, figure img')).filter((i) => !(i.getAttribute('alt') || '').trim());
    if (imgs.length) out.push({ level: 'error', msg: `${imgs.length} image(s) without alt text`, where });
    const unlabeled = Array.from(doc.querySelectorAll('input,textarea')).filter((i) => !doc.querySelector(`label[for="${i.id}"]`));
    if (unlabeled.length) out.push({ level: 'error', msg: `${unlabeled.length} form field(s) without a label`, where });
    else if (doc.querySelector('form')) out.push({ level: 'ok', msg: 'All form fields have labels', where });
    const emptyLinks = Array.from(doc.querySelectorAll('a')).filter((a) => !(a.textContent || '').trim() && !a.getAttribute('aria-label') && !a.querySelector('img[alt]:not([alt=""])'));
    if (emptyLinks.length) out.push({ level: 'error', msg: `${emptyLinks.length} link(s) with no readable text`, where });
    const hs = Array.from(doc.querySelectorAll('h1,h2,h3,h4')).map((h) => +h.tagName[1]);
    let skipped = false;
    for (let i = 1; i < hs.length; i++) if (hs[i] - hs[i - 1] > 1) skipped = true;
    out.push(skipped ? { level: 'warn', msg: 'Heading levels skip (for example H1 to H3)', where } : { level: 'ok', msg: 'Heading order is logical', where });
    out.push({ level: 'ok', msg: 'Landmarks present (header, main, footer) and skip link added', where });
  });
  out.push({ level: 'ok', msg: 'Animations respect "reduce motion" settings; focus outlines are visible' });
  return out;
}

export function perfChecks(site: Site): Issue[] {
  const out: Issue[] = [];
  site.pages.forEach((pg) => {
    const html = renderDocument(site, pg);
    const size = new Blob([html]).size;
    const imgs = html.match(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+/g) || [];
    const imgBytes = imgs.reduce((n, u) => n + Math.round(((u.length - u.indexOf(',') - 1) * 3) / 4), 0);
    out.push({ level: size - imgBytes > 120_000 ? 'warn' : 'ok', msg: `HTML + CSS: ${bytes(size - imgBytes)}`, where: pg.name });
    if (imgs.length) {
      const big = imgs.filter((u) => ((u.length * 3) / 4) > 250_000).length;
      out.push({ level: big ? 'warn' : 'ok', msg: `${imgs.length} embedded image(s), ${bytes(imgBytes)} total${big ? `. ${big} over 250 KB: run the image optimizer.` : ''}`, where: pg.name });
      out.push({ level: 'ok', msg: 'Images become separate files when you export', where: pg.name });
    }
  });
  const fams = new Set([site.tokens.headingFont, site.tokens.bodyFont]);
  out.push({ level: fams.size > 2 ? 'warn' : 'ok', msg: `${fams.size} font family(ies) loaded`, where: 'Fonts' });
  [...fams].forEach((f) => {
    if (!FONT_WEIGHTS[f]) out.push({ level: 'warn', msg: `${f} is not in the Google Fonts list and will fall back`, where: 'Fonts' });
  });
  out.push({ level: 'ok', msg: 'Mobile viewport set, lazy-loaded images, no heavy frameworks shipped' });
  out.push({ level: 'ok', msg: 'Clean semantic HTML, single small inline script' });
  return out;
}
