import type { Page, Section, Site } from '../types';
import { CARD_TYPES, ICON_PATHS, LOOK_LITE_ITEMS, LOOK_MAX_BLUR, LOOK_MAX_CLEAR } from './blocks';
import { CONSENT_JS, ENQ_JS, SITE_JS, editCss, siteCss } from './css';
import { UI_DEFAULTS, activeLang, allLangs, localize, mainLang, scriptFont, scriptFontHref } from './i18n';
import { fontsHref, stack } from './fonts';
import { esc } from './util';

export interface Ctx {
  edit: boolean;
  site: Site;
  page: Page;
  pageHref: (p: Page) => string;
  /** small built-in texts in the language being drawn */
  ui: Record<string, string>;
  /** language being drawn ('' = main language) */
  lang: string;
}

/** File of a page inside a language folder (the main language lives in the root). */
export const langFile = (lang: string, file: string) => (lang ? `${lang}/${file}` : file);
/** Relative link from a page of language `from` to the same page in language `to`. */
export function switchHref(site: Site, from: string, to: string, file: string): string {
  const main = mainLang(site);
  const f = from === main ? '' : from, t = to === main ? '' : to;
  return (f ? '../' : '') + (t ? `${t}/` : '') + file;
}

export const pageFile = (p: Page) => (p.slug ? `${p.slug}.html` : 'index.html');

const safeUrl = (u: unknown): string => {
  const s = String(u ?? '').trim();
  if (/^\s*(javascript|data|vbscript):/i.test(s)) return '#';
  return esc(s || '#');
};

