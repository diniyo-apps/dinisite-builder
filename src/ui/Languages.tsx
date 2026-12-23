import { useMemo, useState } from 'react';
import { aiConfigured, aiTranslate } from '../lib/ai';
import { LANG_CODE, LANG_PRESETS, allLangs, collectStrings, mainLang, trStats, uiItems, type TrItem } from '../lib/i18n';
import { useStore } from '../lib/store';
import type { Site } from '../types';
import { askConfirm } from './confirm';
import { Field, Modal } from './common';

/** One editable row: the main-language text for reference, and the translation box. */
export function TrRow({ item, lang, value, onChange }: { item: TrItem; lang: string; value: string; onChange: (v: string) => void }) {
  const id = 'tr-' + item.key.replace(/[^a-z0-9]/gi, '_');
  return (
    <div className="trrow">
      <label htmlFor={id}><span>{item.label}</span></label>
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
      {items.map((i) => <TrRow key={i.key} item={i} lang={lang} value={site.tr?.[lang]?.[i.key] || ''} onChange={(v) => setTr(lang, i.key, v)} />)}
    </div>
  );
}

type Tab = 'langs' | string;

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
  const shown = onlyMissing ? items.filter((i) => !(tr[i.key] || '').trim()) : items;
  const groups = useMemo(() => { const g = new Map<string, TrItem[]>(); shown.forEach((i) => (g.get(i.group) || g.set(i.group, []).get(i.group)!).push(i)); return [...g.entries()]; }, [shown]);

  const runAi = async (all: boolean) => {
    if (!cur) return;
    if (!aiConfigured(settings)) { setErr('Add your OpenRouter or Claude key in Settings first.'); return; }
    const todo = items.filter((i) => all || !(tr[i.key] || '').trim());
    if (!todo.length) { notify('Everything is already translated.'); return; }
    const chars = todo.reduce((n, i) => n + i.source.length, 0);
    const ok = await askConfirm({
      title: `Translate ${todo.length} texts into ${cur.name}?`,
      body: `About ${chars.toLocaleString()} characters will be sent to your ${settings.aiProvider === 'openrouter' ? 'OpenRouter' : 'Claude'} account, and it uses your own AI credit. Nothing else is sent. ${all ? 'This replaces texts you already translated.' : 'Texts you already translated stay as they are.'} You can edit every translation afterwards.`,
      confirmLabel: 'Translate',
    });
    if (!ok) return;
    setErr(''); setStop(false); setBusy({ done: 0, total: todo.length });
    let stopped = false;
    try {
      const got = await aiTranslate(
        settings, todo.map((i) => ({ key: i.key, text: i.source })), { code: cur.code, name: cur.name },
        { siteName: site.brand.name || site.name, sourceLang: langs[0].name },
        (done, fin, total) => { setTrMany(cur.code, done); setBusy({ done: fin, total }); },
        () => { stopped = stopRef.stop; return stopRef.stop; },
      );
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
          {extra.some((l) => l.rtl) && <p className="tip">Right-to-left languages work, but check each page once. Some designs may need small fixes.</p>}
          {!site.siteUrl && extra.length > 0 && <p className="tip">Tip: fill in "Final website address" in the Site panel so Google can link the language versions together.</p>}
        </div>
      )}

      {cur && (
        <div className="trpane">
          <div className="trbar">
            <button className="btn primary sm" disabled={!!busy} onClick={() => runAi(false)}>✨ Translate missing with AI</button>
            <button className="btn sm" disabled={!!busy} onClick={() => runAi(true)}>Translate all again</button>
            {busy && <button className="btn sm ghost" onClick={() => { stopRef.stop = true; setStop(true); }} disabled={stop}>Stop</button>}
            <label className="switch"><input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} /><i /> <span>Only missing</span></label>
            <button className="btn sm ghost danger" disabled={!!busy} onClick={async () => { if (await askConfirm({ title: `Clear all ${cur.name} texts?`, body: 'The language stays, but its translated texts are deleted.', confirmLabel: 'Clear', danger: true })) clearTr(cur.code); }}>Clear</button>
          </div>
          {busy && <div className="tip" role="status">Translating… {busy.done} of {busy.total}</div>}
          {!aiConfigured(settings) && <p className="tip">To use the AI button, add your key in <button className="link" onClick={openSettings}>Settings</button>. You can also type every translation yourself.</p>}
          {shown.length === 0 && <p className="tip">Nothing missing. Untick "Only missing" to review every text.</p>}
          {groups.map(([g, list]) => (
            <section key={g} className="trgroup"><h3>{g}</h3>{list.map((i) => <TrRow key={i.key} item={i} lang={cur.code} value={tr[i.key] || ''} onChange={(v) => setTr(cur.code, i.key, v)} />)}</section>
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
