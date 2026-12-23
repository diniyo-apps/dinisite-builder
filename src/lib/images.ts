export interface OptimizedImage {
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
  originalBytes: number;
  mime: string;
}

const dataUrlBytes = (u: string) => Math.round(((u.length - u.indexOf(',') - 1) * 3) / 4);

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('Could not read that image'));
    im.src = src;
  });
}

function readFile(f: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(new Error('Could not read file'));
    r.readAsDataURL(f);
  });
}

async function canvasEncode(c: HTMLCanvasElement, quality: number): Promise<{ url: string; mime: string }> {
  let url = c.toDataURL('image/webp', quality);
  let mime = 'image/webp';
  if (!url.startsWith('data:image/webp')) {
    url = c.toDataURL('image/jpeg', quality);
    mime = 'image/jpeg';
  }
  return { url, mime };
}

export async function optimizeDataUrl(src: string, maxW = 1600, quality = 0.82, originalBytes?: number): Promise<OptimizedImage> {
  const orig = originalBytes ?? dataUrlBytes(src);
  if (src.startsWith('data:image/svg')) {
    return { dataUrl: src, width: 0, height: 0, bytes: orig, originalBytes: orig, mime: 'image/svg+xml' };
  }
  const im = await loadImage(src);
  const scale = Math.min(1, maxW / im.naturalWidth);
  const w = Math.max(1, Math.round(im.naturalWidth * scale));
  const h = Math.max(1, Math.round(im.naturalHeight * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(im, 0, 0, w, h);
  const { url, mime } = await canvasEncode(c, quality);
  const bytes = dataUrlBytes(url);
  // never make a file bigger
  if (bytes >= orig && scale === 1) return { dataUrl: src, width: w, height: h, bytes: orig, originalBytes: orig, mime: src.slice(5, src.indexOf(';')) };
  return { dataUrl: url, width: w, height: h, bytes, originalBytes: orig, mime };
}

export async function optimizeFile(f: File, maxW = 1600, quality = 0.82): Promise<OptimizedImage> {
  const src = await readFile(f);
  return optimizeDataUrl(src, maxW, quality, f.size);
}

export const isDataImage = (s: unknown): s is string => typeof s === 'string' && s.startsWith('data:image/') && !s.startsWith('data:image/svg');
export const dataBytes = dataUrlBytes;

export function walkImages(obj: any, fn: (value: string, set: (v: string) => void) => void) {
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => {
      if (isDataImage(v)) fn(v, (nv) => (obj[i] = nv));
      else walkImages(v, fn);
    });
  } else if (obj && typeof obj === 'object') {
    for (const k of Object.keys(obj)) {
      const v = obj[k];
      if (isDataImage(v)) fn(v, (nv) => (obj[k] = nv));
      else walkImages(v, fn);
    }
  }
}
