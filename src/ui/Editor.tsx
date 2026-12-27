import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEffect, useMemo, useState } from 'react';
import { aiConfigured } from '../lib/ai';
import { BLOCKS, getBlock } from '../lib/blocks';
import type { BlockType } from '../types';
import { BONUS, DESIGN_TIPS, GUIDE, guideProgress, stepDone } from '../lib/guide';
import { GA_RE } from '../lib/legal';
import { AI_CHAT_SERVER, chatServer, pageFile, previewBundle } from '../lib/render';
import { supabaseReady } from '../lib/storage';
import { useStore } from '../lib/store';
import { SyncChip } from './SyncChip';
import type { Section } from '../types';
import { DesignPanel } from './DesignPanel';
import { AiRewrite, Inspector } from './Inspector';
import { Preview } from './Preview';
import { PublishModal } from './PublishModal';
import { SettingsModal } from './SettingsModal';
import { askConfirm, confirmRemovePage, confirmRemoveSection } from './confirm';
import { ToolsModal } from './Tools';
import { Field } from './common';
import { ChatLook } from './ChatLook';
import { LanguagesModal } from './Languages';
import { pendingTotal, useAutoTranslate } from '../lib/autotr';
import { activeLang, allLangs, localize, pendingItems } from '../lib/i18n';

type Panel = 'sections' | 'design' | 'pages' | 'site';

