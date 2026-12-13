import { useEffect, useRef, useState, type ReactNode } from 'react';
import { optimizeFile } from '../lib/images';

export function Modal({ title, onClose, children, wide, footer }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; footer?: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-h">
          <h2>{title}</h2>
          <button className="x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="fld">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="colorin">
      <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value)} aria-label={label} />
      <div>
        <b>{label}</b>
        <input className="hex" value={value} onChange={(e) => /^#[0-9a-f]{0,6}$/i.test(e.target.value) && onChange(e.target.value)} spellCheck={false} />
      </div>
    </div>
  );
}

export function ImagePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [url, setUrl] = useState('');
  const pick = async (f?: File) => {
    if (!f) return;
    setBusy(true); setErr('');
    try {
      const o = await optimizeFile(f);
      onChange(o.dataUrl);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="imgpick">
      <div className="thumb" style={value ? { backgroundImage: `url("${value}")` } : undefined}>{!value && <span>No image</span>}</div>
      <div className="imgbtns">
        <button className="btn sm" onClick={() => ref.current?.click()} disabled={busy}>{busy ? 'Optimising…' : value ? 'Replace' : 'Upload'}</button>
        {value && <button className="btn sm ghost" onClick={() => onChange('')}>Remove</button>}
        <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      <div className="urlrow">
        <input placeholder="…or paste image URL" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="btn sm ghost" disabled={!/^https?:\/\//.test(url)} onClick={() => { onChange(url); setUrl(''); }}>Use</button>
      </div>
      {err && <small className="err">{err}</small>}
      <small>Uploads are resized and converted to WebP automatically.</small>
    </div>
  );
}

export function CopyBtn({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button className="btn sm ghost" onClick={() => { navigator.clipboard?.writeText(text); setOk(true); setTimeout(() => setOk(false), 1400); }}>
      {ok ? 'Copied ✓' : label}
    </button>
  );
}

export function Toast({ msg }: { msg: string }) {
  if (!msg) return null;
  return <div className="toast" role="status">{msg}</div>;
}
