import { useEffect } from 'react';
import { startSync } from './lib/sync';
import { useStore } from './lib/store';
import { Dashboard } from './ui/Dashboard';
import { Editor } from './ui/Editor';
import { Wizard } from './ui/Wizard';
import { Toast } from './ui/common';
import { ConfirmHost } from './ui/confirm';

export function App() {
  const ready = useStore((s) => s.ready);
  const view = useStore((s) => s.view);
  const site = useStore((s) => s.site);
  const toast = useStore((s) => s.toast);
  const init = useStore((s) => s.init);

  useEffect(() => { init(); }, [init]);
  useEffect(() => { if (ready) startSync(); }, [ready]);

  if (!ready) return <div className="boot">Loading…</div>;
  return (
    <>
      {view === 'wizard' ? <Wizard /> : view === 'editor' && site ? <Editor /> : <Dashboard />}
      <Toast msg={toast} />
      <ConfirmHost />
    </>
  );
}
