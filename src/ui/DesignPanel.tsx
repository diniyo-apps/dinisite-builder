import { accentFor, contrast, darkPalette, paletteFromPrimary, type Harmony } from '../lib/color';
import { variants } from '../lib/css';
import { FONT_NAMES, PAIRINGS } from '../lib/fonts';
import { STYLE_PRESETS } from '../lib/presets';
import { useStore } from '../lib/store';
import { ColorInput, Field } from './common';

export function DesignPanel() {
  const site = useStore((s) => s.site)!;
  const setTokens = useStore((s) => s.setTokens);
  const applyPalette = useStore((s) => s.applyPalette);
  const t = site.tokens;
  const { light, dark } = variants(t);
  const ratio = contrast(t.text, t.bg);

  const setPrimary = (primary: string) => {
    if (!/^#[0-9a-f]{6}$/i.test(primary)) return setTokens({ primary });
    const pal = paletteFromPrimary(primary, 'analogous');
    const isDark = t.mode === 'dark' || (t.mode !== 'light' && t.bg < '#444444' && t.style === 'glass');
    applyPalette(isDark ? { primary, accent: accentFor(primary, 'analogous') } : { primary, accent: pal.accent, bg: pal.bg, surface: pal.surface, text: pal.text, muted: pal.muted });
  };

  return (
    <div className="panel-body">
      <h3>Style</h3>
      <div className="style-mini">
        {STYLE_PRESETS.map((p) => (
          <button key={p.id} className={t.style === p.id ? 'on' : ''} onClick={() => applyPalette({ ...p.tokens, primary: t.primary, accent: t.accent, ...(p.tokens.mode === 'dark' ? { bg: p.tokens.bg, surface: p.tokens.surface, text: p.tokens.text, muted: p.tokens.muted } : { bg: light.bg, surface: light.surface, text: light.text, muted: light.muted, mode: t.mode === 'dark' ? 'auto' : t.mode }), headingFont: t.headingFont, bodyFont: t.bodyFont, darkToggle: t.darkToggle })}>
            <i style={{ background: `linear-gradient(135deg,${p.tokens.primary},${p.tokens.accent})` }} />
            {p.name}
          </button>
        ))}
      </div>

      <h3>Colours</h3>
      <ColorInput label="Brand" value={t.primary} onChange={setPrimary} />
      <ColorInput label="Accent" value={t.accent} onChange={(v) => setTokens({ accent: v })} />
      <details>
        <summary>Background & text</summary>
        <ColorInput label="Background" value={t.bg} onChange={(v) => setTokens({ bg: v })} />
        <ColorInput label="Cards" value={t.surface} onChange={(v) => setTokens({ surface: v })} />
        <ColorInput label="Text" value={t.text} onChange={(v) => setTokens({ text: v })} />
        <ColorInput label="Soft text" value={t.muted} onChange={(v) => setTokens({ muted: v })} />
      </details>
      <div className={'ratio ' + (ratio >= 7 ? 'good' : ratio >= 4.5 ? 'ok' : 'bad')}>
        Text contrast {ratio.toFixed(1)}:1 {ratio >= 4.5 ? '✓ readable' : '⚠ too low'}
      </div>

      <h3>Mode</h3>
      <div className="seg">
        {(['auto', 'light', 'dark'] as const).map((m) => (
          <button key={m} className={t.mode === m ? 'on' : ''} onClick={() => setTokens({ mode: m })}>{m === 'auto' ? 'Follow device' : m[0].toUpperCase() + m.slice(1)}</button>
        ))}
      </div>
      <label className="switch row">
        <input type="checkbox" checked={t.darkToggle} onChange={(e) => setTokens({ darkToggle: e.target.checked })} />
        <i /> <span>Show light/dark button on the site</span>
      </label>
      <p className="muted small">Preview shows {t.mode === 'dark' ? 'dark' : 'light'} mode. Dark colours are generated automatically.</p>

      <h3>Fonts</h3>
      <div className="pair-list">
        {PAIRINGS.map((p) => (
          <button key={p.name} className={t.headingFont === p.heading && t.bodyFont === p.body ? 'on' : ''} onClick={() => setTokens({ headingFont: p.heading, bodyFont: p.body })}>
            <b>{p.name}</b><small>{p.heading} + {p.body}</small>
          </button>
        ))}
      </div>
      <Field label="Heading font"><select value={t.headingFont} onChange={(e) => setTokens({ headingFont: e.target.value })}>{FONT_NAMES.map((f) => <option key={f}>{f}</option>)}</select></Field>
      <Field label="Body font"><select value={t.bodyFont} onChange={(e) => setTokens({ bodyFont: e.target.value })}>{FONT_NAMES.map((f) => <option key={f}>{f}</option>)}</select></Field>

      <h3>Shape & spacing</h3>
      <Field label={`Corner roundness: ${t.radius}px`}><input type="range" min={0} max={40} value={t.radius} onChange={(e) => setTokens({ radius: +e.target.value })} /></Field>
      <div className="seg">
        {(['compact', 'comfortable', 'spacious'] as const).map((d) => (
          <button key={d} className={t.density === d ? 'on' : ''} onClick={() => setTokens({ density: d })}>{d[0].toUpperCase() + d.slice(1)}</button>
        ))}
      </div>
      <label className="switch row">
        <input type="checkbox" checked={t.motion} onChange={(e) => setTokens({ motion: e.target.checked })} />
        <i /> <span>Scroll & hover animations</span>
      </label>
      <p className="muted small">Animations turn off automatically for visitors who prefer reduced motion.</p>
    </div>
  );
}

export { darkPalette };
export type { Harmony };
