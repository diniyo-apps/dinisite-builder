import { produce } from 'immer';
import { create } from 'zustand';
import type { BlockType, LangDef, Page, Section, Settings, Site, Tokens, Brand } from '../types';
import { LANG_CODE, copyTr, srcHash } from './i18n';
import { blankPage } from './factory';
import { newSection } from './blocks';
import { privacyBody } from './legal';
import { buildSections, templateCopy } from './copy';
import { loadAllSites, loadSettings, saveSettings, saveSiteLocal, deleteSiteLocal, supabaseDelete, supabasePush, supabaseReady } from './storage';
import { debounce, setPath, uid } from './util';

export type Device = 'desktop' | 'tablet' | 'mobile';
export type View = 'dashboard' | 'wizard' | 'editor';

interface Store {
  ready: boolean;
  view: View;
  sites: Site[];
  site: Site | null;
  pageId: string;
  selectedId: string | null;
  past: Site[];
  future: Site[];
  settings: Settings;
  device: Device;
  toast: string;
  saving: boolean;

  init(): Promise<void>;
  setView(v: View): void;
  setDevice(d: Device): void;
  notify(msg: string): void;
  updateSettings(p: Partial<Settings>): void;

  addSite(s: Site): void;
  openSite(id: string): void;
  closeSite(): void;
  deleteSite(id: string): void;
  duplicateSite(id: string, asTemplate?: boolean): void;
  importSite(s: Site): void;
  mergeRemote(sites: Site[]): void;

  update(mut: (s: Site) => void, coalesce?: string): void;
  undo(): void;
  redo(): void;

  select(id: string | null): void;
  setPage(id: string): void;
  curPage(): Page | null;

  addSection(type: BlockType, afterId?: string | null): string | null;
  removeSection(id: string): void;
  duplicateSection(id: string): void;
  moveSection(id: string, dir: -1 | 1): void;
  reorder(activeId: string, overId: string): void;
  moveSectionBefore(id: string, beforeId: string | null): void;
  setProp(sid: string, path: string, value: any, coalesce?: boolean): void;
  replaceProps(sid: string, props: Record<string, any>): void;

  setTokens(p: Partial<Tokens>): void;
  applyPalette(p: Partial<Tokens>): void;
  setBrand(p: Partial<Brand>): void;
  setSiteMeta(p: Partial<Pick<Site, 'name' | 'lang' | 'siteUrl' | 'storage' | 'guide' | 'legal' | 'chat' | 'aiChat'>>): void;
  addPage(name: string): void;
  addPrivacyPage(): void;
  refreshPrivacy(): void;
  removePage(id: string): void;
  updatePage(id: string, p: Partial<Page>): void;
  duplicatePage(id: string): void;

  /** language being edited in the editor ('' = main language) */
  editLang: string;
  setEditLang(code: string): void;
  addLang(def: LangDef): void;
  removeLang(code: string): void;
  setTr(lang: string, key: string, value: string, src?: string): void;
  setTrMany(lang: string, map: Record<string, string>, src?: Record<string, string>): void;
  clearTr(lang: string): void;
  setUiText(key: string, value: string): void;
}

/** Lets the sync engine listen to the store without importing it back (avoids a circular import). */
export const syncHooks: { saved?: () => void; deleted?: (id: string) => void; closed?: () => void } = {};

let lastKey = '';
let lastAt = 0;

const persist = debounce((s: Site, settings: Settings, setSaving: (b: boolean) => void, onErr: (m: string) => void) => {
  saveSiteLocal(s).then(() => syncHooks.saved?.(), () => onErr('Could not save locally (browser storage full?)'));
  if (s.storage === 'supabase' && supabaseReady(settings)) {
    setSaving(true);
    supabasePush(settings, s)
      .catch((e) => onErr(String(e.message || e)))
      .finally(() => setSaving(false));
  }
}, 700);