export function Editor() {
  const site = useStore((s) => s.site)!;
  const editLang = useStore((s) => s.editLang);
  useAutoTranslate();
  const pendHere = useMemo(() => (activeLang(site, editLang) ? pendingItems(site, editLang).length : 0), [site.pages, site.tr, site.trH, site.langs, site.ui, site.brand, editLang]); // eslint-disable-line react-hooks/exhaustive-deps
  const pend = useMemo(() => pendingTotal(site), [site.pages, site.tr, site.trH, site.langs, site.ui, site.brand]); // eslint-disable-line react-hooks/exhaustive-deps
  const closeSite = useStore((s) => s.closeSite);
  const undo = useStore((s) => s.undo);
  const redo = useStore((s) => s.redo);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const device = useStore((s) => s.device);
  const setDevice = useStore((s) => s.setDevice);
  const saving = useStore((s) => s.saving);
  const selectedId = useStore((s) => s.selectedId);
  const settings = useStore((s) => s.settings);
  const select = useStore((s) => s.select);
  const pageId = useStore((s) => s.pageId);
  const setPage = useStore((s) => s.setPage);

  const [panel, setPanel] = useState<Panel>('sections');
  const [addSignal, setAddSignal] = useState(0);
  const [modal, setModal] = useState<null | 'tools' | 'publish' | 'settings' | 'langs'>(null);
  const setEditLang = useStore((s) => s.setEditLang);
  const [aiFor, setAiFor] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('preview');

  const page = site.pages.find((p) => p.id === pageId) || site.pages[0];
  const selected = page.sections.find((s) => s.id === selectedId) || null;

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName))) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
      if (e.key === 'Delete' && selectedId) confirmRemoveSection(selectedId);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [undo, redo, selectedId]);

  const openTab = () => {
    const lc = activeLang(site, editLang);
    const html = previewBundle(site, (lc ? lc + '/' : '') + pageFile(page));
    const blob = new Blob([html], { type: 'text/html' });
    window.open(URL.createObjectURL(blob), '_blank');
  };

  const aiSection = aiFor ? page.sections.find((s) => s.id === aiFor) : null;

  return (
    <div className="editor">
      <header className="ed-top">
        <button className="btn ghost sm" onClick={closeSite} title="Back to projects" aria-label="Back to projects">←<span className="hide-s"> Projects</span></button>
        <input className="site-name" value={site.name} onChange={(e) => useStore.getState().setSiteMeta({ name: e.target.value })} aria-label="Project name" />
        <span className="save">{saving ? '☁ Syncing…' : '✓ Saved'}</span>
        <SyncChip />
        <div className="spacer" />
        <div className="seg sm devs" aria-label="Preview size">
          {([['desktop', '🖥'], ['tablet', '📱'], ['mobile', '📲']] as const).map(([d, ic]) => (
            <button key={d} className={device === d ? 'on' : ''} onClick={() => setDevice(d)} title={d}>{ic}<span className="hide-s"> {d}</span></button>
          ))}
        </div>
        {(site.langs || []).length > 0 && (
          <select className="langpick ed2" value={activeLang(site, editLang)} onChange={(e) => setEditLang(e.target.value)} aria-label="Language you are editing">
            {allLangs(site).map((l, i) => <option key={l.code} value={i === 0 ? '' : l.code}>{l.name}</option>)}
          </select>
        )}
        <button className="btn ghost sm ed2" onClick={() => setModal('langs')} title={pend ? `Languages (${pend} texts still to translate)` : 'Languages'} aria-label="Languages">🌐<span className="hide-s"> Languages</span>{pend > 0 && <i className="lbadge" aria-label={`${pend} texts to translate`}>{pend > 99 ? '99+' : pend}</i>}</button>
        <button className="btn ghost sm ed2" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)">↶</button>
        <button className="btn ghost sm ed2" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Y)">↷</button>
        <button className="btn ghost sm hide-s" onClick={openTab}>↗ Preview</button>
        <button className="btn ghost sm ed2" onClick={() => setModal('tools')} title="Tools" aria-label="Tools">🧰<span className="hide-s"> Tools</span></button>
        <button className="btn primary sm" onClick={() => setModal('publish')}>🚀 Export</button>
      </header>

      <div className="mtabs">
        <button className={mobileTab === 'edit' ? 'on' : ''} onClick={() => setMobileTab('edit')}>✏️ Edit</button>
        <button className={mobileTab === 'preview' ? 'on' : ''} onClick={() => setMobileTab('preview')}>👁 Preview</button>
      </div>

      <div className={'ed-body m-' + mobileTab}>
        <aside className="ed-left">
          <nav className="ptabs">
            {([['sections', '☰', 'Sections'], ['design', '🎨', 'Design'], ['pages', '📄', 'Pages'], ['site', '⚙', 'Site']] as const).map(([k, ic, l]) => (
              <button key={k} className={panel === k ? 'on' : ''} onClick={() => setPanel(k)}><span>{ic}</span>{l}</button>
            ))}
          </nav>
          <div className="ed-left-body">
            {panel === 'sections' && <SectionsPanel onEdit={() => setMobileTab('edit')} addSignal={addSignal} />}
            {panel === 'design' && <DesignPanel />}
            {panel === 'pages' && <PagesPanel />}
            {panel === 'site' && <SitePanel openSettings={() => setModal('settings')} />}
          </div>
        </aside>

        <main className="ed-center">
          {site.pages.length > 1 && (
            <div className="page-tabs">
              {localize(site, editLang).pages.map((p) => <button key={p.id} className={p.id === page.id ? 'on' : ''} onClick={() => setPage(p.id)}>{p.name}</button>)}
            </div>
          )}
          {pendHere > 0 && (
            <div className="trnote" role="status">
              <span>Some texts are not in {allLangs(site).find((l) => l.code === editLang)?.name} yet, so they show in {allLangs(site)[0].name}.</span>
              <button className="btn sm" onClick={() => setModal('langs')}>Translate now</button>
            </div>
          )}
          <Preview onAiSection={(id) => setAiFor(id)} />
        </main>

        <aside className={'ed-right' + (selected ? ' has' : '')}>
          {selected ? (
            <Inspector key={selected.id} section={selected} />
          ) : (
            <div className="insp-empty">
              <div className="em">👆</div>
              <b>Select a section</b>
              <p>Click any section in the preview or in the list to edit its content and settings. Click text to type directly.</p>
              <button className="btn sm" onClick={() => { setPanel('sections'); setMobileTab('edit'); setAddSignal((n) => n + 1); }}>＋ Add a section</button>
            </div>
          )}
          {selected && <button className="close-insp" onClick={() => select(null)}>Done</button>}
        </aside>
      </div>

      {modal === 'tools' && <ToolsModal onClose={() => setModal(null)} />}
      {modal === 'langs' && <LanguagesModal onClose={() => setModal(null)} openSettings={() => setModal('settings')} />}
      {modal === 'publish' && <PublishModal onClose={() => setModal(null)} openSettings={() => setModal('settings')} />}
      {modal === 'settings' && <SettingsModal onClose={() => setModal(null)} />}
      {aiSection && <AiRewrite section={aiSection} onClose={() => setAiFor(null)} configured={aiConfigured(settings)} />}
    </div>
  );
}

