import { syncNow, useSync } from '../lib/sync';

/** Small cloud badge. Hidden unless the sync server answers, so it never shows on hosts without sync. */
export function SyncChip() {
  const mode = useSync((s) => s.mode);
  const last = useSync((s) => s.last);
  const msg = useSync((s) => s.msg);
  const waiting = useSync((s) => s.waiting);
  if (mode === 'unavailable' || mode === 'checking') return null;
  const label = mode === 'syncing' ? 'Syncing…' : mode === 'idle' ? (waiting ? 'Update waiting' : 'Synced') : mode === 'off' ? 'Sync off' : mode === 'offline' ? 'Offline' : 'Sync problem';
  const icon = mode === 'error' ? '⚠' : mode === 'offline' ? '⚡' : '☁';
  const detail =
    mode === 'idle' ? (waiting ? 'Another device changed an open project. Close it to load the changes.' : last ? 'Last synced ' + new Date(last).toLocaleTimeString() : 'Up to date')
    : mode === 'off' ? 'Sync is turned off in Settings' : msg || label;
  return (
    <button className={'sync-chip ' + mode} onClick={() => syncNow()} title={detail + '. Press to sync now.'} aria-label={`Sync status: ${label}. ${detail}. Press to sync now.`}>
      <span aria-hidden="true">{icon}</span><span className="hide-s"> {label}</span>
    </button>
  );
}
