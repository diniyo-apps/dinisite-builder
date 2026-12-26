import type { Tokens } from '../types';
import { contrast, darkPalette, ensureContrast, hexToHsl, luminance, onColor, paletteFromPrimary, type Palette } from './color';
import { stack } from './fonts';

export function variants(t: Tokens): { light: Palette; dark: Palette } {
  const cur: Palette = { primary: t.primary, accent: t.accent, bg: t.bg, surface: t.surface, text: t.text, muted: t.muted };
  if (luminance(t.bg) < 0.2) {
    const l = paletteFromPrimary(t.primary, 'analogous');
    return { light: { ...l, accent: t.accent }, dark: cur };
  }
  return { light: cur, dark: darkPalette(cur) };
}

function vars(p: Palette, dark: boolean): string {
  const primaryText = ensureContrast(p.primary, p.bg, 5.2);
  const invText = ensureContrast(p.primary, onColor(p.primary), 4.6);
  return [
    `--primary:${p.primary}`, `--accent:${p.accent}`, `--bg:${p.bg}`, `--surface:${p.surface}`, `--text:${p.text}`, `--muted:${p.muted}`,
    `--on-primary:${onColor(p.primary)}`, `--inv-text:${invText}`, `--on-accent:${onColor(p.accent)}`, `--primary-text:${primaryText}`,
    `--line:color-mix(in srgb,${p.text} 13%,transparent)`,
    `--shadow:${dark ? '0 24px 60px -24px rgba(0,0,0,.7)' : '0 24px 60px -28px rgba(15,23,42,.35)'}`,
    `color-scheme:${dark ? 'dark' : 'light'}`,
  ].join(';');
}

