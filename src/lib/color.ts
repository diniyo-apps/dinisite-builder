export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  const d = max - min;
  if (d) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s * 100, l * 100];
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

export const hslToHex = (h: number, s: number, l: number) => rgbToHex(hslToRgb(h, s, l));
export const hexToHsl = (hex: string) => rgbToHsl(hexToRgb(hex));

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Readable text colour on top of a background. */
export function onColor(bg: string): string {
  return contrast('#ffffff', bg) >= contrast('#0b0d14', bg) ? '#ffffff' : '#0b0d14';
}

/** Nudge the lightness of fg until it reaches the contrast ratio against bg. */
export function ensureContrast(fg: string, bg: string, min = 4.5): string {
  if (contrast(fg, bg) >= min) return fg;
  const [h, s, l] = hexToHsl(fg);
  const darker = luminance(bg) > 0.4;
  let cur = l;
  for (let i = 0; i < 60; i++) {
    cur += darker ? -2 : 2;
    cur = Math.max(0, Math.min(100, cur));
    const c = hslToHex(h, s, cur);
    if (contrast(c, bg) >= min) return c;
    if (cur <= 0 || cur >= 100) break;
  }
  return darker ? '#000000' : '#ffffff';
}

export interface Palette {
  primary: string;
  accent: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
}

export type Harmony = 'analogous' | 'complementary' | 'triad' | 'split' | 'mono';

export function accentFor(primary: string, harmony: Harmony): string {
  const [h, s, l] = hexToHsl(primary);
  const sat = Math.max(55, s);
  switch (harmony) {
    case 'complementary': return hslToHex(h + 180, sat, Math.min(58, Math.max(45, l)));
    case 'triad': return hslToHex(h + 120, sat, Math.min(58, Math.max(45, l)));
    case 'split': return hslToHex(h + 150, sat, Math.min(58, Math.max(45, l)));
    case 'mono': return hslToHex(h, Math.max(30, s - 15), Math.min(70, l + 22));
    default: return hslToHex(h + 35, sat, Math.min(60, Math.max(45, l)));
  }
}

/** Build a full light palette from a primary colour. */
export function paletteFromPrimary(primary: string, harmony: Harmony = 'analogous', tint = true): Palette {
  const [h, s] = hexToHsl(primary);
  const t = tint ? Math.min(40, Math.max(10, s * 0.5)) : 6;
  return {
    primary,
    accent: accentFor(primary, harmony),
    bg: hslToHex(h, t * 0.6, 97.5),
    surface: '#ffffff',
    text: hslToHex(h, Math.min(30, t), 10),
    muted: hslToHex(h, Math.min(14, t * 0.5), 38),
  };
}

export function darkPalette(p: Palette): Palette {
  const [h, s] = hexToHsl(p.primary);
  const t = Math.min(30, Math.max(12, s * 0.35));
  return {
    primary: p.primary,
    accent: p.accent,
    bg: hslToHex(h, t, 7),
    surface: hslToHex(h, t, 11.5),
    text: hslToHex(h, 12, 95),
    muted: hslToHex(h, 10, 68),
  };
}

export function randomPrimary(): string {
  const h = Math.floor(Math.random() * 360);
  return hslToHex(h, 55 + Math.random() * 30, 42 + Math.random() * 12);
}
