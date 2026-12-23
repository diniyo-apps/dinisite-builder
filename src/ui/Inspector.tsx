import { useState } from 'react';
import { aiConfigured, aiRewriteSection } from '../lib/ai';
import { activeLang } from '../lib/i18n';
import { SectionTranslate } from './Languages';
import { CARD_TYPES, COMMON_FIELDS, LOOK_LITE_ITEMS, LOOK_MAX_BLUR, LOOK_MAX_CLEAR, LOOK_OPTIONS, getBlock } from '../lib/blocks';
import { useStore } from '../lib/store';
import type { FieldDef, Section } from '../types';
import { pageFile } from '../lib/render';
import { askConfirm, confirmRemoveSection } from './confirm';
import { Field, FilePicker, ImagePicker, Modal } from './common';
import { IconPicker } from './IconPicker';

function FieldInput({ f, value, onChange }: { f: FieldDef; value: any; onChange: (v: any) => void }) {
  switch (f.type) {
    case 'textarea':
      return <textarea rows={3} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'select':
      return (
        <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          {f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    case 'toggle':
      return (
        <label className="switch">
          <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          <i /> <span>{value ? 'On' : 'Off'}</span>
        </label>
      );
    case 'icon':
      return <IconPicker value={value || ''} onChange={onChange} />;
    case 'image':
      return <ImagePicker value={value || ''} onChange={onChange} hero={!!f.big} />;
    case 'file':
      return <FilePicker value={value || ''} onChange={onChange} />;
    case 'link':
      return <LinkPicker value={value || ''} onChange={onChange} />;
    case 'list':
      return <ListEditor f={f} value={value || []} onChange={onChange} />;
    default:
      return <input type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
  }
}

function LinkPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const pages = useStore((s) => s.site?.pages) || [];
  const files = pages.map((p) => pageFile(p));
  const isPage = files.includes(value);
  const [custom, setCustom] = useState(!!value && !isPage);
  const sel = custom ? '__custom' : isPage ? value : '';
  return (
    <>
      <select value={sel} onChange={(e) => {
        const v = e.target.value;
        if (v === '__custom') { setCustom(true); if (isPage) onChange(''); }
        else { setCustom(false); onChange(v); }
      }}>
        <option value="">No link</option>
        {pages.map((p) => <option key={p.id} value={pageFile(p)}>Page: {p.name}</option>)}
        <option value="__custom">Other link…</option>
      </select>
      {custom && <input type="text" style={{ marginTop: '.4rem' }} placeholder="https://… or #section" value={value} onChange={(e) => onChange(e.target.value)} />}
    </>
  );
}

function ListEditor({ f, value, onChange }: { f: FieldDef; value: any[]; onChange: (v: any[]) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const move = (i: number, d: number) => {
    const n = [...value];
    const j = i + d;
    if (j < 0 || j >= n.length) return;
    [n[i], n[j]] = [n[j], n[i]];
    onChange(n);
    setOpen(j);
  };
  return (
    <div className="list">
      {value.map((it, i) => (
        <div key={i} className={'li' + (open === i ? ' open' : '')}>
          <div className="li-h" onClick={() => setOpen(open === i ? null : i)}>
            <span className="li-t">{String(it[f.itemLabel || 'title'] || it.text || `Item ${i + 1}`).slice(0, 36)}</span>
            <span className="li-a" onClick={(e) => e.stopPropagation()}>
              <button title="Up" onClick={() => move(i, -1)}>↑</button>
              <button title="Down" onClick={() => move(i, 1)}>↓</button>
              <button title="Delete" onClick={async () => { const nm = String(it[f.itemLabel || 'title'] || it.text || it.q || `item ${i + 1}`).slice(0, 40); if (await askConfirm({ title: `Delete "${nm}"?`, body: 'It will be removed from this list. You can undo this straight away with Ctrl+Z.', confirmLabel: 'Delete', danger: true })) { onChange(value.filter((_, k) => k !== i)); setOpen(null); } }}>✕</button>
            </span>
          </div>
          {open === i && (
            <div className="li-b">
              {f.itemFields!.map((sf) => (
                <Field key={sf.key} label={sf.label}>
                  <FieldInput f={sf} value={it[sf.key]} onChange={(v) => onChange(value.map((x, k) => (k === i ? { ...x, [sf.key]: v } : x)))} />
                </Field>
              ))}
            </div>
          )}
        </div>
      ))}
      <button className="btn sm ghost full" onClick={() => { onChange([...value, { ...f.newItem }]); setOpen(value.length); }}>＋ Add {f.label.toLowerCase().replace(/s$/, '')}</button>
    </div>
  );
}

export function Inspector({ section }: { section: Section }) {
  const setProp = useStore((s) => s.setProp);
  const move = useStore((s) => s.moveSection);
  const dup = useStore((s) => s.duplicateSection);
  const settings = useStore((s) => s.settings);
  const site = useStore((s) => s.site)!;
  const [showAi, setShowAi] = useState(false);
  const def = getBlock(section.type);
  const [adv, setAdv] = useState(false);
  const editLang = useStore((s) => s.editLang);

  if (activeLang(site, editLang)) {
    return (
      <div className="insp">
        <div className="insp-h"><div><b>{def.icon} {def.label}</b><small>Translation</small></div></div>
        <SectionTranslate sid={section.id} />
      </div>
    );
  }

  return (
    <div className="insp">
      <div className="insp-h">
        <div>
          <b>{def.icon} {def.label}</b>
          <small>{def.desc}</small>
        </div>
        <div className="row-btns">
          <button title="Move up" onClick={() => move(section.id, -1)}>↑</button>
          <button title="Move down" onClick={() => move(section.id, 1)}>↓</button>
          <button title="Duplicate" onClick={() => dup(section.id)}>⧉</button>
          <button title="Delete" className="danger" onClick={() => confirmRemoveSection(section.id)}>🗑</button>
        </div>
      </div>
      <div className="insp-actions">
        <button className="btn sm" onClick={() => setShowAi(true)}>✨ Rewrite with AI</button>
        <label className="switch small">
          <input type="checkbox" checked={!section.props.hidden} onChange={(e) => setProp(section.id, 'hidden', !e.target.checked)} />
          <i /> <span>Visible</span>
        </label>
      </div>
      <p className="tip">Tip: click any text in the preview to edit it directly.</p>
      {def.fields.map((f) => (
        <Field key={f.key} label={f.label} hint={f.hint}>
          <FieldInput f={f} value={section.props[f.key]} onChange={(v) => setProp(section.id, f.key, v)} />
        </Field>
      ))}
      {section.type === 'products' && section.props.enquiry && !site.brand.whatsapp.replace(/\D/g, '') && <p className="tip warn">Add your WhatsApp number in the Site panel, or visitors cannot send their list.</p>}
      {CARD_TYPES.includes(section.type) && <CardLook section={section} />}
      <button className="adv" onClick={() => setAdv(!adv)}>{adv ? '▾' : '▸'} Advanced</button>
      {adv && COMMON_FIELDS.map((f) => (
        <Field key={f.key} label={f.label}>
          <FieldInput f={f} value={section.props[f.key]} onChange={(v) => setProp(section.id, f.key, v)} />
        </Field>
      ))}
      {showAi && <AiRewrite section={section} onClose={() => setShowAi(false)} configured={aiConfigured(settings)} />}
    </div>
  );
}

const PRESETS = ['Make it shorter and punchier', 'Make it friendlier and warmer', 'Make it more professional', 'Fix grammar and improve clarity', 'Translate to Sinhala', 'Translate to Tamil'];

export function AiRewrite({ section, onClose, configured }: { section: Section; onClose: () => void; configured: boolean }) {
  const settings = useStore((s) => s.settings);
  const site = useStore((s) => s.site)!;
  const replace = useStore((s) => s.replaceProps);
  const notify = useStore((s) => s.notify);
  const [inst, setInst] = useState(PRESETS[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    setBusy(true); setErr('');
    try {
      const next = await aiRewriteSection(settings, section, inst, site.name);
      replace(section.id, next);
      notify('Section rewritten. Undo with Ctrl+Z if you do not like it.');
      onClose();
    } catch (e: any) {
      setErr(e.message || String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="✨ Rewrite with AI" onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" onClick={go} disabled={busy || !configured}>{busy ? 'Writing…' : 'Rewrite'}</button></>}>
      {!configured && <p className="warnbox">Add your OpenRouter or Claude API key in <b>Settings</b> first.</p>}
      <p className="muted">Using <b>{settings.aiProvider === 'openrouter' ? 'OpenRouter' : 'Claude'}</b>. All text in this section will be rewritten.</p>
      <div className="chips">{PRESETS.map((p) => <button key={p} className={'chip' + (inst === p ? ' on' : '')} onClick={() => setInst(p)}>{p}</button>)}</div>
      <Field label="Or tell the AI what you want"><textarea rows={3} value={inst} onChange={(e) => setInst(e.target.value)} /></Field>
      {err && <p className="errbox">{err}</p>}
    </Modal>
  );
}

function CardLook({ section }: { section: Section }) {
  const setProp = useStore((s) => s.setProp);
  const p = section.props;
  const look: string = p.look || '';
  const fx = look === 'glass' || look === 'frosted';
  const clear = Number.isFinite(Number(p.clear)) && p.clear !== undefined && p.clear !== '' ? Number(p.clear) : look === 'glass' ? 50 : 20;
  const blur = Number.isFinite(Number(p.blur)) && p.blur !== undefined && p.blur !== '' ? Number(p.blur) : 12;
  const count = (Array.isArray(p.items) ? p.items.length : 0) + (Array.isArray(p.plans) ? p.plans.length : 0);
  return (
    <div className="cardlook">
      <Field label="Card look" hint="Glass and Frosted need something behind the cards, so a soft colour glow is added automatically.">
        <select value={look} onChange={(e) => setProp(section.id, 'look', e.target.value)} aria-label="Card look">
          {LOOK_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </Field>
      {fx && (
        <>
          <label className="rng">
            <span>See-through <b>{clear}%</b></span>
            <input type="range" min={0} max={LOOK_MAX_CLEAR} step={5} value={clear} aria-label="See-through amount" onChange={(e) => setProp(section.id, 'clear', Number(e.target.value))} />
          </label>
          <label className="rng">
            <span>Blur <b>{blur}px</b></span>
            <input type="range" min={0} max={LOOK_MAX_BLUR} step={1} value={blur} aria-label="Blur amount" onChange={(e) => setProp(section.id, 'blur', Number(e.target.value))} />
          </label>
          {count > LOOK_LITE_ITEMS && <p className="tip">This section has many cards, so blur is switched off to keep the page fast. See-through still works.</p>}
          <p className="tip">Tip: on phones, blur is limited to 8px to keep scrolling smooth.</p>
        </>
      )}
    </div>
  );
}