export function siteCss(t: Tokens): string {
  const { light, dark } = variants(t);
  const pad = { compact: 'clamp(2.75rem,6vw,4.5rem)', comfortable: 'clamp(4rem,9vw,7rem)', spacious: 'clamp(5rem,12vw,9.5rem)' }[t.density];
  const darkBand = ensureContrast(t.primary, '#0d1117', 4.5);
  return `
:root{${vars(light, false)};--radius:${t.radius}px;--fh:${stack(t.headingFont)};--fb:${stack(t.bodyFont)};--pad:${pad}}
:root[data-theme=dark]{${vars(dark, true)}}
@media (prefers-color-scheme:dark){:root[data-theme=auto]{${vars(dark, true)}}}
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;font-family:var(--fb);background:var(--bg);color:var(--text);line-height:1.65;font-size:1.05rem;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
img,svg{max-width:100%}img{display:block;height:auto}
h1,h2,h3,h4{font-family:var(--fh);line-height:1.08;margin:0 0 .55em;letter-spacing:-.02em;font-weight:700;text-wrap:balance}
h1{font-size:clamp(2.5rem,6.2vw + .4rem,5.6rem);letter-spacing:-.035em}
h2{font-size:clamp(1.9rem,3.6vw + .4rem,3.3rem)}
h3{font-size:1.25rem;letter-spacing:-.01em}
p{margin:0 0 1em;text-wrap:pretty}
a{color:inherit}
.wrap{width:min(1180px,100% - 2rem);margin-inline:auto}
.sec{padding-block:var(--pad);position:relative}
.sec-nav,.sec-marquee{padding-block:0}
.sec-marquee{padding-block:.7rem}
.tone-soft{background:color-mix(in srgb,var(--text) 4%,var(--bg))}
.tone-brand{background:linear-gradient(135deg,var(--primary),color-mix(in srgb,var(--primary) 52%,var(--accent)));color:var(--on-primary);--line:color-mix(in srgb,var(--on-primary) 25%,transparent)}
.tone-brand .eyebrow,.tone-brand .lead,.tone-brand .muted{color:inherit;opacity:.88}
.tone-brand .btn-primary{background:var(--on-primary);color:var(--inv-text)}
.tone-brand .btn-ghost{border-color:currentColor}
.tone-dark{background:#0d1117;color:#f5f7fa;--text:#f5f7fa;--muted:#aab4c3;--surface:#171c26;--bg:#0d1117;--line:rgba(255,255,255,.14);--primary-text:${darkBand}}
.eyebrow{display:block;font-size:.8rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--primary-text);margin-bottom:.9rem}
.lead{font-size:clamp(1.08rem,1vw + .9rem,1.35rem);color:var(--muted);max-width:62ch}
.muted{color:var(--muted)}
.head{max-width:720px;margin-bottom:clamp(2rem,5vw,3.5rem)}
.head.c{margin-inline:auto;text-align:center}.head.c .lead{margin-inline:auto}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;padding:.9rem 1.5rem;border-radius:calc(var(--radius)*.6 + 2px);font:inherit;font-weight:600;text-decoration:none;border:2px solid transparent;cursor:pointer;transition:transform .2s,box-shadow .25s,background .2s;line-height:1.2;min-height:46px}
.btn-primary{background:var(--primary);color:var(--on-primary)}
.btn-primary:hover{transform:translateY(-2px);box-shadow:0 14px 30px -14px var(--primary)}
.btn-ghost{border-color:var(--line);color:inherit;background:transparent}
.btn-ghost:hover{border-color:currentColor}
.btn-sm{padding:.55rem 1.1rem;min-height:40px;font-size:.95rem}
.actions{display:flex;flex-wrap:wrap;gap:.8rem;margin-top:2rem}
.card{background:var(--surface);color:var(--text);border-radius:var(--radius);padding:clamp(1.3rem,2.5vw,1.9rem);border:1px solid var(--line);transition:transform .3s,box-shadow .3s}
.ico{width:48px;height:48px;border-radius:calc(var(--radius)*.5 + 2px);background:color-mix(in srgb,var(--primary) 14%,transparent);color:var(--primary-text);display:grid;place-items:center;margin-bottom:1.1rem;flex:none}
.ico svg{width:24px;height:24px}.ico img.icimg{width:26px;height:26px;object-fit:contain;display:block}
.grid{display:grid;gap:1.25rem}
.g3{grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))}
.media{border-radius:var(--radius);overflow:hidden;aspect-ratio:4/3;background:var(--surface);box-shadow:var(--shadow);position:relative}
.media img{width:100%;height:100%;object-fit:cover}
.ph{width:100%;height:100%;min-height:120px;background:linear-gradient(135deg,color-mix(in srgb,var(--primary) 78%,#fff),color-mix(in srgb,var(--accent) 78%,#fff));display:grid;place-items:center}

/* nav */
.nav{position:sticky;top:0;z-index:50;background:color-mix(in srgb,var(--bg) 82%,transparent);backdrop-filter:saturate(1.5) blur(14px);-webkit-backdrop-filter:saturate(1.5) blur(14px);border-bottom:1px solid var(--line)}
@media (max-width:760px){.nav{-webkit-backdrop-filter:none;backdrop-filter:none;background:color-mix(in srgb,var(--bg) 96%,transparent)}}
.nav-in{display:flex;align-items:center;justify-content:space-between;gap:1rem;min-height:68px}
.brand{font-family:var(--fh);font-weight:800;font-size:1.3rem;text-decoration:none;display:flex;align-items:center;gap:.6rem;letter-spacing:-.02em}
.brand img{height:34px;width:auto}
.links{display:flex;gap:1.7rem;align-items:center}
.links a{text-decoration:none;font-weight:500;color:var(--muted);transition:color .2s}
.links a:hover{color:var(--text)}
.nav-actions{display:flex;align-items:center;gap:.6rem}
.icon-btn{width:44px;height:44px;border-radius:50%;border:1px solid var(--line);background:transparent;color:var(--text);cursor:pointer;display:grid;place-items:center;padding:0}
.icon-btn svg{width:20px;height:20px}
.burger{display:none}
.i-sun{display:none}
:root[data-theme=dark] .i-moon{display:none}:root[data-theme=dark] .i-sun{display:block}
@media (prefers-color-scheme:dark){:root[data-theme=auto] .i-moon{display:none}:root[data-theme=auto] .i-sun{display:block}}
@media (max-width:820px){
  .burger{display:grid}
  .links{position:absolute;left:0;right:0;top:100%;flex-direction:column;align-items:flex-start;gap:0;background:var(--bg);border-bottom:1px solid var(--line);padding:.4rem 1rem 1rem;display:none}
  .nav.open .links{display:flex}
  .links a{padding:.85rem 0;width:100%;font-size:1.1rem;border-bottom:1px solid var(--line)}
  .nav-cta{display:none}
}

/* hero */
.hero{overflow:hidden;padding-block:clamp(3.5rem,9vw,7.5rem) clamp(3rem,7vw,6rem)}
.hero::before,.hero::after{content:"";position:absolute;pointer-events:none;z-index:0;border-radius:50%;filter:blur(40px)}
.hero::before{width:min(70vw,760px);aspect-ratio:1;top:-30%;right:-12%;background:radial-gradient(circle,color-mix(in srgb,var(--primary) 34%,transparent),transparent 66%)}
.hero::after{width:min(55vw,600px);aspect-ratio:1;bottom:-35%;left:-10%;background:radial-gradient(circle,color-mix(in srgb,var(--accent) 28%,transparent),transparent 66%)}
.hero .wrap{position:relative;z-index:1}
.hero-center{text-align:center;max-width:980px;margin-inline:auto}
.hero-center .lead{margin-inline:auto}.hero-center .actions{justify-content:center}
.hero-split{display:grid;grid-template-columns:1.1fr .9fr;gap:clamp(2rem,5vw,4rem);align-items:center}
@media (max-width:860px){.hero-split{grid-template-columns:1fr}}
.pill{display:inline-flex;align-items:center;gap:.5rem;padding:.42rem .95rem;border-radius:999px;border:1px solid var(--line);background:color-mix(in srgb,var(--surface) 80%,transparent);font-size:.85rem;font-weight:600;color:var(--primary-text);margin-bottom:1.5rem}
.pill::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--accent)}

/* marquee */
.marquee{overflow:hidden;white-space:nowrap}
.track{display:inline-flex;animation:mq 30s linear infinite;will-change:transform}
.marquee:hover .track{animation-play-state:paused}
.marquee span{font-family:var(--fh);font-size:clamp(1.15rem,2.2vw,1.7rem);font-weight:700;letter-spacing:-.01em;display:inline-flex;align-items:center;gap:1.8rem;padding-right:1.8rem}
.marquee span::after{content:"✦";font-size:.55em;opacity:.7}
@keyframes mq{to{transform:translateX(-50%)}}

/* features */
.flist{display:grid;gap:2rem 3rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))}
.flist .item{display:flex;gap:1.1rem}.flist .ico{margin:0}.flist h3{margin-bottom:.3rem}.flist p{margin:0;color:var(--muted)}
.linked{position:relative;cursor:pointer}.linked a.stretch{color:inherit;text-decoration:none}.linked a.cover,.tile.hasimg>a.cover{position:absolute;inset:0;z-index:5;border-radius:inherit}.linked a.stretch:focus-visible{outline:none}.linked:has(a.stretch:focus-visible){outline:3px solid var(--primary);outline-offset:3px}.linked:hover h3{text-decoration:underline;text-underline-offset:4px}.lnk-badge{position:absolute;top:.5rem;right:.6rem;font-size:.8rem;z-index:3;opacity:.8}.card p{color:var(--muted);margin:0}.card h3{margin-bottom:.4rem}

/* product cards */
.pgrid{display:grid;gap:1.2rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}
.pcard{--tint:var(--primary);display:flex;flex-direction:column;background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;transition:transform .3s,box-shadow .3s}
.pcard:hover{transform:translateY(-4px);box-shadow:0 18px 40px -22px rgba(0,0,0,.35)}
.t-cinnamon{--tint:#8a4513}.t-turmeric{--tint:#a06a00}.t-cardamom{--tint:#3b7648}.t-pepper{--tint:#363d44}.t-clove{--tint:#6b3a2a}.t-tea{--tint:#2c6a4d}.t-ocean{--tint:#1f6fa8}.t-rose{--tint:#b23a62}.t-plum{--tint:#6a3d8f}
.pmedia{position:relative;aspect-ratio:4/3;background-color:var(--tint);display:grid;place-items:center;overflow:hidden;color:#fff}
.pmedia img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.pico{width:76px;height:76px;border-radius:50%;background:rgba(255,255,255,.2);display:grid;place-items:center;position:relative}
.pico svg{width:36px;height:36px}.pico img.icimg{width:40px;height:40px}
.pat-leaves .pmedia{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'%3E%3Cg fill='white' fill-opacity='.17'%3E%3Cpath d='M12 4c6 4 6 12 0 18-6-6-6-14 0-18z'/%3E%3Cpath d='M36 26c6 4 6 12 0 18-6-6-6-14 0-18z'/%3E%3C/g%3E%3C/svg%3E");background-size:48px 48px}
.pat-dots .pmedia{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'%3E%3Cg fill='white' fill-opacity='.17'%3E%3Ccircle cx='12' cy='12' r='2.5'/%3E%3Ccircle cx='36' cy='36' r='2.5'/%3E%3C/g%3E%3C/svg%3E");background-size:48px 48px}
.pat-diamonds .pmedia{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'%3E%3Cpath d='M24 6l18 18-18 18L6 24z' fill='none' stroke='white' stroke-opacity='.2' stroke-width='2'/%3E%3C/svg%3E");background-size:48px 48px}
.pat-waves .pmedia{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='24' viewBox='0 0 48 24'%3E%3Cpath d='M0 12c6-8 12-8 24 0s18 8 24 0' fill='none' stroke='white' stroke-opacity='.22' stroke-width='2'/%3E%3C/svg%3E");background-size:48px 24px}
.pat-grid .pmedia{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M0 .5H32M.5 0V32' stroke='white' stroke-opacity='.16' fill='none'/%3E%3C/svg%3E");background-size:32px 32px}
.pat-rays .pmedia{background-image:repeating-conic-gradient(from 0deg at 50% 125%,rgba(255,255,255,.15) 0 8deg,transparent 8deg 16deg)}
.pbody{padding:1.1rem 1.25rem 1.3rem;display:flex;flex-direction:column;gap:.45rem;flex:1}
.pbody h3{margin:0}.pbody p{margin:0;color:color-mix(in srgb,var(--text) 78%,var(--surface))}
.pfoot{display:flex;align-items:center;justify-content:space-between;gap:.8rem;margin-top:auto;padding-top:.9rem;flex-wrap:wrap}
.price{font-weight:700}
.shp-arch .pcard,.shp-circle .pcard{background:color-mix(in srgb,var(--tint) 9%,var(--surface))}
.shp-arch .pmedia{margin:1rem 1rem 0;border-radius:999px 999px calc(var(--radius)*.6) calc(var(--radius)*.6);aspect-ratio:4/4.4}
.shp-circle .pmedia{margin:1.2rem auto 0;width:68%;aspect-ratio:1;border-radius:50%}
.shp-circle .pbody{text-align:center}.shp-circle .pfoot{justify-content:center}
@media (max-width:560px){.pgrid{grid-template-columns:1fr}}
html[data-style=bold] .pcard{border:2px solid var(--text);box-shadow:6px 6px 0 var(--text)}
html[data-style=editorial] .pcard{border-radius:2px;box-shadow:none}
/* card looks: glass, frosted, outline, soft (per section; blur is capped and switched off on long lists) */
.look-glass,.look-frosted{--gbm:var(--gb,12px)}
.look-glass:not(.tone-soft):not(.tone-brand):not(.tone-dark),.look-frosted:not(.tone-soft):not(.tone-brand):not(.tone-dark){background-image:radial-gradient(520px 320px at 12% 18%,color-mix(in srgb,var(--primary) 22%,transparent),transparent 70%),radial-gradient(480px 300px at 88% 82%,color-mix(in srgb,var(--accent) 20%,transparent),transparent 70%)}
.look-glass :is(.card,.tile,.pcard,.faq details,.faq .qa):not(.hl),.look-frosted :is(.card,.tile,.pcard,.faq details,.faq .qa):not(.hl){background:color-mix(in srgb,var(--surface) var(--ga,50%),transparent);-webkit-backdrop-filter:blur(var(--gbm)) saturate(1.25);backdrop-filter:blur(var(--gbm)) saturate(1.25);border:1px solid color-mix(in srgb,var(--text) 14%,transparent);box-shadow:0 8px 28px color-mix(in srgb,var(--text) 8%,transparent),inset 0 1px 0 color-mix(in srgb,#fff 35%,transparent)}
.look-frosted :is(.card,.tile,.pcard,.faq details,.faq .qa):not(.hl){border-color:color-mix(in srgb,#fff 40%,transparent)}
.look-glass.look-lite :is(.card,.tile,.pcard,.faq details,.faq .qa):not(.hl),.look-frosted.look-lite :is(.card,.tile,.pcard,.faq details,.faq .qa):not(.hl){-webkit-backdrop-filter:none;backdrop-filter:none}
.look-outline :is(.card,.tile,.pcard,.faq details,.faq .qa):not(.hl){background:transparent;border:1.5px solid color-mix(in srgb,var(--text) 30%,transparent);box-shadow:none}
.look-soft :is(.card,.tile,.pcard,.faq details,.faq .qa):not(.hl){border-color:transparent;box-shadow:0 12px 34px color-mix(in srgb,var(--text) 13%,transparent)}
.look-glass .pcard .pbody,.look-frosted .pcard .pbody{background:none}
@media (max-width:640px){.look-glass,.look-frosted{--gbm:min(var(--gb,12px),8px)}}
@media (prefers-reduced-transparency:reduce){.look-glass :is(.card,.tile,.pcard,.faq details,.faq .qa),.look-frosted :is(.card,.tile,.pcard,.faq details,.faq .qa){background:var(--surface);-webkit-backdrop-filter:none;backdrop-filter:none}}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.look-glass :is(.card,.tile,.pcard,.faq details,.faq .qa):not(.hl),.look-frosted :is(.card,.tile,.pcard,.faq details,.faq .qa):not(.hl){background:color-mix(in srgb,var(--surface) 94%,transparent)}}
/* language switcher */
.langsw{display:flex;gap:.15rem;align-items:center;flex-wrap:nowrap}
.langsw a{font-size:.82rem;font-weight:600;text-decoration:none;color:var(--muted);padding:.3rem .55rem;border-radius:999px;line-height:1.2;white-space:nowrap}
.langsw a:hover{color:var(--text)}
.langsw a[aria-current]{background:color-mix(in srgb,var(--primary) 14%,transparent);color:var(--primary-text)}
@media (max-width:520px){.langsw a{padding:.3rem .4rem;font-size:.78rem}}
/* floating buttons: WhatsApp + enquiry list. They stack in one box so they never sit on top of each other, and they lift above the cookie notice. */
.fabs{position:fixed;z-index:55;bottom:calc(1rem + env(safe-area-inset-bottom) + var(--lift,0px));right:max(1rem,env(safe-area-inset-right));display:flex;flex-direction:column;align-items:flex-end;gap:.65rem;max-width:calc(100vw - 2rem);transition:bottom .2s}
.fabs-l{right:auto;left:max(1rem,env(safe-area-inset-left));align-items:flex-start}
.wa-fab{width:58px;height:58px;border-radius:50%;display:grid;place-items:center;background:#128c4a;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.28);text-decoration:none;border:2px solid #fff}
.wa-fab svg{width:30px;height:30px}
.wa-fab:hover{background:#0f7a40}
.enq-pill{display:inline-flex;gap:.5rem;align-items:center;min-height:48px;padding:.55rem 1.05rem;border-radius:999px;border:2px solid #fff;background:var(--primary);color:var(--on-primary);font:inherit;font-weight:700;font-size:.95rem;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.25)}
.enq-pill[hidden]{display:none}.enq-pill b{background:var(--on-primary);color:var(--inv-text);border-radius:999px;min-width:1.5rem;height:1.5rem;display:inline-grid;place-items:center;font-size:.82rem;padding:0 .35rem}
.edit .fabs{pointer-events:none}
html.has-fabs footer.sec{padding-bottom:calc(var(--pad) + 4.5rem)}
html.has-fabs body>main:last-child{padding-bottom:4.5rem}
html.has-aichat footer.sec{padding-bottom:calc(var(--pad) + 4.5rem)}
html.has-aichat body>main:last-child{padding-bottom:4.5rem}
html.has-fabs.has-aichat footer.sec{padding-bottom:calc(var(--pad) + 8.5rem)}
html.has-fabs.has-aichat body>main:last-child{padding-bottom:8.5rem}
dialog.enq{border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);color:var(--text);width:min(94vw,520px);max-height:88vh;padding:0;box-shadow:0 24px 70px rgba(0,0,0,.4)}
dialog.enq::backdrop{background:rgba(8,10,25,.55)}
.enq-in{padding:1.2rem 1.3rem 1.3rem;display:grid;gap:.9rem}
.enq-h{display:flex;justify-content:space-between;align-items:center;gap:1rem}.enq-h h2{margin:0;font-size:1.25rem}
.enq-x{min-width:44px;min-height:44px;border-radius:50%;border:1px solid var(--line);background:transparent;color:inherit;font-size:1.1rem;cursor:pointer}
.enq-l{list-style:none;margin:0;padding:0;display:grid;gap:.4rem;max-height:34vh;overflow:auto}
.enq-l li{display:flex;justify-content:space-between;align-items:center;gap:.8rem;padding:.55rem .8rem;border:1px solid var(--line);border-radius:calc(var(--radius)*.5 + 2px)}
.enq-l button{min-height:40px;border:0;background:transparent;color:var(--primary-text);font:inherit;font-weight:600;cursor:pointer;text-decoration:underline}
.enq-empty{margin:0;color:var(--muted)}
.enq-in textarea{min-height:96px;resize:vertical}
.enq-b{display:flex;gap:.6rem;flex-wrap:wrap;justify-content:space-between}
.enq-b .btn{flex:1 1 auto}
@media print{.fabs{display:none}}
/* bento */
.bento{display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:minmax(190px,auto);gap:1rem}
.tile{border-radius:var(--radius);padding:clamp(1.2rem,2.4vw,1.8rem);background:var(--surface);color:var(--text);border:1px solid var(--line);position:relative;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;min-height:190px;transition:transform .3s,box-shadow .3s}
.tile .ico{margin-bottom:auto}
.tile h3{margin:1rem 0 .3rem}.tile p{margin:0;color:var(--muted)}
.tile.big{grid-column:span 2;grid-row:span 2}.tile.wide{grid-column:span 2}.tile.tall{grid-row:span 2}
.tile:first-child{background:linear-gradient(145deg,var(--primary),color-mix(in srgb,var(--primary) 50%,var(--accent)));color:var(--on-primary);border-color:transparent}
.tile:first-child .ico{background:rgba(255,255,255,.2);color:inherit}.tile:first-child p{color:inherit;opacity:.88}
.tile>.bgimg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0}
.tile.hasimg::before{content:"";position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.72),rgba(0,0,0,.05) 70%);z-index:1}
.tile.hasimg>*:not(.bgimg){position:relative;z-index:2;color:#fff}.tile.hasimg p{opacity:.9;color:#fff}
@media (max-width:980px){.bento{grid-template-columns:repeat(2,1fr)}}
@media (max-width:560px){.bento{grid-template-columns:1fr}.tile.big,.tile.wide{grid-column:auto}.tile.big,.tile.tall{grid-row:auto}}

/* about */
.split{display:grid;grid-template-columns:1fr 1fr;gap:clamp(2rem,6vw,5rem);align-items:center}
.split.rev .media{order:-1}
@media (max-width:860px){.split{grid-template-columns:1fr}.split.rev .media{order:0}}
.checks{list-style:none;padding:0;margin:1.5rem 0 0;display:grid;gap:.75rem}
.checks li{display:flex;gap:.75rem;align-items:flex-start}
.checks svg{flex:none;width:22px;height:22px;color:var(--primary-text);margin-top:3px}

/* stats */
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:2rem;text-align:center}
.stat b{display:block;font-family:var(--fh);font-size:clamp(2.4rem,5vw,3.8rem);line-height:1;color:var(--primary-text);margin-bottom:.5rem;letter-spacing:-.03em}
.stat span{color:var(--muted)}

/* pricing */
.plans{grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));align-items:stretch}
.plan{display:flex;flex-direction:column}
.plan h3{margin:0}.plan .sub{color:var(--muted);margin:.2rem 0 0}
.price{font-family:var(--fh);font-size:clamp(2.4rem,4vw,3rem);font-weight:800;line-height:1.1;margin:.9rem 0;letter-spacing:-.03em}
.plan ul{list-style:none;padding:0;margin:.6rem 0 1.8rem;display:grid;gap:.65rem;flex:1}
.plan li{display:flex;gap:.6rem;align-items:flex-start}
.plan li svg{width:20px;height:20px;flex:none;margin-top:4px;color:var(--primary-text)}
.plan .btn{width:100%}
.plan.hl{background:linear-gradient(160deg,var(--primary),color-mix(in srgb,var(--primary) 55%,var(--accent)));color:var(--on-primary);border-color:transparent;box-shadow:var(--shadow)}
.plan.hl .sub,.plan.hl li svg{color:inherit;opacity:.9}
.plan.hl .btn-primary{background:var(--on-primary);color:var(--inv-text)}
@media (min-width:900px){.plan.hl{transform:translateY(-8px)}}

/* testimonials */
.quote{font-size:1.1rem;color:var(--text);margin-bottom:1.5rem}
.quote::before{content:"“";display:block;font-family:var(--fh);font-size:3.6rem;line-height:.6;color:var(--primary-text);margin-bottom:.6rem}
.who{display:flex;align-items:center;gap:.85rem}
.av{width:46px;height:46px;border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--accent));color:var(--on-primary);display:grid;place-items:center;font-weight:700;flex:none}
.who b{display:block;line-height:1.2}.who small{color:var(--muted)}

/* gallery */
.gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr));gap:1rem}
.gal figure{margin:0;border-radius:var(--radius);overflow:hidden;aspect-ratio:4/3;background:var(--surface);position:relative}
.gal figure:nth-child(6n+1){grid-column:span 2;aspect-ratio:auto}
@media (max-width:620px){.gal figure:nth-child(6n+1){grid-column:auto;aspect-ratio:4/3}}
.gal img{width:100%;height:100%;object-fit:cover;transition:transform .7s}
.motion .gal figure:hover img{transform:scale(1.06)}

/* downloads */
.dl-list{display:grid;gap:1rem;max-width:860px;margin-inline:auto}
.card.dl{display:flex;align-items:center;gap:1.2rem;padding:1.1rem 1.3rem}
.dl-ico{flex:none;width:3.4rem;height:4rem;border-radius:.7rem;display:grid;place-items:center;background:color-mix(in srgb,var(--primary) 14%,var(--surface));border:1px solid var(--line);color:var(--text);font-size:.78rem;font-weight:800;letter-spacing:.04em}
.dl-body{flex:1;min-width:0}.dl-body h3{margin:0 0 .25rem;font-size:1.1rem}.dl-body p{margin:0;color:var(--muted)}
.dl-meta{display:block;margin-top:.4rem;color:var(--muted);font-size:.8rem}
.card.dl .btn{flex:none;display:inline-flex;gap:.5rem;align-items:center}.card.dl .btn svg{width:1.05em;height:1.05em}
.card.dl .btn[aria-disabled=true]{opacity:.55;pointer-events:none}
@media(max-width:600px){.card.dl{flex-wrap:wrap}.card.dl .btn{width:100%;justify-content:center}}
/* faq */
.faq{max-width:820px;margin-inline:auto;display:grid;gap:.8rem}
.faq details,.faq .qa{background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--radius)*.7 + 2px);padding:1.15rem 1.4rem}
.faq summary{cursor:pointer;font-weight:600;list-style:none;display:flex;justify-content:space-between;gap:1rem;align-items:center}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";font-size:1.5rem;line-height:1;color:var(--primary-text);transition:transform .25s;flex:none}
.faq details[open] summary::after{transform:rotate(45deg)}
.faq p{margin:.8rem 0 0;color:var(--muted)}
.qa h3{margin:0 0 .5rem;font-size:1.05rem}

/* cta */
.cta{text-align:center;max-width:780px;margin-inline:auto}.cta .lead{margin-inline:auto}.cta .actions{justify-content:center}

/* contact */
.contact{display:grid;grid-template-columns:1fr 1.1fr;gap:clamp(2rem,6vw,4.5rem);align-items:start}
@media (max-width:860px){.contact{grid-template-columns:1fr}}
.form-status{margin:.9rem 0 0;font-weight:600;min-height:1.4em}.form-status.err{color:#b42318}.hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.legal{max-width:760px}.legal h1{font-size:clamp(2rem,5vw,3rem);margin:0 0 .5rem}.legal h2{font-size:1.35rem;margin:2rem 0 .5rem}.legal p,.legal li{line-height:1.75}.legal ul{padding-left:1.3rem}
.cookie{position:fixed;left:50%;transform:translateX(-50%);bottom:1rem;z-index:60;width:min(94vw,720px);display:flex;gap:1rem;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:1rem 1.2rem;background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow)}
.cookie[hidden]{display:none}.cookie p{margin:0;flex:1 1 260px;font-size:.92rem;line-height:1.5}.cookie a{color:var(--primary-text);text-decoration:underline}.cookie-b{display:flex;gap:.5rem;flex-wrap:wrap}
.cinfo{list-style:none;padding:0;margin:2rem 0 0;display:grid;gap:1rem}
.cinfo li{display:flex;gap:.9rem;align-items:center}.cinfo .ico{margin:0;width:44px;height:44px}
.cinfo a{text-decoration:none}.cinfo a:hover{text-decoration:underline}
form .row{display:grid;gap:.4rem;margin-bottom:1rem}
label{font-weight:600;font-size:.92rem}
input,textarea{font:inherit;color:var(--text);background:var(--bg);border:1px solid var(--line);border-radius:calc(var(--radius)*.5 + 2px);padding:.85rem 1rem;width:100%;min-height:48px}
textarea{min-height:140px;resize:vertical}
input:focus,textarea:focus,.btn:focus-visible,a:focus-visible,summary:focus-visible,button:focus-visible{outline:3px solid color-mix(in srgb,var(--primary) 55%,transparent);outline-offset:2px}

/* footer */
.foot{display:grid;grid-template-columns:1.4fr 1fr;gap:2rem;align-items:start}
.foot p{color:var(--muted);max-width:42ch}
.foot nav{display:flex;flex-wrap:wrap;gap:.6rem 1.5rem;justify-content:flex-end}
.foot nav a{color:var(--muted);text-decoration:none}.foot nav a:hover{color:var(--text)}
.copy{border-top:1px solid var(--line);margin-top:2.2rem;padding-top:1.4rem;color:var(--muted);font-size:.9rem}
@media (max-width:700px){.foot{grid-template-columns:1fr}.foot nav{justify-content:flex-start}}

/* motion */
.js.motion .rv{opacity:0;transform:translateY(26px);transition:opacity .75s cubic-bezier(.2,.7,.2,1),transform .75s cubic-bezier(.2,.7,.2,1)}
.js.motion .rv.in{opacity:1;transform:none}
.motion .card:hover,.motion .tile:hover{transform:translateY(-5px);box-shadow:var(--shadow)}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}.js.motion .rv{opacity:1;transform:none}}

/* style: ${t.style} */
html[data-style=bento] .card,html[data-style=bento] .tile{box-shadow:0 1px 2px rgba(15,23,42,.04),0 14px 34px -20px rgba(15,23,42,.22)}
html[data-style=glass] body{background:radial-gradient(1100px 560px at 8% -8%,color-mix(in srgb,var(--primary) 32%,transparent),transparent 62%),radial-gradient(900px 500px at 100% 8%,color-mix(in srgb,var(--accent) 24%,transparent),transparent 62%),var(--bg);background-attachment:fixed}
html[data-style=glass] .card,html[data-style=glass] .tile,html[data-style=glass] .faq details,html[data-style=glass] .faq .qa{background:color-mix(in srgb,var(--surface) 58%,transparent);backdrop-filter:blur(18px) saturate(1.3);-webkit-backdrop-filter:blur(18px) saturate(1.3);border:1px solid color-mix(in srgb,#fff 14%,transparent)}
html[data-style=glass] .tile:first-child,html[data-style=glass] .plan.hl{background:linear-gradient(145deg,var(--primary),color-mix(in srgb,var(--primary) 50%,var(--accent)))}
html[data-style=glass] .tone-soft{background:color-mix(in srgb,var(--surface) 35%,transparent)}
html[data-style=bold] h1,html[data-style=bold] h2{text-transform:uppercase;font-weight:800;letter-spacing:-.04em;line-height:.98}
html[data-style=bold] .card,html[data-style=bold] .tile{border:2px solid var(--text);box-shadow:6px 6px 0 var(--text)}
html[data-style=bold] .tone-brand .card,html[data-style=bold] .tone-brand .tile{border-color:var(--on-primary);box-shadow:6px 6px 0 var(--on-primary)}
html[data-style=bold] .btn{border:2px solid var(--text);box-shadow:3px 3px 0 var(--text)}
html[data-style=bold] .btn:hover{transform:translate(-2px,-2px);box-shadow:5px 5px 0 var(--text)}
html[data-style=bold] .tone-brand .btn{border-color:var(--on-primary);box-shadow:3px 3px 0 var(--on-primary)}
html[data-style=bold] .ico{border:2px solid var(--text)}
html[data-style=minimal] h1,html[data-style=minimal] h2{font-weight:600}
html[data-style=minimal] .card{box-shadow:none}
html[data-style=editorial] h1,html[data-style=editorial] h2,html[data-style=editorial] h3{font-weight:400}
html[data-style=editorial] h1{letter-spacing:-.03em}
html[data-style=editorial] .card,html[data-style=editorial] .tile{border-radius:2px;box-shadow:none;border:1px solid color-mix(in srgb,var(--text) 55%,transparent)}
html[data-style=editorial] .eyebrow{font-family:var(--fh);font-style:italic;text-transform:none;letter-spacing:.02em;font-size:1rem}
html[data-style=vibrant] h1,html[data-style=vibrant] h2{font-weight:700}
html[data-style=vibrant] .btn-primary{background:linear-gradient(135deg,var(--primary),color-mix(in srgb,var(--primary) 62%,var(--accent)))}
html[data-style=vibrant] .card,html[data-style=vibrant] .tile{border-color:transparent;box-shadow:0 24px 50px -28px color-mix(in srgb,var(--primary) 70%,transparent)}
html[data-style=vibrant] .ico{border-radius:50%}
`.replace(/\n{2,}/g, '\n');
}

