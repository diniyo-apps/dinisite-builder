import { confirmRemoveSection } from './confirm';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PREVIEW_SHELL, fullCss, langFile, pageFile, previewBundle, renderBody } from '../lib/render';
import { activeLang, allLangs, keySec, localize, mainLang, scriptFontHref } from '../lib/i18n';
import { fontsHref } from '../lib/fonts';
import { useStore } from '../lib/store';
import { fitImage } from '../lib/limits';
import { ghostHtml } from '../lib/guide';
import { BLOCKS } from '../lib/blocks';
import type { BlockType } from '../types';

const VW = { desktop: 1280, tablet: 820, mobile: 390 } as const;
const BORDER = { desktop: 0, tablet: 7, mobile: 9 } as const;

export function Preview({ onAiSection }: { onAiSection: (id: string) => void }) {
  const site = useStore((s) => s.site)!;
  const pageId = useStore((s) => s.pageId);
  const selectedId = useStore((s) => s.selectedId);
  const device = useStore((s) => s.device);
  const editLang = useStore((s) => s.editLang);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<'edit' | 'live' | 'compare'>('edit');
  const cmp = useRef<HTMLDivElement>(null);
  const [insertAt, setInsertAt] = useState<{ before: string | null } | null>(null);
  const [cbox, setCbox] = useState({ w: 900, h: 500 });
  const pickRef = useRef<{ sid: string; path: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 800, h: 600, phone: false });

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      const px = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const py = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      setBox({ w: Math.max(200, el.clientWidth - px), h: Math.max(200, el.clientHeight - py), phone: window.matchMedia('(max-width:900px)').matches });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const post = useCallback((m: any) => frame.current?.contentWindow?.postMessage({ src: 'dinisite-parent', ...m }, '*'), []);

  const page = site.pages.find((p) => p.id === pageId) || site.pages[0];
  const phoneNow = box.phone;
  const shown = mode === 'compare' && phoneNow ? 'live' : mode;
  const live = shown === 'live';
  const compare = shown === 'compare';
  const liveDoc = useMemo(() => (shown !== 'edit' ? previewBundle(site, langFile(activeLang(site, editLang), pageFile(page))) : ''), [shown, site, page.id, editLang]);

  useEffect(() => {
    const el = cmp.current;
    if (!el || !compare) return;
    const m = () => setCbox({ w: Math.max(300, el.clientWidth - 24), h: Math.max(200, el.clientHeight - 24) });
    m();
    const ro = new ResizeObserver(m);
    ro.observe(el);
    return () => ro.disconnect();
  }, [compare]);

  // push content to iframe
  useEffect(() => {
    if (!ready) return;
    const t = site.tokens;
    const lc = activeLang(site, editLang);
    const ls = localize(site, lc);
    const lp = ls.pages.find((p) => p.id === page.id) || page;
    const def = allLangs(site).find((l) => l.code === (lc || mainLang(site)));
    post({
      type: 'render',
      html: renderBody(ls, lp, true, undefined, lc) + ghostHtml(site, page),
      css: fullCss(site, true),
      fonts: fontsHref(t.headingFont, t.bodyFont),
      fonts2: lc ? scriptFontHref(lc) : '',
      theme: t.mode === 'auto' ? 'light' : t.mode,
      style: t.style,
      lang: lc || site.lang,
      dir: def?.rtl ? 'rtl' : 'ltr',
    });
  }, [site, page, ready, post, editLang]);

  useEffect(() => {
    if (ready) post({ type: 'select', sid: selectedId });
  }, [selectedId, ready, post, site]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const m = e.data;
      if (!m || m.src !== 'dinisite' || e.source !== frame.current?.contentWindow) return;
      const st = useStore.getState();
      if (m.type === 'ready') setReady(true);
      else if (m.type === 'select') st.select(m.sid);
      else if (m.type === 'addBlock') st.addSection(m.block as BlockType);
      else if (m.type === 'insertAt') setInsertAt({ before: m.before || null });
      else if (m.type === 'dropBlock') {
        if (BLOCKS.some((b) => b.type === m.block)) addAt(m.block as BlockType, m.before || null);
      } else if (m.type === 'dropMove') st.moveSectionBefore(String(m.sid), m.before || null);
      else if (m.type === 'dropImage') {
        if (!m.path || !m.sid) st.notify('Drop the picture right on top of an image.');
        else if (!(m.file instanceof File) || !m.file.type.startsWith('image/')) st.notify('That file is not a picture. Use a JPG, PNG, WebP or SVG.');
        else fitImage(m.file, 0, st.curPage()?.sections.find((x) => x.id === m.sid)?.type === 'hero' && m.path === 'image').then((o) => useStore.getState().setProp(m.sid, m.path, o.dataUrl, false)).catch((e) => useStore.getState().notify(e.message || 'Could not use that image'));
      }
      else if (m.type === 'edit') {
        const sec = st.curPage()?.sections.find((s) => s.id === m.sid);
        if (!sec) return;
        const lc = activeLang(st.site!, st.editLang);
        if (lc) {
          // editing a translation: the text goes into that language, not into the main text
          const key = keySec(m.sid, m.path);
          const cur = st.site!.tr?.[lc]?.[key] ?? '';
          if (cur !== m.value) st.setTr(lc, key, String(m.value), String(sec.props && m.path.split('.').reduce((o: any, k: string) => o?.[k], sec.props) || ''));
        } else {
          const cur = m.path.split('.').reduce((o: any, k: string) => o?.[k], sec.props);
          if (cur !== m.value) st.setProp(m.sid, m.path, m.value, false);
        }
      } else if (m.type === 'pickImage') {
        pickRef.current = { sid: m.sid, path: m.path };
        fileRef.current?.click();
      } else if (m.type === 'action') {
        if (m.act === 'up') st.moveSection(m.sid, -1);
        if (m.act === 'down') st.moveSection(m.sid, 1);
        if (m.act === 'dup') st.duplicateSection(m.sid);
        if (m.act === 'del') confirmRemoveSection(m.sid);
        if (m.act === 'ai') onAiSection(m.sid);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [onAiSection]);

  useEffect(() => {
    if (!insertAt) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setInsertAt(null);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [insertAt]);

  const addAt = (type: BlockType, before: string | null) => {
    const st = useStore.getState();
    const list = st.curPage()?.sections || [];
    const i = before ? list.findIndex((s) => s.id === before) : list.length;
    const prev = list[(i < 0 ? list.length : i) - 1] || list[0];
    st.addSection(type, prev ? prev.id : null);
  };

  const onFile = async (f?: File) => {
    const p = pickRef.current;
    if (!f || !p) return;
    try {
      const o = await fitImage(f, 0, useStore.getState().curPage()?.sections.find((x) => x.id === p.sid)?.type === 'hero' && p.path === 'image');
      useStore.getState().setProp(p.sid, p.path, o.dataUrl, false);
    } catch (e: any) {
      useStore.getState().notify(e.message || 'Could not use that image');
    }
  };

  const real = box.phone;
  const bd = real ? 0 : BORDER[device];
  const vw = real ? box.w : VW[device];
  const scale = real ? 1 : Math.min(1, (box.w - 2 * bd) / vw);
  const outerW = real ? box.w : Math.round(vw * scale + 2 * bd);
  const innerH = Math.max(100, (box.h - 2 * bd) / scale);

  const fr = { width: vw, height: innerH, transform: `scale(${scale})`, transformOrigin: '0 0' } as const;
  return (
    <>
      <div className="live-bar">
        <div className="seg sm" role="group" aria-label="Preview mode">
          <button className={shown === 'edit' ? 'on' : ''} onClick={() => setMode('edit')}>✏ Edit</button>
          <button className={live ? 'on' : ''} onClick={() => setMode('live')}>▶ Live</button>
          {!phoneNow && <button className={compare ? 'on' : ''} onClick={() => setMode('compare')}>⫴ Compare</button>}
        </div>
        <small>{compare ? 'Desktop, tablet and phone side by side. Scroll inside each one.' : live ? 'Menus, buttons and links work like the real site.' : 'Click text to type. Click a section to edit.'}</small>
      </div>
      {compare && (() => {
        const GAP = 28, LBL = 26;
        const tot = VW.desktop + VW.tablet + VW.mobile;
        const sc = Math.min(1, (cbox.w - 2 * GAP) / tot, 0.6);
        const hh = Math.max(120, (cbox.h - LBL) / sc);
        return (
          <div className="compare" ref={cmp}>
            {(['desktop', 'tablet', 'mobile'] as const).map((d) => (
              <div className="cmp-col" key={d} style={{ width: VW[d] * sc }}>
                <div className="cmp-lbl">{d === 'desktop' ? '🖥 Desktop' : d === 'tablet' ? '📱 Tablet' : '📱 Phone'} <small>{VW[d]}px</small></div>
                <div className="cmp-box" style={{ width: VW[d] * sc, height: hh * sc }}>
                  <iframe title={`Compare ${d}`} srcDoc={liveDoc} sandbox="allow-scripts allow-same-origin allow-popups allow-forms" style={{ width: VW[d], height: hh, transform: `scale(${sc})`, transformOrigin: '0 0' }} />
                </div>
              </div>
            ))}
          </div>
        );
      })()}
      {insertAt && (
        <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && setInsertAt(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Add a section here">
            <div className="modal-h"><h2>Add a section here</h2><button className="x" onClick={() => setInsertAt(null)} aria-label="Close">✕</button></div>
            <div className="modal-b">
              <div className="block-grid">
                {BLOCKS.map((b) => (
                  <button key={b.type} className="block-card" onClick={() => { addAt(b.type, insertAt.before); setInsertAt(null); }}>
                    <span>{b.icon}</span><b>{b.label}</b><small>{b.desc}</small>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      <div className={'canvas ' + (real ? 'real' : device)} ref={wrap} style={compare ? { display: 'none' } : undefined}>
        <div className="canvas-in" style={{ width: outerW, height: box.h }}>
          <iframe ref={frame} title="Site preview" srcDoc={PREVIEW_SHELL} sandbox="allow-scripts allow-same-origin" style={{ ...fr, display: shown === 'edit' ? 'block' : 'none' }} />
          {live && <iframe title="Live preview" srcDoc={liveDoc} sandbox="allow-scripts allow-same-origin allow-popups allow-forms" style={fr} />}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
    </>
  );
}
