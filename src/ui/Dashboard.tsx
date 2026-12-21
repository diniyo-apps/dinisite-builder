import { useRef, useState } from 'react';
import { getBusiness } from '../lib/presets';
import { supabasePull, supabaseReady } from '../lib/storage';
import { useStore } from '../lib/store';
import { useSync } from '../lib/sync';
import { SyncChip } from './SyncChip';
import { download } from '../lib/util';
import type { Site } from '../types';
import { SettingsModal } from './SettingsModal';
import { confirmDeleteSite } from './confirm';
import { TemplatesModal } from './Templates';

export function Dashboard() {
  const sites = useStore((s) => s.sites);
  const setView = useStore((s) => s.setView);
  const openSite = useStore((s) => s.openSite);
  const del = useStore((s) => s.deleteSite);
  const dup = useStore((s) => s.duplicateSite);
  const importSite = useStore((s) => s.importSite);
  const mergeRemote = useStore((s) => s.mergeRemote);
  const settings = useStore((s) => s.settings);
  const notify = useStore((s) => s.notify);
  const syncOn = useSync((s) => s.available && s.enabled);
  const [q, setQ] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showTpl, setShowTpl] = useState(false);
  const [tab, setTab] = useState<'all' | 'templates'>('all');
  const file = useRef<HTMLInputElement>(null);

  const list = sites.filter((s) => (tab === 'templates' ? s.isTemplate : true) && s.name.toLowerCase().includes(q.toLowerCase()));

  const onImport = async (f?: File) => {
    if (!f) return;
    try {
      const j = JSON.parse(await f.text()) as Site;
      if (!j.pages || !j.tokens) throw new Error();
      importSite(j);
      notify('Project imported');
    } catch {
      notify('That file is not a DiniSite project');
    }
  };

  const pull = async () => {
    try {
      mergeRemote(await supabasePull(settings));
    } catch (e: any) {
      notify(e.message || 'Supabase pull failed');
    }
  };

  return (
    <div className="dash">
      <header className="dash-h">
        <div className="logo"><span className="logo-m">D</span> DiniSite <small>Builder</small></div>
        <div className="dash-a">
          <SyncChip />
          {supabaseReady(settings) && <button className="btn ghost" onClick={pull}>☁ Pull from Supabase</button>}
          <button className="btn ghost" onClick={() => file.current?.click()}>⇪ Import</button>
          <input ref={file} type="file" accept=".json,.dinisite" hidden onChange={(e) => { onImport(e.target.files?.[0]); e.target.value = ''; }} />
          <button className="btn ghost" onClick={() => setShowTpl(true)}>🎨 Templates</button>
          <button className="btn ghost" onClick={() => setShowSettings(true)}>⚙ Settings</button>
          <button className="btn primary" onClick={() => setView('wizard')}>＋ New website</button>
        </div>
      </header>

      <section className="hero-dash">
        <h1>Build stunning websites, <em>fast.</em></h1>
        <p>Guided wizard, drag-and-drop editor, built-in colour, font, SEO and accessibility tools. Export clean HTML or publish in one click.</p>
        <button className="btn primary big" onClick={() => setView('wizard')}>🚀 Start the wizard</button>{' '}
        <button className="btn big" onClick={() => setShowTpl(true)}>🎨 Browse templates</button>
      </section>

      <section className="projects">
        <div className="projects-h">
          <h2>Your projects <span className="count">{sites.length}</span></h2>
          <div className="projects-f">
            <div className="seg sm">
              <button className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All</button>
              <button className={tab === 'templates' ? 'on' : ''} onClick={() => setTab('templates')}>Templates</button>
            </div>
            <input className="search" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search projects" />
          </div>
        </div>

        {list.length === 0 ? (
          <div className="empty">
            <div className="em">🧱</div>
            <b>{sites.length ? 'No matches' : 'No projects yet'}</b>
            <p>{sites.length ? 'Try a different search.' : 'Create your first website with the wizard. It takes about two minutes.'}</p>
          </div>
        ) : (
          <div className="proj-grid">
            {list.map((s) => (
              <article key={s.id} className="proj">
                <button className="proj-thumb" onClick={() => openSite(s.id)} style={{ background: `linear-gradient(135deg, ${s.tokens.primary}, ${s.tokens.accent})` }} aria-label={`Open ${s.name}`}>
                  <span style={{ fontFamily: `'${s.tokens.headingFont}', system-ui` }}>{(s.brand.name || s.name).slice(0, 22)}</span>
                  {s.isTemplate && <i className="badge">Template</i>}
                </button>
                <div className="proj-b">
                  <b>{s.name}</b>
                  <small>{getBusiness(s.businessType).name} · {s.pages.length} page{s.pages.length > 1 ? 's' : ''} · {s.storage === 'supabase' ? '☁ Supabase' : '💾 Local'}</small>
                  <small>Edited {new Date(s.updatedAt).toLocaleDateString()}</small>
                </div>
                <div className="proj-a">
                  <button className="btn sm primary" onClick={() => openSite(s.id)}>Open</button>
                  <button className="btn sm ghost" onClick={() => dup(s.id)} title="Duplicate">⧉</button>
                  <button className="btn sm ghost" onClick={() => { dup(s.id, true); notify('Saved as template'); }} title="Duplicate as template">📑</button>
                  <button className="btn sm ghost" onClick={() => download(`${s.name.replace(/[^\w-]+/g, '-')}.dinisite.json`, JSON.stringify(s, null, 1), 'application/json')} title="Export project file">⇩</button>
                  <button className="btn sm ghost danger" onClick={() => confirmDeleteSite(s.id, s.name)} title="Delete">🗑</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer className="dash-f">DiniSite Builder · by Diniyo Apps · {syncOn ? 'your projects sync between your devices through your own server.' : 'your projects stay in this browser unless you turn on Supabase.'}</footer>
      {showTpl && <TemplatesModal onClose={() => setShowTpl(false)} />}
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </div>
  );
}
