import type { BlockType, Copy, Section, Settings } from '../types';
import { textPaths } from './blocks';
import { setPath } from './util';

export function aiConfigured(s: Settings): boolean {
  return s.aiProvider === 'openrouter' ? !!s.openrouterKey : !!s.claudeKey;
}

async function callAI(s: Settings, system: string, user: string, maxTokens = 2500): Promise<string> {
  if (!aiConfigured(s)) throw new Error('Add your OpenRouter or Claude API key in Settings first.');
  if (s.aiProvider === 'openrouter') {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${s.openrouterKey}`,
        'Content-Type': 'application/json',
        'X-Title': 'DiniSite Builder',
      },
      body: JSON.stringify({
        model: s.openrouterModel,
        max_tokens: maxTokens,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      }),
    });
    if (!r.ok) throw new Error(`OpenRouter error ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const j = await r.json();
    return j.choices?.[0]?.message?.content ?? '';
  }
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': s.claudeKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: s.claudeModel,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: user }],
    }),
  });
  if (!r.ok) throw new Error(`Claude error ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return (j.content || []).map((b: any) => b.text || '').join('');
}

function extractJson(text: string): any {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fence ? fence[1] : text).trim();
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end < 0) throw new Error('The AI did not return JSON. Try again.');
  return JSON.parse(raw.slice(start, end + 1));
}

export async function testAI(s: Settings): Promise<string> {
  const out = await callAI(s, 'Reply with one short word.', 'Say hello.', 30);
  return out.trim().slice(0, 60);
}

const COPY_SHAPE = `{
 "heroTitle": string (max 9 words, punchy), "heroSub": string (max 28 words), "cta": string (2-3 words), "ctaSecondary": string (2-3 words),
 "marquee": string[4] (single words),
 "features": [{"icon": one of star|bolt|shield|heart|globe|chat|chart|clock|layers|sparkles|phone|mail|pin|check|users, "title": string, "text": string (max 18 words)}] x4,
 "aboutTitle": string, "aboutText": string (max 50 words), "aboutPoints": string[3],
 "stats": [{"value": string, "label": string}] x4,
 "plans": [{"name": string, "price": string, "text": string, "features": "line1\\nline2\\nline3", "highlight": boolean}] x3,
 "testimonials": [{"quote": string, "name": string, "role": string}] x3,
 "faq": [{"q": string, "a": string}] x3,
 "ctaTitle": string, "ctaText": string
}`;

export async function aiCopy(
  s: Settings,
  info: { name: string; type: string; description: string; audience?: string; tone?: string; language?: string; location?: string },
): Promise<Copy> {
  const system =
    'You are an expert conversion copywriter for small business websites. Write honest, specific, human copy. No hype words like "revolutionary". Never invent awards, statistics or real customer names: use clearly generic placeholders for testimonials and stats. Reply with ONLY valid JSON.';
  const user = `Business: ${info.name}
Type: ${info.type}
What they do: ${info.description || 'n/a'}
Location: ${info.location || 'n/a'}
Audience: ${info.audience || 'general'}
Tone: ${info.tone || 'friendly and professional'}
Language: ${info.language || 'English'}

Return JSON exactly in this shape:
${COPY_SHAPE}`;
  const out = await callAI(s, system, user, 3500);
  const j = extractJson(out);
  return j as Copy;
}

/** Rewrite every text field of one section; returns new props. */
export async function aiRewriteSection(s: Settings, sec: Section, instruction: string, siteName: string): Promise<Record<string, any>> {
  const paths = textPaths(sec);
  if (!paths.length) throw new Error('This section has no text to rewrite.');
  const map: Record<string, string> = {};
  paths.forEach((p) => (map[p.path] = p.value));
  const system =
    'You edit website copy. You receive a JSON object mapping field paths to text. Return ONLY a JSON object with the SAME keys and rewritten text values, following the instruction. Keep meaning and facts; do not invent claims. Keep similar length unless asked.';
  const user = `Website: ${siteName}\nInstruction: ${instruction}\n\n${JSON.stringify(map, null, 1)}`;
  const out = await callAI(s, system, user, 3000);
  const j = extractJson(out);
  const next = JSON.parse(JSON.stringify(sec.props));
  for (const p of paths) {
    if (typeof j[p.path] === 'string' && j[p.path].trim()) setPath(next, p.path, j[p.path].trim());
  }
  return next;
}

export interface StructureAdvice {
  sections: BlockType[];
  extraPages: ('about' | 'services' | 'contact')[];
  hero: 'center' | 'split';
  reasons: Record<string, string>;
  summary: string;
}

const PICKABLE: BlockType[] = ['hero', 'marquee', 'features', 'bento', 'about', 'stats', 'pricing', 'gallery', 'testimonials', 'faq', 'cta', 'contact'];
const ORDER: BlockType[] = ['hero', 'marquee', 'features', 'bento', 'about', 'stats', 'pricing', 'gallery', 'testimonials', 'faq', 'cta', 'contact'];

/** Clean up whatever the AI said so the wizard can trust it. Exported for tests. */
export function sanitizeStructure(j: any): StructureAdvice {
  const raw: any[] = Array.isArray(j?.sections) ? j.sections : [];
  const reasons: Record<string, string> = {};
  const picked: BlockType[] = [];
  for (const r of raw) {
    const type = String(typeof r === 'string' ? r : r?.type || '').toLowerCase().trim() as BlockType;
    if (!PICKABLE.includes(type) || picked.includes(type)) continue;
    picked.push(type);
    const why = typeof r === 'object' && r?.why ? String(r.why).slice(0, 140) : '';
    if (why) reasons[type] = why;
  }
  if (!picked.includes('hero')) picked.unshift('hero');
  if (picked.length < 3) throw new Error('The AI gave too few sections. Try again with more detail.');
  const sections = ORDER.filter((t) => picked.includes(t)).slice(0, 10);
  const extra = (Array.isArray(j?.extraPages) ? j.extraPages : [])
    .map((x: any) => String(x).toLowerCase().trim())
    .filter((x: string, i: number, a: string[]) => ['about', 'services', 'contact'].includes(x) && a.indexOf(x) === i) as StructureAdvice['extraPages'];
  return {
    sections,
    extraPages: extra,
    hero: j?.hero === 'split' ? 'split' : 'center',
    reasons,
    summary: typeof j?.summary === 'string' ? j.summary.slice(0, 220) : '',
  };
}

export async function aiStructure(
  s: Settings,
  info: { name: string; type: string; description: string; goal?: string },
): Promise<StructureAdvice> {
  const system =
    'You are a senior website strategist for small businesses. Plan the structure of a one-page website (plus optional extra pages). Choose only from the allowed section types, in a sensible order for conversion. Be practical: most sites need 5 to 8 sections. Return ONLY JSON.';
  const user = `Business: ${info.name || 'n/a'}
Type: ${info.type}
What they do and who they serve: ${info.description || 'n/a'}
Main goal of the site: ${info.goal || 'get enquiries'}

Allowed section types: ${PICKABLE.join(', ')}
Allowed extra pages: about, services, contact

Return JSON exactly in this shape:
{"summary": string (one sentence, max 25 words), "hero": "center" | "split", "sections": [{"type": one of the allowed section types, "why": string (max 14 words)}], "extraPages": string[]}`;
  const out = await callAI(s, system, user, 900);
  return sanitizeStructure(extractJson(out));
}

/**
 * Translate website texts into another language. Sends the texts in small batches so a long site does not hit the AI's limits.
 * `onBatch` is called after each batch so progress is saved even if a later batch fails.
 */
export async function aiTranslate(
  s: Settings,
  items: { key: string; text: string }[],
  target: { code: string; name: string },
  info: { siteName: string; sourceLang: string },
  onBatch: (done: Record<string, string>, finished: number, total: number) => void,
  shouldStop: () => boolean = () => false,
): Promise<number> {
  const system =
    `You translate website text from ${info.sourceLang} into ${target.name} (language code ${target.code}). You receive a JSON object that maps ids to text. Return ONLY a JSON object with the SAME ids and the translated text as values. ` +
    'Rules: keep brand names, product names, people names, numbers, prices, emails, phone numbers and web addresses as they are. Keep line breaks. Do not add or remove ideas. Use natural, friendly, correct wording a local business would use. No explanations and no notes.';
  const batches: { key: string; text: string }[][] = [];
  let cur: { key: string; text: string }[] = [], chars = 0;
  for (const it of items) {
    if (cur.length >= 25 || (chars + it.text.length > 3500 && cur.length)) { batches.push(cur); cur = []; chars = 0; }
    cur.push(it); chars += it.text.length;
  }
  if (cur.length) batches.push(cur);
  let finished = 0, got = 0;
  for (const b of batches) {
    if (shouldStop()) break;
    const map: Record<string, string> = {};
    b.forEach((it, i) => (map['t' + i] = it.text));
    const user = `Website: ${info.siteName}\n\n${JSON.stringify(map, null, 1)}`;
    let j: any = null;
    for (let attempt = 0; attempt < 2 && !j; attempt++) {
      try { j = extractJson(await callAI(s, system, user, 4000)); } catch (e: any) { if (attempt === 1 || /key|error \d/i.test(String(e.message))) throw e; }
    }
    const out: Record<string, string> = {};
    b.forEach((it, i) => {
      const v = j?.['t' + i];
      if (typeof v === 'string' && v.trim() && v.length <= it.text.length * 6 + 80) out[it.key] = v.trim();
    });
    got += Object.keys(out).length;
    finished += b.length;
    onBatch(out, finished, items.length);
  }
  return got;
}
