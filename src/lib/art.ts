// Generated artwork (SVG) so templates look finished with no stock photos and no downloads.
export type ArtKind = 'mesh' | 'orbs' | 'rings' | 'arch' | 'sun' | 'waves' | 'grid' | 'blocks' | 'petals';
export interface ArtColors { a: string; b: string; c: string; bg: string; ink?: string }

const enc = (svg: string) => 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const noise = (id: string, op = 0.12) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 ${op * 3} 0"/></filter>`;

export function art(kind: ArtKind, k: ArtColors, seed = 1, w = 1200, h = 900): string {
  const r = rng(seed * 7919);
  const f = (n: number) => Math.round(n * 10) / 10;
  const ink = k.ink || '#111';
  let body = '';
  switch (kind) {
    case 'mesh': {
      body = `<defs><filter id="bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${w / 9}"/></filter>${noise('n')}</defs>
<rect width="${w}" height="${h}" fill="${k.bg}"/>
<g filter="url(#bl)">
<circle cx="${f(w * (0.15 + r() * 0.2))}" cy="${f(h * (0.2 + r() * 0.2))}" r="${f(h * 0.42)}" fill="${k.a}"/>
<circle cx="${f(w * (0.65 + r() * 0.25))}" cy="${f(h * (0.25 + r() * 0.25))}" r="${f(h * 0.38)}" fill="${k.b}"/>
<circle cx="${f(w * (0.35 + r() * 0.3))}" cy="${f(h * (0.8 + r() * 0.1))}" r="${f(h * 0.4)}" fill="${k.c}"/>
<circle cx="${f(w * 0.9)}" cy="${f(h * 0.9)}" r="${f(h * 0.3)}" fill="${k.a}" opacity=".7"/>
</g><rect width="${w}" height="${h}" filter="url(#n)" opacity=".5"/>`;
      break;
    }
    case 'orbs': {
      body = `<defs><radialGradient id="g1" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${k.c}"/><stop offset=".45" stop-color="${k.a}"/><stop offset="1" stop-color="${k.b}"/></radialGradient>
<radialGradient id="g2" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${k.a}" stop-opacity=".55"/><stop offset="1" stop-color="${k.a}" stop-opacity="0"/></radialGradient>${noise('n', 0.1)}</defs>
<rect width="${w}" height="${h}" fill="${k.bg}"/><circle cx="${w * 0.5}" cy="${h * 0.52}" r="${h * 0.62}" fill="url(#g2)"/>
<circle cx="${w * 0.5}" cy="${h * 0.5}" r="${h * 0.3}" fill="url(#g1)"/>
<ellipse cx="${w * 0.5}" cy="${h * 0.5}" rx="${h * 0.5}" ry="${h * 0.12}" fill="none" stroke="${k.c}" stroke-opacity=".6" stroke-width="2" transform="rotate(-18 ${w * 0.5} ${h * 0.5})"/>
<ellipse cx="${w * 0.5}" cy="${h * 0.5}" rx="${h * 0.62}" ry="${h * 0.17}" fill="none" stroke="${k.b}" stroke-opacity=".4" stroke-width="1.5" transform="rotate(-18 ${w * 0.5} ${h * 0.5})"/>
<circle cx="${w * 0.78}" cy="${h * 0.26}" r="${h * 0.05}" fill="${k.c}" opacity=".9"/><circle cx="${w * 0.2}" cy="${h * 0.74}" r="${h * 0.03}" fill="${k.b}"/>
<rect width="${w}" height="${h}" filter="url(#n)" opacity=".45"/>`;
      break;
    }
    case 'rings': {
      let rings = '';
      for (let i = 0; i < 11; i++) rings += `<circle cx="${w * 0.62}" cy="${h * 0.5}" r="${f(h * (0.08 + i * 0.075))}" fill="none" stroke="${i % 3 === 0 ? k.a : i % 3 === 1 ? k.b : k.c}" stroke-width="${i % 4 === 0 ? 3 : 1.5}" opacity="${f(1 - i * 0.07)}"/>`;
      body = `<rect width="${w}" height="${h}" fill="${k.bg}"/><circle cx="${w * 0.62}" cy="${h * 0.5}" r="${h * 0.1}" fill="${k.a}"/>${rings}`;
      break;
    }
    case 'arch': {
      body = `<rect width="${w}" height="${h}" fill="${k.bg}"/>
<path d="M${w * 0.1} ${h} V${h * 0.5} a${w * 0.18} ${w * 0.18} 0 0 1 ${w * 0.36} 0 V${h}z" fill="${k.a}"/>
<path d="M${w * 0.34} ${h} V${h * 0.36} a${w * 0.16} ${w * 0.16} 0 0 1 ${w * 0.32} 0 V${h}z" fill="${k.b}"/>
<path d="M${w * 0.58} ${h} V${h * 0.58} a${w * 0.16} ${w * 0.16} 0 0 1 ${w * 0.32} 0 V${h}z" fill="${k.c}"/>
<circle cx="${w * 0.78}" cy="${h * 0.22}" r="${h * 0.09}" fill="${k.b}" opacity=".9"/>
<path d="M${w * 0.1} ${h}H${w * 0.9}" stroke="${ink}" stroke-opacity=".12" stroke-width="2"/>`;
      break;
    }
    case 'sun': {
      let stripes = '';
      for (let i = 0; i < 7; i++) stripes += `<rect x="0" y="${f(h * (0.56 + i * 0.062))}" width="${w}" height="${f(3 + i * 3)}" fill="${k.bg}"/>`;
      body = `<defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${k.c}"/><stop offset=".55" stop-color="${k.a}"/><stop offset="1" stop-color="${k.b}"/></linearGradient>${noise('n', 0.09)}</defs>
<rect width="${w}" height="${h}" fill="${k.bg}"/><circle cx="${w * 0.5}" cy="${h * 0.56}" r="${h * 0.36}" fill="url(#sg)"/>${stripes}
<rect x="0" y="${h * 0.9}" width="${w}" height="${h * 0.1}" fill="${k.bg}"/><rect width="${w}" height="${h}" filter="url(#n)" opacity=".4"/>`;
      break;
    }
    case 'waves': {
      let ws = '';
      for (let i = 0; i < 6; i++) {
        const y = h * (0.35 + i * 0.11), amp = h * (0.05 + r() * 0.05), col = [k.a, k.b, k.c][i % 3];
        ws += `<path d="M0 ${f(y)} C ${f(w * 0.25)} ${f(y - amp)}, ${f(w * 0.45)} ${f(y + amp)}, ${f(w * 0.65)} ${f(y)} S ${f(w * 0.9)} ${f(y - amp)}, ${w} ${f(y)} V${h} H0z" fill="${col}" opacity="${f(0.35 + i * 0.1)}"/>`;
      }
      body = `<rect width="${w}" height="${h}" fill="${k.bg}"/>${ws}`;
      break;
    }
    case 'grid': {
      let dots = '';
      for (let x = 0; x < 24; x++) for (let y = 0; y < 18; y++) dots += `<circle cx="${f(30 + x * 50)}" cy="${f(30 + y * 50)}" r="2.2" fill="${ink}" opacity=".22"/>`;
      body = `<defs><filter id="bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${w / 12}"/></filter></defs><rect width="${w}" height="${h}" fill="${k.bg}"/>${dots}
<g filter="url(#bl)"><circle cx="${w * 0.7}" cy="${h * 0.4}" r="${h * 0.3}" fill="${k.a}" opacity=".85"/><circle cx="${w * 0.4}" cy="${h * 0.65}" r="${h * 0.25}" fill="${k.b}" opacity=".8"/></g>
<rect x="${w * 0.2}" y="${h * 0.2}" width="${w * 0.28}" height="${h * 0.22}" rx="18" fill="${k.bg}" stroke="${ink}" stroke-opacity=".25" stroke-width="2"/><rect x="${w * 0.52}" y="${h * 0.5}" width="${w * 0.26}" height="${h * 0.26}" rx="18" fill="${k.c}" opacity=".9"/>`;
      break;
    }
    case 'blocks': {
      body = `<rect width="${w}" height="${h}" fill="${k.bg}"/>
<circle cx="${w * 0.3}" cy="${h * 0.42}" r="${h * 0.26}" fill="${k.a}" stroke="${ink}" stroke-width="6"/>
<rect x="${w * 0.45}" y="${h * 0.3}" width="${h * 0.42}" height="${h * 0.42}" fill="${k.b}" stroke="${ink}" stroke-width="6" transform="rotate(12 ${w * 0.6} ${h * 0.5})"/>
<path d="M${w * 0.2} ${h * 0.92} L${w * 0.38} ${h * 0.6} L${w * 0.56} ${h * 0.92}z" fill="${k.c}" stroke="${ink}" stroke-width="6"/>
<circle cx="${w * 0.82}" cy="${h * 0.22}" r="${h * 0.07}" fill="${ink}"/><path d="M${w * 0.7} ${h * 0.85} q ${w * 0.05} -${h * 0.16} ${w * 0.1} 0 t ${w * 0.1} 0" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round"/>`;
      break;
    }
    case 'petals': {
      let p = '';
      for (let i = 0; i < 8; i++) p += `<ellipse cx="${w * 0.5}" cy="${h * 0.5 - h * 0.17}" rx="${h * 0.075}" ry="${h * 0.2}" fill="${[k.a, k.b, k.c][i % 3]}" opacity=".78" transform="rotate(${i * 45} ${w * 0.5} ${h * 0.5})"/>`;
      body = `<rect width="${w}" height="${h}" fill="${k.bg}"/>${p}<circle cx="${w * 0.5}" cy="${h * 0.5}" r="${h * 0.045}" fill="${ink}" opacity=".85"/>`;
      break;
    }
  }
  return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">${body}</svg>`);
}
