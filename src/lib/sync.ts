import { del as idbDel, get as idbGet, keys as idbKeys, set as idbSet } from 'idb-keyval';
import { create } from 'zustand';
import type { Site } from '../types';
import { deleteSiteLocal, saveSiteLocal } from './storage';
import { syncHooks, useStore } from './store';
import { fmtMb, getCap, mbBytes } from './limits';
import { uid } from './util';

/**
 * Automatic project sync through your own server (the Oracle VM).
 * - Only runs when /api/sync answers (so it stays silent on Vercel or any host without the sync server).
 * - Never deletes anything unless a project was deleted on purpose on some device.
 * - If two devices changed the same project, the newest is kept and the other is saved as a copy.
 * - Settings, API keys and tokens are never synced. Only projects.
 */

interface Meta { id: string; name: string; rev: number; updatedAt: number; size: number; deleted: boolean }
interface St { rev: number; base: number } // rev we last saw on the server, and the updatedAt we synced at

export type SyncMode = 'checking' | 'unavailable' | 'off' | 'idle' | 'syncing' | 'offline' | 'error';
interface SyncState {
  mode: SyncMode;
  enabled: boolean;
  available: boolean;
  last: number;
  msg: string;
  waiting: number; // projects with changes from another device that wait until you close them
}

export const useSync = create<SyncState>(() => ({ mode: 'checking', enabled: true, available: false, last: 0, msg: '', waiting: 0 }));

const KEY = 'dinisite-sync';
const API = '/api/sync';
const POLL_MS = 30000;
const SAVE_DELAY = 3000;

class NetErr extends Error {}
/** fetch with a time limit, so a stuck server can never block syncing for good */
async function api(path: string, init: RequestInit = {}, ms = 20000): Promise<Response> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    return await fetch(API + path, { cache: 'no-store', ...init, signal: ac.signal, headers: { 'X-DS-Sync': '1', ...(init.headers || {}) } });
  } catch {
    throw new NetErr('network');
  } finally {
    clearTimeout(t);
  }
}
const busy = () => { if (useSync.getState().mode !== 'syncing') useSync.setState({ mode: 'syncing' }); };
const BIG = 180000; // uploads and downloads of whole projects may take a while on mobile data

const getSt = (id: string) => idbGet<St>('sync:' + id);
const setSt = (id: string, st: St) => idbSet('sync:' + id, st);
const clearSt = (id: string) => idbDel('sync:' + id);

async function ping(): Promise<boolean> {
  try {
    const r = await api('/ping');
    if (!r.ok || r.headers.get('x-ds-sync') !== '1') return false;
    return (await r.json())?.ok === true;
  } catch {
    return false;
  }
}

const sites = () => useStore.getState().sites;
const setSites = (fn: (s: Site[]) => Site[]) => useStore.setState({ sites: fn(sites()).sort((a, b) => b.updatedAt - a.updatedAt) });

interface Tally { added: number; updated: number; removed: number; copies: number }
let tally: Tally = { added: 0, updated: 0, removed: 0, copies: 0 };
let rerun = false;

async function fetchRemote(id: string): Promise<{ site: Site; rev: number }> {
  busy();
  const r = await api('/p/' + encodeURIComponent(id), {}, BIG);
  if (!r.ok) throw new Error('download failed (' + r.status + ')');
  const site = (await r.json()) as Site;
  if (!site || site.id !== id || !Array.isArray(site.pages) || !site.tokens) throw new Error('the server sent a file that is not a project');
  return { site, rev: Number(r.headers.get('x-ds-rev')) || 0 };
}

async function applyRemote(site: Site, rev: number, isNew: boolean) {
  await saveSiteLocal(site);
  setSites((all) => (all.some((x) => x.id === site.id) ? all.map((x) => (x.id === site.id ? site : x)) : [site, ...all]));
  await setSt(site.id, { rev, base: site.updatedAt });
  if (isNew) tally.added++; else tally.updated++;
}

async function removeLocal(id: string) {
  await deleteSiteLocal(id);
  setSites((all) => all.filter((x) => x.id !== id));
  await clearSt(id);
  tally.removed++;
}

async function addCopy(src: Site, from: string) {
  const now = Date.now();
  const copy: Site = JSON.parse(JSON.stringify(src));
  copy.id = uid('site');
  copy.name = `${src.name} (copy from ${from}, ${new Date(src.updatedAt).toLocaleString()})`.slice(0, 200);
  copy.createdAt = copy.updatedAt = now;
  await saveSiteLocal(copy);
  setSites((all) => [copy, ...all]);
  tally.copies++;
}