export function editCss(): string {
  return `
html.edit [data-sid]{position:relative}
html.edit [data-sid]:hover{outline:2px dashed rgba(99,102,241,.55);outline-offset:-2px;cursor:pointer}
html.edit [data-sid].sel{outline:2px solid #6366f1;outline-offset:-2px}
html.edit [data-f]{cursor:text;border-radius:4px;transition:background .15s}
html.edit [data-f]:hover{background:rgba(99,102,241,.12)}
html.edit [data-f]:focus{outline:2px solid #6366f1;outline-offset:3px;background:rgba(99,102,241,.08)}
html.edit [data-f]:empty::before{content:"Click to type";opacity:.4}
html.edit [data-img]{cursor:pointer}
html.edit [data-img]::after{content:"Change image";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font:600 13px system-ui;color:#fff;background:rgba(17,24,39,.78);padding:.45rem .9rem;border-radius:999px;opacity:0;transition:opacity .2s;pointer-events:none;white-space:nowrap}
html.edit [data-img]:hover::after{opacity:1}
html.edit .media{position:relative}
html.edit .ph::after{content:"＋ Add image";font:600 14px system-ui;color:#fff;background:rgba(0,0,0,.32);padding:.4rem .9rem;border-radius:999px}
html.edit .ghost-wrap{padding:2rem 0 3rem;background:transparent}
html.edit .ghost-hint{margin:0 0 1rem;color:var(--muted);font-size:1rem;text-align:center}
html.edit .ghost{all:unset;box-sizing:border-box;display:grid;grid-template-columns:auto 1fr auto;grid-template-areas:"n b i" "n s i";gap:.1rem 1rem;align-items:center;width:100%;margin:0 0 .8rem;padding:1.1rem 1.3rem;border:2px dashed color-mix(in srgb,var(--text) 28%,transparent);border-radius:var(--radius);cursor:pointer;color:var(--text);background:color-mix(in srgb,var(--text) 3%,transparent);transition:border-color .2s,background .2s,transform .2s}
html.edit .ghost:hover{border-color:var(--primary);background:color-mix(in srgb,var(--primary) 8%,transparent);transform:translateY(-2px)}
html.edit .ghost.next{border-color:var(--primary);background:color-mix(in srgb,var(--primary) 7%,transparent)}
html.edit .ghost .g-n{grid-area:n;width:2.2rem;height:2.2rem;border-radius:50%;display:grid;place-items:center;background:var(--primary);color:var(--on-primary);font:700 .95rem system-ui}
html.edit .ghost b{grid-area:b;font:700 1.1rem system-ui}
html.edit .ghost small{grid-area:s;color:var(--muted);font:500 .85rem system-ui}
html.edit .ghost i{grid-area:i;font:700 .85rem system-ui;font-style:normal;color:var(--primary-text)}
html.edit .ghost.g-hero,html.edit .ghost.g-proof{padding-block:2rem}
html.edit .ghost.g-nav,html.edit .ghost.g-footer{padding-block:.8rem}
#ds-tb{position:absolute;z-index:99999;display:flex;gap:2px;background:#111827;border-radius:10px;padding:3px;box-shadow:0 10px 28px rgba(0,0,0,.4);font:600 12px system-ui}
#ds-tb #ds-grip{width:26px;padding:0;cursor:grab;color:#fff;font-size:15px;text-transform:none}#ds-tb #ds-grip:active{cursor:grabbing}
#ds-drop{position:absolute;left:0;right:0;height:4px;border-radius:4px;background:#6366f1;box-shadow:0 0 0 3px rgba(99,102,241,.3);z-index:99998;display:none;pointer-events:none}
.ds-insbtn{all:unset;position:absolute;z-index:99997;width:28px;height:28px;border-radius:50%;background:#6366f1;color:#fff;display:grid;place-items:center;font:700 19px/1 system-ui,sans-serif;cursor:pointer;opacity:0;transform:translateX(-50%) scale(.8);transition:opacity .12s,transform .12s;box-shadow:0 4px 14px rgba(0,0,0,.35)}
.ds-insbtn.near,.ds-insbtn:focus-visible{opacity:1;transform:translateX(-50%) scale(1)}
[data-img].ds-dz{outline:3px dashed #6366f1!important;outline-offset:-3px;filter:brightness(1.1)}
#ds-tb span{color:#a5b4fc;padding:0 8px;display:grid;place-items:center;text-transform:capitalize}
#ds-tb button{all:unset;cursor:pointer;color:#fff;width:30px;height:28px;display:grid;place-items:center;border-radius:7px;font-size:14px}
#ds-tb button:hover{background:#374151}
#ds-tb button.danger:hover{background:#b91c1c}
html.edit .nav{position:relative}
`;
}