function SortableRow({ s, active, onClick, dropPos, onDragOver, onDrop }: { s: Section; active: boolean; onClick: () => void; dropPos?: 'before' | 'after' | null; onDragOver?: (e: React.DragEvent<HTMLLIElement>) => void; onDrop?: (e: React.DragEvent<HTMLLIElement>) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: s.id });
  const def = getBlock(s.type);
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }} onDragOver={onDragOver} onDrop={onDrop} className={'srow' + (dropPos ? ' drop-' + dropPos : '') + (active ? ' on' : '') + (s.props.hidden ? ' hidden' : '')}>
      <button className="grip" {...attributes} {...listeners} aria-label={`Drag ${def.label}`} title="Drag to reorder">⠿</button>
      <button className="srow-main" onClick={onClick}>
        <span className="ic">{def.icon}</span>
        <span className="tx"><b>{def.label}</b><small>{String(s.props.title || s.props.brand || s.props.eyebrow || '').slice(0, 34)}</small></span>
        {s.props.hidden && <em>hidden</em>}
      </button>
    </li>
  );
}

function SectionsPanel({ onEdit, addSignal = 0 }: { onEdit: () => void; addSignal?: number }) {
  const page = useStore((s) => s.curPage())!;
  const selectedId = useStore((s) => s.selectedId);
  const select = useStore((s) => s.select);
  const reorder = useStore((s) => s.reorder);
  const add = useStore((s) => s.addSection);
  const site = useStore((s) => s.site)!;
  const setMeta = useStore((s) => s.setSiteMeta);
  const [adding, setAdding] = useState(false);
  const [dropAt, setDropAt] = useState<{ id: string; pos: 'before' | 'after' } | null>(null);
  useEffect(() => { if (addSignal > 0) setAdding(true); }, [addSignal]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const ids = useMemo(() => page.sections.map((s) => s.id), [page.sections]);
  const onEnd = (e: DragEndEvent) => e.over && reorder(String(e.active.id), String(e.over.id));

  return (
    <div className="panel-body">
      {site.guide && <Coach onAdd={(t) => { add(t); onEdit(); }} onHide={() => setMeta({ guide: false })} />}
      <div className="panel-h">
        <h3>{page.name} sections</h3>
        <button className="btn sm primary" onClick={() => setAdding(!adding)}>{adding ? '✕ Close' : '＋ Add'}</button>
      </div>
      {adding && <p className="muted small dnd-tip">Click a block to add it, or drag it onto the page preview or the list below.</p>}
      {adding && (
        <div className="block-grid">
          {BLOCKS.map((b) => (
            <button key={b.type} className="block-card" draggable onDragStart={(e) => { e.dataTransfer.setData('application/x-ds-block', b.type); e.dataTransfer.setData('text/plain', 'dinisite-block:' + b.type); e.dataTransfer.effectAllowed = 'copy'; }} title="Click to add, or drag onto the page" onClick={() => { add(b.type); setAdding(false); onEdit(); }}>
              <span>{b.icon}</span><b>{b.label}</b><small>{b.desc}</small>
            </button>
          ))}
        </div>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ul className="slist" onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropAt(null); }}>
            {page.sections.map((s, i) => (
              <SortableRow key={s.id} s={s} active={s.id === selectedId} onClick={() => { select(s.id); onEdit(); }}
                dropPos={dropAt && dropAt.id === s.id ? dropAt.pos : null}
                onDragOver={(e) => {
                  if (!Array.from(e.dataTransfer.types).includes('application/x-ds-block')) return;
                  e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
                  const r = e.currentTarget.getBoundingClientRect();
                  setDropAt({ id: s.id, pos: e.clientY < r.top + r.height / 2 ? 'before' : 'after' });
                }}
                onDrop={(e) => {
                  const t = e.dataTransfer.getData('application/x-ds-block') as BlockType;
                  setDropAt(null);
                  if (!t || !BLOCKS.some((b) => b.type === t)) return;
                  e.preventDefault();
                  const r = e.currentTarget.getBoundingClientRect();
                  const after = e.clientY >= r.top + r.height / 2;
                  const prev = after ? s : page.sections[i - 1] || page.sections[0];
                  add(t, prev?.id ?? null); setAdding(false); onEdit();
                }} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {!page.sections.length && <p className="muted">This page is empty. Click “Add” to place your first section.</p>}
    </div>
  );
}

function PagesPanel() {
  const site = useStore((s) => s.site)!;
  const pageId = useStore((s) => s.pageId);
  const setPage = useStore((s) => s.setPage);
  const addPage = useStore((s) => s.addPage);
  const removePage = useStore((s) => s.removePage);
  const dupPage = useStore((s) => s.duplicatePage);
  const updatePage = useStore((s) => s.updatePage);
  const [name, setName] = useState('');
  const page = site.pages.find((p) => p.id === pageId) || site.pages[0];
  const isHome = page.id === site.pages[0].id;
  const titleLen = page.title.length, descLen = page.description.length;

  return (
    <div className="panel-body">
      <h3>Pages</h3>
      <ul className="plist">
        {site.pages.map((p, i) => (
          <li key={p.id} className={p.id === page.id ? 'on' : ''}>
            <button onClick={() => setPage(p.id)}>{p.name}<small>{i === 0 ? 'index.html (home)' : p.slug + '.html'}</small></button>
          </li>
        ))}
      </ul>
      <div className="urlrow">
        <input placeholder="New page name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && name.trim()) { addPage(name.trim()); setName(''); } }} />
        <button className="btn sm" disabled={!name.trim()} onClick={() => { addPage(name.trim()); setName(''); }}>Add</button>
      </div>
      <p className="muted small">Tip: set a navigation to “Pages of this site” to link all pages automatically.</p>

      <h3>“{page.name}” — SEO</h3>
      <Field label="Menu / page name"><input value={page.name} onChange={(e) => updatePage(page.id, { name: e.target.value })} /></Field>
      {!isHome && <Field label="Address (slug)" hint={`Published as ${page.slug}.html`}><input value={page.slug} onChange={(e) => updatePage(page.id, { slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-') })} /></Field>}
      {site.aiChat?.on && (
        <Field label="AI chat on this page" hint="A portfolio name from your dashboard, e.g. tea. Empty = all topics.">
          <input value={page.chat === 'off' ? '' : page.chat || ''} disabled={page.chat === 'off'} autoCapitalize="off" aria-label="Chat topic" onChange={(e) => updatePage(page.id, { chat: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} />
        </Field>
      )}
      {site.aiChat?.on && <label className="switch"><input type="checkbox" checked={page.chat !== 'off'} onChange={(e) => updatePage(page.id, { chat: e.target.checked ? '' : 'off' })} /><i /> <span>Show chat on this page</span></label>}
      <Field label={`Search title (${titleLen}/60)`}><input value={page.title} onChange={(e) => updatePage(page.id, { title: e.target.value })} /></Field>
      <Field label={`Search description (${descLen}/160)`}><textarea rows={3} value={page.description} onChange={(e) => updatePage(page.id, { description: e.target.value })} /></Field>
      <div className={'serp'}>
        <small>Google preview</small>
        <b>{page.title || 'Page title'}</b>
        <span>{(site.siteUrl || 'https://yoursite.com') + '/' + (page.slug ? page.slug + '.html' : '')}</span>
        <p>{page.description || 'Add a description so people know what to expect.'}</p>
      </div>
      <div className="row-btns2">
        <button className="btn sm ghost" onClick={() => dupPage(page.id)}>⧉ Duplicate page</button>
        {!isHome && <button className="btn sm ghost danger" onClick={() => confirmRemovePage(page.id)}>🗑 Delete page</button>}
      </div>
    </div>
  );
}

function SitePanel({ openSettings }: { openSettings: () => void }) {
  const site = useStore((s) => s.site)!;
  const settings = useStore((s) => s.settings);
  const setBrand = useStore((s) => s.setBrand);
  const setMeta = useStore((s) => s.setSiteMeta);
  const addPrivacy = useStore((s) => s.addPrivacyPage);
  const refreshPrivacy = useStore((s) => s.refreshPrivacy);
  const b = site.brand;
  const sbOk = supabaseReady(settings);
  return (
    <div className="panel-body">
      <h3>Brand & contact</h3>
      <Field label="Business name"><input value={b.name} onChange={(e) => setBrand({ name: e.target.value })} /></Field>
      <Field label="Tagline"><input value={b.tagline} onChange={(e) => setBrand({ tagline: e.target.value })} /></Field>
      <Field label="Email"><input type="email" value={b.email} onChange={(e) => setBrand({ email: e.target.value })} /></Field>
      <Field label="Phone"><input value={b.phone} onChange={(e) => setBrand({ phone: e.target.value })} /></Field>
      <Field label="WhatsApp number" hint="Country code, digits only"><input value={b.whatsapp} onChange={(e) => setBrand({ whatsapp: e.target.value })} /></Field>
      <Field label="Address"><input value={b.address} onChange={(e) => setBrand({ address: e.target.value })} /></Field>

      <h3>Floating WhatsApp button</h3>
      <label className="switch">
        <input type="checkbox" checked={!!site.chat?.on} onChange={(e) => setMeta({ chat: { on: e.target.checked, side: site.chat?.side || 'right' } })} />
        <i /> <span>Show a WhatsApp button on every page</span>
      </label>
      {site.chat?.on && (
        <>
          <Field label="Side of the screen">
            <select value={site.chat.side} aria-label="Side of the screen" onChange={(e) => setMeta({ chat: { on: true, side: e.target.value === 'left' ? 'left' : 'right' } })}>
              <option value="right">Right</option>
              <option value="left">Left</option>
            </select>
          </Field>
          {!b.whatsapp.replace(/\D/g, '') && <p className="tip warn">Add your WhatsApp number above, or the button will not show.</p>}
          <p className="tip">It floats in the corner, moves up above the cookie notice, and leaves room above the footer so it never covers anything.</p>
        </>
      )}

      <h3>AI chat assistant</h3>
      <label className="switch">
        <input type="checkbox" checked={!!site.aiChat?.on} onChange={(e) => setMeta({ aiChat: { server: AI_CHAT_SERVER, business: '', side: site.chat?.side || 'right', ...site.aiChat, on: e.target.checked } })} />
        <i /> <span>Add the AI chat to this site</span>
      </label>
      {site.aiChat?.on && (
        <>
          <Field label="Business ID" hint="The ID in your dini-mcp dashboard, e.g. rison">
            <input value={site.aiChat.business} autoCapitalize="off" aria-label="Business ID" onChange={(e) => setMeta({ aiChat: { ...site.aiChat!, business: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') } })} />
          </Field>
          <Field label="Chat server">
            <input value={site.aiChat.server} autoCapitalize="off" aria-label="Chat server" onChange={(e) => setMeta({ aiChat: { ...site.aiChat!, server: e.target.value.trim() } })} />
          </Field>
          <Field label="Chat side">
            <select value={site.aiChat.side} aria-label="Chat side" onChange={(e) => setMeta({ aiChat: { ...site.aiChat!, side: e.target.value === 'left' ? 'left' : 'right' } })}>
              <option value="right">Right</option>
              <option value="left">Left</option>
            </select>
          </Field>
          <ChatLook ai={site.aiChat} set={(p) => setMeta({ aiChat: { ...site.aiChat!, ...p } })} />
          {(!site.aiChat.business || !chatServer(site.aiChat.server)) && <p className="tip warn">Add the business ID and an https:// server address, or the chat will not show.</p>}
          <p className="tip">The chat shows on the published site, not in this preview. In the dini-mcp dashboard, add this site's address under "Websites allowed". Pick a topic for each page in the Pages panel.</p>
        </>
      )}

      <h3>Website</h3>
      <Field label="Final website address" hint="Used for canonical links and sitemap, e.g. https://example.com"><input value={site.siteUrl} onChange={(e) => setMeta({ siteUrl: e.target.value.trim() })} placeholder="https://" /></Field>
      <Field label="Language code"><input value={site.lang} onChange={(e) => setMeta({ lang: e.target.value.trim() })} placeholder="en" /></Field>

      <h3>Privacy & cookies</h3>
      <label className="switch">
        <input type="checkbox" checked={!!site.legal?.banner} onChange={(e) => setMeta({ legal: { banner: e.target.checked, ga4: site.legal?.ga4 || '' } })} />
        <i /> <span>Show a cookie notice on the site</span>
      </label>
      {site.legal?.banner && (
        <Field label="Google Analytics ID (optional)" hint="Looks like G-ABC123XYZ. It only loads after a visitor presses Accept.">
          <input value={site.legal.ga4} placeholder="G-XXXXXXXXXX" onChange={(e) => setMeta({ legal: { banner: true, ga4: e.target.value.trim().toUpperCase() } })} />
        </Field>
      )}
      {site.legal?.ga4 && !GA_RE.test(site.legal.ga4) && <p className="warnbox small">That ID does not look right. It should start with G- and be followed by letters and numbers.</p>}
      <div className="row-btns2">
        <button className="btn sm" onClick={() => { addPrivacy(); }}>{site.pages.some((p) => p.legal) ? '📄 Open privacy page' : '📄 Create privacy policy page'}</button>
        {site.pages.some((p) => p.legal) && <button className="btn sm ghost" onClick={async () => { if (await askConfirm({ title: 'Replace the privacy page text?', body: 'A fresh version will be made from your settings. Your own edits to that text will be lost. You can undo this straight away with Ctrl+Z.', confirmLabel: 'Replace text' })) refreshPrivacy(); }}>↻ Refresh text</button>}
      </div>
      <p className="muted small">The policy is a plain-language template, not legal advice. Read it and have it checked for your business and country.</p>

      <h3>Where to save this project</h3>
      <div className="seg">
        <button className={site.storage === 'local' ? 'on' : ''} onClick={() => setMeta({ storage: 'local' })}>💾 This browser</button>
        <button className={site.storage === 'supabase' ? 'on' : ''} onClick={() => (sbOk ? setMeta({ storage: 'supabase' }) : openSettings())}>☁ Supabase</button>
      </div>
      {site.storage === 'supabase' && <p className="okbox small">Syncing to your Supabase database on every change.</p>}
      {!sbOk && <p className="muted small">To use Supabase, add your project URL and key in Settings → Database.</p>}
      <button className="btn sm ghost" onClick={openSettings}>⚙ Open settings</button>
    </div>
  );
}

function Coach({ onAdd, onHide }: { onAdd: (t: any) => void; onHide: () => void }) {
  const page = useStore((s) => s.curPage())!;
  const done = guideProgress(page);
  const next = GUIDE.find((g) => !stepDone(page, g));
  const [tip] = useState(() => DESIGN_TIPS[Math.floor(Math.random() * DESIGN_TIPS.length)]);
  return (
    <section className="coach" aria-label="Build coach">
      <div className="coach-h"><b>🧭 Build coach</b><span>{done}/{GUIDE.length}</span></div>
      <div className="coach-bar" role="progressbar" aria-valuemin={0} aria-valuemax={GUIDE.length} aria-valuenow={done}><i style={{ width: (done / GUIDE.length) * 100 + '%' }} /></div>
      <ol className="coach-list">
        {GUIDE.map((g) => {
          const ok = stepDone(page, g);
          return (
            <li key={g.id} className={ok ? 'ok' : g === next ? 'next' : ''}>
              <span className="tick">{ok ? '✓' : GUIDE.indexOf(g) + 1}</span>
              <div><b>{g.label}</b>{!ok && <small>{g.why} {g.tip}</small>}</div>
              {!ok && <button className="btn sm" onClick={() => onAdd(g.add)}>＋ Add</button>}
            </li>
          );
        })}
      </ol>
      {!next && (
        <div className="coach-more">
          <b>🎉 The basics are done. Level up:</b>
          <div>{BONUS.map((b) => <button key={b.add} className="btn sm ghost" title={b.tip} onClick={() => onAdd(b.add)}>＋ {b.label}</button>)}</div>
        </div>
      )}
      <p className="coach-tip">💡 {tip}</p>
      <button className="btn sm ghost" onClick={onHide}>Hide coach</button>
    </section>
  );
}
