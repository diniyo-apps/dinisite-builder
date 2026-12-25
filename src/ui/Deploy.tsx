import { useEffect, useRef, useState } from 'react';
import { buildZip } from '../lib/exporter';
import { bigImages, DeployErr, deployInfo, deployJob, deployRollback, deployUpload, validDomain, type DeployInfo, type DeployJob, type Health } from '../lib/deploy';
import { useStore } from '../lib/store';
import { bytes } from '../lib/util';
import { askConfirm } from './confirm';
import { CopyBtn } from './common';

const NEW = '__new';
const key = (id: string) => 'dinisite-deploy-' + id;
const mark = { ok: '✓', warn: '!', block: '✕' } as const;

function HealthCard({ h }: { h: Health }) {
  const head = h.level === 'ok' ? '✅ The VM is healthy' : h.level === 'warn' ? '⚠️ The VM is OK, but be careful' : '⛔ Not now: this could slow your sites down';
  return (
    <div className={'dep-health ' + (h.level === 'ok' ? 'okbox' : h.level === 'warn' ? 'warnbox' : 'errbox')} role="status">
      <b>{head}</b>
      <ul className="dep-checks">
        {h.checks.map((c) => <li key={c.id} className={'lv-' + c.level}><span aria-hidden="true">{mark[c.level]}</span> {c.label}: <b>{c.value}</b></li>)}
      </ul>
      {h.advice.length > 0 && <ul className="dep-advice">{h.advice.map((a, i) => <li key={i}>{a}</li>)}</ul>}
    </div>
  );
}

