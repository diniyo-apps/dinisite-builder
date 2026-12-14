import { useEffect, useMemo, useRef, useState } from 'react';
import { renderDocument } from '../lib/render';
import { useStore } from '../lib/store';
import { TEMPLATES, siteFromTemplate, type TemplateDef, type TemplateMode } from '../lib/templates';
import { Field, Modal } from './common';

function Thumb({ t }: { t: TemplateDef }) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.2);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setK(el.clientWidth / 1280));
    ro.observe(el);
    setK(el.clientWidth / 1280);
    return () => ro.disconnect();
  }, []);
  const doc = useMemo(() => {
    if (t.blank) return '';
    const s = siteFromTemplate(t);
    return renderDocument(s, s.pages[0]).replace(/<script[\s\S]*?<\/script>/g, '');
  }, [t]);
  return (
    <div className="tpl-thumb" ref={box} style={t.blank ? { background: t.tokens.bg, color: t.tokens.text } : undefined}>
      <span className="tpl-mode">{t.mode === 'light' ? '☀ Light' : '🌙 Dark'}</span>
      {t.blank ? (
        <div className="tpl-blank"><i /><i /><i /><i /></div>
      ) : (
        <iframe title={t.name + ' preview'} srcDoc={doc} sandbox="" loading="lazy" tabIndex={-1} style={{ transform: `scale(${k})` }} />
      )}
    </div>
  );
}

export function TemplatesModal({ onClose }: { onClose: () => void }) {
  const addSite = useStore((s) => s.addSite);
  const [mode, setMode] = useState<'all' | TemplateMode>('all');
  const [picked, setPicked] = useState<TemplateDef | null>(null);
  const [f, setF] = useState({ name: '', tagline: '', email: '' });
  const list = TEMPLATES.filter((t) => mode === 'all' || t.mode === mode);

  const create = () => {
    if (!picked) return;
    addSite(siteFromTemplate(picked, f));
    onClose();
  };

  if (picked) {
    return (
      <Modal title={`${picked.name} · your details`} onClose={onClose} wide>
        <div className="tpl-form">
          <p className="muted">{picked.blurb} You can change everything later.</p>
          <Field label="Website name"><input value={f.name} placeholder={picked.defaults.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
          {!picked.blank && <Field label="One-line tagline (optional)"><input value={f.tagline} placeholder={picked.defaults.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} /></Field>}
          <Field label="Contact email (optional)"><input type="email" value={f.email} placeholder="you@example.com" onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <div style={{ display: 'flex', gap: '.5rem' }}>
            <button className="btn ghost" onClick={() => setPicked(null)}>← Back</button>
            <button className="btn primary" onClick={create}>Create website</button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Start from a template" onClose={onClose} wide>
      <div className="tpl-filters">
        <div className="seg sm" role="group" aria-label="Mode">
          {([['all', 'All'], ['light', '☀ Light'], ['dark', '🌙 Dark']] as const).map(([k, l]) => (
            <button key={k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{l}</button>
          ))}
        </div>
        <small className="muted">Every template works in both modes: visitors can switch with the moon button.</small>
      </div>
      <div className="tpl-grid">
        {list.map((t) => (
          <button key={t.id} className="tpl" onClick={() => setPicked(t)} aria-label={`Use ${t.name}`}>
            <Thumb t={t} />
            <div className="tpl-b">
              <b>{t.name}</b>
              <small>{t.kind}</small>
              <small>{t.blurb}</small>
              <span className="sw">{t.swatch.map((c) => <i key={c} style={{ background: c }} />)}</span>
            </div>
          </button>
        ))}
      </div>
    </Modal>
  );
}
