import { useEffect, useRef } from 'react';
import { aiConfigured, aiTranslate } from './ai';
import { allLangs, collectStrings, pendingItems, srcHash, uiItems, type TrItem } from './i18n';
import { useStore } from './store';
import type { Settings, Site } from '../types';

/** Translate a list of texts into one language with the user's AI key, saving each batch as it arrives (with a fingerprint of the main text). */
export async function translateInto(
  settings: Settings, site: Site, lang: { code: string; name: string }, todo: TrItem[],
  onProgress?: (done: number, total: number) => void, shouldStop?: () => boolean,
): Promise<number> {
  const src: Record<string, string> = {};
  todo.forEach((i) => (src[i.key] = i.source));
  return aiTranslate(
    settings, todo.map((i) => ({ key: i.key, text: i.source })), lang,
    { siteName: site.brand.name || site.name, sourceLang: allLangs(site)[0].name },
    (done, fin, total) => { useStore.getState().setTrMany(lang.code, done, src); onProgress?.(fin, total); },
    shouldStop,
  );
}

const AUTO_MAX = 40; // bigger jobs are never started silently: the person is asked first

/** Keeps translations up to date by itself: a few seconds after you stop typing, new or changed texts are translated with your AI key. */
export function useAutoTranslate() {
  const site = useStore((s) => s.site);
  const settings = useStore((s) => s.settings);
  const st = useRef({ busy: false, fails: 0, until: 0, warned: false, tried: new Set<string>(), told: new Set<string>() });
  useEffect(() => {
    if (!site || !(site.langs || []).length) return;
    if (settings.autoTranslate !== true || !aiConfigured(settings)) return;
    const timer = setTimeout(async () => {
      const r = st.current;
      if (r.busy || Date.now() < r.until) return;
      const first = useStore.getState().site;
      if (!first || useStore.getState().settings.autoTranslate !== true) return;
      for (const l of first.langs || []) {
        const { site: s, settings: cfg, notify } = useStore.getState();
        if (!s || cfg.autoTranslate !== true) return;
        const todo = pendingItems(s, l.code).filter((i) => !r.tried.has(l.code + '|' + i.key + '|' + srcHash(i.source)));
        if (!todo.length) continue;
        if (todo.length > AUTO_MAX) {
          const sig = l.code + todo.length;
          if (!r.told.has(sig)) { r.told.add(sig); notify(`${todo.length} texts need translating into ${l.name}. Open 🌐 Languages to translate them.`); }
          continue;
        }
        r.busy = true;
        todo.forEach((i) => r.tried.add(l.code + '|' + i.key + '|' + srcHash(i.source)));
        try { await translateInto(cfg, s, l, todo); r.fails = 0; r.warned = false; }
        catch (e: any) {
          r.fails++; r.until = Date.now() + 60000 * Math.min(10, 2 ** r.fails);
          todo.forEach((i) => r.tried.delete(l.code + '|' + i.key + '|' + srcHash(i.source)));
          if (!r.warned) { r.warned = true; notify('Auto-translate paused: ' + String(e.message || e).slice(0, 120)); }
        }
        r.busy = false;
        if (r.fails) break;
      }
    }, 6000);
    return () => clearTimeout(timer);
  }, [site, settings]);
}

/** How many texts across all extra languages still need a translation (for the badge on the Languages button). */
export function pendingTotal(site: Site): number {
  const langs = site.langs || [];
  if (!langs.length) return 0;
  const items = [...collectStrings(site), ...uiItems(site)];
  return langs.reduce((n, l) => n + pendingItems(site, l.code, items).length, 0);
}
