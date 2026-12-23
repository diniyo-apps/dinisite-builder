import { useEffect, useMemo, useState } from 'react';
import { aiConfigured, aiCopy, aiStructure, type StructureAdvice } from '../lib/ai';
import { BLOCKS } from '../lib/blocks';
import { accentFor, paletteFromPrimary } from '../lib/color';
import { templateCopy } from '../lib/copy';
import { makeSite, type ExtraPage } from '../lib/factory';
import { FONT_NAMES, PAIRINGS } from '../lib/fonts';
import { BUSINESS_TYPES, MOODS, STYLE_PRESETS, getBusiness } from '../lib/presets';
import { useStore } from '../lib/store';
import type { BlockType, Copy, Tokens } from '../types';
import { ColorInput, Field } from './common';

const STEPS = ['Business', 'Style', 'Colours & fonts', 'Pages & sections', 'Content', 'Review'];
const SELECTABLE = BLOCKS.filter((b) => b.type !== 'nav' && b.type !== 'footer' && b.type !== 'richtext');

export function Wizard() {
  const settings = useStore((s) => s.settings);
  const addSite = useStore((s) => s.addSite);
  const setView = useStore((s) => s.setView);
  const notify = useStore((s) => s.notify);

  const [step, setStep] = useState(0);
  const [bizId, setBizId] = useState('agency');
  const [brand, setBrand] = useState({ name: '', tagline: '', email: '', phone: '', whatsapp: '', address: '' });
  const [description, setDescription] = useState('');
  const [styleId, setStyleId] = useState(getBusiness('agency').style);
  const [tokens, setTokens] = useState<Tokens>(() => ({ ...STYLE_PRESETS.find((p) => p.id === getBusiness('agency').style)!.tokens, primary: getBusiness('agency').primary }));
  const [sections, setSections] = useState<BlockType[]>(getBusiness('agency').sections);
  const [hero, setHero] = useState<'center' | 'split'>('center');
  const [extra, setExtra] = useState<ExtraPage[]>([]);
  const [useAi, setUseAi] = useState(false);
  const [tone, setTone] = useState('friendly and professional');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [advice, setAdvice] = useState<StructureAdvice | null>(null);
  const [advBusy, setAdvBusy] = useState(false);
  const [advErr, setAdvErr] = useState('');
  const [goal, setGoal] = useState('');

  const biz = getBusiness(bizId);
  const aiOk = aiConfigured(settings);

  const chooseBiz = (id: string) => {
    const b = getBusiness(id);
    setBizId(id);
    setStyleId(b.style);
    const p = STYLE_PRESETS.find((x) => x.id === b.style)!;
    setTokens({ ...p.tokens, primary: b.primary, accent: p.tokens.accent });
    setSections(b.sections);
  };

  const chooseStyle = (id: typeof styleId) => {
    const p = STYLE_PRESETS.find((x) => x.id === id)!;
    setStyleId(id);
    setTokens((t) => ({ ...p.tokens, primary: t.primary !== p.tokens.primary && step >= 2 ? t.primary : p.tokens.primary }));
  };

  const setPrimary = (primary: string) => {
    setTokens((t) => {
      const pal = paletteFromPrimary(primary, 'analogous');
      const dark = t.mode === 'dark';
      return { ...t, primary, accent: accentFor(primary, 'analogous'), ...(dark ? {} : { bg: pal.bg, surface: pal.surface, text: pal.text, muted: pal.muted }) };
    });
  };

  const suggest = async () => {
    setAdvBusy(true); setAdvErr(''); setAdvice(null);
    try {
      setAdvice(await aiStructure(settings, { name: brand.name, type: biz.name, description, goal }));
    } catch (e: any) {
      setAdvErr(String(e.message || e));
    } finally { setAdvBusy(false); }
  };
  const applyAdvice = () => {
    if (!advice) return;
    setSections(['nav', ...advice.sections, 'footer']);
    setExtra(advice.extraPages);
    setHero(advice.hero);
    setAdvice(null);
    notify('Structure applied. You can still change it below.');
  };

  const toggleSection = (t: BlockType) => setSections((s) => (s.includes(t) ? s.filter((x) => x !== t) : insertOrdered(s, t)));
  const order: BlockType[] = ['nav', 'hero', 'marquee', 'features', 'bento', 'about', 'stats', 'pricing', 'gallery', 'testimonials', 'faq', 'cta', 'contact', 'footer'];
  function insertOrdered(list: BlockType[], t: BlockType) {
    return order.filter((o) => list.includes(o) || o === t);
  }
  const move = (t: BlockType, d: number) => {
    setSections((s) => {
      const i = s.indexOf(t), j = i + d;
      if (i < 0 || j < 1 || j >= s.length - 1) return s;
      const n = [...s];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  };

  const previewSite = useMemo(
    () => makeSite({ businessType: bizId, brand, tokens, sectionTypes: sections, copy: templateCopy(bizId, brand), heroVariant: hero, extraPages: extra }),
    [bizId, brand, tokens, sections, hero, extra],
  );

  const canNext = step !== 0 || brand.name.trim().length > 0;

  const finish = async () => {
    setBusy(true); setErr('');
    let copy: Copy = templateCopy(bizId, brand);
    if (useAi && aiOk) {
      try {
        const ai = await aiCopy(settings, { name: brand.name, type: biz.name, description, location: brand.address, tone });
        copy = { ...copy, ...ai, features: ai.features?.length ? ai.features : copy.features, stats: ai.stats?.length ? ai.stats : copy.stats, plans: ai.plans?.length ? ai.plans : copy.plans, testimonials: ai.testimonials?.length ? ai.testimonials : copy.testimonials, faq: ai.faq?.length ? ai.faq : copy.faq, marquee: ai.marquee?.length ? ai.marquee : copy.marquee, aboutPoints: ai.aboutPoints?.length ? ai.aboutPoints : copy.aboutPoints };
      } catch (e: any) {
        setErr('AI copy failed, so smart template text was used instead. ' + (e.message || ''));
        notify('AI copy failed. Used template text instead.');
      }
    }
    const site = makeSite({ businessType: bizId, brand, tokens, sectionTypes: sections, copy, heroVariant: hero, extraPages: extra });
    setBusy(false);
    addSite(site);
  };

  useEffect(() => { document.querySelector('.wz-top .step.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [step]);
  return (
    <div className="wizard">
      <div className="wz-top">
        <button className="btn ghost" onClick={() => setView('dashboard')}>✕ Cancel</button>
        <div className="steps" aria-label="Progress">
          {STEPS.map((s, i) => (
            <button key={s} className={'step' + (i === step ? ' on' : i < step ? ' done' : '')} onClick={() => i <= step && setStep(i)} disabled={i > step}>
              <i>{i < step ? '✓' : i + 1}</i><span>{s}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="wz-body">
        <div className="wz-main">
          {step === 0 && (
            <>
              <h1>What are we building?</h1>
              <p className="muted">Pick the closest match. This sets smart defaults you can change later.</p>
              <div className="biz-grid">
                {BUSINESS_TYPES.map((b) => (
                  <button key={b.id} className={'biz' + (bizId === b.id ? ' on' : '')} onClick={() => chooseBiz(b.id)}>
                    <span className="em">{b.emoji}</span>
                    <b>{b.name}</b>
                  </button>
                ))}
              </div>
              <div className="two">
                <Field label="Business / site name *"><input value={brand.name} onChange={(e) => setBrand({ ...brand, name: e.target.value })} placeholder="e.g. Lanka Coffee Co." autoFocus /></Field>
                <Field label="Tagline (optional)"><input value={brand.tagline} onChange={(e) => setBrand({ ...brand, tagline: e.target.value })} placeholder="One line about what you do" /></Field>
                <Field label="Email"><input type="email" value={brand.email} onChange={(e) => setBrand({ ...brand, email: e.target.value })} /></Field>
                <Field label="Phone"><input value={brand.phone} onChange={(e) => setBrand({ ...brand, phone: e.target.value })} /></Field>
                <Field label="WhatsApp number" hint="With country code, e.g. 94771234567"><input value={brand.whatsapp} onChange={(e) => setBrand({ ...brand, whatsapp: e.target.value })} /></Field>
                <Field label="Address / city"><input value={brand.address} onChange={(e) => setBrand({ ...brand, address: e.target.value })} /></Field>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h1>Pick a look</h1>
              <p className="muted">All styles are mobile-first, fast and accessible.</p>
              <div className="style-grid">
                {STYLE_PRESETS.map((p) => (
                  <button key={p.id} className={'style-card' + (styleId === p.id ? ' on' : '')} onClick={() => chooseStyle(p.id)}>
                    <div className="swatch" style={{ background: `linear-gradient(135deg, ${p.tokens.primary}, ${p.tokens.accent})` }}>
                      <span style={{ fontFamily: `'${p.tokens.headingFont}', sans-serif`, color: '#fff' }}>Aa</span>
                    </div>
                    <b>{p.name}</b>
                    <small>{p.desc}</small>
                  </button>
                ))}
              </div>
              <h3 className="mt">Hero layout</h3>
              <div className="seg">
                <button className={hero === 'center' ? 'on' : ''} onClick={() => setHero('center')}>Centered headline</button>
                <button className={hero === 'split' ? 'on' : ''} onClick={() => setHero('split')}>Split with image</button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h1>Colours & fonts</h1>
              <p className="muted">Pick a mood or choose your own brand colour. Contrast is checked for you.</p>
              <div className="chips big">
                {MOODS.map((m) => (
                  <button key={m.name} className={'chip' + (tokens.primary === m.primary ? ' on' : '')} onClick={() => setPrimary(m.primary)}>
                    <i style={{ background: m.primary }} /> {m.name}
                  </button>
                ))}
              </div>
              <div className="two">
                <ColorInput label="Brand colour" value={tokens.primary} onChange={(v) => /^#[0-9a-f]{6}$/i.test(v) && setPrimary(v)} />
                <ColorInput label="Accent colour" value={tokens.accent} onChange={(v) => setTokens({ ...tokens, accent: v })} />
              </div>
              <h3 className="mt">Fonts</h3>
              <div className="pair-grid">
                {PAIRINGS.map((p) => (
                  <button key={p.name} className={'pair' + (tokens.headingFont === p.heading && tokens.bodyFont === p.body ? ' on' : '')} onClick={() => setTokens({ ...tokens, headingFont: p.heading, bodyFont: p.body })}>
                    <b>{p.name}</b>
                    <small>{p.heading} + {p.body}</small>
                    <em>{p.mood}</em>
                  </button>
                ))}
              </div>
              <div className="two">
                <Field label="Heading font"><select value={tokens.headingFont} onChange={(e) => setTokens({ ...tokens, headingFont: e.target.value })}>{FONT_NAMES.map((f) => <option key={f}>{f}</option>)}</select></Field>
                <Field label="Body font"><select value={tokens.bodyFont} onChange={(e) => setTokens({ ...tokens, bodyFont: e.target.value })}>{FONT_NAMES.map((f) => <option key={f}>{f}</option>)}</select></Field>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h1>Pages & sections</h1>
              <p className="muted">Tick what you want on the home page. Reorder with the arrows. You can change everything in the editor.</p>
              <div className="aibox sugg">
                <b>✨ Not sure what to include?</b>
                {!aiOk ? (
                  <p className="muted small">Add your {settings.aiProvider === 'openrouter' ? 'OpenRouter' : 'Claude'} API key in Settings to let AI plan the structure. You can also tick sections by hand below.</p>
                ) : (
                  <>
                    <Field label="What should the site do for you?"><input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="e.g. get bookings, show my work, sell packages" /></Field>
                    <Field label="Tell the AI about the business"><textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What do you offer? Who are your customers?" /></Field>
                    <button className="btn" onClick={suggest} disabled={advBusy}>{advBusy ? 'Thinking…' : '✨ Suggest structure'}</button>
                  </>
                )}
                {advErr && <p className="warnbox">{advErr}</p>}
                {advice && (
                  <div className="advice" role="region" aria-label="AI suggestion">
                    {advice.summary && <p><i>{advice.summary}</i></p>}
                    <ol>
                      {advice.sections.map((t) => (
                        <li key={t}><b>{BLOCKS.find((b) => b.type === t)?.label || t}</b>{advice.reasons[t] ? <small> – {advice.reasons[t]}</small> : null}</li>
                      ))}
                    </ol>
                    {advice.extraPages.length > 0 && <p className="small">Extra pages: <b>{advice.extraPages.join(', ')}</b></p>}
                    <div className="row-btns2">
                      <button className="btn primary" onClick={applyAdvice}>Use this structure</button>
                      <button className="btn ghost" onClick={() => setAdvice(null)}>Discard</button>
                    </div>
                  </div>
                )}
              </div>
              <div className="sec-pick">
                {SELECTABLE.map((b) => {
                  const on = sections.includes(b.type);
                  return (
                    <div key={b.type} className={'sp' + (on ? ' on' : '')}>
                      <label>
                        <input type="checkbox" checked={on} onChange={() => toggleSection(b.type)} />
                        <span className="sp-i">{b.icon}</span>
                        <span><b>{b.label}</b><small>{b.desc}</small></span>
                      </label>
                      {on && (
                        <span className="sp-a">
                          <button onClick={() => move(b.type, -1)} aria-label="Move up">↑</button>
                          <button onClick={() => move(b.type, 1)} aria-label="Move down">↓</button>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              <h3 className="mt">Extra pages (optional)</h3>
              <div className="chips">
                {(['about', 'services', 'contact'] as ExtraPage[]).map((p) => (
                  <button key={p} className={'chip' + (extra.includes(p) ? ' on' : '')} onClick={() => setExtra(extra.includes(p) ? extra.filter((x) => x !== p) : [...extra, p])}>
                    {extra.includes(p) ? '✓ ' : '＋ '}{p[0].toUpperCase() + p.slice(1)} page
                  </button>
                ))}
              </div>
              <p className="muted small">With extra pages, the menu links between pages. You can add more later.</p>
              <h3 className="mt">Your site map</h3>
              <SiteMap site={previewSite} />
            </>
          )}

          {step === 4 && (
            <>
              <h1>Write the content</h1>
              <p className="muted">Start with smart ready-made text, or let AI write copy for your business.</p>
              <div className="seg">
                <button className={!useAi ? 'on' : ''} onClick={() => setUseAi(false)}>Smart template text</button>
                <button className={useAi ? 'on' : ''} onClick={() => setUseAi(true)}>✨ AI-written copy</button>
              </div>
              {useAi && (
                <div className="aibox">
                  {!aiOk && <p className="warnbox">Add your {settings.aiProvider === 'openrouter' ? 'OpenRouter' : 'Claude'} API key in Settings (top of the dashboard) to use AI. Without it, template text will be used.</p>}
                  <Field label="Tell the AI about the business"><textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What do you sell or offer? Who are your customers? What makes you different?" /></Field>
                  <Field label="Tone of voice"><select value={tone} onChange={(e) => setTone(e.target.value)}>
                    {['friendly and professional', 'warm and caring', 'bold and confident', 'luxury and refined', 'playful and fun', 'simple and direct'].map((t) => <option key={t}>{t}</option>)}
                  </select></Field>
                  <p className="muted small">Provider: <b>{settings.aiProvider === 'openrouter' ? 'OpenRouter' : 'Claude'}</b> (change in Settings).</p>
                </div>
              )}
              {!useAi && <p className="muted">You can rewrite any section with AI later using the ✨ button in the editor.</p>}
            </>
          )}

          {step === 5 && (
            <>
              <h1>Ready to build</h1>
              <div className="review">
                <div><small>Business</small><b>{brand.name || '—'}</b><span>{biz.name}</span></div>
                <div><small>Look</small><b>{STYLE_PRESETS.find((p) => p.id === styleId)?.name}</b><span>{tokens.headingFont} + {tokens.bodyFont}</span></div>
                <div><small>Home page</small><b>{sections.length} sections</b><span>{extra.length ? `+ ${extra.length} extra page(s)` : 'single page'}</span></div>
                <div><small>Content</small><b>{useAi && aiOk ? 'AI-written' : 'Template text'}</b><span>{useAi && aiOk ? settings.aiProvider : 'editable anytime'}</span></div>
              </div>
              <h3 className="mt">Site map</h3>
              <SiteMap site={previewSite} />
              {err && <p className="warnbox">{err}</p>}
              <button className="btn primary big" onClick={finish} disabled={busy}>{busy ? '✨ Building your site…' : '🚀 Create my website'}</button>
            </>
          )}

          <div className="wz-nav">
            <button className="btn ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>← Back</button>
            {step < STEPS.length - 1 && <button className="btn primary" onClick={() => setStep(step + 1)} disabled={!canNext}>Next →</button>}
          </div>
        </div>

        <aside className="wz-side" aria-label="Live preview">
          <div className="mini-label">Live preview</div>
          <MiniPreview site={previewSite} />
        </aside>
      </div>
    </div>
  );
}

import { renderDocument } from '../lib/render';
import type { Site } from '../types';

function MiniPreview({ site }: { site: Site }) {
  const html = useMemo(() => renderDocument({ ...site, tokens: { ...site.tokens, motion: false } }, site.pages[0], () => '#').replace('<html ', '<html data-mini="1" '), [site]);
  return (
    <div className="mini-frame">
      <iframe title="Preview" srcDoc={html} sandbox="allow-scripts" style={{ width: 1100, height: 1500, transform: 'scale(.3)', transformOrigin: '0 0' }} />
    </div>
  );
}

function SiteMap({ site }: { site: Site }) {
  return (
    <ul className="sitemap" aria-label="Site map">
      {site.pages.map((pg, i) => (
        <li key={pg.id}>
          <b>{i === 0 ? '🏠 ' : '📄 '}{pg.name}</b>
          <ol>
            {pg.sections.filter((x) => x.type !== 'nav' && x.type !== 'footer').map((x) => (
              <li key={x.id}>{BLOCKS.find((b) => b.type === x.type)?.icon} {BLOCKS.find((b) => b.type === x.type)?.label || x.type}</li>
            ))}
          </ol>
        </li>
      ))}
    </ul>
  );
}