const FILE_OK = /^data:((?:application|text|image)\/(?!svg|html|xml)[a-z0-9.+-]+)(?:;name=([^;,"']*))?;base64,([A-Za-z0-9+/=]+)$/i;
/** Describe a downloadable file: an uploaded data URL (safe types only) or a normal link. */
function fileInfo(v: unknown): { href: string; name: string; kind: string; size: string; data: boolean } {
  const s = String(v ?? '').trim();
  const m = FILE_OK.exec(s);
  if (m) {
    let name = ''; try { name = decodeURIComponent(m[2] || ''); } catch { name = m[2] || ''; }
    const bytes = Math.round((m[3].length * 3) / 4);
    const size = bytes > 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
    const ext = (name.match(/\.([a-z0-9]{1,5})$/i)?.[1] || m[1].split('/')[1] || 'file').toUpperCase().slice(0, 4);
    return { href: s.replace(/"/g, ''), name, kind: ext, size, data: true };
  }
  if (!s) return { href: '', name: '', kind: '', size: '', data: false };
  const ext = (s.split(/[?#]/)[0].match(/\.([a-z0-9]{1,5})$/i)?.[1] || '').toUpperCase();
  return { href: safeUrl(s), name: '', kind: ext, size: '', data: false };
}

const CUSTOM_ICON = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
/** A built-in icon name, or a small uploaded image (data URL) as the icon. */
const icon = (name: string, cls = '') =>
  CUSTOM_ICON.test(name || '') ? `<img class="icimg${cls ? ' ' + cls : ''}" src="${name}" alt="" width="26" height="26" decoding="async">` :
  `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ICON_PATHS.star}</svg>`;

const arr = (v: any): any[] => (Array.isArray(v) ? v : []);

function makeEd(c: Ctx) {
  return (path: string) => (c.edit ? ` data-f="${path}"` : '');
}

function media(c: Ctx, src: string, alt: string, path: string, eager = false, extra = ''): string {
  const di = c.edit ? ` data-img="${path}"` : '';
  const inner = src
    ? `<img src="${esc(src)}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`
    : `<div class="ph" role="img" aria-label="${esc(alt || 'Image placeholder')}"></div>`;
  return `<div class="media rv${extra}"${di}>${inner}</div>`;
}

function head(c: Ctx, p: any, center = true, withLead = true): string {
  const ed = makeEd(c);
  if (!p.eyebrow && !p.title && !p.sub) return '';
  return `<div class="head${center ? ' c' : ''} rv">${p.eyebrow ? `<span class="eyebrow"${ed('eyebrow')}>${esc(p.eyebrow)}</span>` : ''}${p.title ? `<h2${ed('title')}>${esc(p.title)}</h2>` : ''}${withLead && p.sub ? `<p class="lead"${ed('sub')}>${esc(p.sub)}</p>` : ''}</div>`;
}

/** Language links in the menu bar. Shown only when the site has more than one language. */
function langSwitch(c: Ctx): string {
  const langs = allLangs(c.site);
  if (langs.length < 2 || c.page.slug === '404') return '';
  const main = mainLang(c.site);
  const cur = c.lang || main;
  const file = pageFile(c.page);
  return `<div class="langsw" role="group" aria-label="${esc(c.ui.langLabel)}">${langs.map((l) => {
    const on = l.code === cur;
    const href = c.edit ? '#' : switchHref(c.site, cur, l.code, file);
    return `<a href="${esc(href)}" lang="${esc(l.code)}" hreflang="${esc(l.code)}"${on ? ' aria-current="true"' : ''}>${esc(l.label)}</a>`;
  }).join('')}</div>`;
}

type Renderer = (sec: Section, c: Ctx) => string;

// On pages other than home, a bare "#anchor" would point at nothing: send it to the home page.
function anchorTo(c: Ctx, href: string): string {
  const h = String(href || '');
  if (c.edit || h.length < 2 || h[0] !== '#') return h;
  const home = c.site.pages[0];
  if (c.page === home || c.page.id === home.id) return h;
  const id = h.slice(1);
  if (c.page.sections.some((s) => String(s.props.anchor || '').replace(/[^\w-]/g, '') === id)) return h;
  return c.pageHref(home) + h;
}

// A card that links somewhere: the title becomes a link stretched over the whole card (not in the editor, where clicks edit text).
function cardLink(c: Ctx, it: any, titleHtml: string): { cls: string; title: string; badge: string } {
  const h = String(it?.href ?? '').trim();
  if (!h || h === '#') return { cls: '', title: titleHtml, badge: '' };
  if (c.edit) return { cls: ' linked', title: titleHtml, badge: '<span class="lnk-badge" aria-hidden="true">🔗</span>' };
  const href = safeUrl(anchorTo(c, h));
  return { cls: ' linked', title: titleHtml.replace(/^(<h3[^>]*>)([\s\S]*)(<\/h3>)$/, `$1<a class="stretch" href="${href}">$2</a>$3`), badge: `<a class="cover" href="${href}" tabindex="-1" aria-hidden="true"></a>` };
}

const R: Record<string, Renderer> = {
  nav(sec, c) {
    const p = sec.props, ed = makeEd(c);
    const home = c.site.pages[0];
    const links = p.linkMode === 'pages'
      ? c.site.pages.filter((pg) => !pg.legal).map((pg) => ({ label: pg.name, href: c.pageHref(pg), fixed: true }))
      : arr(p.links).map((l) => ({ ...l, fixed: false }));
    const logo = p.logo ? `<img src="${esc(p.logo)}" alt="">` : '';
    return `<div class="wrap nav-in">
<a class="brand" href="${esc(c.pageHref(home))}">${logo}<span${ed('brand')}>${esc(p.brand)}</span></a>
<nav class="links" aria-label="Main">${links.map((l, i) => `<a href="${safeUrl(anchorTo(c, l.href))}"${l.fixed ? '' : ed(`links.${i}.label`)}>${esc(l.label)}</a>`).join('')}</nav>
<div class="nav-actions">
${langSwitch(c)}
${c.site.tokens.darkToggle ? `<button class="icon-btn" type="button" data-toggle-theme aria-label="${esc(c.ui.dark)}"><svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>` : ''}
${p.cta ? `<a class="btn btn-primary btn-sm nav-cta" href="${safeUrl(anchorTo(c, p.ctaHref))}"${ed('cta')}>${esc(p.cta)}</a>` : ''}
<button class="icon-btn burger" type="button" aria-label="${esc(c.ui.menu)}" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
</div></div>`;
  },

  hero(sec, c) {
    const p = sec.props, ed = makeEd(c);
    const copy = `${p.eyebrow ? `<span class="pill rv"${ed('eyebrow')}>${esc(p.eyebrow)}</span>` : ''}
<h1 class="rv"${ed('title')}>${esc(p.title)}</h1>
${p.sub ? `<p class="lead rv"${ed('sub')}>${esc(p.sub)}</p>` : ''}
<div class="actions rv">${p.cta ? `<a class="btn btn-primary" href="${safeUrl(p.ctaHref)}"${ed('cta')}>${esc(p.cta)}</a>` : ''}${p.cta2 ? `<a class="btn btn-ghost" href="${safeUrl(p.cta2Href)}"${ed('cta2')}>${esc(p.cta2)}</a>` : ''}</div>`;
    if (p.variant === 'split') {
      return `<div class="wrap hero-split"><div class="hero-copy">${copy}</div>${media(c, p.image, p.title, 'image', true)}</div>`;
    }
    return `<div class="wrap"><div class="hero-center">${copy}</div>${p.image || c.edit ? `<div style="max-width:980px;margin:3rem auto 0">${media(c, p.image, p.title, 'image', true)}</div>` : ''}</div>`;
  },

  marquee(sec) {
    const list = arr(sec.props.items);
    const mk = (hidden: boolean) => list.map((i) => `<span${hidden ? ' aria-hidden="true"' : ''}>${esc(i.text)}</span>`).join('');
    const group = mk(false) + mk(true) + mk(true);
    const dup = mk(true) + mk(true) + mk(true);
    return `<div class="marquee"><div class="track">${group}${dup}</div></div>`;
  },

  features(sec, c) {
    const p = sec.props, ed = makeEd(c);
    const items = arr(p.items);
    const body = p.variant === 'list'
      ? `<div class="flist">${items.map((it, i) => { const L = cardLink(c, it, `<h3${ed(`items.${i}.title`)}>${esc(it.title)}</h3>`); return `<div class="item rv${L.cls}">${L.badge}<div class="ico">${icon(it.icon)}</div><div>${L.title}<p${ed(`items.${i}.text`)}>${esc(it.text)}</p></div></div>`; }).join('')}</div>`
      : `<div class="grid g3">${items.map((it, i) => { const L = cardLink(c, it, `<h3${ed(`items.${i}.title`)}>${esc(it.title)}</h3>`); return `<article class="card rv${L.cls}">${L.badge}<div class="ico">${icon(it.icon)}</div>${L.title}<p${ed(`items.${i}.text`)}>${esc(it.text)}</p></article>`; }).join('')}</div>`;
    return `<div class="wrap">${head(c, p)}${body}</div>`;
  },

  products(sec, c) {
    const p = sec.props, ed = makeEd(c);
    const pick = (v: any, list: string[], d: string) => (list.includes(v) ? v : d);
    const style = pick(p.style, ['pattern', 'photo'], 'pattern');
    const shape = pick(p.shape, ['rounded', 'arch', 'circle'], 'rounded');
    const pat = pick(p.pattern, ['leaves', 'dots', 'waves', 'diamonds', 'grid', 'rays', 'none'], 'leaves');
    const wa = String(c.site.brand?.whatsapp || '').replace(/\D/g, '');
    const items = arr(p.items).map((it, i) => {
      const tint = pick(it.tint, ['brand', 'cinnamon', 'turmeric', 'cardamom', 'pepper', 'clove', 'tea', 'ocean', 'rose', 'plum'], 'brand');
      const photo = !!it.image;
      const media = photo
        ? `<img src="${esc(it.image)}" alt="${esc(it.title)}" loading="lazy" decoding="async">`
        : `<span class="pico" aria-hidden="true">${icon(it.icon)}</span>`;
      const h = String(it.href ?? '').trim();
      const href = h && h !== '#' ? safeUrl(anchorTo(c, h)) : wa ? `https://wa.me/${wa}?text=${encodeURIComponent('Hi, I would like to enquire about ' + (it.title || 'your products'))}` : safeUrl(anchorTo(c, '#contact'));
      const ext = /^https?:/.test(href) ? ' rel="noopener"' : '';
      const btn = p.enquiry
        ? `<button type="button" class="btn btn-primary btn-sm" data-enq="${esc(String(it.title || '').slice(0, 80))}" data-added="${esc(c.ui.added)}" data-add="${esc(c.ui.addToList)}" aria-pressed="false">${esc(c.ui.addToList)}</button>`
        : `<a class="btn btn-primary btn-sm" href="${href}"${ext}${ed(`items.${i}.button`)}>${esc(it.button || 'Enquire')}</a>`;
      return `<article class="pcard t-${tint} rv"><div class="pmedia">${media}</div><div class="pbody"><h3${ed(`items.${i}.title`)}>${esc(it.title)}</h3><p${ed(`items.${i}.text`)}>${esc(it.text)}</p><div class="pfoot">${it.price ? `<span class="price"${ed(`items.${i}.price`)}>${esc(it.price)}</span>` : '<span></span>'}${btn}</div></div></article>`;
    });
    return `<div class="wrap">${head(c, p)}<div class="pgrid pst-${style} shp-${shape} pat-${pat}">${items.join('')}</div></div>`;
  },

  bento(sec, c) {
    const p = sec.props, ed = makeEd(c);
    const tiles = arr(p.items).map((it, i) => {
      const has = !!it.image;
      const L = cardLink(c, it, `<h3${ed(`items.${i}.title`)}>${esc(it.title)}</h3>`);
      return `<article class="tile ${esc(it.size || 'normal')}${has ? ' hasimg' : ''} rv${L.cls}">${L.badge}${has ? `<img class="bgimg" src="${esc(it.image)}" alt="" loading="lazy" decoding="async">` : ''}<div class="ico">${icon(it.icon)}</div>${L.title}<p${ed(`items.${i}.text`)}>${esc(it.text)}</p></article>`;
    });
    return `<div class="wrap">${head(c, p)}<div class="bento">${tiles.join('')}</div></div>`;
  },

  about(sec, c) {
    const p = sec.props, ed = makeEd(c);
    const pts = arr(p.points);
    return `<div class="wrap split${p.reverse ? ' rev' : ''}"><div class="rv">${p.eyebrow ? `<span class="eyebrow"${ed('eyebrow')}>${esc(p.eyebrow)}</span>` : ''}<h2${ed('title')}>${esc(p.title)}</h2><p class="lead"${ed('text')}>${esc(p.text)}</p>${pts.length ? `<ul class="checks">${pts.map((pt, i) => `<li>${icon('check')}<span${ed(`points.${i}.text`)}>${esc(pt.text)}</span></li>`).join('')}</ul>` : ''}</div>${media(c, p.image, p.title, 'image')}</div>`;
  },

  stats(sec, c) {
    const ed = makeEd(c);
    return `<div class="wrap stats">${arr(sec.props.items).map((it, i) => `<div class="stat rv"><b${ed(`items.${i}.value`)}>${esc(it.value)}</b><span${ed(`items.${i}.label`)}>${esc(it.label)}</span></div>`).join('')}</div>`;
  },

  pricing(sec, c) {
    const p = sec.props, ed = makeEd(c);
    const plans = arr(p.plans).map((pl, i) => {
      const feats = String(pl.features || '').split('\n').map((s) => s.trim()).filter(Boolean);
      return `<article class="card plan rv${pl.highlight ? ' hl' : ''}"><h3${ed(`plans.${i}.name`)}>${esc(pl.name)}</h3><p class="sub"${ed(`plans.${i}.text`)}>${esc(pl.text)}</p><div class="price"${ed(`plans.${i}.price`)}>${esc(pl.price)}</div><ul>${feats.map((f) => `<li>${icon('check')}<span>${esc(f)}</span></li>`).join('')}</ul><a class="btn btn-primary" href="${safeUrl(pl.ctaHref)}"${ed(`plans.${i}.cta`)}>${esc(pl.cta || 'Choose')}</a></article>`;
    });
    return `<div class="wrap">${head(c, p)}<div class="grid plans">${plans.join('')}</div></div>`;
  },

  testimonials(sec, c) {
    const p = sec.props, ed = makeEd(c);
    const items = arr(p.items).map((it, i) => `<figure class="card rv" style="margin:0"><blockquote class="quote" style="margin:0 0 1.5rem"${ed(`items.${i}.quote`)}>${esc(it.quote)}</blockquote><figcaption class="who"><span class="av" aria-hidden="true">${esc(String(it.name || '?').trim().charAt(0).toUpperCase())}</span><div><b${ed(`items.${i}.name`)}>${esc(it.name)}</b><small${ed(`items.${i}.role`)}>${esc(it.role)}</small></div></figcaption></figure>`);
    return `<div class="wrap">${head(c, p, true, false)}<div class="grid g3">${items.join('')}</div></div>`;
  },

  gallery(sec, c) {
    const p = sec.props;
    const figs = arr(p.items).map((it, i) => {
      const di = c.edit ? ` data-img="items.${i}.image"` : '';
      const inner = it.image ? `<img src="${esc(it.image)}" alt="${esc(it.alt)}" loading="lazy" decoding="async">` : `<div class="ph" role="img" aria-label="${esc(it.alt || 'Image placeholder')}"></div>`;
      return `<figure class="rv"${di}>${inner}</figure>`;
    });
    return `<div class="wrap">${head(c, p, true, false)}<div class="gal">${figs.join('')}</div></div>`;
  },

  faq(sec, c) {
    const p = sec.props, ed = makeEd(c);
    const items = arr(p.items).map((it, i) => c.edit
      ? `<div class="qa"><h3${ed(`items.${i}.q`)}>${esc(it.q)}</h3><p${ed(`items.${i}.a`)}>${esc(it.a)}</p></div>`
      : `<details class="rv"><summary>${esc(it.q)}</summary><p>${esc(it.a)}</p></details>`);
    return `<div class="wrap">${head(c, p, true, false)}<div class="faq">${items.join('')}</div></div>`;
  },

  downloads(sec, c) {
    const p = sec.props, ed = makeEd(c);
    const items = arr(p.items).map((it, i) => {
      const f = fileInfo(it.file);
      const href = f.href;
      const btn = `<a class="btn btn-primary btn-sm"${href ? ` href="${href}"${f.name ? ` download="${esc(f.name)}"` : ' download'}${f.data ? '' : ' rel="noopener"'}` : ' href="#" aria-disabled="true"'}${ed(`items.${i}.button`)}>${icon('download')}<span>${esc(it.button || 'Download')}</span></a>`;
      const meta = [f.kind, f.size].filter(Boolean).join(' · ');
      return `<article class="card dl rv"><div class="dl-ico" aria-hidden="true"><b>${esc(f.kind || 'FILE')}</b></div><div class="dl-body"><h3${ed(`items.${i}.title`)}>${esc(it.title)}</h3><p${ed(`items.${i}.text`)}>${esc(it.text)}</p>${meta ? `<small class="dl-meta">${esc(meta)}</small>` : ''}</div>${btn}</article>`;
    });
    return `<div class="wrap">${head(c, p, true, true)}<div class="dl-list">${items.join('')}</div></div>`;
  },

  cta(sec, c) {
    const p = sec.props, ed = makeEd(c);
    return `<div class="wrap cta rv"><h2${ed('title')}>${esc(p.title)}</h2>${p.text ? `<p class="lead"${ed('text')}>${esc(p.text)}</p>` : ''}${p.cta ? `<div class="actions"><a class="btn btn-primary" href="${safeUrl(p.ctaHref)}"${ed('cta')}>${esc(p.cta)}</a></div>` : ''}</div>`;
  },

  richtext(sec) {
    const p = sec.props;
    let html = '', para: string[] = [], list: string[] = [];
    const fp = () => { if (para.length) { html += `<p>${esc(para.join(' '))}</p>`; para = []; } };
    const fl = () => { if (list.length) { html += `<ul>${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`; list = []; } };
    for (const raw of String(p.body || '').split('\n')) {
      const l = raw.trim();
      if (!l) { fp(); fl(); continue; }
      if (l.startsWith('## ')) { fp(); fl(); html += `<h2>${esc(l.slice(3))}</h2>`; continue; }
      if (l.startsWith('- ')) { fp(); list.push(l.slice(2)); continue; }
      fl(); para.push(l);
    }
    fp(); fl();
    return `<div class="wrap legal"><h1>${esc(p.title)}</h1>${p.updated ? `<p class="muted">${esc(p.updated)}</p>` : ''}${html}</div>`;
  },

  contact(sec, c) {
    const p = sec.props, ed = makeEd(c), b = c.site.brand;
    const mode = p.mode || 'mailto';
    const target = p.target || (mode === 'whatsapp' ? b.whatsapp : mode === 'webhook' ? '' : b.email) || '';
    const info: string[] = [];
    if (b.email) info.push(`<li><span class="ico">${icon('mail')}</span><a href="mailto:${esc(b.email)}">${esc(b.email)}</a></li>`);
    if (b.phone) info.push(`<li><span class="ico">${icon('phone')}</span><a href="tel:${esc(b.phone.replace(/[^+\d]/g, ''))}">${esc(b.phone)}</a></li>`);
    if (b.address) info.push(`<li><span class="ico">${icon('pin')}</span><span>${esc(b.address)}</span></li>`);
    const formAttrs = mode === 'formspree' && !c.edit ? ` action="${safeUrl(target)}" method="POST"` : '';
    return `<div class="wrap contact"><div class="rv">${p.eyebrow ? `<span class="eyebrow"${ed('eyebrow')}>${esc(p.eyebrow)}</span>` : ''}<h2${ed('title')}>${esc(p.title)}</h2><p class="lead"${ed('text')}>${esc(p.text)}</p>${info.length ? `<ul class="cinfo">${info.join('')}</ul>` : ''}</div>
<form class="card rv" data-mode="${esc(mode)}" data-target="${esc(target)}" data-l-name="${esc(c.ui.fName)}" data-l-email="${esc(c.ui.fEmail)}" data-l-sending="${esc(c.ui.sending)}" data-l-nc="${esc(c.ui.notConnected)}" data-l-fail="${esc(c.ui.failed)}"${mode === 'webhook' ? ` data-ok="${esc(p.okText || 'Thank you! Your message was sent.')}"` : ''}${formAttrs}>
<div class="row"><label for="${sec.id}-n">${esc(c.ui.fName)}</label><input id="${sec.id}-n" name="name" type="text" autocomplete="name" required></div>
<div class="row"><label for="${sec.id}-e">${esc(c.ui.fEmail)}</label><input id="${sec.id}-e" name="email" type="email" autocomplete="email" required></div>
<div class="row"><label for="${sec.id}-m">${esc(c.ui.fMessage)}</label><textarea id="${sec.id}-m" name="message" required></textarea></div>
${mode === 'webhook' ? '<div class="hp" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>' : ''}<button class="btn btn-primary" type="submit"${ed('button')}>${esc(p.button || 'Send')}</button>${mode === 'webhook' ? '<p class="form-status" role="status" aria-live="polite"></p>' : ''}
</form></div>`;
  },

  footer(sec, c) {
    const p = sec.props, ed = makeEd(c);
    return `<div class="wrap"><div class="foot"><div><a class="brand" href="${esc(c.pageHref(c.site.pages[0]))}"><span${ed('brand')}>${esc(p.brand)}</span></a><p${ed('text')} style="margin-top:.8rem">${esc(p.text)}</p></div><nav aria-label="Footer">${arr(p.links).map((l, i) => `<a href="${safeUrl(anchorTo(c, l.href))}"${ed(`links.${i}.label`)}>${esc(l.label)}</a>`).join('')}</nav></div><div class="copy"${ed('copyright')}>${esc(p.copyright)}</div></div>`;
  },
};

function wrapSection(sec: Section, c: Ctx): string {
  const p = sec.props;
  const render = R[sec.type];
  if (!render) return '';
  const tone = p.tone && p.tone !== 'default' ? ` tone-${p.tone}` : '';
  let look = '', lookStyle = '';
  if (CARD_TYPES.includes(sec.type) && ['glass', 'frosted', 'outline', 'soft'].includes(p.look)) {
    look = ` look-${p.look}`;
    if (p.look === 'glass' || p.look === 'frosted') {
      const n = (v: any, d: number, max: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(max, Math.max(0, Math.round(x))) : d; };
      const clear = n(p.clear, p.look === 'glass' ? 50 : 20, LOOK_MAX_CLEAR);
      const blur = n(p.blur, 12, LOOK_MAX_BLUR);
      const count = arr(p.items).length + arr(p.plans).length;
      if (count > LOOK_LITE_ITEMS || blur === 0) look += ' look-lite';
      lookStyle = ` style="--ga:${100 - clear}%;--gb:${blur}px"`;
    }
  }
  const id = p.anchor ? ` id="${esc(String(p.anchor).replace(/[^\w-]/g, ''))}"` : '';
  const di = c.edit ? ` data-sid="${sec.id}" data-type="${sec.type}"` : '';
  const tag = sec.type === 'nav' ? 'header' : sec.type === 'footer' ? 'footer' : 'section';
  const extra = sec.type === 'nav' ? ' nav' : sec.type === 'hero' ? ' hero' : '';
  return `<${tag}${id} class="sec sec-${sec.type}${extra}${tone}${look}"${lookStyle}${di}>${render(sec, c)}</${tag}>`;
}

const waDigits = (site: Site) => String(site.brand?.whatsapp || '').replace(/\D/g, '');
const siteHasEnquiry = (site: Site) => site.pages.some((p) => p.sections.some((s) => s.type === 'products' && s.props.enquiry && !s.props.hidden));
/** True when pages carry the floating buttons (so the footer gets room and the script is added). */
export const hasFabs = (site: Site) => (!!site.chat?.on && !!waDigits(site)) || siteHasEnquiry(site);

export const AI_CHAT_SERVER = 'https://dini-mcp.duckdns.org';
const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/;
/** Server address if it is a plain https address, otherwise ''. */
export const chatServer = (v: string) => { const s = String(v || '').trim().replace(/\/+$/, ''); return /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(s) ? s : ''; };
/** True when this page gets the AI chat script. */
export const hasAiChat = (site: Site, page: Page) => !!site.aiChat?.on && page.chat !== 'off' && !!chatServer(site.aiChat.server) && SLUG.test(site.aiChat.business);
export const CHAT_AVATARS = ['chat', 'headset', 'robot', 'smile', 'leaf', 'cup', 'compass', 'pin'] as const;
/** Largest custom chat picture kept in the page (the widget accepts up to 100,000 characters). */
export const CHAT_AVATAR_MAX_CHARS = 40000;
/** The avatar value if the widget will accept it, otherwise ''. */
export function chatAvatar(v: unknown): string {
  const a = String(v ?? '').trim(); if (!a) return '';
  if ((CHAT_AVATARS as readonly string[]).includes(a)) return a;
  if (/^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(a)) return a.length <= CHAT_AVATAR_MAX_CHARS ? a : '';
  if (/^https:\/\/[^\s"'<>]+$/i.test(a)) return a.length <= 2048 ? a : '';
  try {
    const g = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(a)];
    if (g.length === 1 && /\p{Extended_Pictographic}/u.test(a) && !a.includes('\u20E3')) return a;
  } catch { /* no emoji check available: leave it out */ }
  return '';
}
export const chatColor = (v: unknown) => { const c = String(v ?? '').trim(); return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c) ? c : ''; };
export const chatGreeting = (v: unknown) => [...String(v ?? '').replace(/\s+/g, ' ').trim()].slice(0, 40).join('');
function aiChatTag(site: Site, page: Page): string {
  if (!hasAiChat(site, page)) return '';
  const a = site.aiChat!;
  const topic = page.chat && SLUG.test(page.chat) ? ` data-portfolio="${page.chat}"` : '';
  const side = a.side === 'left' ? 'left' : 'right';
  const at = (n: string, v: string) => (v ? ` data-${n}="${esc(v)}"` : '');
  return `<script src="${esc(chatServer(a.server))}/widget.js" data-business="${a.business}"${topic} data-side="${side}" data-pos="${side}"${at('avatar', chatAvatar(a.avatar))}${at('color', chatColor(a.color))}${at('greeting', chatGreeting(a.greeting))} data-theme="page" defer></script>\n`;
}

const WA_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 20.5l1.7-5.5A8.4 8.4 0 1 1 21 11.5z"/><path d="M9 8.5c0 3.4 2.6 6 6 6l1.3-1.6-2-1-1 .7a4 4 0 0 1-1.6-1.6l.7-1-1-2z" fill="currentColor" stroke="none"/></svg>';

function fabs(c: Ctx): string {
  const site = c.site, num = waDigits(site);
  const chat = !!site.chat?.on && !!num;
  const enq = siteHasEnquiry(site);
  if (!chat && !enq) return '';
  const side = site.chat?.side === 'left' ? ' fabs-l' : '';
  const ui = c.ui;
  const href = `https://wa.me/${num}?text=${encodeURIComponent(ui.waHelloGeneral)}`;
  const pill = enq ? `<button type="button" class="enq-pill" aria-haspopup="dialog" hidden>${esc(ui.listBtn)} <b>0</b></button>` : '';
  const link = chat ? `<a class="wa-fab" href="${esc(href)}" target="_blank" rel="noopener" aria-label="${esc(ui.waChat)}">${WA_ICON}</a>` : '';
  const box = `<div class="fabs${side}" data-wa="${esc(num)}" data-hello="${esc(ui.waHello)}">${pill}${link}</div>`;
  if (!enq || c.edit) return box;
  const dlg = `<dialog class="enq" id="ds-enq" aria-labelledby="ds-enq-t" data-remove="${esc(ui.remove)}"><div class="enq-in"><div class="enq-h"><h2 id="ds-enq-t">${esc(ui.yourList)}</h2><button type="button" class="enq-x" data-close aria-label="${esc(ui.close)}">&#10005;</button></div><p class="enq-empty">${esc(ui.listEmpty)}</p><ul class="enq-l"></ul><div class="row"><label for="ds-enq-n">${esc(ui.noteLabel)}</label><textarea id="ds-enq-n" maxlength="600" placeholder="${esc(ui.notePh)}"></textarea></div><div class="enq-b"><button type="button" class="btn btn-primary" data-send>${esc(ui.sendWA)}</button><button type="button" class="btn btn-ghost" data-clear>${esc(ui.clear)}</button></div></div></dialog>`;
  return box + dlg;
}

export function renderBody(site: Site, page: Page, edit: boolean, pageHref?: (p: Page) => string, lang = ''): string {
  const c: Ctx = { edit, site, page, pageHref: pageHref || (edit ? () => '#' : pageFile), ui: { ...UI_DEFAULTS, ...(site.ui || {}) }, lang };
  const vis = page.sections.filter((s) => !s.props.hidden);
  const navs = vis.filter((s) => s.type === 'nav').map((s) => wrapSection(s, c));
  const foots = vis.filter((s) => s.type === 'footer').map((s) => wrapSection(s, c));
  const mains = vis.filter((s) => s.type !== 'nav' && s.type !== 'footer').map((s) => wrapSection(s, c));
  return `${edit ? '' : `<a href="#main" class="skip">${esc(c.ui.skip)}</a>`}${navs.join('')}<main id="main">${mains.join('')}</main>${foots.join('')}${fabs(c)}`;
}

export function htmlAttrs(site: Site, edit: boolean, lang = '') {
  const t = site.tokens;
  const def = allLangs(site).find((l) => l.code === (lang || mainLang(site)));
  return {
    lang: lang || site.lang || 'en',
    dir: def?.rtl ? 'rtl' : 'ltr',
    theme: t.mode,
    style: t.style,
    cls: [edit ? 'edit' : '', t.motion && !edit ? 'motion' : '', !edit && hasFabs(site) ? 'has-fabs' : ''].filter(Boolean).join(' '),
    allowToggle: t.darkToggle ? '1' : '0',
  };
}

const SKIP_CSS = `.skip{position:absolute;left:-999px;top:0;background:var(--primary);color:var(--on-primary);padding:.6rem 1rem;z-index:999;border-radius:0 0 8px 0}.skip:focus{left:0}h1,h2,h3,p,blockquote,.lead,small,span.eyebrow{white-space:pre-line}`;

export function fullCss(site: Site, edit: boolean): string {
  return siteCss(site.tokens) + SKIP_CSS + (edit ? editCss() : '');
}

function favicon(site: Site): string {
  const ch = (site.brand.name || site.name || 'D').trim().charAt(0).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${site.tokens.primary}"/><text x="32" y="44" font-size="34" font-family="Arial,sans-serif" font-weight="700" text-anchor="middle" fill="#fff">${esc(ch)}</text></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

function jsonLd(site: Site, page: Page, url: string): string {
  const b = site.brand;
  const graph: any[] = [{
    '@type': 'Organization', name: b.name || site.name, ...(url ? { url: site.siteUrl } : {}),
    ...(b.email ? { email: b.email } : {}), ...(b.phone ? { telephone: b.phone } : {}), ...(b.address ? { address: b.address } : {}),
  }];
  const faq = page.sections.filter((s) => s.type === 'faq' && !s.props.hidden).flatMap((s) => arr(s.props.items));
  if (faq.length) graph.push({ '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

/** Full standalone HTML document for a page (used for export, new-tab preview and checks). */
const GA_RE = /^G-[A-Z0-9]{4,14}$/;
function cookieBanner(site: Site, page: Page, ui: Record<string, string>): string {
  const l = site.legal;
  if (!l || !l.banner) return '';
  const ga = GA_RE.test((l.ga4 || '').trim()) ? l.ga4.trim() : '';
  const pol = site.pages.find((x) => x.legal);
  const link = pol ? ` <a href="${esc(pageFile(pol))}">${esc(ui.privacy)}</a>` : '';
  const msg = ga ? ui.cookieGa : ui.cookieNo;
  return `<div id="ds-cookie" class="cookie" role="region" aria-label="Cookie" data-ga="${esc(ga)}" hidden><p>${esc(msg)}${link}</p><div class="cookie-b"><button type="button" class="btn" data-consent="no">${esc(ga ? ui.decline : ui.gotIt)}</button>${ga ? `<button type="button" class="btn btn-primary" data-consent="yes">${esc(ui.accept)}</button>` : ''}</div></div>
<script>${CONSENT_JS}</script>
`;
}

export function renderDocument(site0: Site, page0: Page, pageHref?: (p: Page) => string, lang0 = ''): string {
  const lang = activeLang(site0, lang0);
  const site = localize(site0, lang);
  const page = site.pages.find((p) => p.id === page0.id) || page0;
  const main = mainLang(site);
  const a = htmlAttrs(site, false, lang);
  const t = site.tokens;
  const ui = site.ui || UI_DEFAULTS;
  const title = page.title || `${page.name} | ${site.brand.name || site.name}`;
  const desc = page.description || site.brand.tagline || '';
  const base = site.siteUrl ? site.siteUrl.replace(/\/+$/, '') : '';
  const file = page.slug ? page.slug + '.html' : '';
  const urlFor = (code: string) => `${base}/${code === main ? '' : code + '/'}${file}`;
  const canonical = base ? urlFor(lang || main) : '';
  const langs = allLangs(site);
  const alts = base && langs.length > 1 && page.slug !== '404'
    ? langs.map((l) => `<link rel="alternate" hreflang="${esc(l.code)}" href="${esc(urlFor(l.code))}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${esc(urlFor(main))}">`
    : '';
  const fonts = fontsHref(t.headingFont, t.bodyFont);
  const sf = lang ? scriptFont(lang) : null;
  const sfHref = lang ? scriptFontHref(lang) : '';
  const sfCss = sf ? `<style>:root{--fh:'${sf.family}',${stack(t.headingFont)};--fb:'${sf.family}',${stack(t.bodyFont)}}</style>` : '';
  const needJs = hasFabs(site);
  return `<!doctype html>
<html lang="${esc(a.lang)}" dir="${a.dir}" data-theme="${a.theme}" data-style="${a.style}" data-allow-toggle="${a.allowToggle}"${a.cls || hasAiChat(site, page) ? ` class="${[a.cls, hasAiChat(site, page) ? 'has-aichat' : ''].filter(Boolean).join(' ')}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
${desc ? `<meta name="description" content="${esc(desc)}">` : ''}
<meta name="theme-color" content="${esc(t.primary)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
${desc ? `<meta property="og:description" content="${esc(desc)}">` : ''}
${canonical ? `<link rel="canonical" href="${esc(canonical)}"><meta property="og:url" content="${esc(canonical)}">` : ''}
${alts}
<meta name="twitter:card" content="summary">
<link rel="icon" href="${favicon(site)}">
${fonts || sfHref ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>` : ''}${fonts ? `<link rel="stylesheet" href="${fonts}">` : ''}${sfHref ? `<link rel="stylesheet" href="${sfHref}">` : ''}
<style>${fullCss(site, false)}</style>${sfCss}
<script type="application/ld+json">${jsonLd(site, page, base)}</script>
</head>
<body>
${renderBody(site, page, false, pageHref || pageFile, lang)}
<script>${SITE_JS}</script>
${needJs ? `<script>${ENQ_JS}</script>\n` : ''}${aiChatTag(site, page)}${cookieBanner(site, page, ui)}</body>
</html>
`;
}

/** Shell document loaded once into the editor iframe; content is pushed in via postMessage. */
export const PREVIEW_SHELL = `<!doctype html><html class="edit"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link id="fonts" rel="stylesheet" href=""><link rel="stylesheet" id="fonts2" href=""><style id="sitecss"></style></head><body><div id="app"></div><script>${SITE_JS}</script><script>
(function(){
var d=document,h=d.documentElement,app=d.getElementById('app');
function send(m){m.src='dinisite';parent.postMessage(m,'*')}
var tb=null,selId=null;
function mkTb(){tb=d.createElement('div');tb.id='ds-tb';tb.innerHTML='<span id="ds-tb-l"></span><button data-a="up" title="Move up">↑</button><button data-a="down" title="Move down">↓</button><button data-a="dup" title="Duplicate">⧉</button><button data-a="ai" title="Rewrite with AI">✨</button><button data-a="del" class="danger" title="Delete">🗑</button>';tb.insertBefore(mkGrip(),tb.firstChild);d.body.appendChild(tb);tb.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;e.stopPropagation();send({type:'action',act:b.dataset.a,sid:selId})})}
function mkGrip(){var g=d.createElement('span');g.id='ds-grip';g.draggable=true;g.title='Drag to move this section';g.textContent='⠿';g.addEventListener('dragstart',function(e){if(!selId)return;e.dataTransfer.setData('application/x-ds-section',selId);e.dataTransfer.setData('text/plain','dinisite-section');e.dataTransfer.effectAllowed='move'});return g}
function placeTb(){var s=selId&&d.querySelector('[data-sid="'+selId+'"]');if(!s){if(tb)tb.style.display='none';return}
if(!tb)mkTb();var r=s.getBoundingClientRect();tb.style.display='flex';tb.style.top=Math.max(4,r.top+window.scrollY+6)+'px';tb.style.left=Math.max(4,r.right+window.scrollX-tb.offsetWidth-8)+'px';d.getElementById('ds-tb-l').textContent=s.dataset.type||'';var gp=d.getElementById('ds-grip');if(gp)gp.style.display=(s.dataset.type==='nav'||s.dataset.type==='footer')?'none':'grid'}
function mark(){d.querySelectorAll('[data-sid].sel').forEach(function(e){e.classList.remove('sel')});var s=selId&&d.querySelector('[data-sid="'+selId+'"]');if(s)s.classList.add('sel');placeTb()}
function prep(){app.querySelectorAll('[data-f]').forEach(function(el){el.setAttribute('contenteditable','true');el.setAttribute('spellcheck','true')})}
window.addEventListener('message',function(e){var m=e.data;if(!m||m.src!=='dinisite-parent')return;
 if(m.type==='render'){var y=window.scrollY;h.setAttribute('lang',m.lang||'en');h.setAttribute('dir',m.dir||'ltr');h.setAttribute('data-theme',m.theme);h.setAttribute('data-style',m.style);h.setAttribute('data-allow-toggle','0');
  var f=d.getElementById('fonts');if(f.getAttribute('href')!==m.fonts)f.setAttribute('href',m.fonts);
  var f2=d.getElementById('fonts2');if(f2&&f2.getAttribute('href')!==(m.fonts2||''))f2.setAttribute('href',m.fonts2||'');
  d.getElementById('sitecss').textContent=m.css;app.innerHTML=m.html;prep();window.scrollTo(0,y);mark();buildIns()}
 if(m.type==='select'){selId=m.sid;mark();if(m.scroll){var s=d.querySelector('[data-sid="'+m.sid+'"]');if(s)s.scrollIntoView({behavior:'smooth',block:'start'})}}
});
function secs(){return Array.prototype.slice.call(app.querySelectorAll('[data-sid]'))}
var dropEl=null,dzEl=null,insT=0;
function dropLine(){if(!dropEl){dropEl=d.createElement('div');dropEl.id='ds-drop';d.body.appendChild(dropEl)}return dropEl}
function hideLine(){if(dropEl)dropEl.style.display='none'}
function setDz(el){if(dzEl&&dzEl!==el)dzEl.classList.remove('ds-dz');dzEl=el;if(el)el.classList.add('ds-dz')}
function slot(y){var s=secs(),n=s.length,idx=n;for(var i=0;i<n;i++){var r=s[i].getBoundingClientRect();if(y<r.top+r.height/2){idx=i;break}}
 if(n&&s[0].dataset.type==='nav'&&idx===0)idx=1;if(n>1&&s[n-1].dataset.type==='footer'&&idx===n)idx=n-1;if(idx>n)idx=n;
 var top=0;if(idx<n)top=s[idx].getBoundingClientRect().top+window.scrollY;else if(n)top=s[n-1].getBoundingClientRect().bottom+window.scrollY;
 return {before:idx<n?s[idx].dataset.sid:null,top:top}}
function buildIns(){cancelAnimationFrame(insT);insT=requestAnimationFrame(function(){d.querySelectorAll('.ds-insbtn').forEach(function(b){b.remove()});var s=secs(),n=s.length;if(!n)return;
 var from=s[0].dataset.type==='nav'?1:0,to=s[n-1].dataset.type==='footer'?n-1:n;
 for(var i=from;i<=to;i++){var y=i<n?s[i].getBoundingClientRect().top+window.scrollY:s[n-1].getBoundingClientRect().bottom+window.scrollY;
  var b=d.createElement('button');b.className='ds-insbtn';b.type='button';b.title='Add a section here';b.setAttribute('aria-label','Add a section here');b.textContent='+';b.dataset.before=i<n?s[i].dataset.sid:'';
  b.style.top=(y-14)+'px';b.style.left=(d.documentElement.clientWidth/2)+'px';d.body.appendChild(b)}})}
var mvT=0;d.addEventListener('mousemove',function(e){cancelAnimationFrame(mvT);mvT=requestAnimationFrame(function(){var y=e.clientY+window.scrollY;d.querySelectorAll('.ds-insbtn').forEach(function(b){var c=parseFloat(b.style.top)+14;b.classList.toggle('near',Math.abs(c-y)<30)})})});
if(window.ResizeObserver)new ResizeObserver(buildIns).observe(app);window.addEventListener('resize',buildIns);window.addEventListener('load',buildIns);
function dtTypes(e){return e.dataTransfer?Array.prototype.slice.call(e.dataTransfer.types||[]):[]}
d.addEventListener('dragover',function(e){var t=dtTypes(e),blk=t.indexOf('application/x-ds-block')>=0,mv=t.indexOf('application/x-ds-section')>=0,fl=t.indexOf('Files')>=0;
 if(!blk&&!mv&&!fl)return;e.preventDefault();e.dataTransfer.dropEffect=mv?'move':'copy';
 if(fl){hideLine();setDz(e.target.closest&&e.target.closest('[data-img]'));return}
 setDz(null);var sl=slot(e.clientY),l=dropLine();l.style.display='block';l.style.top=(sl.top-2)+'px'},true);
d.addEventListener('dragleave',function(e){if(!e.relatedTarget){hideLine();setDz(null)}});
d.addEventListener('dragend',function(){hideLine();setDz(null)});
d.addEventListener('drop',function(e){var dt=e.dataTransfer;if(!dt)return;var blk=dt.getData('application/x-ds-block'),mv=dt.getData('application/x-ds-section'),fl=dt.files;
 if(!blk&&!mv&&!(fl&&fl.length))return;e.preventDefault();hideLine();setDz(null);
 if(fl&&fl.length){var im=e.target.closest&&e.target.closest('[data-img]'),sc=e.target.closest&&e.target.closest('[data-sid]');send({type:'dropImage',sid:sc?sc.dataset.sid:null,path:im?im.getAttribute('data-img'):null,file:fl[0]});return}
 var sl=slot(e.clientY);if(blk)send({type:'dropBlock',block:blk,before:sl.before});else send({type:'dropMove',sid:mv,before:sl.before})},true);
d.addEventListener('click',function(e){
 var ib=e.target.closest&&e.target.closest('.ds-insbtn');if(ib){e.preventDefault();e.stopPropagation();send({type:'insertAt',before:ib.dataset.before||null});return}
 var a=e.target.closest('a');if(a)e.preventDefault();
 var ad=e.target.closest('[data-add]');if(ad){e.preventDefault();e.stopPropagation();send({type:'addBlock',block:ad.getAttribute('data-add')});return}
 if(e.target.closest('#ds-tb'))return;
 var imgEl=e.target.closest('[data-img]');
 var sec=e.target.closest('[data-sid]');
 if(sec&&sec.dataset.sid!==selId){selId=sec.dataset.sid;mark();send({type:'select',sid:selId})}
 if(imgEl&&!e.target.closest('[data-f]')){send({type:'pickImage',sid:sec&&sec.dataset.sid,path:imgEl.getAttribute('data-img')})}
},true);
d.addEventListener('submit',function(e){e.preventDefault()},true);
d.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.closest&&e.target.closest('[data-f]')&&!e.shiftKey){e.preventDefault();e.target.blur()}if(e.key==='Escape'&&e.target.blur)e.target.blur()});
d.addEventListener('paste',function(e){var t=e.target.closest&&e.target.closest('[data-f]');if(!t)return;e.preventDefault();var txt=(e.clipboardData||window.clipboardData).getData('text/plain');d.execCommand('insertText',false,txt)});
function gt(el){var c=el.cloneNode(true);c.querySelectorAll('br').forEach(function(b){b.replaceWith('\\n')});c.querySelectorAll('div,p').forEach(function(x){x.insertAdjacentText('beforebegin','\\n')});return c.textContent.replace(/\\u00a0/g,' ').trim()}
d.addEventListener('focusin',function(e){var el=e.target.closest&&e.target.closest('[data-f]');if(el)el.__o=gt(el)});
d.addEventListener('focusout',function(e){var el=e.target.closest&&e.target.closest('[data-f]');if(!el)return;var v=gt(el);if(v===el.__o)return;var sec=el.closest('[data-sid]');if(!sec)return;send({type:'edit',sid:sec.dataset.sid,path:el.getAttribute('data-f'),value:v})});
window.addEventListener('scroll',placeTb,{passive:true});window.addEventListener('resize',placeTb);
send({type:'ready'});
})();
</script></body></html>`;

/** Live preview: every page of the site in one shell, with working menus, buttons, forms and page-to-page links. */
export function previewBundle(site: Site, startFile: string): string {
  const pages: Record<string, string> = {};
  site.pages.forEach((p) => { pages[pageFile(p)] = renderDocument(site, p); });
  (site.langs || []).forEach((l) => site.pages.forEach((p) => { pages[langFile(l.code, pageFile(p))] = renderDocument(site, p, undefined, l.code); }));
  const data = JSON.stringify(pages).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Live preview</title><style>html,body{margin:0;height:100%;background:#fff}iframe{border:0;width:100%;height:100%;display:block}</style></head><body><iframe id="f" title="Live site"></iframe><script>
var P=${data},f=document.getElementById('f'),cur=${JSON.stringify(startFile)};
function show(k,hash){cur=k;f.onload=function(){hook();if(hash)goto(hash)};f.srcdoc=P[k]}
function goto(h){var d=f.contentDocument,el=h&&d.getElementById(decodeURIComponent(h.replace(/^#/,'')));if(el)el.scrollIntoView({behavior:'smooth'});else if(!h||h==='#'||h==='#top')d.defaultView.scrollTo({top:0,behavior:'smooth'})}
function resolve(r){var dir=cur.indexOf('/')>=0?cur.slice(0,cur.lastIndexOf('/')+1):'';var parts=(dir+r.replace(/^\\.\\//,'')).split('/'),o=[];parts.forEach(function(x){if(x==='..')o.pop();else if(x&&x!=='.')o.push(x)});return o.join('/')}
function hook(){var d=f.contentDocument;d.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(!a)return;var h=a.getAttribute('href')||'';if(!h)return;
 if(h.charAt(0)==='#'){e.preventDefault();goto(h);return}
 if(/^(https?:)?\\/\\//.test(h)){a.target='_blank';a.rel='noopener';return}
 if(/^(mailto|tel|sms|whatsapp):/.test(h))return;
 var m=h.split('#'),k=resolve(m[0]||'index.html');
 if(P[k]){e.preventDefault();k===cur&&m[1]?goto('#'+m[1]):show(k,m[1]?'#'+m[1]:'')}else{e.preventDefault()}
 })}
show(P[cur]?cur:Object.keys(P)[0]);
</script></body></html>`;
}