/** Runtime for published sites (theme toggle, burger, reveal on scroll, contact form). */
export const SITE_JS = String.raw`(function(){
var d=document,h=d.documentElement,edit=h.classList.contains('edit');
h.classList.add('js');
try{var s=localStorage.getItem('ds-theme');if(s&&h.getAttribute('data-allow-toggle')==='1')h.setAttribute('data-theme',s)}catch(e){}
d.addEventListener('click',function(e){
  var t=e.target.closest('[data-toggle-theme]');
  if(t){var c=h.getAttribute('data-theme');var dk=c==='dark'||(c==='auto'&&matchMedia('(prefers-color-scheme:dark)').matches);var n=dk?'light':'dark';h.setAttribute('data-theme',n);try{localStorage.setItem('ds-theme',n)}catch(x){}}
  var b=e.target.closest('.burger');
  if(b){var nv=b.closest('.nav');var o=nv.classList.toggle('open');b.setAttribute('aria-expanded',o?'true':'false')}
  if(e.target.closest('.links a')){var nn=d.querySelector('.nav');if(nn)nn.classList.remove('open')}
});
if(edit)return;
d.querySelectorAll('form[data-mode]').forEach(function(f){
  f.addEventListener('submit',function(e){
    var m=f.getAttribute('data-mode'),t=f.getAttribute('data-target')||'';
    if(m==='formspree')return;
    e.preventDefault();
    if(m==='webhook'){
      var st=f.querySelector('.form-status'),bt=f.querySelector('button[type=submit]');
      var say=function(x,er){if(st){st.textContent=x;st.className='form-status'+(er?' err':'')}};
      if(f.elements.namedItem('website')&&f.elements.namedItem('website').value){say(f.getAttribute('data-ok')||'Sent.');return}
      if(!/^https:\/\//.test(t)){say(f.getAttribute('data-l-nc')||'This form is not connected yet.',1);return}
      var pr=new URLSearchParams();Array.prototype.forEach.call(f.elements,function(el){if(el.name&&el.name!=='website')pr.append(el.name,el.value)});
      pr.append('_page',location.href);pr.append('_sent',new Date().toISOString());
      var old=bt?bt.textContent:'';if(bt){bt.disabled=true;bt.textContent=f.getAttribute('data-l-sending')||'Sending...'}say('');
      fetch(t,{method:'POST',mode:'no-cors',body:pr}).then(function(){say(f.getAttribute('data-ok')||'Thank you! Your message was sent.');f.reset()}).catch(function(){say(f.getAttribute('data-l-fail')||'Sorry, it could not be sent. Please email us instead.',1)}).then(function(){if(bt){bt.disabled=false;bt.textContent=old}});
      return}
    var g=function(k){var el=f.elements.namedItem(k);return el?el.value:''};
    var ln=f.getAttribute('data-l-name')||'Name',le=f.getAttribute('data-l-email')||'Email';
    var body=ln+': '+g('name')+'\n'+le+': '+g('email')+'\n\n'+g('message');
    if(m==='whatsapp'){location.href='https://wa.me/'+t.replace(/[^0-9]/g,'')+'?text='+encodeURIComponent(body)}
    else{location.href='mailto:'+t+'?subject='+encodeURIComponent('Website enquiry from '+g('name'))+'&body='+encodeURIComponent(body)}
  });
});
var els=d.querySelectorAll('.rv');
if(!('IntersectionObserver' in window)){els.forEach(function(el){el.classList.add('in')});return}
var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){var el=en.target;el.classList.add('in');io.unobserve(el);setTimeout(function(){el.classList.remove('rv','in')},1000)}})},{threshold:.12,rootMargin:'0px 0px -6% 0px'});
els.forEach(function(el,i){el.style.transitionDelay=Math.min(i%6,5)*60+'ms';io.observe(el)});
})();`;


