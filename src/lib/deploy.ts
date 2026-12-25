// "Deploy to this VM": talks to the sync server on your Oracle VM (same address, behind your Nginx login).
export interface HealthCheck { id: string; label: string; value: string; level: 'ok' | 'warn' | 'block' }
export interface Health { level: 'ok' | 'warn' | 'block'; checks: HealthCheck[]; advice: string[] }
export interface DeploySite { domain: string; updatedAt: number; hasPrev: boolean }
export interface DeployInfo { enabled: boolean; builderHost?: string; maxMb?: number; health?: Health; sites?: DeploySite[] }
export interface DeployJob { id: string; state: 'queued' | 'running' | 'done' | 'failed'; step?: string; pct?: number; message?: string; url?: string; domain?: string; files?: number; bytes?: number }

export class DeployErr extends Error { health?: Health; constructor(m: string, h?: Health) { super(m); this.health = h; } }

const API = '/api/sync/deploy';
const DOMAIN_RE = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;
export const validDomain = (d: string) => d.length <= 100 && DOMAIN_RE.test(d);

async function call(path: string, init: RequestInit = {}, ms = 20000): Promise<Response> {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try { return await fetch(API + path, { cache: 'no-store', ...init, signal: ac.signal, headers: { 'X-DS-Sync': '1', ...(init.headers || {}) } }); }
  catch { throw new DeployErr('Cannot reach your VM. Check your connection and try again.'); }
  finally { clearTimeout(t); }
}
async function body(r: Response): Promise<any> { try { return await r.json(); } catch { return null; } }
const fail = async (r: Response) => { const b = await body(r); throw new DeployErr(b?.error && b.error !== 'health' ? b.error : b?.health ? 'The VM is not ready for a deploy right now.' : 'The VM said ' + r.status, b?.health); };

/** null = this address has no deploy (Vercel, or not installed). */
export async function deployInfo(q: { size?: number; mode?: 'new' | 'replace'; domain?: string } = {}): Promise<DeployInfo | null> {
  try {
    const p = new URLSearchParams(); if (q.size) p.set('size', String(Math.round(q.size))); if (q.mode) p.set('mode', q.mode); if (q.domain) p.set('domain', q.domain);
    const r = await call('/info' + (p.toString() ? '?' + p : ''));
    const b = await body(r); return r.ok && b && b.ok ? (b as DeployInfo) : null;
  } catch { return null; }
}
export async function deployUpload(domain: string, mode: 'new' | 'replace', zip: Blob): Promise<string> {
  const r = await call(`/upload?domain=${encodeURIComponent(domain)}&mode=${mode}`, { method: 'POST', headers: { 'Content-Type': 'application/zip' }, body: zip }, 300000);
  if (!r.ok) await fail(r);
  return (await body(r)).id as string;
}
export async function deployRollback(domain: string): Promise<string> {
  const r = await call(`/rollback?domain=${encodeURIComponent(domain)}`, { method: 'POST' });
  if (!r.ok) await fail(r);
  return (await body(r)).id as string;
}
export async function deployJob(id: string): Promise<DeployJob> {
  const r = await call('/job/' + id); if (!r.ok) await fail(r);
  return (await body(r)).job as DeployJob;
}
/** Large pictures make a site slow for visitors. Only advice: the deploy itself still works. */
export function bigImages(files: Record<string, string | Uint8Array>, limitKb = 600): number {
  return Object.entries(files).filter(([k, v]) => k.startsWith('images/') && typeof v !== 'string' && v.length > limitKb * 1024).length;
}
