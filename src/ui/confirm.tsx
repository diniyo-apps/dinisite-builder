import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { getBlock } from '../lib/blocks';
import { useSync } from '../lib/sync';

export interface ConfirmOpts { title: string; body?: string; confirmLabel?: string; danger?: boolean }
type Pending = ConfirmOpts & { resolve: (ok: boolean) => void };

let show: ((p: Pending) => void) | null = null;
let isOpen = false;

/** Ask the person to confirm. Resolves true only when they press the confirm button. */
export function askConfirm(o: ConfirmOpts): Promise<boolean> {
  return new Promise((resolve) => {
    if (!show || isOpen) return resolve(false); // never act without a visible question
    isOpen = true;
    show({ ...o, resolve: (ok) => { isOpen = false; resolve(ok); } });
  });
}

const UNDO_NOTE = 'You can undo this straight away with Ctrl+Z, or the ↶ button at the top.';

export async function confirmRemoveSection(id: string) {
  const st = useStore.getState();
  const sec = st.curPage()?.sections.find((s) => s.id === id);
  if (!sec) return;
  const label = getBlock(sec.type).label;
  const hint = String(sec.props.title || sec.props.brand || '').slice(0, 40);
  if (await askConfirm({ title: `Delete this ${label.toLowerCase()} section?`, body: `${hint ? `"${hint}" will be removed from the page. ` : ''}${UNDO_NOTE}`, confirmLabel: 'Delete section', danger: true })) st.removeSection(id);
}

export async function confirmRemovePage(id: string) {
  const st = useStore.getState();
  const pg = st.site?.pages.find((p) => p.id === id);
  if (!pg) return;
  const n = pg.sections.length;
  if (await askConfirm({ title: `Delete the page "${pg.name}"?`, body: `The page and its ${n} section${n === 1 ? '' : 's'} will be removed, along with links to it in menus that list pages. ${UNDO_NOTE}`, confirmLabel: 'Delete page', danger: true })) st.removePage(id);
}

export async function confirmDeleteSite(id: string, name: string) {
  const sy = useSync.getState();
  const synced = sy.available && sy.enabled;
  const body = synced
    ? 'The whole website and all its pages will be removed from this device AND from your other devices that sync with your server. Tip: use ⇩ to save a backup file first.'
    : 'The whole website and all its pages will be removed from this browser. This cannot be undone. Tip: use ⇩ to save a backup file first.';
  if (await askConfirm({ title: `Delete the project "${name}"?`, body, confirmLabel: 'Delete project', danger: true })) useStore.getState().deleteSite(id);
}

export function ConfirmHost() {
  const [p, setP] = useState<Pending | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => { show = setP; return () => { show = null; }; }, []);
  useEffect(() => {
    if (!p) return;
    const prev = document.activeElement as HTMLElement | null;
    cancel.current?.focus(); // safest default: Enter on the dialog cancels
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); done(false); }
      if (e.key === 'Tab') { // keep focus inside the dialog
        const els = Array.from(document.querySelectorAll<HTMLElement>('.confirm button'));
        const i = els.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        els[(i + (e.shiftKey ? els.length - 1 : 1)) % els.length]?.focus();
      }
    };
    window.addEventListener('keydown', k, true);
    return () => { window.removeEventListener('keydown', k, true); prev?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p]);
  const done = (ok: boolean) => { const cur = p; setP(null); cur?.resolve(ok); };
  if (!p) return null;
  return (
    <div className="confirm-bg" onMouseDown={(e) => e.target === e.currentTarget && done(false)}>
      <div className="confirm" role="alertdialog" aria-modal="true" aria-labelledby="cf-t" aria-describedby="cf-b">
        <div className={'cf-ico' + (p.danger ? ' danger' : '')} aria-hidden="true">{p.danger ? '🗑' : '?'}</div>
        <h2 id="cf-t">{p.title}</h2>
        {p.body && <p id="cf-b">{p.body}</p>}
        <div className="cf-btns">
          <button ref={cancel} className="btn" onClick={() => done(false)}>Cancel</button>
          <button className={'btn ' + (p.danger ? 'danger-solid' : 'primary')} onClick={() => done(true)}>{p.confirmLabel || 'Confirm'}</button>
        </div>
      </div>
    </div>
  );
}
