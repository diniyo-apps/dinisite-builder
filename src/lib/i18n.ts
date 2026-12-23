import { produce } from 'immer';
import type { LangDef, Page, Site } from '../types';
import { textPaths } from './blocks';
import { getPath, setPath } from './util';

/** Small built-in texts that appear on the site. English defaults; each language can change them. */
export const UI_DEFAULTS: Record<string, string> = {
  skip: 'Skip to content',
  menu: 'Open menu',
  dark: 'Toggle dark mode',
  langLabel: 'Language',
  fName: 'Your name',
  fEmail: 'Email',
  fMessage: 'Message',
  sending: 'Sending...',
  notConnected: 'This form is not connected yet.',
  failed: 'Sorry, it could not be sent. Please email us instead.',
  cookieNo: 'This site does not track you. It only remembers your light or dark choice on your device.',
  cookieGa: 'We use cookies to understand how this site is used. You can accept or decline analytics.',
  privacy: 'Privacy policy',
  gotIt: 'Got it',
  decline: 'Decline',
  accept: 'Accept',
  addToList: 'Add to list',
  added: 'Added',
  listBtn: 'Your list',
  yourList: 'Your enquiry list',
  listEmpty: 'Your list is empty.',
  noteLabel: 'Note to the seller',
  notePh: 'Quantities, delivery place, anything else you want to ask',
  sendWA: 'Send on WhatsApp',
  remove: 'Remove',
  clear: 'Clear list',
  close: 'Close',
  waChat: 'Chat on WhatsApp',
  waHello: 'Hello! I would like to ask about these products:',
  waHelloGeneral: 'Hello! I have a question.',
};

export const UI_LABELS: Record<string, string> = {
  skip: 'Skip link (for keyboard users)', menu: 'Menu button label', dark: 'Dark mode button label', langLabel: 'Language switcher label',
  fName: 'Contact form: name', fEmail: 'Contact form: email', fMessage: 'Contact form: message', sending: 'Form: sending', notConnected: 'Form: not connected', failed: 'Form: failed',
  cookieNo: 'Cookie notice (no analytics)', cookieGa: 'Cookie notice (analytics)', privacy: 'Privacy link', gotIt: 'Button: got it', decline: 'Button: decline', accept: 'Button: accept',
  addToList: 'Product button: add to list', added: 'Product button: added', listBtn: 'Enquiry list button', yourList: 'Enquiry list title', listEmpty: 'Enquiry list: empty', noteLabel: 'Enquiry list: note label', notePh: 'Enquiry list: note hint',
  sendWA: 'Enquiry list: send button', remove: 'Enquiry list: remove', clear: 'Enquiry list: clear', close: 'Enquiry list: close',
  waChat: 'WhatsApp button label', waHello: 'WhatsApp message: start of an enquiry', waHelloGeneral: 'WhatsApp message: general chat',
};

/** Common languages. Code is the HTML lang code. `label` is how the language names itself (shown in the language switcher). */
export const LANG_PRESETS: LangDef[] = [
  { code: 'en', label: 'English', name: 'English' },
  { code: 'si', label: 'සිංහල', name: 'Sinhala' },
  { code: 'ta', label: 'தமிழ்', name: 'Tamil' },
  { code: 'hi', label: 'हिन्दी', name: 'Hindi' },
  { code: 'ar', label: 'العربية', name: 'Arabic', rtl: true },
  { code: 'ur', label: 'اردو', name: 'Urdu', rtl: true },
  { code: 'bn', label: 'বাংলা', name: 'Bengali' },
  { code: 'zh', label: '中文', name: 'Chinese (Simplified)' },
  { code: 'ja', label: '日本語', name: 'Japanese' },
  { code: 'ko', label: '한국어', name: 'Korean' },
  { code: 'th', label: 'ไทย', name: 'Thai' },
  { code: 'fr', label: 'Français', name: 'French' },
  { code: 'de', label: 'Deutsch', name: 'German' },
  { code: 'es', label: 'Español', name: 'Spanish' },
  { code: 'it', label: 'Italiano', name: 'Italian' },
  { code: 'ru', label: 'Русский', name: 'Russian' },
  { code: 'nl', label: 'Nederlands', name: 'Dutch' },
  { code: 'pt', label: 'Português', name: 'Portuguese' },
  { code: 'tr', label: 'Türkçe', name: 'Turkish' },
];

/** Google font to add for scripts the normal fonts cannot draw. Loaded only on pages of that language. */
const SCRIPT_FONTS: Record<string, { family: string; weights: string }> = {
  si: { family: 'Noto Sans Sinhala', weights: '400;600;700' },
  ta: { family: 'Noto Sans Tamil', weights: '400;600;700' },
  hi: { family: 'Noto Sans Devanagari', weights: '400;600;700' },
  bn: { family: 'Noto Sans Bengali', weights: '400;600;700' },
  ar: { family: 'Noto Sans Arabic', weights: '400;600;700' },
  ur: { family: 'Noto Sans Arabic', weights: '400;600;700' },
  th: { family: 'Noto Sans Thai', weights: '400;600;700' },
  zh: { family: 'Noto Sans SC', weights: '400;700' },
  ja: { family: 'Noto Sans JP', weights: '400;700' },
  ko: { family: 'Noto Sans KR', weights: '400;700' },
};
export const scriptFont = (code: string) => SCRIPT_FONTS[(code || '').toLowerCase().split('-')[0]] || null;
export function scriptFontHref(code: string): string {
  const f = scriptFont(code);
  return f ? `https://fonts.googleapis.com/css2?family=${f.family.replace(/ /g, '+')}:wght@${f.weights}&display=swap` : '';
}

