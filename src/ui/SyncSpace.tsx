import { useCallback, useEffect, useState } from 'react';
import { fmtMb } from '../lib/limits';
import { serverClean, serverConfig, serverStats, type ServerLimits, type ServerStats } from '../lib/sync';
import { useStore } from '../lib/store';
import { askConfirm } from './confirm';

const gb = (b: number | null) => (b == null ? 'unknown' : b >= 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : (b / 1048576).toFixed(0) + ' MB');
const LABEL: Record<keyof ServerLimits, string> = { maxMb: 'Biggest project (MB)', maxTotalMb: 'All projects together (MB)', keepHistory: 'Older copies kept per project', minFreeMb: 'Always keep this much disk free (MB)' };

/** Shows how much space sync uses on the server, lets you free it, and (optionally) change the server limits. */
export function SyncSpace() {
  const notify = useStore((s) => s.notify);
  const [st, setSt] = useState<ServerStats | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [lim, setLim] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    try { const s = await serverStats(); setSt(s); setErr(''); setLim(Object.fromEntries(Object.entries(s.limits).map(([k, v]) => [k, String(v)]))); } catch (e: any) { setErr(e?.message === 'network' ? 'Cannot reach the server.' : 'Could not read server space.'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const clean = async () => {
    if (!(await askConfirm({ title: 'Free up server space?', body: 'This deletes the older copies of your projects on the server and projects you removed more than 7 days ago. Your current projects are not touched, on the server or on your devices.', confirmLabel: 'Free up space', danger: true }))) return;
    setBusy(true);
    try { const r = await serverClean(); notify(r.freed ? `Freed ${fmtMb(r.freed)} on the server` : 'Nothing to free. The server is already tidy'); await load(); } catch { notify('Could not clean the server. Try again'); } finally { setBusy(false); }
  };
  const save = async () => {
    setBusy(true);
    try {
      const body: Partial<ServerLimits> = {};
      for (const k of Object.keys(LABEL) as (keyof ServerLimits)[]) { const v = Number(lim[k]); if (Number.isFinite(v) && lim[k] !== '') body[k] = v; }
      await serverConfig(body); notify('Server limits saved'); await load();
    } catch { notify('Could not save the server limits'); } finally { setBusy(false); }
  };

  if (err && !st) return <small>{err}</small>;
  if (!st) return <small>Checking server space…</small>;
  const used = st.projectBytes + st.historyBytes;
  const top = st.projects.slice(0, 5);
  return (
    <div className="syncspace">
      <small>
        Server space: projects {fmtMb(st.projectBytes)}, older copies {fmtMb(st.historyBytes)}. Disk free: {gb(st.free)}.
        {used > st.limits.maxTotalMb * 1048576 * 0.8 && ' Almost at the server limit.'}
      </small>
      {top.length > 0 && (
        <ul className="sizes" aria-label="Biggest projects on the server">
          {top.map((p) => <li key={p.id}><span>{p.name}</span><b>{fmtMb(p.size)}</b></li>)}
        </ul>
      )}
      <button className="btn sm" onClick={clean} disabled={busy}>{busy ? 'Working…' : 'Free up server space'}</button>
      <details>
        <summary>Server limits (optional)</summary>
        <small>These are safe defaults for a small server. Only change them if you know your free space.</small>
        {(Object.keys(LABEL) as (keyof ServerLimits)[]).map((k) => (
          <label key={k} className="numrow"><span>{LABEL[k]}</span>
            <input type="number" inputMode="numeric" min={st.bounds[k][0]} max={st.bounds[k][1]} value={lim[k] ?? ''} onChange={(e) => setLim({ ...lim, [k]: e.target.value })} />
          </label>
        ))}
        <button className="btn sm" onClick={save} disabled={busy}>Save server limits</button>
      </details>
    </div>
  );
}