/** Floating WhatsApp button + enquiry list (a small list of products sent as one WhatsApp message). Loaded only on pages that use them. */
export const ENQ_JS = String.raw`(function(){
var d=document,h=d.documentElement;if(h.classList.contains('edit'))return;
var box=d.querySelector('.fabs');if(!box)return;
function lift(){var c=d.getElementById('ds-cookie');var v=c&&!c.hidden&&d.body.contains(c)?c.offsetHeight+16:0;box.style.setProperty('--lift',v+'px')}
lift();new MutationObserver(lift).observe(d.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});window.addEventListener('resize',lift);
var dlg=d.getElementById('ds-enq');if(!dlg||!dlg.showModal)return;
var wa=(box.getAttribute('data-wa')||'').replace(/\D/g,''),hello=box.getAttribute('data-hello')||'';
var KEY='ds-enq',items=[];
try{var raw=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(raw))items=raw.filter(function(x){return typeof x==='string'&&x}).map(function(x){return x.slice(0,80)}).slice(0,50)}catch(e){}
var pill=box.querySelector('.enq-pill'),ul=dlg.querySelector('.enq-l'),empty=dlg.querySelector('.enq-empty'),note=dlg.querySelector('textarea'),send=dlg.querySelector('[data-send]'),rm=dlg.getAttribute('data-remove')||'Remove';
function save(){try{localStorage.setItem(KEY,JSON.stringify(items))}catch(e){}}
function paint(){
 if(pill){pill.hidden=!items.length;pill.querySelector('b').textContent=items.length}
 d.querySelectorAll('[data-enq]').forEach(function(b){var on=items.indexOf(b.getAttribute('data-enq'))>=0;b.setAttribute('aria-pressed',on?'true':'false');b.textContent=on?b.getAttribute('data-added'):b.getAttribute('data-add');b.classList.toggle('on',on)});
 ul.textContent='';items.forEach(function(t,i){var li=d.createElement('li'),s=d.createElement('span'),b=d.createElement('button');s.textContent=t;b.type='button';b.textContent=rm;b.setAttribute('aria-label',rm+': '+t);b.addEventListener('click',function(){items.splice(i,1);save();paint()});li.appendChild(s);li.appendChild(b);ul.appendChild(li)});
 empty.hidden=!!items.length;send.disabled=!items.length||!wa;}
d.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-enq]');if(!b)return;var t=b.getAttribute('data-enq'),i=items.indexOf(t);if(i>=0)items.splice(i,1);else if(items.length<50)items.push(t);save();paint()});
if(pill)pill.addEventListener('click',function(){paint();dlg.showModal()});
dlg.addEventListener('click',function(e){if(e.target===dlg||e.target.closest('[data-close]'))dlg.close();if(e.target.closest('[data-clear]')){items=[];save();paint()}});
send.addEventListener('click',function(){if(!items.length||!wa)return;var m=hello+'\n\n'+items.map(function(t){return '- '+t}).join('\n');var n=(note.value||'').trim();if(n)m+='\n\n'+n.slice(0,600);window.open('https://wa.me/'+wa+'?text='+encodeURIComponent(m),'_blank','noopener')});
window.addEventListener('storage',function(e){if(e.key===KEY){try{items=JSON.parse(e.newValue||'[]')}catch(x){items=[]}paint()}});
paint();
})();`;

export { contrast, hexToHsl };


/** Cookie notice: remembers the choice and loads Google Analytics only after "Accept". */
export const CONSENT_JS = String.raw`(function(){var b=document.getElementById('ds-cookie');if(!b||document.documentElement.classList.contains('edit'))return;var id=b.getAttribute('data-ga')||'';
function load(){if(!/^G-[A-Z0-9]{4,14}$/.test(id)||window.__dsga)return;window.__dsga=1;var s=document.createElement('script');s.async=1;s.src='https://www.googletagmanager.com/gtag/js?id='+id;document.head.appendChild(s);window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config',id,{anonymize_ip:true})}
var v=null;try{v=localStorage.getItem('ds-consent')}catch(e){}
if(v==='yes')load();if(!v)b.hidden=false;
b.addEventListener('click',function(e){var t=e.target.closest('[data-consent]');if(!t)return;var c=t.getAttribute('data-consent');try{localStorage.setItem('ds-consent',c)}catch(x){}b.hidden=true;if(c==='yes')load()})})();`;
