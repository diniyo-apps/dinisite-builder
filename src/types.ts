export type BlockType =
  | 'nav' | 'hero' | 'marquee' | 'features' | 'products' | 'bento' | 'about' | 'stats'
  | 'pricing' | 'testimonials' | 'gallery' | 'faq' | 'downloads' | 'cta' | 'contact' | 'footer' | 'richtext';

export type StyleId = 'bento' | 'glass' | 'bold' | 'minimal' | 'editorial' | 'vibrant';

export interface Section {
  id: string;
  type: BlockType;
  props: Record<string, any>;
}

export interface Page {
  id: string;
  name: string;
  slug: string; // '' = home (index.html)
  title: string;
  description: string;
  sections: Section[];
  /** privacy/legal page: kept out of the main menu */
  legal?: boolean;
}

export interface Legal { banner: boolean; ga4: string }

export interface Tokens {
  primary: string;
  accent: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  headingFont: string;
  bodyFont: string;
  radius: number;
  style: StyleId;
  mode: 'auto' | 'light' | 'dark';
  motion: boolean;
  density: 'compact' | 'comfortable' | 'spacious';
  darkToggle: boolean;
}

export interface Brand {
  name: string;
  tagline: string;
  email: string;
  phone: string;
  whatsapp: string;
  address: string;
}

export interface Site {
  id: string;
  name: string;
  businessType: string;
  lang: string;
  siteUrl: string;
  brand: Brand;
  tokens: Tokens;
  pages: Page[];
  isTemplate?: boolean;
  templateId?: string;
  legal?: Legal;
  guide?: boolean;
  storage: 'local' | 'supabase';
  createdAt: number;
  updatedAt: number;
}

export type FieldType = 'text' | 'textarea' | 'image' | 'select' | 'list' | 'toggle' | 'icon' | 'url' | 'link' | 'file';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: { value: string; label: string }[];
  itemFields?: FieldDef[];
  itemLabel?: string;
  newItem?: Record<string, any>;
  hint?: string;
}

export interface BlockDef {
  type: BlockType;
  label: string;
  icon: string;
  desc: string;
  fields: FieldDef[];
  defaults: () => Record<string, any>;
}

export interface Settings {
  aiProvider: 'openrouter' | 'claude';
  openrouterKey: string;
  openrouterModel: string;
  claudeKey: string;
  claudeModel: string;
  supabaseUrl: string;
  supabaseKey: string;
  githubToken: string;
  githubRepo: string; // owner/repo
  vercelToken: string;
  vercelProject: string;
  maxImageMb: number; // biggest picture kept in a project (after optimising)
  maxFileMb: number; // biggest PDF/Office file kept in a project
  maxProjectMb: number; // biggest whole project (also the sync limit)
}

export interface Copy {
  heroTitle: string;
  heroSub: string;
  cta: string;
  ctaSecondary: string;
  marquee: string[];
  features: { icon: string; title: string; text: string }[];
  aboutTitle: string;
  aboutText: string;
  aboutPoints: string[];
  stats: { value: string; label: string }[];
  plans: { name: string; price: string; text: string; features: string; highlight?: boolean }[];
  testimonials: { quote: string; name: string; role: string }[];
  faq: { q: string; a: string }[];
  ctaTitle: string;
  ctaText: string;
}

export interface Issue {
  level: 'error' | 'warn' | 'ok';
  msg: string;
  where?: string;
}
