import { useCallback, useEffect, useRef, useState } from 'react';
import { PREVIEW_SHELL, fullCss, renderBody } from '../lib/render';
import { fontsHref } from '../lib/fonts';
import { useStore } from '../lib/store';
import { optimizeFile } from '../lib/images';

const WIDTH = { desktop: '100%', tablet: '820px', mobile: '390px' } as const;

export function Preview({ onAiSection }: { onAiSection: (id: string) => void }) {
  const site = useStore((s) => s.site)!;
  const pageId = useStore((s) => s.pageId);
  const selectedId = useStore((s) => s.selectedId);
  const device = useStore((s) => s.device);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const pickRef = useRef<{ sid: string; path: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const post = useCallback((m: any) => frame.current?.contentWindow?.postMessage({ src: 'dinisite-parent', ...m }, '*'), []);

  const page = site.pages.find((p) => p.id === pageId) || site.pages[0];

  // push content to iframe
  useEffect(() => {
    if (!ready) return;
    const t = site.tokens;
    post({
      type: 'render',
      html: renderBody(site, page, true),
      css: fullCss(site, true),
      fonts: fontsHref(t.headingFont, t.bodyFont),
      theme: t.mode === 'auto' ? 'light' : t.mode,
      style: t.style,
      lang: site.lang,
    });
  }, [site, page, ready, post]);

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
      else if (m.type === 'edit') {
        const sec = st.curPage()?.sections.find((s) => s.id === m.sid);
        if (!sec) return;
        const cur = m.path.split('.').reduce((o: any, k: string) => o?.[k], sec.props);
        if (cur !== m.value) st.setProp(m.sid, m.path, m.value, false);
      } else if (m.type === 'pickImage') {
        pickRef.current = { sid: m.sid, path: m.path };
        fileRef.current?.click();
      } else if (m.type === 'action') {
        if (m.act === 'up') st.moveSection(m.sid, -1);
        if (m.act === 'down') st.moveSection(m.sid, 1);
        if (m.act === 'dup') st.duplicateSection(m.sid);
        if (m.act === 'del') st.removeSection(m.sid);
        if (m.act === 'ai') onAiSection(m.sid);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [onAiSection]);

  const onFile = async (f?: File) => {
    const p = pickRef.current;
    if (!f || !p) return;
    try {
      const o = await optimizeFile(f);
      useStore.getState().setProp(p.sid, p.path, o.dataUrl, false);
    } catch (e: any) {
      useStore.getState().notify(e.message || 'Could not use that image');
    }
  };

  return (
    <div className={'canvas ' + device}>
      <div className="canvas-in" style={{ width: WIDTH[device] }}>
        <iframe ref={frame} title="Site preview" srcDoc={PREVIEW_SHELL} sandbox="allow-scripts allow-same-origin" />
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}