export function DeployPanel({ first, files, total }: { first: DeployInfo; files: Record<string, string | Uint8Array>; total: number }) {
  const site = useStore((s) => s.site)!;
  const [info, setInfo] = useState<DeployInfo>(first);
  const sites = info.sites || [];
  const saved = (() => { try { return localStorage.getItem(key(site.id)) || ''; } catch { return ''; } })();
  const [target, setTarget] = useState(sites.some((s) => s.domain === saved) ? saved : saved && validDomain(saved) ? NEW : sites[0]?.domain || NEW);
  const [newDom, setNewDom] = useState(saved && !sites.some((s) => s.domain === saved) ? saved : '');
  const [job, setJob] = useState<DeployJob | null>(null);
  const [phase, setPhase] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const [msg, setMsg] = useState('');
  const [blockHealth, setBlockHealth] = useState<Health | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkedAt, setCheckedAt] = useState(() => Date.now());
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);

  const mode = target === NEW ? 'new' : 'replace';
  const domain = (mode === 'new' ? newDom : target).trim().toLowerCase();
  const domOk = validDomain(domain);
  const cur = sites.find((s) => s.domain === target);
  const big = bigImages(files);

  const refresh = async () => {
    if (live.current) setChecking(true);
    const [i] = await Promise.all([deployInfo({ size: total, mode, domain: domOk ? domain : '' }), new Promise((r) => setTimeout(r, 500))]);   // 0.5 s minimum so the change is visible
    if (!live.current) return;
    if (i?.enabled) { setInfo(i); setBlockHealth(null); setCheckedAt(Date.now()); }
    setChecking(false);
  };
  useEffect(() => { if (phase === 'busy') return; const t = setTimeout(refresh, 450); return () => clearTimeout(t); }, [target, domain, phase]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { try { if (domOk) localStorage.setItem(key(site.id), domain); } catch {} }, [domain, domOk, site.id]);

  const follow = async (id: string) => {
    let bad = 0;
    for (let i = 0; i < 200 && live.current; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      try { const j = await deployJob(id); bad = 0; if (!live.current) return; setJob(j); if (j.state === 'done') return finish('done', j.message || 'Done.'); if (j.state === 'failed') return finish('failed', j.message || 'The deploy failed.'); }
      catch (e) { if (++bad >= 6) return finish('failed', 'Lost contact with your VM. Your site is safe. On the VM run: dini deploy status'); }
    }
    finish('failed', 'This is taking too long. On the VM run: dini deploy status');
  };
  const finish = (p: 'done' | 'failed', m: string) => { if (!live.current) return; setPhase(p); setMsg(m); refresh(); };

  const start = async (fn: () => Promise<string>) => {
    setPhase('busy'); setMsg(''); setJob(null); setBlockHealth(null);
    try { const id = await fn(); setJob({ id, state: 'queued', step: 'Waiting for the VM', pct: 2 }); await follow(id); }
    catch (e: any) { setPhase('failed'); setMsg(e.message || String(e)); if (e instanceof DeployErr && e.health) setBlockHealth(e.health); }
  };

  const deploy = async () => {
    if (!domOk) return;
    const ok = await askConfirm(mode === 'replace'
      ? { title: `Replace ${domain}?`, body: 'The live website is replaced with this version. The old version is kept on the VM, so you can go back with one tap.', confirmLabel: 'Replace site' }
      : { title: `Create ${domain}?`, body: 'A new website is created on your VM with its own address and free HTTPS. Make sure the address points to your VM first.', confirmLabel: 'Create site' });
    if (!ok) return;
    await start(async () => {
      setJob({ id: '', state: 'queued', step: 'Preparing your website', pct: 1 });
      const zip = await buildZip(site, false);
      const i = await deployInfo({ size: zip.size, mode, domain });   // exact size, right before sending
      if (i?.health?.level === 'block') throw new DeployErr('The VM is not ready for a deploy right now.', i.health);
      setJob({ id: '', state: 'queued', step: `Uploading ${bytes(zip.size)}`, pct: 3 });
      return deployUpload(domain, mode, zip);
    });
  };
  const rollback = async () => {
    if (!cur?.hasPrev) return;
    if (!(await askConfirm({ title: `Go back to the older version of ${domain}?`, body: 'The live website is switched to the previous version. The version you have now is kept, so you can switch forward again.', confirmLabel: 'Go back' }))) return;
    await start(() => deployRollback(domain));
  };

  const h = info.health; const busy = phase === 'busy';
  const blocked = h?.level === 'block';
  return (
    <section className="pub dep" aria-label="Deploy to this VM">
      <h3>🚀 Deploy to this VM</h3>
      <p className="muted">One tap puts this website on your own server. Your VM is checked first. If it is busy or low on memory or disk, you will be told and nothing is changed.</p>
      <label className="dep-row"><span>Website</span>
        <select value={target} onChange={(e) => { setTarget(e.target.value); setPhase('idle'); setMsg(''); }} disabled={busy}>
          {sites.map((s) => <option key={s.domain} value={s.domain}>{s.domain}</option>)}
          <option value={NEW}>➕ New site…</option>
        </select>
      </label>
      {mode === 'new' && (
        <label className="dep-row"><span>New address</span>
          <input type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="mysite.duckdns.org" value={newDom} onChange={(e) => setNewDom(e.target.value)} disabled={busy} aria-invalid={newDom !== '' && !domOk} />
        </label>
      )}
      {mode === 'new' && newDom !== '' && !domOk && <small className="muted">Type the full address, like mysite.duckdns.org</small>}
      {h && <HealthCard h={blockHealth || h} />}
      {big > 0 && <p className="warnbox dep-big">{big} picture{big > 1 ? 's are' : ' is'} over 600 KB. The deploy works, but visitors on phones will load the site slower. Use the Image optimizer tool first for the best speed.</p>}
      <div className="dep-actions">
        <button className="btn primary" onClick={deploy} disabled={busy || blocked || !domOk}>{mode === 'replace' ? 'Replace this site' : 'Create site'}</button>
        {mode === 'replace' && cur?.hasPrev && <button className="btn ghost" onClick={rollback} disabled={busy || blocked}>↩ Go back to the older version</button>}
        <button className="btn ghost sm" onClick={refresh} disabled={busy || checking}>{checking ? 'Checking…' : 'Check again'}</button>
        <small className="muted dep-time" role="status">{checking ? 'Asking your VM…' : 'Checked at ' + new Date(checkedAt).toLocaleTimeString()}</small>
      </div>
      {busy && job && (
        <div className="logbox" role="status" aria-live="polite">
          {job.step || 'Working…'}
          <div className="dep-bar" aria-hidden="true"><i style={{ width: Math.max(3, Math.min(100, job.pct || 0)) + '%' }} /></div>
        </div>
      )}
      {phase === 'failed' && <p className="errbox" role="alert">{msg}</p>}
      {phase === 'done' && job && (
        <div className="okbox dep-done">
          {msg} <a href={job.url || 'https://' + domain} target="_blank" rel="noreferrer">{job.url || 'https://' + domain}</a> <CopyBtn text={job.url || 'https://' + domain} />
          {job.files ? <small>{job.files} files, {bytes(job.bytes || 0)}. Press Ctrl+F5 on the site if you still see the old one.</small> : null}
        </div>
      )}
    </section>
  );
}
