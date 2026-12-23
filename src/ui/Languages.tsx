import { useMemo, useState } from 'react';
import { aiConfigured } from '../lib/ai';
import { translateInto } from '../lib/autotr';
import { LANG_CODE, LANG_PRESETS, allLangs, collectStrings, isStale, mainLang, pendingItems, trStats, uiItems, type TrItem } from '../lib/i18n';
import { useStore } from '../lib/store';
import type { Site } from '../types';
import { askConfirm } from './confirm';
import { Field, Modal } from './common';

/** One editable row: the main-language text for reference, and the translation box. */
export function TrRow({ item, lang, value, onChange, stale }: { item: TrItem; lang: string; value: string; onChange: (v: string) => void; stale?: boolean }) {
  const id = 'tr-' + item.key.replace(/[^a-z0-9]/gi, '_');
  return (
    <div className="trrow">
      <label htmlFor={id}><span>{item.label}</span>{stale && <em className="stale"> · main text changed, please update</em>}</label>
      <p className="trsrc" lang={undefined}>{item.source}</p>
      {item.long ? (
        <textarea id={id} lang={lang} rows={3} value={value} placeholder="Translation" onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} lang={lang} value={value} placeholder="Translation" onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

/** Translation boxes for one section (shown in the right panel while a translation language is selected). */
export function SectionTranslate({ sid }: { sid: string }) {
  const site = useStore((s) => s.site)!;
  const lang = useStore((s) => s.editLang);
  const setTr = useStore((s) => s.setTr);
  const items = useMemo(() => collectStrings(site).filter((i) => i.key.startsWith(sid + '|')), [site, sid]);
  const l = allLangs(site).find((x) => x.code === lang);
  return (
    <div className="panel-body trsec">
      <p className="tip">You are translating into <b>{l?.name || lang}</b>. Click the text on the page to type, or use the boxes below. Pictures, links and layout are changed in {allLangs(site)[0].name}.</p>
      {items.length === 0 && <p className="tip">This section has no text to translate.</p>}
      {items.map((i) => <TrRow key={i.key} item={i} lang={lang} value={site.tr?.[lang]?.[i.key] || ''} stale={isStale(site, lang, i)} onChange={(v) => setTr(lang, i.key, v, i.source)} />)}
    </div>
  );
}

type Tab = 'langs' | string;

function KeyHelp({ openSettings }: { openSettings: () => void }) {
  return (
    <div className="tip keyhelp">
      <b>Get an AI key (about 2 minutes)</b>
      <ol>
        <li>Open <b>openrouter.ai</b> and sign in.</li>
        <li>Go to <b>Keys</b> and tap <b>Create key</b>. Copy it.</li>
        <li>Add a little credit, or pick one of its free models (they have limits).</li>
        <li>Paste the key in <button className="link" onClick={openSettings}>Settings</button>. It stays on this device.</li>
      </ol>
      <span>Until then you can type every translation yourself.</span>
    </div>
  );
}

export function LanguagesModal({ onClose, openSettings }: { onClose: () => void; openSettings: () => void }) {
  const site = useStore((s) => s.site)!;
  const settings = useStore((s) => s.settings);
  const { addLang, removeLang, setTr, setTrMany, clearTr, setUiText, setEditLang, notify } = useStore.getState();
  const [tab, setTab] = useState<Tab>('langs');
  const [custom, setCustom] = useState(false);
  const [cc, setCc] = useState({ code: '', label: '', name: '', rtl: false });
  const [onlyMissing, setOnlyMissing] = useState(true);
  const [busy, setBusy] = useState<null | { done: number; total: number }>(null);
  const [stop, setStop] = useState(false);
  const [err, setErr] = useState('');
  const main = mainLang(site);
  const langs = allLangs(site);
  const extra = langs.slice(1);
  const free = LANG_PRESETS.filter((p) => !langs.some((l) => l.code === p.code));
  const cur = extra.find((l) => l.code === tab);

  const items = useMemo(() => (cur ? [...collectStrings(site), ...uiItems(site)] : []), [site, cur]);
  const tr = (cur && site.tr?.[cur.code]) || {};
  const pend = useMemo(() => (cur ? new Set(pendingItems(site, cur.code, items).map((i) => i.key)) : new Set<string>()), [site, cur, items]);
  const shown = onlyMissing ? items.filter((i) => pend.has(i.key)) : items;
  const groups = useMemo(() => { const g = new Map<string, TrItem[]>(); shown.forEach((i) => (g.get(i.group) || g.set(i.group, []).get(i.group)!).push(i)); return [...g.entries()]; }, [shown]);

  const keyHelp = 'Add your OpenRouter or Claude key in Settings first (see the steps below).';
  /** Translate one language with the AI. `lang` is passed in because a language may have just been added. */
  const runAi = async (lang: { code: string; name: string }, all: boolean, intro = '') => {
    if (!aiConfigured(settings)) { setErr(keyHelp); return; }
    const s = useStore.getState().site!;
    const every = [...collectStrings(s), ...uiItems(s)];
    const todo = all ? every : pendingItems(s, lang.code, every);
    if (!todo.length) { notify('Everything is already translated.'); return; }
    const chars = todo.reduce((n, i) => n + i.source.length, 0);
    const ok = await askConfirm({
      title: `${intro}Translate ${todo.length} texts into ${lang.name}?`,
      body: `About ${chars.toLocaleString()} characters will be sent to your ${settings.aiProvider === 'openrouter' ? 'OpenRouter' : 'Claude'} account, and it uses your own AI credit. Nothing else is sent. ${all ? 'This replaces texts you already translated. ' : ''}You can still edit every text by hand afterwards.`,
      confirmLabel: 'Translate',
    });
    if (!ok) return;
    setErr(''); setStop(false); setBusy({ done: 0, total: todo.length });
    let stopped = false;
    try {
      const got = await translateInto(settings, s, lang, todo, (fin, total) => setBusy({ done: fin, total }), () => { stopped = stopRef.stop; return stopRef.stop; });
      notify(stopped ? 'Stopped. What was translated is saved.' : `Translated ${got} of ${todo.length} texts. Please read them once.`);
    } catch (e: any) {
      setErr(String(e.message || e) + ' What was translated before the error is saved.');
    }
    stopRef.stop = false; setBusy(null);
  };
  const stopRef = useMemo(() => ({ stop: false }), []);

  const doAdd = (p: { code: string; label: string; name: string; rtl?: boolean }) => {
    if (!LANG_CODE.test(p.code)) { setErr('Use a short language code like si, ta or fr.'); return; }
    addLang(p); setErr(''); setCustom(false); setCc({ code: '', label: '', name: '', rtl: false }); setTab(p.code);
    if (aiConfigured(settings)) setTimeout(() => runAi({ code: p.code, name: p.name }, false, 'Language added. '), 50);
  };
  const doRemove = async (code: string, name: string) => {
    const n = Object.keys(site.tr?.[code] || {}).length;
    const ok = await askConfirm({ title: `Remove ${name}?`, body: `The ${name} version of the site and its ${n} translated texts will be deleted. Your main language is not touched.`, confirmLabel: 'Remove language', danger: true });
    if (ok) { removeLang(code); setTab('langs'); }
  };

  return (
    <Modal title="Languages" onClose={onClose} wide>
      <div className="langtabs" role="tablist" aria-label="Languages">
        <button role="tab" aria-selected={tab === 'langs'} className={tab === 'langs' ? 'on' : ''} onClick={() => setTab('langs')}>All languages</button>
        {extra.map((l) => <button key={l.code} role="tab" aria-selected={tab === l.code} className={tab === l.code ? 'on' : ''} onClick={() => setTab(l.code)}>{l.name}</button>)}
        <button role="tab" aria-selected={tab === 'ui'} className={tab === 'ui' ? 'on' : ''} onClick={() => setTab('ui')}>Small texts</button>
      </div>
      {err && <p className="tip warn" role="alert">{err}</p>}

      {tab === 'langs' && (
        <div className="langlist">
          <p className="tip">Your site is written in <b>{langs[0].name}</b>. Add more languages: visitors get a language switcher in the menu, and every language gets its own page address (for example <code>/si/</code>), which is good for Google.</p>
          <ul className="lrows">
            <li><b>{langs[0].name}</b> <span className="mut">main language ({main})</span></li>
            {extra.map((l) => {
              const st = trStats(site, l.code);
              const pct = st.total ? Math.round((st.done / st.total) * 100) : 0;
              return (
                <li key={l.code}>
                  <span><b>{l.name}</b> <span className="mut">{l.label} · {l.code}{l.rtl ? ' · right-to-left' : ''}</span></span>
                  <span className="lpct" role="img" aria-label={`${pct} percent translated`}><i style={{ width: pct + '%' }} /></span>
                  <span className="mut">{st.done}/{st.total}</span>
                  <button className="btn sm" onClick={() => setTab(l.code)}>Translate</button>
                  <button className="btn sm ghost" onClick={() => { setEditLang(l.code); onClose(); }}>Edit on page</button>
                  <button className="btn sm ghost danger" onClick={() => doRemove(l.code, l.name)}>Remove</button>
                </li>
              );
            })}
          </ul>
          {extra.length < 6 && !custom && (
            <div className="addlang">
              <Field label="Add a language">
                <select value="" aria-label="Add a language" onChange={(e) => { const p = LANG_PRESETS.find((x) => x.code === e.target.value); if (p) doAdd(p); else if (e.target.value === '_') setCustom(true); }}>
                  <option value="">Choose…</option>
                  {free.map((p) => <option key={p.code} value={p.code}>{p.name} ({p.label})</option>)}
                  <option value="_">Other language…</option>
                </select>
              </Field>
            </div>
          )}
          {custom && (
            <div className="addlang">
              <Field label="Language code" hint="Short code, like sv or no"><input value={cc.code} onChange={(e) => setCc({ ...cc, code: e.target.value.trim().toLowerCase() })} /></Field>
              <Field label="Name in English"><input value={cc.name} onChange={(e) => setCc({ ...cc, name: e.target.value })} placeholder="Swedish" /></Field>
              <Field label="Name as written in that language" hint="Shown in the language switcher"><input value={cc.label} onChange={(e) => setCc({ ...cc, label: e.target.value })} placeholder="Svenska" /></Field>
              <label className="switch"><input type="checkbox" checked={cc.rtl} onChange={(e) => setCc({ ...cc, rtl: e.target.checked })} /><i /> <span>Written right to left</span></label>
              <div className="row-actions"><button className="btn primary sm" onClick={() => doAdd(cc)}>Add language</button><button className="btn ghost sm" onClick={() => setCustom(false)}>Cancel</button></div>
            </div>
          )}
          <label className="switch autotr"><input type="checkbox" checked={settings.autoTranslate === true} onChange={(e) => useStore.getState().updateSettings({ autoTranslate: e.target.checked })} /><i /> <span>Translate new and changed text automatically (uses AI credit)</span></label>
          <p className="tip">{aiConfigured(settings) ? 'Off by default. When on, a few seconds after you stop typing, new or changed text is translated with your AI key (small jobs only). Translations are saved once. Visitors never use your AI.' : 'This needs an AI key. Without one, you can type every translation yourself.'}</p>
          {!aiConfigured(settings) && <KeyHelp openSettings={openSettings} />}
          {extra.some((l) => l.rtl) && <p className="tip">Right-to-left languages work, but check each page once. Some designs may need small fixes.</p>}
          {!site.siteUrl && extra.length > 0 && <p className="tip">Tip: fill in "Final website address" in the Site panel so Google can link the language versions together.</p>}
        </div>
      )}

      {cur && (
        <div className="trpane">
          <div className="trbar">
            <button className="btn primary sm" disabled={!!busy} onClick={() => runAi(cur, false)}>✨ Translate missing with AI</button>
            <button className="btn sm" disabled={!!busy} onClick={() => runAi(cur, true)}>Translate all again</button>
            {busy && <button className="btn sm ghost" onClick={() => { stopRef.stop = true; setStop(true); }} disabled={stop}>Stop</button>}
            <label className="switch"><input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} /><i /> <span>Only missing or changed</span></label>
            <button className="btn sm ghost danger" disabled={!!busy} onClick={async () => { if (await askConfirm({ title: `Clear all ${cur.name} texts?`, body: 'The language stays, but its translated texts are deleted.', confirmLabel: 'Clear', danger: true })) clearTr(cur.code); }}>Clear</button>
          </div>
          {busy && <div className="tip" role="status">Translating… {busy.done} of {busy.total}</div>}
          {!aiConfigured(settings) && <KeyHelp openSettings={openSettings} />}
          {shown.length === 0 && <p className="tip">Nothing missing. Untick "Only missing or changed" to review every text.</p>}
          {groups.map(([g, list]) => (
            <section key={g} className="trgroup"><h3>{g}</h3>{list.map((i) => <TrRow key={i.key} item={i} lang={cur.code} value={tr[i.key] || ''} stale={isStale(site, cur.code, i)} onChange={(v) => setTr(cur.code, i.key, v, i.source)} />)}</section>
          ))}
        </div>
      )}

      {tab === 'ui' && <SmallTexts site={site} setUiText={setUiText} />}
    </Modal>
  );
}

function SmallTexts({ site, setUiText }: { site: Site; setUiText: (k: string, v: string) => void }) {
  const items = uiItems(site);
  return (
    <div className="trpane">
      <p className="tip">Small built-in texts in <b>{allLangs(site)[0].name}</b>: buttons, form labels, cookie notice and the enquiry list. For other languages, translate them in that language's tab.</p>
      {items.map((i) => (
        <div className="trrow" key={i.key}>
          <label htmlFor={'ui-' + i.key}><span>{i.label}</span></label>
          {i.long ? <textarea id={'ui-' + i.key} rows={2} value={i.source} onChange={(e) => setUiText(i.key.slice(3), e.target.value)} /> : <input id={'ui-' + i.key} value={i.source} onChange={(e) => setUiText(i.key.slice(3), e.target.value)} />}
        </div>
      ))}
    </div>
  );
}
