import { useMemo, useRef, useState } from 'react';
import { a11yChecks, perfChecks, seoChecks } from '../lib/checks';
import { accentFor, contrast, darkPalette, hslToHex, hexToHsl, paletteFromPrimary, randomPrimary, type Harmony } from '../lib/color';
import { PAIRINGS } from '../lib/fonts';
import { dataBytes, optimizeDataUrl, optimizeFile, walkImages, type OptimizedImage } from '../lib/images';
import { useStore } from '../lib/store';
import { bytes } from '../lib/util';
import type { Issue } from '../types';
import { ColorInput, CopyBtn, Modal } from './common';

type Tab = 'palette' | 'fonts' | 'seo' | 'a11y' | 'images';

export function ToolsModal({ onClose, start = 'seo' }: { onClose: () => void; start?: Tab }) {
  const [tab, setTab] = useState<Tab>(start);
  const tabs: [Tab, string][] = [['seo', '🔍 SEO'], ['a11y', '♿ Accessibility'], ['palette', '🎨 Palette'], ['fonts', '🔤 Fonts'], ['images', '🖼 Images']];
  return (
    <Modal title="Tools" onClose={onClose} wide>
      <div className="seg scroll">
        {tabs.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'seo' && <Report kind="seo" />}
      {tab === 'a11y' && <Report kind="a11y" />}
      {tab === 'palette' && <PaletteTool />}
      {tab === 'fonts' && <FontTool />}
      {tab === 'images' && <ImageTool />}
    </Modal>
  );
}

function Report({ kind }: { kind: 'seo' | 'a11y' }) {
  const site = useStore((s) => s.site)!;
  const [n, setN] = useState(0);
  const issues: Issue[] = useMemo(() => {
    void n;
    return kind === 'seo' ? [...seoChecks(site), ...perfChecks(site)] : a11yChecks(site);
  }, [site, kind, n]);
  const errs = issues.filter((i) => i.level === 'error').length;
  const warns = issues.filter((i) => i.level === 'warn').length;
  const score = Math.max(0, Math.round(100 - errs * 12 - warns * 4));
  return (
    <div>
      <div className="score-row">
        <div className={'score ' + (score >= 85 ? 'good' : score >= 60 ? 'ok' : 'bad')}><b>{score}</b><small>/100</small></div>
        <div>
          <b>{errs} to fix · {warns} to improve</b>
          <p className="muted small">{kind === 'seo' ? 'Titles, descriptions, headings, images, links and speed for every page.' : 'Colour contrast, labels, alt text and structure (WCAG 2.2 AA guide).'}</p>
        </div>
        <button className="btn sm ghost" onClick={() => setN(n + 1)}>↻ Re-check</button>
      </div>
      <ul className="issues">
        {[...issues].sort((a, b) => ({ error: 0, warn: 1, ok: 2 }[a.level] - { error: 0, warn: 1, ok: 2 }[b.level])).map((i, k) => (
          <li key={k} className={i.level}>
            <i>{i.level === 'ok' ? '✓' : i.level === 'warn' ? '!' : '✕'}</i>
            <span>{i.msg}{i.where && <em> · {i.where}</em>}</span>
          </li>
        ))}
      </ul>
      <p className="muted small">Edit page titles and descriptions in <b>Pages & SEO</b>. Automatic checks cannot replace a manual test on a real phone.</p>
    </div>
  );
}

