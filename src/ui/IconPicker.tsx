import { useMemo, useRef, useState } from 'react';
import { ICON_PATHS } from '../lib/blocks';
import { ICON_GROUPS } from '../lib/iconset';
import { dataBytes } from '../lib/images';
import { fitIcon } from '../lib/limits';
import { Modal } from './common';

const CUSTOM = (v: string) => /^data:image\//.test(v);
const LABELS: Record<string, string> = Object.fromEntries(ICON_GROUPS.flatMap((g) => g.icons.map((i) => [i.id, `${i.label} (${g.label})`])));

export function IconGlyph({ name, size = 22 }: { name: string; size?: number }) {
  if (CUSTOM(name)) return <img src={name} alt="" width={size} height={size} style={{ objectFit: 'contain' }} />;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] || ICON_PATHS.star }} />
  );
}

/** Pick a tile/card icon from groups by business, search by name, or upload your own small image. */
export function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('all');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const custom = CUSTOM(value);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const out: { id: string; label: string; group: string }[] = [];
    for (const g of ICON_GROUPS) {
      if (!t && group !== 'all' && g.id !== group) continue;
      for (const i of g.icons) {
        if (t && !(i.label.toLowerCase().includes(t) || g.label.toLowerCase().includes(t) || i.id.toLowerCase().includes(t))) continue;
        out.push({ id: i.id, label: i.label, group: g.label });
        if (out.length >= 160) return out;
      }
    }
    return out;
  }, [q, group]);

  const pick = (id: string) => { onChange(id); setOpen(false); setQ(''); };
  const upload = async (f: File | undefined) => {
    if (!f) return;
    setErr(''); setBusy(true);
    try { onChange(await fitIcon(f, custom ? dataBytes(value) : 0)); setOpen(false); }
    catch (e: any) { setErr(e?.message || 'Could not use that image.'); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  return (
    <>
      <button type="button" className="iconbtn" onClick={() => { setOpen(true); setErr(''); }} aria-haspopup="dialog">
        <span className="iconbtn-g"><IconGlyph name={value} size={24} /></span>
        <span className="iconbtn-t">{custom ? 'Your own icon' : (LABELS[value]?.split(' (')[0] || value || 'Choose an icon')}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <Modal title="Choose an icon" onClose={() => setOpen(false)} wide
          footer={(
            <div className="iconpick-up">
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(e) => upload(e.target.files?.[0])} aria-label="Upload your own icon" />
              <button className="btn sm" onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? 'Working…' : '⬆ Upload your own icon'}</button>
              <small>PNG, JPG, WebP or SVG. Shrunk to a small size so your site stays fast.</small>
              {err && <small className="err" role="alert">{err}</small>}
            </div>
          )}>
          <input type="search" className="iconpick-q" placeholder="Search: cinnamon, bed, car, coffee…" aria-label="Search icons" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <div className="iconpick-groups" role="group" aria-label="Icon groups">
            <button className={'chip' + (group === 'all' && !q ? ' on' : '')} aria-pressed={group === 'all' && !q} onClick={() => { setGroup('all'); setQ(''); }}>All</button>
            {ICON_GROUPS.map((g) => (
              <button key={g.id} className={'chip' + (group === g.id && !q ? ' on' : '')} aria-pressed={group === g.id && !q} onClick={() => { setGroup(g.id); setQ(''); }}>{g.label}</button>
            ))}
          </div>
          {custom && <p className="iconpick-cur"><IconGlyph name={value} size={28} /> <span>Using your own icon.</span> <button className="btn sm" onClick={() => pick('star')}>Remove</button></p>}
          <div className="iconpick-grid" role="group" aria-label="Icons">
            {shown.map((i) => (
              <button key={i.id} type="button" className={'iconpick-i' + (value === i.id ? ' on' : '')} aria-pressed={value === i.id} aria-label={`${i.label}, ${i.group}`} title={`${i.label} · ${i.group}`} onClick={() => pick(i.id)}>
                <IconGlyph name={i.id} size={26} />
                <span>{i.label}</span>
              </button>
            ))}
            {!shown.length && <p className="muted">No icons match “{q}”. Try another word, or upload your own.</p>}
          </div>
        </Modal>
      )}
    </>
  );
}
