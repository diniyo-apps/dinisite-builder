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
  /** AI chat on this page: '' = all topics, a portfolio name, or 'off' */
  chat?: string;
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

export interface LangDef { code: string; label: string; name: string; rtl?: boolean }
export interface ChatBtn { on: boolean; side: 'right' | 'left' }
/** AI chat served by a dini-mcp server. Added to published pages only. */
export interface AiChat { on: boolean; server: string; business: string; side: 'right' | 'left'; avatar?: string; color?: string; greeting?: string }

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
  /** extra languages (the main one is site.lang) */
  langs?: LangDef[];
  /** translations: tr[lang][key] = text. Keys look like `<sectionId>|<path>`, `<pageId>|@title`, `brand|tagline`, `ui|<key>` */
  tr?: Record<string, Record<string, string>>;
  trH?: Record<string, Record<string, string>>; // lang -> key -> short fingerprint of the main text that was translated (to spot changed text)
  /** small built-in texts in the main language (buttons, labels). Missing keys use the English defaults. */
  ui?: Record<string, string>;
  /** floating WhatsApp button */
  chat?: ChatBtn;
  aiChat?: AiChat;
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
  big?: boolean; // image field that may be larger (hero picture)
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
  autoTranslate?: boolean; // translate new and changed text automatically (needs an AI key; off unless true)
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