/** Send one project to the server. Returns true when saved. */
async function upload(site: Site, base: number): Promise<boolean> {
  const body = JSON.stringify(site);
  if (body.length > mbBytes(getCap('maxProjectMb'))) throw new Error(`"${site.name}" is ${fmtMb(body.length)}, over your ${getCap('maxProjectMb')} MB limit, so it is not synced. Remove big pictures or files, or raise the limit in Settings.`);
  busy();
  const r = await api('/p/' + encodeURIComponent(site.id), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-DS-Base': String(base), 'X-DS-Updated': String(site.updatedAt), 'X-DS-Name': encodeURIComponent((site.name || 'Untitled').slice(0, 200)) },
    body,
  }, BIG);
  if (r.status === 409) { rerun = true; return false; } // changed on the server meanwhile: decide again on the next pass
  if (r.status === 413) throw new Error(`"${site.name}" is over the server's size limit, so it is not synced. Remove big pictures or files.`);
  if (r.status === 507) {
    let why = '';
    try { why = (await r.json())?.error || ''; } catch { /* ignore */ }
    throw new Error(/disk/.test(why) ? 'The server disk is almost full. Free up space in Settings, or run "dini sync clean" on the VM.' : 'The server storage limit is reached. Free up space in Settings, or run "dini sync clean" on the VM.');
  }
  if (!r.ok) throw new Error('upload failed (' + r.status + ')');
  const j = await r.json();
  await setSt(site.id, { rev: Number(j.rev), base: site.updatedAt });
  return true;
}

async function resolveConflict(local: Site, id: string) {
  const { site: remote, rev } = await fetchRemote(id);
  if (local.updatedAt >= remote.updatedAt) {
    // this device is newer: keep it, and keep the other device's version as a copy so nothing is lost
    if (await upload(local, rev)) await addCopy(remote, 'another device');
  } else {
    await addCopy(local, 'this device');
    await applyRemote(remote, rev, false);
  }
}

async function one(id: string, m: Meta | undefined) {
  const local = sites().find((x) => x.id === id);
  const st = await getSt(id);
  const pending = await idbGet<{ rev: number }>('syncdel:' + id); // deleted on this device, server not told yet
  const open = useStore.getState().site?.id === id;

  if (!local) {
    if (pending) {
      if (!m || m.deleted) { await idbDel('syncdel:' + id); await clearSt(id); return; }
      if (m.rev === pending.rev) {
        busy();
        const r = await api('/p/' + encodeURIComponent(id) + '?base=' + m.rev, { method: 'DELETE' });
        if (r.status === 409) { rerun = true; return; }
        if (!r.ok) throw new Error('delete failed (' + r.status + ')');
        await idbDel('syncdel:' + id); await clearSt(id);
        return;
      }
      // it was changed on another device after you deleted it here: the change wins, the project comes back
      await idbDel('syncdel:' + id);
      const f = await fetchRemote(id);
      await applyRemote(f.site, f.rev, true);
      return;
    }
    if (!m || m.deleted) { if (st) await clearSt(id); return; }
    const f = await fetchRemote(id); // a project from another device
    await applyRemote(f.site, f.rev, true);
    return;
  }

  if (pending) await idbDel('syncdel:' + id);
  if (!m) { await upload(local, 0); return; } // new here (or the server was reset): send it

  if (m.deleted) {
    if (!st) { await upload(local, m.rev); return; }
    if (local.updatedAt === st.base) {
      if (open) { useSync.setState((s) => ({ waiting: s.waiting + 1 })); return; }
      await removeLocal(id); // deleted on another device and not changed here
      return;
    }
    await upload(local, m.rev); // changed here after it was deleted elsewhere: the change wins
    return;
  }

  if (!st && m.updatedAt === local.updatedAt) { await setSt(id, { rev: m.rev, base: local.updatedAt }); return; } // same project, already identical
  const dirty = !st || local.updatedAt !== st.base;
  const remoteChanged = !st || m.rev !== st.rev;
  if (!dirty && !remoteChanged) return;
  if (dirty && !remoteChanged) { await upload(local, st!.rev); return; }
  if (open) { useSync.setState((s) => ({ waiting: s.waiting + 1 })); return; } // never swap a project while you edit it
  if (!dirty) { const f = await fetchRemote(id); await applyRemote(f.site, f.rev, false); return; }
  await resolveConflict(local, id);
}