export const useStore = create<Store>((set, get) => {
  const commit = (next: Site, coalesce?: string) => {
    const { site, past, settings } = get();
    if (!site || next === site) return;
    const now = Date.now();
    const merge = coalesce && coalesce === lastKey && now - lastAt < 1200;
    lastKey = coalesce || '';
    lastAt = now;
    set({
      site: next,
      sites: get().sites.map((s) => (s.id === next.id ? next : s)),
      past: merge ? past : [...past.slice(-99), site],
      future: [],
    });
    persist(next, settings, (b) => set({ saving: b }), (m) => get().notify(m));
  };

  const edit = (mut: (d: Site) => void, coalesce?: string) => {
    const { site } = get();
    if (!site) return;
    const next = produce(site, (d) => {
      mut(d as Site);
      (d as Site).updatedAt = Date.now();
    });
    commit(next, coalesce);
  };

  const sec = (d: Site, pageId: string) => d.pages.find((p) => p.id === pageId)?.sections;

  return {
    ready: false,
    view: 'dashboard',
    sites: [],
    site: null,
    pageId: '',
    selectedId: null,
    past: [],
    future: [],
    settings: loadSettings(),
    device: 'desktop',
    editLang: '',
    toast: '',
    saving: false,

    async init() {
      const sites = await loadAllSites();
      set({ sites, ready: true });
    },
    setView: (view) => set({ view }),
    setDevice: (device) => set({ device }),
    notify(toast) {
      set({ toast });
      setTimeout(() => get().toast === toast && set({ toast: '' }), 3800);
    },
    updateSettings(p) {
      const settings = { ...get().settings, ...p };
      saveSettings(settings);
      set({ settings });
    },

    addSite(s) {
      saveSiteLocal(s);
      set({ sites: [s, ...get().sites], site: s, pageId: s.pages[0].id, selectedId: null, past: [], future: [], view: 'editor', editLang: '' });
      lastKey = '';
      syncHooks.saved?.();
    },
    openSite(id) {
      const s = get().sites.find((x) => x.id === id);
      if (!s) return;
      set({ site: s, pageId: s.pages[0].id, selectedId: null, past: [], future: [], view: 'editor', editLang: '' });
      lastKey = '';
    },
    closeSite() {
      set({ site: null, view: 'dashboard', selectedId: null, editLang: '' });
      syncHooks.closed?.();
    },
    deleteSite(id) {
      const s = get().sites.find((x) => x.id === id);
      deleteSiteLocal(id);
      if (s?.storage === 'supabase' && supabaseReady(get().settings)) supabaseDelete(get().settings, id).catch(() => {});
      set({ sites: get().sites.filter((x) => x.id !== id) });
      syncHooks.deleted?.(id);
    },
    duplicateSite(id, asTemplate) {
      const s = get().sites.find((x) => x.id === id);
      if (!s) return;
      const copy: Site = JSON.parse(JSON.stringify(s));
      copy.id = uid('site');
      copy.name = asTemplate ? s.name + ' (template)' : s.name + ' copy';
      copy.isTemplate = !!asTemplate;
      copy.createdAt = copy.updatedAt = Date.now();
      saveSiteLocal(copy);
      set({ sites: [copy, ...get().sites] });
      syncHooks.saved?.();
    },
    importSite(s) {
      const copy: Site = { ...s, id: get().sites.some((x) => x.id === s.id) ? uid('site') : s.id, updatedAt: Date.now() };
      saveSiteLocal(copy);
      set({ sites: [copy, ...get().sites] });
      syncHooks.saved?.();
    },
    mergeRemote(remote) {
      const local = get().sites;
      const merged = [...local];
      let added = 0;
      remote.forEach((r) => {
        const i = merged.findIndex((x) => x.id === r.id);
        if (i < 0) { merged.push(r); saveSiteLocal(r); added++; }
        else if (r.updatedAt > merged[i].updatedAt) { merged[i] = r; saveSiteLocal(r); added++; }
      });
      set({ sites: merged.sort((a, b) => b.updatedAt - a.updatedAt) });
      get().notify(added ? `Pulled ${added} project(s) from Supabase` : 'Already up to date');
    },

    update: edit,
    undo() {
      const { past, site, future } = get();
      if (!past.length || !site) return;
      const prev: Site = { ...past[past.length - 1], updatedAt: Date.now() };
      lastKey = '';
      set({ site: prev, past: past.slice(0, -1), future: [site, ...future], sites: get().sites.map((s) => (s.id === prev.id ? prev : s)) });
      persist(prev, get().settings, (b) => set({ saving: b }), (m) => get().notify(m));
      if (!prev.pages.some((p) => p.id === get().pageId)) set({ pageId: prev.pages[0].id });
    },
    redo() {
      const { future, site, past } = get();
      if (!future.length || !site) return;
      const nxt: Site = { ...future[0], updatedAt: Date.now() };
      lastKey = '';
      set({ site: nxt, future: future.slice(1), past: [...past, site], sites: get().sites.map((s) => (s.id === nxt.id ? nxt : s)) });
      persist(nxt, get().settings, (b) => set({ saving: b }), (m) => get().notify(m));
      if (!nxt.pages.some((p) => p.id === get().pageId)) set({ pageId: nxt.pages[0].id });
    },

    select: (selectedId) => set({ selectedId }),
    setPage: (pageId) => set({ pageId, selectedId: null }),
    curPage() {
      const { site, pageId } = get();
      return site?.pages.find((p) => p.id === pageId) || site?.pages[0] || null;
    },

    addSection(type, afterId) {
      const { site, pageId, selectedId } = get();
      if (!site) return null;
      const made = buildSections([type], templateCopy(site.businessType, site.brand), site.brand, { hero: 'split' })[0];
      if (type === 'nav' || type === 'footer') {
        const same = site.pages[0].sections.find((s) => s.type === type);
        if (same) made.props = { ...made.props, ...JSON.parse(JSON.stringify(same.props)) };
      }
      let id: string | null = made.id;
      edit((d) => {
        const list = sec(d, pageId);
        if (!list) { id = null; return; }
        const anchor = afterId ?? selectedId;
        let idx = anchor ? list.findIndex((s) => s.id === anchor) + 1 : 0;
        if (!anchor || idx === 0) {
          const f = list.findIndex((s) => s.type === 'footer');
          idx = type === 'nav' ? 0 : f >= 0 && type !== 'footer' ? f : list.length;
        }
        // while the build coach is on, place blocks in the recommended page order
        if (site.guide && afterId === undefined) {
          const RANK: Record<string, number> = { nav: 0, hero: 1, marquee: 1.5, features: 2, products: 2.2, bento: 2, about: 3, stats: 3.5, testimonials: 4, pricing: 4.2, gallery: 4.4, faq: 4.6, downloads: 4.7, cta: 4.8, contact: 5, footer: 6 };
          const r = RANK[type] ?? 4;
          const at = list.findIndex((x) => (RANK[x.type] ?? 4) > r);
          idx = at < 0 ? list.length : at;
        }
        // navigation always first, footer always last, everything else stays between them
        if (type === 'nav') idx = 0;
        else if (type === 'footer') idx = list.length;
        else {
          const f = list.findIndex((s) => s.type === 'footer');
          if (f >= 0) idx = Math.min(idx, f);
          if (list[0]?.type === 'nav') idx = Math.max(idx, 1);
        }
        list.splice(idx, 0, made as any);
      });
      if (id) set({ selectedId: id });
      return id;
    },
    removeSection(id) {
      edit((d) => {
        const l = sec(d, get().pageId);
        if (!l) return;
        const i = l.findIndex((s) => s.id === id);
        if (i >= 0) l.splice(i, 1);
      });
      if (get().selectedId === id) set({ selectedId: null });
    },
    duplicateSection(id) {
      let nid: string | null = null;
      edit((d) => {
        const l = sec(d, get().pageId);
        if (!l) return;
        const i = l.findIndex((s) => s.id === id);
        if (i < 0) return;
        const c: Section = JSON.parse(JSON.stringify(l[i]));
        c.id = uid('s');
        nid = c.id;
        l.splice(i + 1, 0, c);
        if (d.tr) d.tr = copyTr(d, [[id, c.id]]);
      });
      if (nid) set({ selectedId: nid });
    },
    moveSection(id, dir) {
      edit((d) => {
        const l = sec(d, get().pageId);
        if (!l) return;
        const i = l.findIndex((s) => s.id === id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= l.length) return;
        const [x] = l.splice(i, 1);
        l.splice(j, 0, x);
      });
    },
    moveSectionBefore(id, beforeId) {
      edit((d) => {
        const l = sec(d, get().pageId);
        if (!l) return;
        const i = l.findIndex((s) => s.id === id);
        if (i < 0 || l[i].type === 'nav' || l[i].type === 'footer') return;
        const [x] = l.splice(i, 1);
        let j = beforeId ? l.findIndex((s) => s.id === beforeId) : l.length;
        if (j < 0) j = l.length;
        if (l[0]?.type === 'nav') j = Math.max(j, 1);
        const f = l.findIndex((s) => s.type === 'footer');
        if (f >= 0) j = Math.min(j, f);
        l.splice(j, 0, x);
      });
    },
    reorder(activeId, overId) {
      if (activeId === overId) return;
      edit((d) => {
        const l = sec(d, get().pageId);
        if (!l) return;
        const i = l.findIndex((s) => s.id === activeId);
        const j = l.findIndex((s) => s.id === overId);
        if (i < 0 || j < 0) return;
        const [x] = l.splice(i, 1);
        l.splice(j, 0, x);
      });
    },
    setProp(sid, path, value, coalesce = true) {
      edit((d) => {
        const s = sec(d, get().pageId)?.find((x) => x.id === sid);
        if (s) setPath(s.props, path, value);
      }, coalesce ? `p:${sid}:${path}` : undefined);
    },
    replaceProps(sid, props) {
      edit((d) => {
        const s = sec(d, get().pageId)?.find((x) => x.id === sid);
        if (s) s.props = props;
      });
    },

    setTokens(p) {
      edit((d) => { Object.assign(d.tokens, p); }, 'tokens:' + Object.keys(p).join(','));
    },
    applyPalette(p) {
      edit((d) => { Object.assign(d.tokens, p); });
    },
    setBrand(p) {
      edit((d) => { Object.assign(d.brand, p); }, 'brand:' + Object.keys(p).join(','));
    },
    setSiteMeta(p) {
      edit((d) => { Object.assign(d, p); }, 'meta:' + Object.keys(p).join(','));
    },
    addPage(name) {
      const { site } = get();
      if (!site) return;
      const pg = blankPage(site, name);
      edit((d) => { d.pages.push(pg as any); });
      set({ pageId: pg.id, selectedId: null });
    },
    addPrivacyPage() {
      const { site } = get();
      if (!site) return;
      const have = site.pages.find((p) => p.legal);
      if (have) { set({ pageId: have.id, selectedId: null }); return; }
      const base = blankPage(site, 'Privacy policy');
      const brand = site.brand.name || site.name;
      const file = 'privacy.html';
      const pg: Page = {
        ...base,
        slug: 'privacy',
        title: `Privacy policy | ${brand}`,
        description: `How ${brand} handles your information.`,
        legal: true,
        sections: [
          ...base.sections.filter((x) => x.type === 'nav'),
          newSection('richtext', { title: 'Privacy policy', updated: '', body: privacyBody(site) }),
          ...base.sections.filter((x) => x.type === 'footer'),
        ],
      };
      edit((d) => {
        d.pages.push(pg as any);
        d.pages.forEach((p) => p.sections.forEach((s) => {
          if (s.type !== 'footer') return;
          const links: any[] = Array.isArray(s.props.links) ? s.props.links : (s.props.links = []);
          if (!links.some((l) => l.href === file)) links.push({ label: 'Privacy', href: file });
        }));
      });
      set({ pageId: pg.id, selectedId: null });
    },
    refreshPrivacy() {
      const { site } = get();
      const pg = site?.pages.find((p) => p.legal);
      if (!site || !pg) return;
      edit((d) => {
        const dp = d.pages.find((p) => p.id === pg.id)!;
        const rt = dp.sections.find((s) => s.type === 'richtext');
        if (rt) rt.props.body = privacyBody(site);
      });
    },
    removePage(id) {
      const { site } = get();
      if (!site || site.pages.length < 2 || site.pages[0].id === id) return;
      edit((d) => { d.pages = d.pages.filter((p) => p.id !== id); });
      const gone = site.pages.find((p) => p.id === id);
      const gf = gone ? (gone.slug ? `${gone.slug}.html` : 'index.html') : '';
      if (gone?.legal) edit((d) => { d.pages.forEach((p) => p.sections.forEach((s) => { if (s.type === 'footer' && Array.isArray(s.props.links)) s.props.links = s.props.links.filter((l: any) => l.href !== gf); })); });
      if (get().pageId === id) set({ pageId: get().site!.pages[0].id, selectedId: null });
    },
    updatePage(id, p) {
      edit((d) => {
        const pg = d.pages.find((x) => x.id === id);
        if (pg) Object.assign(pg, p);
      }, 'page:' + id + ':' + Object.keys(p).join(','));
    },
    duplicatePage(id) {
      const { site } = get();
      const src = site?.pages.find((p) => p.id === id);
      if (!site || !src) return;
      const c: Page = JSON.parse(JSON.stringify(src));
      c.id = uid('p');
      c.name = src.name + ' copy';
      let slug = (src.slug || 'home') + '-copy';
      let n = 2;
      while (site.pages.some((p) => p.slug === slug)) slug = (src.slug || 'home') + '-copy-' + n++;
      c.slug = slug;
      const pairs: [string, string][] = [[src.id, c.id]];
      c.sections = c.sections.map((s) => { const nid = uid('s'); pairs.push([s.id, nid]); return { ...s, id: nid }; });
      edit((d) => { d.pages.push(c as any); if (d.tr) d.tr = copyTr(d, pairs); });
      set({ pageId: c.id });
    },

    setEditLang(code) {
      const site = get().site;
      set({ editLang: site && (site.langs || []).some((l) => l.code === code) ? code : '' });
    },
    addLang(def) {
      const site = get().site;
      const code = def.code.trim();
      if (!site || !LANG_CODE.test(code) || code === (site.lang || 'en') || (site.langs || []).some((l) => l.code === code)) return;
      if ((site.langs || []).length >= 6) { get().notify('You can add up to 6 extra languages.'); return; }
      edit((d) => { (d.langs ||= []).push({ code, label: def.label.trim().slice(0, 24) || code, name: def.name.trim().slice(0, 40) || code, ...(def.rtl ? { rtl: true } : {}) }); });
    },
    removeLang(code) {
      edit((d) => {
        d.langs = (d.langs || []).filter((l) => l.code !== code);
        if (d.tr) delete d.tr[code];
        if (d.trH) delete d.trH[code];
        if (!d.langs.length) delete d.langs;
      });
      if (get().editLang === code) set({ editLang: '' });
    },
    setTr(lang, key, value, src) {
      edit((d) => {
        if (!(d.langs || []).some((l) => l.code === lang)) return;
        const m = ((d.tr ||= {})[lang] ||= {});
        const h = ((d.trH ||= {})[lang] ||= {});
        if (value === '' || value == null) { delete m[key]; delete h[key]; }
        else { m[key] = value; if (typeof src === 'string') h[key] = srcHash(src); else delete h[key]; }
      }, `tr:${lang}:${key}`);
    },
    setTrMany(lang, map, src) {
      edit((d) => {
        if (!(d.langs || []).some((l) => l.code === lang)) return;
        const m = ((d.tr ||= {})[lang] ||= {});
        const h = ((d.trH ||= {})[lang] ||= {});
        for (const [k, v] of Object.entries(map)) if (typeof v === 'string' && v.trim()) { m[k] = v; if (src && typeof src[k] === 'string') h[k] = srcHash(src[k]); else delete h[k]; }
      });
    },
    clearTr(lang) {
      edit((d) => { if (d.tr) delete d.tr[lang]; if (d.trH) delete d.trH[lang]; });
    },
    setUiText(key, value) {
      edit((d) => {
        const m = (d.ui ||= {});
        if (value === '') delete m[key]; else m[key] = value;
        if (!Object.keys(m).length) delete d.ui;
      }, `ui:${key}`);
    },
  };
});
