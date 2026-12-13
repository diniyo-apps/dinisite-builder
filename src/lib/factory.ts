import type { BlockType, Brand, Copy, Page, Section, Site, Tokens } from '../types';
import { newSection } from './blocks';
import { buildSections } from './copy';
import { slugify, uid } from './util';

const LINK_FOR: Partial<Record<BlockType, { label: string; anchor: string }>> = {
  features: { label: 'Features', anchor: 'features' },
  bento: { label: 'Highlights', anchor: 'features' },
  about: { label: 'About', anchor: 'about' },
  pricing: { label: 'Pricing', anchor: 'pricing' },
  gallery: { label: 'Gallery', anchor: 'gallery' },
  testimonials: { label: 'Reviews', anchor: 'reviews' },
  faq: { label: 'FAQ', anchor: 'faq' },
  contact: { label: 'Contact', anchor: 'contact' },
};

export type ExtraPage = 'about' | 'services' | 'contact';

export interface MakeSiteOptions {
  businessType: string;
  brand: Brand;
  tokens: Tokens;
  sectionTypes: BlockType[];
  copy: Copy;
  heroVariant: 'center' | 'split';
  extraPages: ExtraPage[];
  siteUrl?: string;
  storage?: 'local' | 'supabase';
}

function dedupeAnchors(sections: Section[]) {
  const used = new Set<string>();
  sections.forEach((s) => {
    const a = s.props.anchor;
    if (!a) return;
    if (used.has(a)) s.props.anchor = '';
    else used.add(a);
  });
}

export function makeSite(o: MakeSiteOptions): Site {
  const { brand, copy } = o;
  const name = brand.name || 'My Website';
  const multi = o.extraPages.length > 0;

  const sections = buildSections(o.sectionTypes, copy, brand, { hero: o.heroVariant });
  dedupeAnchors(sections);

  const links = o.sectionTypes
    .map((t) => LINK_FOR[t])
    .filter((x, i, a): x is { label: string; anchor: string } => !!x && a.findIndex((y) => y?.anchor === x.anchor) === i)
    .map((l) => ({ label: l.label, href: '#' + l.anchor }));

  sections.forEach((s) => {
    if (s.type === 'nav') {
      s.props.links = links.slice(0, 5);
      if (multi) s.props.linkMode = 'pages';
    }
    if (s.type === 'footer') {
      s.props.links = [{ label: 'Home', href: multi ? 'index.html' : '#top' }, ...links.slice(0, 4)];
    }
  });

  const home: Page = {
    id: uid('p'),
    name: 'Home',
    slug: '',
    title: `${name} | ${brand.tagline || copy.heroTitle}`.slice(0, 70),
    description: copy.heroSub.slice(0, 155),
    sections,
  };

  const pages: Page[] = [home];
  const navSrc = sections.find((s) => s.type === 'nav');
  const footSrc = sections.find((s) => s.type === 'footer');
  const frame = (mid: Section[]): Section[] => [
    ...(navSrc ? [{ ...JSON.parse(JSON.stringify(navSrc)), id: uid('s') }] : []),
    ...mid,
    ...(footSrc ? [{ ...JSON.parse(JSON.stringify(footSrc)), id: uid('s') }] : []),
  ];
  const mk = (n: string, slug: string, desc: string, mid: Section[]): Page => ({
    id: uid('p'), name: n, slug, title: `${n} | ${name}`, description: desc.slice(0, 155), sections: frame(mid),
  });

  if (o.extraPages.includes('about')) {
    pages.push(mk('About', 'about', `Learn about ${name}: who we are and what we stand for.`, [
      newSection('about', { title: copy.aboutTitle, text: copy.aboutText, points: copy.aboutPoints.map((text) => ({ text })), anchor: 'about' }),
      newSection('stats', { items: copy.stats }),
      newSection('testimonials', { items: copy.testimonials }),
      newSection('cta', { title: copy.ctaTitle, text: copy.ctaText, cta: copy.cta, ctaHref: 'contact.html' }),
    ]));
  }
  if (o.extraPages.includes('services')) {
    pages.push(mk('Services', 'services', `Services and pricing from ${name}.`, [
      newSection('features', { title: 'What we offer', items: copy.features.slice(0, 4), anchor: 'features' }),
      newSection('pricing', { plans: copy.plans.map((p) => ({ ...p, cta: 'Choose ' + p.name, ctaHref: 'contact.html', highlight: !!p.highlight })), anchor: 'pricing' }),
      newSection('faq', { items: copy.faq, anchor: 'faq' }),
    ]));
  }
  if (o.extraPages.includes('contact')) {
    pages.push(mk('Contact', 'contact', `Get in touch with ${name}.`, [
      newSection('contact', { target: brand.email || '', anchor: 'contact' }),
    ]));
  }
  if (multi) {
    // links that point to #contact etc should go to the contact page when it exists
    const hasContact = o.extraPages.includes('contact');
    pages.forEach((pg) =>
      pg.sections.forEach((s) => {
        if (hasContact && (s.props.ctaHref === '#contact')) s.props.ctaHref = 'contact.html';
        if (s.type === 'footer') s.props.links = pages.map((p) => ({ label: p.name, href: p.slug ? p.slug + '.html' : 'index.html' }));
      }),
    );
  }

  const now = Date.now();
  return {
    id: uid('site'),
    name,
    businessType: o.businessType,
    lang: 'en',
    siteUrl: o.siteUrl || '',
    brand,
    tokens: o.tokens,
    pages,
    storage: o.storage || 'local',
    createdAt: now,
    updatedAt: now,
  };
}

export function blankPage(site: Site, name: string): Page {
  const home = site.pages[0];
  const clone = (t: BlockType) => {
    const s = home.sections.find((x) => x.type === t);
    return s ? [{ ...JSON.parse(JSON.stringify(s)), id: uid('s') } as Section] : [];
  };
  let slug = slugify(name) || 'page';
  let n = 2;
  while (site.pages.some((p) => p.slug === slug)) slug = `${slugify(name) || 'page'}-${n++}`;
  const b = site.brand.name || site.name;
  return {
    id: uid('p'),
    name,
    slug,
    title: `${name} | ${b}`,
    description: '',
    sections: [...clone('nav'), newSection('features', { title: name, eyebrow: '', sub: 'Add your content here.' }), newSection('cta'), ...clone('footer')],
  };
}
