import type { Site } from '../types';
import { dataBytes, optimizeDataUrl, optimizeFile, type OptimizedImage } from './images';
import { useStore } from './store';

/** Size limits kept in Settings. They keep projects small so the builder and the sync server stay fast. */
export const LIMIT_RANGE = { maxImageMb: [0.2, 10], maxFileMb: [0.5, 25], maxProjectMb: [2, 100] } as const;
export type LimitKey = keyof typeof LIMIT_RANGE;
const DEF = { maxImageMb: 1, maxFileMb: 4, maxProjectMb: 15 };

export const clampLimit = (k: LimitKey, v: unknown) => {
  const n = Number(v);
  const [lo, hi] = LIMIT_RANGE[k];
  return Number.isFinite(n) && n > 0 ? Math.min(hi, Math.max(lo, Math.round(n * 10) / 10)) : DEF[k];
};
export const getCap = (k: LimitKey) => clampLimit(k, (useStore.getState().settings as any)?.[k] ?? DEF[k]);
export const mbBytes = (mb: number) => Math.round(mb * 1048576);
export const fmtMb = (b: number) => (b >= 1048576 * 10 ? (b / 1048576).toFixed(0) : (b >= 1048576 / 10 ? (b / 1048576).toFixed(1) : (b / 1048576).toFixed(2))) + ' MB';
export const projectBytes = (s: Site | null) => (s ? JSON.stringify(s).length : 0);

/** Returns a message when adding this many bytes would push the open project over its limit, else ''. */
export function roomError(addBytes: number, replacingBytes = 0): string {
  const site = useStore.getState().site;
  if (!site) return '';
  const cap = mbBytes(getCap('maxProjectMb'));
  const now = projectBytes(site);
  if (now - replacingBytes + addBytes <= cap) return '';
  return `This project would be over ${getCap('maxProjectMb')} MB (it is ${fmtMb(now)} now). Remove big pictures or files, or raise the limit in Settings.`;
}

/** Picture size targets. Tiles and cards stay light; the big top (hero) picture gets a bit more room. */
const TARGET = { tile: { w: 1200, kb: 300 }, hero: { w: 1800, kb: 500 } } as const;

/** Optimise a picture automatically: right pixel size, WebP, and under a small size budget (no manual sizing). Throws a friendly message if it cannot fit. */
export async function fitImage(f: File, replacingBytes = 0, hero = false): Promise<OptimizedImage> {
  const t = hero ? TARGET.hero : TARGET.tile;
  const budget = Math.min(t.kb * 1024, mbBytes(getCap('maxImageMb')));
  let o = await optimizeFile(f, t.w, 0.82);
  // keep trying a little smaller until it fits the budget (never below 640 px wide)
  for (const [k, q] of [[1, 0.76], [0.85, 0.72], [0.72, 0.68], [0.6, 0.62], [0.5, 0.58]] as const) {
    if (o.bytes <= budget) break;
    const w = Math.max(640, Math.round(t.w * k));
    try { o = await optimizeDataUrl(o.dataUrl, w, q, o.originalBytes); } catch { break; }
  }
  const cap = mbBytes(getCap('maxImageMb'));
  if (o.bytes > cap) throw new Error(`That picture is still ${fmtMb(o.bytes)} after shrinking. The limit is ${getCap('maxImageMb')} MB. Use a smaller picture or raise the limit in Settings.`);
  const room = roomError(o.bytes, replacingBytes);
  if (room) throw new Error(room);
  return o;
}
export { dataBytes };

/** A small custom icon: raster images are shrunk to 160 px; SVG is kept as is. Throws a friendly message if it is too big. */
export async function fitIcon(f: File, replacingBytes = 0): Promise<string> {
  if (!/^image\/(png|jpeg|webp|svg\+xml|gif)$/.test(f.type)) throw new Error('Please choose a PNG, JPG, WebP or SVG image.');
  const o = await optimizeFile(f, 160, 0.85);
  const isSvg = o.dataUrl.startsWith('data:image/svg');
  const cap = isSvg ? 30 * 1024 : 60 * 1024;
  if (o.bytes > cap) throw new Error(`That icon is ${Math.round(o.bytes / 1024)} KB. Icons must be under ${isSvg ? 30 : 60} KB. Try a simpler or smaller image.`);
  if (!/^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(o.dataUrl)) throw new Error('That image type is not supported for icons. Use PNG, JPG, WebP or SVG.');
  const room = roomError(o.bytes, replacingBytes);
  if (room) throw new Error(room);
  return o.dataUrl;
}
