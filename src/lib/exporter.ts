import JSZip from 'jszip';
import type { Settings, Site } from '../types';
import { newSection } from './blocks';
import { allLangs, mainLang } from './i18n';
import { langFile, pageFile, renderDocument } from './render';
import { uid } from './util';

export type FileMap = Record<string, string | Uint8Array>;

const EXT: Record<string, string> = { 'image/svg+xml': 'svg', 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/avif': 'avif' };

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Build every file of the published site. Embedded images become real files in /images. */
export function buildFiles(site: Site): FileMap {
  const files: FileMap = {};
  const imageMap = new Map<string, string>();
  const re = /data:(image\/[a-z0-9+.-]+);base64,([A-Za-z0-9+/=]+)/g;

  const fileRe = /data:((?:application|text|image)\/[a-z0-9.+-]+);name=([^;,"']*);base64,([A-Za-z0-9+/=]+)/gi;
  const fileMap = new Map<string, string>();
  const used = new Set<string>();
  let up = ''; // '../' while building pages that live in a language folder
  const extractFiles = (html: string): string =>
    html.replace(fileRe, (full, _m: string, nm: string, b64: string) => {
      let path = fileMap.get(full);
      if (!path) {
        let n = 'file';
        try { n = decodeURIComponent(nm); } catch { n = nm; }
        n = n.normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|-+$/g, '') || 'file';
        let cand = n, i = 2;
        while (used.has(cand.toLowerCase())) { const d = n.lastIndexOf('.'); cand = d > 0 ? `${n.slice(0, d)}-${i}${n.slice(d)}` : `${n}-${i}`; i++; }
        used.add(cand.toLowerCase());
        path = 'files/' + cand;
        fileMap.set(full, path);
        files[path] = b64ToBytes(b64);
      }
      return up + path;
    });

  // The AI chat script tag keeps its picture inline: the widget accepts only https: or data: pictures, never a file path.
  const extract = (html0: string): string => {
    const keep: string[] = [];
    const html = html0.replace(/<script src="[^"]*\/widget\.js"[^>]*><\/script>/g, (m) => { keep.push(m); return `\u0000K${keep.length - 1}\u0000`; });
    return extractFiles(html).replace(re, (full, mime: string, b64: string) => {
      if (mime === 'image/svg+xml' && b64.length < 2500) return full;
      let path = imageMap.get(full);
      if (!path) {
        path = `images/img-${imageMap.size + 1}.${EXT[mime] || 'img'}`;
        imageMap.set(full, path);
        files[path] = b64ToBytes(b64);
      }
      return up + path;
    }).replace(/\u0000K(\d+)\u0000/g, (_m, i: string) => keep[+i]);
  };

  site.pages.forEach((pg) => {
    files[pageFile(pg)] = extract(renderDocument(site, pg, pageFile));
  });
  // other languages live in their own folder (si/index.html, ta/about.html ...); pictures and files stay in the root, so links go up one level
  (site.langs || []).forEach((l) => {
    up = '../';
    site.pages.forEach((pg) => { files[langFile(l.code, pageFile(pg))] = extract(renderDocument(site, pg, pageFile, l.code)); });
    up = '';
  });

  // 404 page (reuses nav + footer + a short message)
  const home = site.pages[0];
  const nav = home.sections.find((s) => s.type === 'nav');
  const foot = home.sections.find((s) => s.type === 'footer');
  const notFound = {
    ...home,
    id: uid('p'),
    name: 'Page not found',
    slug: '404',
    title: 'Page not found | ' + (site.brand.name || site.name),
    description: 'This page could not be found.',
    sections: [
      ...(nav ? [nav] : []),
      newSection('cta', { title: 'Page not found', text: 'The page you are looking for does not exist or has moved.', cta: 'Back to home', ctaHref: 'index.html', tone: 'default', anchor: '' }),
      ...(foot ? [foot] : []),
    ],
  };
  const base = site.siteUrl.replace(/\/+$/, '');
  files['404.html'] = extract(renderDocument(site, notFound, pageFile))
    .replace(/href="#(?!main")/g, 'href="index.html#')
    .replace('<title>', (base ? `<base href="${base}/">` : '') + '<meta name="robots" content="noindex"><title>');

  files['robots.txt'] = `User-agent: *\nAllow: /\n${base ? `Sitemap: ${base}/sitemap.xml\n` : ''}`;
  if (base) {
    const today = new Date().toISOString().slice(0, 10);
    files['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${site.pages
      .flatMap((p) => allLangs(site).map((l) => `  <url><loc>${base}/${l.code === mainLang(site) ? '' : l.code + '/'}${p.slug ? p.slug + '.html' : ''}</loc><lastmod>${today}</lastmod></url>`))
      .join('\n')}\n</urlset>\n`;
  }
  files['.nojekyll'] = '';
  files['.htaccess'] = `# Apache / shared hosting (cPanel, Hostinger, GoDaddy...). Safe to delete on other hosts.
Options -Indexes
DirectoryIndex index.html
ErrorDocument 404 /404.html
<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css application/javascript image/svg+xml application/json
</IfModule>
<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresByType text/html "access plus 10 minutes"
  ExpiresByType text/css "access plus 1 week"
  ExpiresByType image/webp "access plus 1 year"
  ExpiresByType image/jpeg "access plus 1 year"
  ExpiresByType image/png "access plus 1 year"
  ExpiresByType image/svg+xml "access plus 1 year"
</IfModule>
<IfModule mod_headers.c>
  Header set X-Content-Type-Options "nosniff"
</IfModule>
`;
  files['README.txt'] = `${site.brand.name || site.name}\nBuilt with DiniSite Builder.\n\nThis folder is a complete static website: plain HTML + CSS, no build step.\nUpload it to any host: GitHub Pages, Netlify, Vercel, Cloudflare Pages or any web hosting.\nOpen index.html in a browser to preview locally.\n\nHOSTING OPTIONS\n- Shared hosting / cPanel / FTP: upload everything in this folder to public_html (.htaccess is included).\n- Oracle free VM or any Linux server: sudo ./add-site.sh yourdomain.com this-file.zip  (script is in the DiniSite hosting kit).\n- Netlify, Cloudflare Pages, GitHub Pages, Vercel: upload or drag this folder.\n`;
  return files;
}

export async function buildZip(site: Site, includeProject = true): Promise<Blob> {
  const files = buildFiles(site);
  const zip = new JSZip();
  Object.entries(files).forEach(([p, c]) => zip.file(p, c as any));
  if (includeProject) zip.file('_source/project.dinisite.json', JSON.stringify(site, null, 1));
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 9 } });
}

/* ------------------------------ publishing ------------------------------ */

const toB64 = (u: Uint8Array) => {
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < u.length; i += CH) s += String.fromCharCode(...u.subarray(i, i + CH));
  return btoa(s);
};
const utf8B64 = (s: string) => toB64(new TextEncoder().encode(s));

async function gh(token: string, path: string, init: RequestInit = {}) {
  const r = await fetch('https://api.github.com' + path, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  return r;
}

export async function publishGithub(site: Site, s: Settings, onStep: (m: string) => void): Promise<string> {
  if (!s.githubToken || !s.githubRepo.includes('/')) throw new Error('Add a GitHub token and a repo (owner/name) in Settings.');
  const [owner, repo] = s.githubRepo.trim().split('/');
  const files = buildFiles(site);

  onStep('Checking repository…');
  let r = await gh(s.githubToken, `/repos/${owner}/${repo}`);
  if (r.status === 404) {
    onStep('Creating repository…');
    r = await gh(s.githubToken, '/user/repos', { method: 'POST', body: JSON.stringify({ name: repo, auto_init: true, private: false, description: 'Website built with DiniSite Builder' }) });
    if (!r.ok) throw new Error('Could not create repo: ' + (await r.text()).slice(0, 200));
    await new Promise((res) => setTimeout(res, 2500));
  } else if (!r.ok) throw new Error('GitHub error ' + r.status + ': ' + (await r.text()).slice(0, 200));
  const info = await (await gh(s.githubToken, `/repos/${owner}/${repo}`)).json();
  const branch: string = info.default_branch || 'main';

  onStep('Reading latest commit…');
  const ref = await gh(s.githubToken, `/repos/${owner}/${repo}/git/ref/heads/${branch}`);
  if (!ref.ok) throw new Error('The repository is empty. Add a README on GitHub first, then try again.');
  const parent = (await ref.json()).object.sha as string;

  const entries: { path: string; mode: string; type: string; sha: string }[] = [];
  let i = 0;
  const all = Object.entries(files);
  for (const [path, content] of all) {
    onStep(`Uploading ${++i}/${all.length}: ${path}`);
    const body = typeof content === 'string' ? { content: utf8B64(content), encoding: 'base64' } : { content: toB64(content), encoding: 'base64' };
    const b = await gh(s.githubToken, `/repos/${owner}/${repo}/git/blobs`, { method: 'POST', body: JSON.stringify(body) });
    if (!b.ok) throw new Error('Upload failed: ' + (await b.text()).slice(0, 200));
    entries.push({ path, mode: '100644', type: 'blob', sha: (await b.json()).sha });
  }

  onStep('Creating commit…');
  const tree = await gh(s.githubToken, `/repos/${owner}/${repo}/git/trees`, { method: 'POST', body: JSON.stringify({ tree: entries }) });
  if (!tree.ok) throw new Error('Tree failed: ' + (await tree.text()).slice(0, 200));
  const commit = await gh(s.githubToken, `/repos/${owner}/${repo}/git/commits`, {
    method: 'POST',
    body: JSON.stringify({ message: `Publish ${site.name} (${new Date().toISOString().slice(0, 16)})`, tree: (await tree.json()).sha, parents: [parent] }),
  });
  if (!commit.ok) throw new Error('Commit failed: ' + (await commit.text()).slice(0, 200));
  const up = await gh(s.githubToken, `/repos/${owner}/${repo}/git/refs/heads/${branch}`, { method: 'PATCH', body: JSON.stringify({ sha: (await commit.json()).sha, force: true }) });
  if (!up.ok) throw new Error('Could not update branch: ' + (await up.text()).slice(0, 200));

  onStep('Turning on GitHub Pages…');
  await gh(s.githubToken, `/repos/${owner}/${repo}/pages`, { method: 'POST', body: JSON.stringify({ source: { branch, path: '/' } }) });
  return repo.toLowerCase() === `${owner.toLowerCase()}.github.io` ? `https://${owner}.github.io/` : `https://${owner}.github.io/${repo}/`;
}

export async function publishVercel(site: Site, s: Settings, onStep: (m: string) => void): Promise<string> {
  if (!s.vercelToken) throw new Error('Add a Vercel token in Settings.');
  const name = (s.vercelProject || site.name).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'dinisite';
  const files = buildFiles(site);
  onStep('Uploading to Vercel…');
  const body = {
    name,
    target: 'production',
    projectSettings: { framework: null },
    files: Object.entries(files).map(([file, c]) => (typeof c === 'string' ? { file, data: c, encoding: 'utf-8' } : { file, data: toB64(c), encoding: 'base64' })),
  };
  let r: Response;
  try {
    r = await fetch('https://api.vercel.com/v13/deployments?skipAutoDetectionConfirmation=1', {
      method: 'POST',
      headers: { Authorization: `Bearer ${s.vercelToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('The browser could not reach Vercel directly (blocked by the browser). Download the ZIP, unzip it, and run "npx vercel --prod" inside the folder. Or drag it onto app.netlify.com/drop, or publish with GitHub Pages.');
  }
  if (!r.ok) throw new Error('Vercel error ' + r.status + ': ' + (await r.text()).slice(0, 220));
  const j = await r.json();
  return 'https://' + (j.alias?.[0] || j.url);
}
