import { COPYRIGHT_LINE, VERSION_LINE } from '../lib/about';
import { useState } from 'react';
import { testAI } from '../lib/ai';
import { SUPABASE_SQL, supabasePull, supabaseReady } from '../lib/storage';
import { useStore } from '../lib/store';
import { CopyBtn, Field, Modal } from './common';

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const settings = useStore((s) => s.settings);
  const update = useStore((s) => s.updateSettings);
  const [tab, setTab] = useState<'ai' | 'db' | 'publish'>('ai');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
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
      <div className="about-box" aria-label="About">
        <b>DiniSite Builder</b>
        <div className="about-ver"><span>{VERSION_LINE}</span><CopyBtn text={VERSION_LINE} label="Copy" /></div>
        <small>{COPYRIGHT_LINE}</small>
      </div>
    </Modal>
  );
}
