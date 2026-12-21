import { del, get, keys, set } from 'idb-keyval';
import type { Settings, Site } from '../types';

const K = (id: string) => 'site:' + id;

export async function loadAllSites(): Promise<Site[]> {
  try {
    const ks = (await keys()).filter((k) => typeof k === 'string' && (k as string).startsWith('site:'));
    const out: Site[] = [];
    for (const k of ks) {
      const s = await get<Site>(k);
      if (s) out.push(s);
    }
    return out.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export const saveSiteLocal = (s: Site) => set(K(s.id), s);
export const deleteSiteLocal = (id: string) => del(K(id));

export const DEFAULT_SETTINGS: Settings = {
  aiProvider: 'openrouter',
  openrouterKey: '',
  openrouterModel: 'anthropic/claude-sonnet-4.5',
  claudeKey: '',
  claudeModel: 'claude-sonnet-5-5',
  supabaseUrl: '',
  supabaseKey: '',
  githubToken: '',
  githubRepo: '',
  vercelToken: '',
  vercelProject: '',
  maxImageMb: 1,
  maxFileMb: 4,
  maxProjectMb: 15,
};

export function loadSettings(): Settings {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('dinisite-settings') || '{}') };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings) {
  localStorage.setItem('dinisite-settings', JSON.stringify(s));
}

/* ---------- Supabase (optional, plain REST so no extra dependency) ---------- */

export const SUPABASE_SQL = `-- Run once in the Supabase SQL editor
create table if not exists public.dinisite_sites (
  id text primary key,
  name text,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.dinisite_sites enable row level security;
-- Personal-use policy: anyone holding your anon key can read/write.
-- For client-facing use, switch to Supabase Auth and restrict by auth.uid().
create policy "dinisite personal access" on public.dinisite_sites
  for all to anon using (true) with check (true);`;

function sb(s: Settings, path: string, init: RequestInit = {}) {
  const base = s.supabaseUrl.replace(/\/+$/, '');
  return fetch(`${base}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: s.supabaseKey,
      Authorization: `Bearer ${s.supabaseKey}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
}

export const supabaseReady = (s: Settings) => !!(s.supabaseUrl && s.supabaseKey);

export async function supabasePush(s: Settings, site: Site): Promise<void> {
  const r = await sb(s, 'dinisite_sites?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ id: site.id, name: site.name, data: site, updated_at: new Date(site.updatedAt).toISOString() }]),
  });
  if (!r.ok) throw new Error('Supabase: ' + r.status + ' ' + (await r.text()).slice(0, 200));
}

export async function supabasePull(s: Settings): Promise<Site[]> {
  const r = await sb(s, 'dinisite_sites?select=data');
  if (!r.ok) throw new Error('Supabase: ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const rows = (await r.json()) as { data: Site }[];
  return rows.map((x) => x.data);
}

export async function supabaseDelete(s: Settings, id: string): Promise<void> {
  await sb(s, `dinisite_sites?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
}
