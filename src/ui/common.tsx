import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { dataBytes } from '../lib/images';
import { fitImage, fmtMb, getCap, mbBytes, roomError } from '../lib/limits';
import { askConfirm } from './confirm';

export function Modal({ title, onClose, children, wide, footer }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; footer?: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return createPortal(
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-h">
          <h2>{title}</h2>
          <button className="x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>,
    document.body,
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

export function ImagePicker({ value, onChange, hero }: { value: string; onChange: (v: string) => void; hero?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [url, setUrl] = useState('');
  const [dz, setDz] = useState(false);
  const pick = async (f?: File) => {
    if (!f) return;
    setBusy(true); setErr('');
    try {
      const o = await fitImage(f, value.startsWith('data:') ? dataBytes(value) : 0, !!hero);
      onChange(o.dataUrl);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={'imgpick' + (dz ? ' dz' : '')}
      onDragOver={(e) => { if (Array.from(e.dataTransfer.types).includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setDz(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDz(false); }}
      onDrop={(e) => { setDz(false); const f = e.dataTransfer.files?.[0]; if (!f) return; e.preventDefault(); if (!f.type.startsWith('image/')) { setErr('That file is not a picture. Use JPG, PNG, WebP or SVG.'); return; } pick(f); }}>
      <div className="thumb" style={value ? { backgroundImage: `url("${value}")` } : undefined}>{!value && <span>No image · drop a picture here</span>}</div>
      <div className="imgbtns">
        <button className="btn sm" onClick={() => ref.current?.click()} disabled={busy}>{busy ? 'Optimising…' : value ? 'Replace' : 'Upload'}</button>
        {value && <button className="btn sm ghost" onClick={async () => { if (await askConfirm({ title: 'Remove this image?', body: 'The image is removed from this block. You can undo this straight away with Ctrl+Z.', confirmLabel: 'Remove image', danger: true })) onChange(''); }}>Remove</button>}
        <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      <div className="urlrow">
        <input placeholder="…or paste image URL" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="btn sm ghost" disabled={!/^https?:\/\//.test(url)} onClick={() => { onChange(url); setUrl(''); }}>Use</button>
      </div>
      {err && <small className="err">{err}</small>}
      <small>Pictures are resized and made light (WebP) automatically. Nothing to set.</small>
    </div>
  );
}

const readB64 = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error('Could not read that file')); r.readAsDataURL(f); });

/** Upload a document (stored inside the project as a data URL with its name) or paste a link. */
export function FilePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [url, setUrl] = useState('');
  const [dz, setDz] = useState(false);
  const m = /^data:[^;,]+(?:;name=([^;,]*))?;base64,/.exec(value);
  const isData = !!m;
  const name = m ? decodeURIComponent(m[1] || 'file') : '';
  const pick = async (f?: File) => {
    if (!f) return;
    setErr('');
    if (f.size > mbBytes(getCap('maxFileMb'))) { setErr(`That file is ${fmtMb(f.size)}. The limit is ${getCap('maxFileMb')} MB. Upload it to Google Drive or Dropbox and paste the link instead, or raise the limit in Settings.`); return; }
    { const room = roomError(Math.round(f.size * 1.34), isData ? Math.round((value.length * 3) / 4) : 0); if (room) { setErr(room); return; } }
    if (/\.(html?|svg|xml|js|exe|bat|sh)$/i.test(f.name) || /html|svg|xml|javascript/.test(f.type)) { setErr('This file type is not allowed. Use PDF, Office files, ZIP, CSV, TXT or images.'); return; }
    setBusy(true);
    try {
      const d = await readB64(f);
      const mime = f.type || 'application/octet-stream';
      const b64 = d.slice(d.indexOf(',') + 1);
      onChange(`data:${mime};name=${encodeURIComponent(f.name.replace(/[;,]/g, '_'))};base64,${b64}`);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <div className={'imgpick filepick' + (dz ? ' dz' : '')}
      onDragOver={(e) => { if (Array.from(e.dataTransfer.types).includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setDz(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDz(false); }}
      onDrop={(e) => { setDz(false); const f = e.dataTransfer.files?.[0]; if (!f) return; e.preventDefault(); pick(f); }}>
      <div className="filebox">{isData ? <><b>📄 {name}</b><small>{Math.round((value.length * 3) / 4 / 1024)} KB · saved inside your project</small></> : value ? <><b>🔗 Link</b><small>{value.slice(0, 60)}</small></> : <span>No file · drop one here</span>}</div>
      <div className="imgbtns">
        <button className="btn sm" onClick={() => ref.current?.click()} disabled={busy}>{busy ? 'Reading…' : value ? 'Replace' : 'Upload file'}</button>
        {value && <button className="btn sm ghost" onClick={async () => { if (await askConfirm({ title: 'Remove this file?', body: 'The file is removed from this download. You can undo this straight away with Ctrl+Z.', confirmLabel: 'Remove file', danger: true })) onChange(''); }}>Remove</button>}
        <input ref={ref} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.csv,.txt,.rtf,image/png,image/jpeg,image/webp" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      <div className="urlrow">
        <input placeholder="…or paste a link to the file" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="btn sm ghost" disabled={!/^https?:\/\//.test(url)} onClick={() => { onChange(url); setUrl(''); }}>Use</button>
      </div>
      {err && <small className="err">{err}</small>}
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
