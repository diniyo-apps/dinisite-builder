import { useRef, useState } from 'react';
import { dataBytes } from '../lib/images';
import { fitIcon } from '../lib/limits';
import { CHAT_AVATARS, CHAT_AVATAR_MAX_CHARS, chatAvatar, chatColor } from '../lib/render';
import type { AiChat } from '../types';
import { askConfirm } from './confirm';
import { Field } from './common';

const NAMES: Record<string, string> = { chat: 'Chat bubble', headset: 'Headset', robot: 'Robot', smile: 'Smile', leaf: 'Leaf', cup: 'Cup', compass: 'Compass', pin: 'Map pin' };
type Kind = '' | 'emoji' | 'upload' | (typeof CHAT_AVATARS)[number];
const kindOf = (a: string): Kind => (!a ? '' : (CHAT_AVATARS as readonly string[]).includes(a) ? (a as Kind) : /^(data:|https:)/.test(a) ? 'upload' : 'emoji');

/** Look of the floating AI chat icon: avatar, colour and greeting. Saved on the site, written to the widget script tag when exported. */
export function ChatLook({ ai, set }: { ai: AiChat; set: (p: Partial<AiChat>) => void }) {
  const saved = chatAvatar(ai.avatar);
  const [pick, setPick] = useState<Kind | null>(null);
  const kind: Kind = pick ?? kindOf(saved);
  const [emo, setEmo] = useState(kindOf(saved) === 'emoji' ? saved : '');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const color = chatColor(ai.color);
  const hasPic = kindOf(saved) === 'upload';

  const choose = async (v: string) => {
    const k = v as Kind; setErr('');
    if (hasPic && k !== 'upload' && !(await askConfirm({ title: 'Remove your chat picture?', body: 'The picture you added will be removed from this site.', confirmLabel: 'Remove', danger: true }))) return;
    setPick(k);
    if (k === '') set({ avatar: '' });
    else if (k === 'emoji') set({ avatar: emo && chatAvatar(emo) ? emo : '' });
    else if (k !== 'upload') set({ avatar: k });
    else if (!hasPic) set({ avatar: '' });
  };
  const onEmoji = (v: string) => {
    setEmo(v);
    const ok = chatAvatar(v);
    set({ avatar: ok && !(CHAT_AVATARS as readonly string[]).includes(ok) && !/^(data:|https:)/.test(ok) ? ok : '' });
  };
  const upload = async (f: File | undefined) => {
    if (!f) return; setErr(''); setBusy(true);
    try {
      const d = await fitIcon(f, hasPic ? dataBytes(saved) : 0);
      if (d.length > CHAT_AVATAR_MAX_CHARS) throw new Error(`That picture is too big for the chat icon (${Math.round(d.length / 1024)} KB). It must be under ${Math.round(CHAT_AVATAR_MAX_CHARS / 1024)} KB. Try a simpler picture.`);
      set({ avatar: d }); setPick('upload');
    } catch (e: any) { setErr(e?.message || 'Could not use that image.'); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };
  const emojiBad = kind === 'emoji' && !!emo && !chatAvatar(emo);

  return (
    <>
      <Field label="Chat icon" hint="The round button visitors tap. Pictures are cropped to a circle, so use a square one.">
        <select value={kind} aria-label="Chat icon" onChange={(e) => choose(e.target.value)}>
          <option value="">Default</option>
          {CHAT_AVATARS.map((a) => <option key={a} value={a}>{NAMES[a]}</option>)}
          <option value="emoji">One emoji</option>
          <option value="upload">My own picture</option>
        </select>
      </Field>
      {kind === 'emoji' && (
        <Field label="Emoji">
          <input value={emo} aria-label="Chat emoji" placeholder="🙂" onChange={(e) => onEmoji(e.target.value)} />
        </Field>
      )}
      {emojiBad && <p className="tip warn">Use exactly one emoji (number keycaps like 1️⃣ do not work).</p>}
      {kind === 'upload' && (
        <div className="chat-up">
          {hasPic && <img src={saved} alt="Your chat icon" width={44} height={44} style={{ borderRadius: '50%', objectFit: 'cover' }} />}
          <label className="btn sm">
            {busy ? 'Working…' : hasPic ? 'Change picture' : 'Choose a picture'}
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-label="Chat picture" hidden onChange={(e) => upload(e.target.files?.[0])} />
          </label>
        </div>
      )}
      {err && <p className="tip warn" role="alert">{err}</p>}
      <Field label="Chat colour" hint="Button and header colour. Text turns dark on light colours.">
        <div className="chat-col">
          <input type="color" value={color || '#2563eb'} aria-label="Chat colour" onChange={(e) => set({ color: e.target.value })} />
          <button type="button" className="btn sm ghost" disabled={!color} onClick={() => set({ color: '' })}>Use default colour</button>
        </div>
      </Field>
      <Field label="Greeting bubble" hint="Short text next to the icon, for example “Need help?”. Up to 40 letters. It goes away for good once a visitor opens or closes it.">
        <input value={ai.greeting || ''} maxLength={40} aria-label="Chat greeting" placeholder="No greeting" onChange={(e) => set({ greeting: e.target.value.slice(0, 40) })} />
      </Field>
    </>
  );
}
