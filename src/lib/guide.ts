import type { BlockType, Page, Site } from '../types';
import { esc } from './util';

export interface GuideStep { id: string; label: string; types: BlockType[]; add: BlockType; why: string; tip: string; ghost: string }

/** The recommended build order for a stunning one-page site. */
export const GUIDE: GuideStep[] = [
  { id: 'nav', label: 'Navigation', types: ['nav'], add: 'nav', why: 'Helps people find their way.', tip: 'Keep it to 3 to 5 links and one clear button.', ghost: 'Logo · 3 to 5 links · one button' },
  { id: 'hero', label: 'Hero', types: ['hero'], add: 'hero', why: 'The first 5 seconds decide everything.', tip: 'One headline, one sentence, one main button. Add a strong image.', ghost: 'Big headline · one sentence · main button · image' },
  { id: 'proof', label: 'Features or highlights', types: ['features', 'bento'], add: 'bento', why: 'Shows what you offer at a glance.', tip: 'Three to five items. Short titles, one line of text each.', ghost: '3 to 5 short benefits with icons' },
  { id: 'about', label: 'About / story', types: ['about'], add: 'about', why: 'People buy from people they trust.', tip: 'Say who you are, why you started, and one thing you are proud of.', ghost: 'Your story · key points · a photo' },
  { id: 'trust', label: 'Reviews or numbers', types: ['testimonials', 'stats'], add: 'testimonials', why: 'Proof beats promises.', tip: 'Real names and roles feel more honest than long quotes.', ghost: 'Customer quotes or big proof numbers' },
  { id: 'contact', label: 'Contact', types: ['contact'], add: 'contact', why: 'Make it easy to say yes.', tip: 'Add your email or WhatsApp in Site settings so the form works.', ghost: 'Short form · email · phone' },
  { id: 'footer', label: 'Footer', types: ['footer'], add: 'footer', why: 'Finishes the page properly.', tip: 'Repeat a few links and your copyright.', ghost: 'Links · copyright line' },
];

export const BONUS: { add: BlockType; label: string; tip: string }[] = [
  { add: 'marquee', label: 'Moving text strip', tip: 'Adds energy between sections.' },
  { add: 'gallery', label: 'Gallery', tip: 'Great for photos of your work or place.' },
  { add: 'pricing', label: 'Pricing / menu', tip: 'Three plans with one highlighted.' },
  { add: 'faq', label: 'FAQ', tip: 'Answers the questions that stop people buying.' },
  { add: 'cta', label: 'Call to action', tip: 'A final push before the footer.' },
];

export const DESIGN_TIPS = [
  'Use one main colour and let white space do the work.',
  'Keep headlines short. Aim for 8 words or fewer.',
  'One main button per screen. Make its label an action ("Book a table").',
  'Use real photos of your own work or place when you can.',
  'Check the Design tab: the contrast badge should be green.',
];

export const stepDone = (page: Page, s: GuideStep) => page.sections.some((x) => s.types.includes(x.type));
export const guideProgress = (page: Page) => GUIDE.filter((s) => stepDone(page, s)).length;

/** Dashed placeholders shown in the editor preview only (never exported). */
export function ghostHtml(site: Site, page: Page): string {
  if (!site.guide) return '';
  const missing = GUIDE.filter((s) => !stepDone(page, s));
  if (!missing.length) return '';
  const first = missing[0].id;
  const items = missing.map((s, i) => {
    const n = GUIDE.indexOf(s) + 1;
    return `<button type="button" class="ghost g-${s.id}${s.id === first ? ' next' : ''}" data-add="${s.add}"><span class="g-n">${n}</span><b>${esc(s.label)}</b><small>${esc(s.ghost)}</small><i>＋ ${s.id === first ? 'Add this next' : 'Add'}</i></button>`;
  }).join('');
  const empty = page.sections.length === 0;
  return `<div class="ghost-wrap"><div class="wrap"><p class="ghost-hint"><b>${empty ? 'A blank canvas.' : 'Keep going.'}</b> ${empty ? 'Click a block below to add it with example text, then click the text to rewrite it.' : 'These blocks finish a stunning page. Add them in order.'}</p>${items}</div></div>`;
}
