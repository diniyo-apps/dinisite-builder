import { useEffect, useState } from 'react';
import { deployInfo, type DeployInfo } from '../lib/deploy';
import { DeployPanel } from './Deploy';
import { buildFiles, buildZip, publishGithub, publishVercel } from '../lib/exporter';
import { useStore } from '../lib/store';
import { bytes, download } from '../lib/util';
import { CopyBtn, Modal } from './common';

export function PublishModal({ onClose, openSettings }: { onClose: () => void; openSettings: () => void }) {
  const site = useStore((s) => s.site)!;
  const settings = useStore((s) => s.settings);
  const [log, setLog] = useState('');
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [dep, setDep] = useState<DeployInfo | null>(null);
  useEffect(() => { let on = true; deployInfo().then((i) => { if (on && i?.enabled) setDep(i); }); return () => { on = false; }; }, []);

  const files = buildFiles(site);
  const total = Object.values(files).reduce<number>((n, c) => n + (typeof c === 'string' ? new Blob([c]).size : c.length), 0);
  const imgCount = Object.keys(files).filter((f) => f.startsWith('images/')).length;
  const slug = (site.name || 'website').replace(/[^\w-]+/g, '-');

  const zip = async (includeProject: boolean) => {
    setBusy(true);
    try {
      download(`${slug}.zip`, await buildZip(site, includeProject), 'application/zip');
    } finally {
      setBusy(false);
    }
  };

  const run = async (fn: typeof publishGithub) => {
    setBusy(true); setErr(''); setUrl(''); setLog('Starting…');
    try {
      setUrl(await fn(site, settings, setLog));
      setLog('Published ✓');
    } catch (e: any) {
      setErr(e.message || String(e));
      setLog('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Export & publish" onClose={onClose} wide>
      <div className="pub-stats">
        <div><b>{site.pages.length}</b><small>page(s)</small></div>
        <div><b>{Object.keys(files).length}</b><small>files</small></div>
        <div><b>{imgCount}</b><small>image file(s)</small></div>
        <div><b>{bytes(total)}</b><small>total size</small></div>
      </div>

      <div className="pub-grid">
        {dep && <DeployPanel first={dep} files={files} total={total} />}
        <section className="pub">
          <h3>⬇ Download ZIP</h3>
          <p className="muted">Clean HTML + CSS, images as real files, sitemap, robots.txt and a 404 page. Works on any host.</p>
          <button className="btn primary" onClick={() => zip(false)} disabled={busy}>Download website ZIP</button>
          <button className="btn ghost" onClick={() => zip(true)} disabled={busy}>ZIP + editable project file</button>
        </section>

        <section className="pub">
          <h3>🐙 GitHub Pages</h3>
          <p className="muted">Pushes files to <code>{settings.githubRepo || 'owner/repo'}</code> and switches Pages on.</p>
          {settings.githubToken && settings.githubRepo ? (
            <button className="btn primary" onClick={() => run(publishGithub)} disabled={busy}>Publish to GitHub Pages</button>
          ) : <button className="btn" onClick={openSettings}>Add token & repo in Settings</button>}
        </section>

        <section className="pub">
          <h3>▲ Vercel</h3>
          <p className="muted">Deploys directly as a static site. If the browser blocks it, download the ZIP, unzip it and run npx vercel --prod inside the folder.</p>
          {settings.vercelToken ? (
            <button className="btn primary" onClick={() => run(publishVercel)} disabled={busy}>Deploy to Vercel</button>
          ) : <button className="btn" onClick={openSettings}>Add token in Settings</button>}
        </section>
        <section className="pub">
          <h3>🌐 Any web host</h3>
          <p className="muted">Shared hosting (cPanel/FTP): upload the ZIP contents to <code>public_html</code>. Oracle free VM or any Linux server: use the hosting kit, then run:</p>
          <p><code>sudo ./add-site.sh yourdomain.com {slug}.zip</code> <CopyBtn text={`sudo ./add-site.sh yourdomain.com ${slug}.zip`} /></p>
        </section>
      </div>

      {log && <p className="logbox">{log}</p>}
      {err && <p className="errbox">{err}</p>}
      {url && (
        <div className="okbox">
          Live at <a href={url} target="_blank" rel="noreferrer">{url}</a> <CopyBtn text={url} />
          <small>GitHub Pages can take a minute or two to appear the first time.</small>
        </div>
      )}
    </Modal>
  );
}