export const LANG_CODE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;

export const mainLang = (site: Site) => (site.lang || 'en').trim() || 'en';
export const allLangs = (site: Site): LangDef[] => {
  const main = mainLang(site);
  const p = LANG_PRESETS.find((l) => l.code === main.split('-')[0]);
  return [{ code: main, label: p?.label || main, name: p?.name || main, rtl: p?.rtl }, ...(site.langs || []).filter((l) => l.code !== main)];
};
/** The language to render, or '' for the main one. Unknown codes fall back to the main language. */
export const activeLang = (site: Site, lang?: string): string => (lang && lang !== mainLang(site) && (site.langs || []).some((l) => l.code === lang) ? lang : '');

export const keySec = (id: string, path: string) => `${id}|${path}`;

export interface TrItem { key: string; source: string; label: string; group: string; long: boolean }

const pageLabel = (p: Page) => p.name || p.slug || 'Page';

/** Every piece of text on the site that can be translated, in page order. */
export function collectStrings(site: Site): TrItem[] {
  const out: TrItem[] = [];
  const push = (key: string, source: string, label: string, group: string, long = false) => { if (source && source.trim()) out.push({ key, source, label, group, long }); };
  push('brand|tagline', site.brand.tagline, 'Tagline', 'Site');
  site.pages.forEach((p) => {
    const g = pageLabel(p);
    push(keySec(p.id, '@name'), p.name, 'Page name (menu)', g);
    push(keySec(p.id, '@title'), p.title, 'Browser title', g);
    push(keySec(p.id, '@description'), p.description, 'Search description', g, true);
    p.sections.forEach((s) => {
      textPaths(s).forEach((t) => {
        const last = t.path.split('.').pop() || t.path;
        push(keySec(s.id, t.path), t.value, `${s.type}: ${t.path.replace(/\.(\d+)\./g, ' $1 ').replace(/\./g, ' ')}`, g, t.value.length > 70 || t.value.includes('\n') || last === 'body');
      });
    });
  });
  return out;
}

export const uiItems = (site: Site): TrItem[] =>
  Object.keys(UI_DEFAULTS).map((k) => ({ key: 'ui|' + k, source: site.ui?.[k] ?? UI_DEFAULTS[k], label: UI_LABELS[k] || k, group: 'Small texts', long: UI_DEFAULTS[k].length > 60 }));

/** Short fingerprint of a text (to notice when the main-language text changed after it was translated). */
export function srcHash(t: string): string {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

/** True when this text was translated from older main-language text (the main text changed since). */
export const isStale = (site: Site, lang: string, item: TrItem): boolean => {
  const h = site.trH?.[lang]?.[item.key];
  return !!h && h !== srcHash(item.source);
};

/** Texts still to translate for a language: missing ones plus ones whose main text changed. */
export function pendingItems(site: Site, lang: string, items?: TrItem[]): TrItem[] {
  const m = site.tr?.[lang] || {};
  return (items || [...collectStrings(site), ...uiItems(site)]).filter((i) => !(m[i.key] || '').trim() || isStale(site, lang, i));
}

export function trStats(site: Site, lang: string): { done: number; total: number } {
  const items = [...collectStrings(site), ...uiItems(site)];
  const total = items.length;
  return { total, done: total - pendingItems(site, lang, items).length };
}

/** Return the site as visitors of `lang` should see it: translated texts applied, small texts merged. Cheap (structural sharing). */
export function localize(site: Site, lang?: string): Site {
  const code = activeLang(site, lang);
  const ui = { ...UI_DEFAULTS, ...(site.ui || {}) };
  const m = code ? site.tr?.[code] || {} : {};
  if (!code) return { ...site, ui };
  return produce(site, (d) => {
    const dd = d as Site;
    dd.ui = ui;
    const byId = new Map<string, Record<string, any>>();
    dd.pages.forEach((p) => {
      const nm = m[keySec(p.id, '@name')]; if (nm && nm.trim()) p.name = nm;
      const ti = m[keySec(p.id, '@title')]; if (ti && ti.trim()) p.title = ti;
      const de = m[keySec(p.id, '@description')]; if (de && de.trim()) p.description = de;
      p.sections.forEach((s) => byId.set(s.id, s.props));
    });
    const tg = m['brand|tagline']; if (tg && tg.trim()) dd.brand.tagline = tg;
    for (const k of Object.keys(m)) {
      const v = m[k];
      if (typeof v !== 'string' || !v.trim()) continue;
      const i = k.indexOf('|');
      if (i < 0) continue;
      const head = k.slice(0, i), path = k.slice(i + 1);
      if (head === 'ui') { if (k.slice(3) in UI_DEFAULTS) dd.ui![k.slice(3)] = v; continue; }
      const props = byId.get(head);
      if (!props || path.startsWith('@')) continue;
      if (typeof getPath(props, path) === 'string') setPath(props, path, v); // skip paths that no longer exist
    }
  });
}

/** Copy translations when a section or page is duplicated. */
export function copyTr(site: Site, pairs: [string, string][]): Record<string, Record<string, string>> | undefined {
  if (!site.tr) return site.tr;
  const next: Record<string, Record<string, string>> = {};
  for (const [lang, m] of Object.entries(site.tr)) {
    next[lang] = { ...m };
    for (const [k, v] of Object.entries(m)) for (const [from, to] of pairs) if (k.startsWith(from + '|')) next[lang][to + k.slice(from.length)] = v;
  }
  return next;
}
