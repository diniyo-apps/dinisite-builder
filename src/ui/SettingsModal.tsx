import { COPYRIGHT_LINE, VERSION_LINE } from '../lib/about';
import { useEffect, useState } from 'react';
import { testAI } from '../lib/ai';
import { SUPABASE_SQL, supabasePull, supabaseReady } from '../lib/storage';
import { useStore } from '../lib/store';
import { setSyncEnabled, syncNow, useSync } from '../lib/sync';
import { clampLimit, LIMIT_RANGE, type LimitKey } from '../lib/limits';
import { CopyBtn, Field, Modal } from './common';
import { SyncSpace } from './SyncSpace';
import { Recovery } from './Recovery';

function LimitInput({ k, label, value, onSave }: { k: LimitKey; label: string; value: number; onSave: (v: number) => void }) {
  const [t, setT] = useState(String(value));
  useEffect(() => setT(String(value)), [value]);
  return (
    <label className="numrow"><span>{label}</span>
      <input type="number" inputMode="decimal" step="0.5" min={LIMIT_RANGE[k][0]} max={LIMIT_RANGE[k][1]} value={t} onChange={(e) => setT(e.target.value)} onBlur={() => { const v = clampLimit(k, t); setT(String(v)); onSave(v); }} />
    </label>
  );
}

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const settings = useStore((s) => s.settings);
  const update = useStore((s) => s.updateSettings);
  const [tab, setTab] = useState<'ai' | 'db' | 'publish'>('ai');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState<boolean | null>(null);
  const [vercelLogin, setVercelLogin] = useState(false);
  useEffect(() => {
    let live = true;
    fetch('/__status', { cache: 'no-store' }).then((r) => { if (live) { setLocked(r.headers.get('x-ds-auth') === '1'); setVercelLogin(r.headers.get('x-ds-kind') === 'vercel'); } }).catch(() => { if (live) setLocked(false); });
    return () => { live = false; };
  }, []);
  const sync = useSync();
  const set = (p: Partial<typeof settings>) => update(p);

  const test = async () => {
    setBusy(true); setMsg('');
    try {
      setMsg('✓ Connected. The AI replied: “' + (await testAI(settings)) + '”');
    } catch (e: any) {
      setMsg('✗ ' + (e.message || e));
    } finally {
      setBusy(false);
    }
  };
  const testDb = async () => {
    setBusy(true); setMsg('');
    try {
      const r = await supabasePull(settings);
      setMsg(`✓ Connected. ${r.length} project(s) found in Supabase.`);
    } catch (e: any) {
      setMsg('✗ ' + (e.message || e) + ' (did you run the SQL below?)');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Settings" onClose={onClose} wide footer={<button className="btn primary" onClick={onClose}>Done</button>}>
      <div className="seg">
        <button className={tab === 'ai' ? 'on' : ''} onClick={() => { setTab('ai'); setMsg(''); }}>✨ AI</button>
        <button className={tab === 'db' ? 'on' : ''} onClick={() => { setTab('db'); setMsg(''); }}>☁ Database</button>
        <button className={tab === 'publish' ? 'on' : ''} onClick={() => { setTab('publish'); setMsg(''); }}>🚀 Publishing</button>
      </div>

      {tab === 'ai' && (
        <>
          <p className="muted">Your keys are stored only in this browser (localStorage) and sent only to the provider you pick.</p>
          <div className="seg">
            <button className={settings.aiProvider === 'openrouter' ? 'on' : ''} onClick={() => set({ aiProvider: 'openrouter' })}>OpenRouter</button>
            <button className={settings.aiProvider === 'claude' ? 'on' : ''} onClick={() => set({ aiProvider: 'claude' })}>Claude (Anthropic)</button>
          </div>
          {settings.aiProvider === 'openrouter' ? (
            <>
              <Field label="OpenRouter API key" hint="Get one at openrouter.ai/keys"><input type="password" value={settings.openrouterKey} onChange={(e) => set({ openrouterKey: e.target.value })} placeholder="sk-or-…" autoComplete="off" /></Field>
              <Field label="Model" hint="Any OpenRouter model id, e.g. anthropic/claude-sonnet-4.5, openai/gpt-4o-mini, google/gemini-2.0-flash-001"><input value={settings.openrouterModel} onChange={(e) => set({ openrouterModel: e.target.value })} /></Field>
            </>
          ) : (
            <>
              <Field label="Claude API key" hint="Get one at console.anthropic.com"><input type="password" value={settings.claudeKey} onChange={(e) => set({ claudeKey: e.target.value })} placeholder="sk-ant-…" autoComplete="off" /></Field>
              <Field label="Model" hint="A model id from your Anthropic console"><input value={settings.claudeModel} onChange={(e) => set({ claudeModel: e.target.value })} /></Field>
            </>
          )}
          <button className="btn" onClick={test} disabled={busy}>{busy ? 'Testing…' : 'Test connection'}</button>
        </>
      )}

      {tab === 'db' && (
        <>
          <p className="muted">Optional. By default every project is saved in this browser. Turn on Supabase per project (in the editor’s Site settings) to sync it to your own database.</p>
          <Field label="Supabase project URL"><input value={settings.supabaseUrl} onChange={(e) => set({ supabaseUrl: e.target.value.trim() })} placeholder="https://xxxx.supabase.co" /></Field>
          <Field label="Supabase anon (publishable) key"><input type="password" value={settings.supabaseKey} onChange={(e) => set({ supabaseKey: e.target.value.trim() })} autoComplete="off" /></Field>
          <details open>
            <summary>One-time setup: run this SQL in Supabase</summary>
            <pre className="code">{SUPABASE_SQL}</pre>
            <CopyBtn text={SUPABASE_SQL} label="Copy SQL" />
          </details>
          <button className="btn" onClick={testDb} disabled={busy || !supabaseReady(settings)}>{busy ? 'Testing…' : 'Test connection'}</button>
        </>
      )}

      {tab === 'publish' && (
        <>
          <p className="muted">Tokens stay in this browser. Use tokens with the minimum permissions.</p>
          <h3>GitHub Pages</h3>
          <Field label="GitHub token" hint="Fine-grained token with Contents + Pages (read/write) on the repo, or a classic token with 'repo'"><input type="password" value={settings.githubToken} onChange={(e) => set({ githubToken: e.target.value.trim() })} autoComplete="off" /></Field>
          <Field label="Repository (owner/name)" hint="Created for you if it does not exist"><input value={settings.githubRepo} onChange={(e) => set({ githubRepo: e.target.value.trim() })} placeholder="diniyo-apps/client-site" /></Field>
          <h3>Vercel</h3>
          <Field label="Vercel token"><input type="password" value={settings.vercelToken} onChange={(e) => set({ vercelToken: e.target.value.trim() })} autoComplete="off" /></Field>
          <Field label="Project name (optional)"><input value={settings.vercelProject} onChange={(e) => set({ vercelProject: e.target.value })} placeholder="uses the site name if empty" /></Field>
        </>
      )}
      {msg && <p className={msg.startsWith('✓') ? 'okbox' : 'errbox'}>{msg}</p>}
      <div className="sec-box" aria-label="Size limits">
        <b>📏 Size limits</b>
        <small>Keeps your projects light, so the builder and your server stay fast. Pictures are shrunk to fit first. A file over the limit is refused with a clear message.</small>
        <LimitInput k="maxImageMb" label="Biggest picture (MB)" value={settings.maxImageMb} onSave={(v) => set({ maxImageMb: v })} />
        <LimitInput k="maxFileMb" label="Biggest PDF or file (MB)" value={settings.maxFileMb} onSave={(v) => set({ maxFileMb: v })} />
        <LimitInput k="maxProjectMb" label="Biggest whole project (MB)" value={settings.maxProjectMb} onSave={(v) => set({ maxProjectMb: v })} />
        <small>These limits apply on this device. Projects that are already bigger keep working, but they will not sync.</small>
      </div>
      {sync.available && (
        <div className="sec-box" aria-label="Sync">
          <b>☁ Sync between devices</b>
          <label className="chk"><input type="checkbox" checked={sync.enabled} onChange={(e) => setSyncEnabled(e.target.checked)} /> Keep my projects in sync on this device</label>
          <small>
            {!sync.enabled ? 'Sync is off on this device. Your projects stay here only.'
              : sync.mode === 'offline' || sync.mode === 'error' ? sync.msg
              : sync.waiting ? `${sync.waiting} open project(s) have newer changes from another device. Close the project to load them.`
              : sync.mode === 'syncing' ? 'Syncing…'
              : sync.last ? 'Up to date. Last synced ' + new Date(sync.last).toLocaleTimeString() + '.' : 'Up to date.'}
          </small>
          <small>Projects are saved on your own server. API keys, tokens and settings are never synced. If two devices change the same project, the newest is kept and the other is saved as a copy.</small>
          <button className="btn sm" onClick={() => syncNow()} disabled={!sync.enabled || sync.mode === 'syncing'}>Sync now</button>
          <SyncSpace />
        </div>
      )}
      {locked !== null && (
        <div className="sec-box" aria-label="Security">
          <b>🔒 Security</b>
          {locked ? (
            vercelLogin ? (
              <>
                <small>Login is on. Your password is kept safely in your Vercel settings, never in this browser.</small>
                <small>To change or recover it, follow LOGIN.md in your project files.</small>
                <a className="btn sm" href="/__logout">Sign out</a>
              </>
            ) : (
              <>
                <small>Login is on. Your own server (Nginx) asks for the password, and it is never kept in this browser.</small>
                <small>To change it, run this on your VM: sudo htpasswd /etc/nginx/.dinibuilder.htpasswd YOURNAME</small>
              </>
            )
          ) : (
            <small>Login is off on this address. On Vercel, follow LOGIN.md to switch it on. On your VM, the setup script adds an Nginx login for you.</small>
          )}
        </div>
      )}
      <Recovery />
      <div className="about-box" aria-label="About">
        <b>DiniSite Builder</b>
        <div className="about-ver"><span>{VERSION_LINE}</span><CopyBtn text={VERSION_LINE} label="Copy" /></div>
        <small>{COPYRIGHT_LINE}</small>
      </div>
    </Modal>
  );
}