async function cycle() {
  const { enabled, available } = useSync.getState();
  if (!enabled || !available) return;
  useSync.setState({ waiting: 0 });
  let items: Meta[];
  try {
    const r = await api('/list');
    if (!r.ok) throw new Error('list ' + r.status);
    items = (await r.json()).items as Meta[];
  } catch {
    useSync.setState({ mode: 'offline', msg: 'Cannot reach your server. Will retry.' });
    return;
  }
  const remote = new Map(items.map((m) => [m.id, m]));
  const ids = new Set<string>([...remote.keys(), ...sites().map((s) => s.id)]);
  try {
    for (const k of await idbKeys()) {
      const s = String(k);
      if (s.startsWith('syncdel:')) ids.add(s.slice(8));
    }
  } catch { /* ignore */ }
  let errors = 0, last = '';
  for (const id of ids) {
    try { await one(id, remote.get(id)); } catch (e: any) {
      if (e instanceof NetErr) { useSync.setState({ mode: 'offline', msg: 'Lost the connection. Will retry.' }); return; }
      errors++; last = e?.message || 'sync problem';
    }
  }
  useSync.setState({ mode: errors ? 'error' : 'idle', last: Date.now(), msg: errors ? last : '' });
}

let running = false;
export async function syncNow() {
  const { enabled, available } = useSync.getState();
  if (!enabled || !available) return;
  if (running) { rerun = true; return; }
  running = true;
  tally = { added: 0, updated: 0, removed: 0, copies: 0 };
  try {
    for (let pass = 0; pass < 4; pass++) { rerun = false; await cycle(); if (!rerun) break; }
  } finally {
    running = false;
  }
  const t = tally;
  const parts: string[] = [];
  if (t.added) parts.push(`${t.added} new project${t.added > 1 ? 's' : ''}`);
  if (t.updated) parts.push(`${t.updated} updated`);
  if (t.removed) parts.push(`${t.removed} removed (deleted on another device)`);
  if (t.copies) parts.push(`${t.copies} older copy saved. Check your projects`);
  if (parts.length) useStore.getState().notify('☁ Sync: ' + parts.join(', '));
}

let timer: any;
const soon = (ms: number) => { clearTimeout(timer); timer = setTimeout(() => { syncNow(); }, ms); };

export function setSyncEnabled(on: boolean) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
  const { available } = useSync.getState();
  useSync.setState({ enabled: on, mode: !available ? 'unavailable' : on ? 'idle' : 'off', msg: '' });
  if (on) syncNow();
}

let started = false;
let lastPing = 0;
export async function startSync() {
  if (started) return;
  started = true;
  let enabled = true;
  try { enabled = localStorage.getItem(KEY) !== 'off'; } catch { /* ignore */ }
  useSync.setState({ enabled });
  const probe = async () => {
    lastPing = Date.now();
    const ok = await ping();
    const wasAvail = useSync.getState().available;
    useSync.setState({ available: ok });
    if (!ok) { if (!wasAvail) useSync.setState({ mode: 'unavailable' }); else useSync.setState({ mode: 'offline', msg: 'Cannot reach your server. Will retry.' }); return false; }
    if (!wasAvail) useSync.setState({ mode: useSync.getState().enabled ? 'idle' : 'off' });
    return true;
  };
  syncHooks.saved = () => soon(SAVE_DELAY);
  syncHooks.closed = () => soon(300);
  syncHooks.deleted = async (id: string) => {
    const st = await getSt(id);
    if (st) await idbSet('syncdel:' + id, { rev: st.rev });
    soon(300);
  };
  const tick = async () => {
    if (document.visibilityState !== 'visible') return;
    if (!useSync.getState().available) { if (Date.now() - lastPing > 60000) await probe(); }
    if (useSync.getState().available) syncNow();
  };
  if (await probe()) syncNow();
  setInterval(tick, POLL_MS);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('focus', tick);
  window.addEventListener('online', () => { lastPing = 0; tick(); });
}

/* ---------- Server space: usage, cleanup and optional server limits ---------- */
export interface ServerLimits { maxMb: number; maxTotalMb: number; keepHistory: number; minFreeMb: number }
export interface ServerStats {
  limits: ServerLimits;
  bounds: Record<keyof ServerLimits, [number, number]>;
  free: number | null;
  projectBytes: number;
  historyBytes: number;
  removedProjects: number;
  projects: { id: string; name: string; size: number; hist: number; histCount: number; updatedAt: number }[];
}
async function jsonCall<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await api(path, init);
  if (!r.ok) throw new Error('The server said ' + r.status);
  return (await r.json()) as T;
}
export const serverStats = () => jsonCall<ServerStats>('/stats');
export const serverClean = () => jsonCall<{ freed: number; purged: number }>('/clean', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
export const serverConfig = (o: Partial<ServerLimits>) => jsonCall<{ limits: ServerLimits }>('/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