function PaletteTool() {
  const site = useStore((s) => s.site)!;
  const apply = useStore((s) => s.applyPalette);
  const notify = useStore((s) => s.notify);
  const [primary, setPrimary] = useState(site.tokens.primary);
  const [harmony, setHarmony] = useState<Harmony>('analogous');
  const pal = useMemo(() => paletteFromPrimary(primary, harmony), [primary, harmony]);
  const dk = useMemo(() => darkPalette(pal), [pal]);
  const [h, s, l] = hexToHsl(primary);
  const shades = [95, 85, 72, 60, 50, 40, 30, 20, 12].map((x) => hslToHex(h, Math.max(30, s), x));
  const swatch = (label: string, c: string) => (
    <div className="sw" key={label}><i style={{ background: c }} /><b>{label}</b><code>{c}</code></div>
  );
  return (
    <div>
      <div className="two">
        <ColorInput label="Start colour" value={primary} onChange={(v) => /^#[0-9a-f]{6}$/i.test(v) && setPrimary(v)} />
        <div className="seg wrap">
          {(['analogous', 'complementary', 'triad', 'split', 'mono'] as Harmony[]).map((x) => <button key={x} className={harmony === x ? 'on' : ''} onClick={() => setHarmony(x)}>{x}</button>)}
        </div>
      </div>
      <button className="btn sm" onClick={() => setPrimary(randomPrimary())}>🎲 Surprise me</button>
      <h4>Light</h4>
      <div className="sw-row">{(['primary', 'accent', 'bg', 'surface', 'text', 'muted'] as const).map((k) => swatch(k, pal[k]))}</div>
      <h4>Dark (auto)</h4>
      <div className="sw-row">{(['bg', 'surface', 'text', 'muted'] as const).map((k) => swatch(k, dk[k]))}</div>
      <h4>Shades</h4>
      <div className="shades">{shades.map((c) => <i key={c} style={{ background: c }} title={c} />)}</div>
      <p className="muted small">Text on background: {contrast(pal.text, pal.bg).toFixed(1)}:1 · Brand on background: {contrast(pal.primary, pal.bg).toFixed(1)}:1 (large text and buttons only need 3:1; the site auto-darkens brand text where needed).</p>
      <div className="row-btns2">
        <button className="btn primary" onClick={() => { apply({ ...pal, mode: site.tokens.mode === 'dark' ? 'auto' : site.tokens.mode }); notify('Palette applied'); }}>Apply to this site</button>
        <CopyBtn text={JSON.stringify(pal, null, 2)} label="Copy as JSON" />
        <CopyBtn text={`:root{\n${Object.entries(pal).map(([k, v]) => `  --${k}:${v};`).join('\n')}\n}`} label="Copy as CSS" />
      </div>
      <span hidden>{accentFor(primary, harmony)}</span>
    </div>
  );
}

function FontTool() {
  const site = useStore((s) => s.site)!;
  const setTokens = useStore((s) => s.setTokens);
  const t = site.tokens;
  return (
    <div>
      <p className="muted">Tap a pairing to apply it. Each is chosen for contrast between heading and body.</p>
      <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?${Array.from(new Set(PAIRINGS.flatMap((p) => [p.heading, p.body]))).map((n) => 'family=' + n.replace(/ /g, '+')).join('&')}&display=swap`} />
      <div className="font-grid">
        {PAIRINGS.map((p) => (
          <button key={p.name} className={'font-card' + (t.headingFont === p.heading && t.bodyFont === p.body ? ' on' : '')} onClick={() => setTokens({ headingFont: p.heading, bodyFont: p.body })}>
            <small>{p.name} · {p.mood}</small>
            <span style={{ fontFamily: `'${p.heading}'`, fontSize: 26, fontWeight: 700, lineHeight: 1.1 }}>Make something great</span>
            <span style={{ fontFamily: `'${p.body}'`, fontSize: 14 }}>Clear, friendly body text that is easy to read on any screen.</span>
            <em>{p.heading} + {p.body}</em>
          </button>
        ))}
      </div>
    </div>
  );
}

function ImageTool() {
  const site = useStore((s) => s.site)!;
  const update = useStore((s) => s.update);
  const notify = useStore((s) => s.notify);
  const [res, setRes] = useState<(OptimizedImage & { name: string })[]>([]);
  const [busy, setBusy] = useState(false);
  const [quality, setQuality] = useState(80);
  const [maxW, setMaxW] = useState(1600);
  const ref = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => {
    let n = 0, total = 0;
    site.pages.forEach((p) => p.sections.forEach((s) => walkImages(JSON.parse(JSON.stringify(s.props)), (v) => { n++; total += dataBytes(v); })));
    return { n, total };
  }, [site]);

  const run = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const out: (OptimizedImage & { name: string })[] = [];
    for (const f of Array.from(files)) {
      try { out.push({ ...(await optimizeFile(f, maxW, quality / 100)), name: f.name }); } catch { /* skip */ }
    }
    setRes(out);
    setBusy(false);
  };

  const compressSite = async () => {
    setBusy(true);
    const jobs: { pi: number; si: number; path: string[]; v: string }[] = [];
    site.pages.forEach((p, pi) => p.sections.forEach((s, si) => {
      const walk = (o: any, path: string[]) => {
        if (typeof o === 'string' && o.startsWith('data:image/')) jobs.push({ pi, si, path, v: o });
        else if (o && typeof o === 'object') Object.keys(o).forEach((k) => walk(o[k], [...path, k]));
      };
      walk(s.props, []);
    }));
    const done: { pi: number; si: number; path: string[]; v: string }[] = [];
    let saved = 0;
    for (const j of jobs) {
      try {
        const o = await optimizeDataUrl(j.v, maxW, quality / 100);
        if (o.bytes < o.originalBytes) { saved += o.originalBytes - o.bytes; done.push({ ...j, v: o.dataUrl }); }
      } catch { /* skip */ }
    }
    update((d) => {
      done.forEach((j) => {
        let o: any = d.pages[j.pi].sections[j.si].props;
        j.path.slice(0, -1).forEach((k) => (o = o[k]));
        o[j.path[j.path.length - 1]] = j.v;
      });
    });
    setBusy(false);
    notify(done.length ? `Compressed ${done.length} image(s), saved ${bytes(saved)}` : 'Images are already optimised');
  };

  return (
    <div>
      <p className="muted">Images are resized and converted to WebP. Uploading in the editor does this automatically.</p>
      <div className="two">
        <label className="fld"><span>Quality: {quality}%</span><input type="range" min={40} max={95} value={quality} onChange={(e) => setQuality(+e.target.value)} /></label>
        <label className="fld"><span>Max width: {maxW}px</span><input type="range" min={600} max={2400} step={100} value={maxW} onChange={(e) => setMaxW(+e.target.value)} /></label>
      </div>
      <div className="row-btns2">
        <button className="btn" onClick={() => ref.current?.click()} disabled={busy}>Try on files…</button>
        <button className="btn primary" onClick={compressSite} disabled={busy || !stats.n}>{busy ? 'Working…' : `Re-compress ${stats.n} image(s) in this site`}</button>
        <input ref={ref} type="file" accept="image/*" multiple hidden onChange={(e) => run(e.target.files)} />
      </div>
      <p className="muted small">This site uses {stats.n} embedded image(s), {bytes(stats.total)} in total.</p>
      {res.length > 0 && (
        <table className="tbl">
          <thead><tr><th>File</th><th>Before</th><th>After</th><th>Saved</th></tr></thead>
          <tbody>
            {res.map((r, i) => (
              <tr key={i}>
                <td>{r.name}</td><td>{bytes(r.originalBytes)}</td><td>{bytes(r.bytes)}</td>
                <td>{r.originalBytes ? Math.max(0, Math.round((1 - r.bytes / r.originalBytes) * 100)) : 0}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {res.length > 0 && <p className="muted small">This was only a test. To use an image, upload it from the editor.</p>}
    </div>
  );
}
