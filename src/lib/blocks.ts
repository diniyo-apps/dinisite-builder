import type { BlockDef, BlockType, FieldDef, Section } from '../types';
import { EXTRA_ICON_PATHS } from './iconset';
import { uid } from './util';

export const ICON_NAMES = [
  'star', 'bolt', 'shield', 'heart', 'globe', 'chat', 'chart', 'clock', 'layers', 'sparkles', 'phone', 'mail', 'pin', 'check', 'users',
];

const BASE_ICON_PATHS: Record<string, string> = {
  star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  bolt: '<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  chart: '<path d="M18 20V10M12 20V4M6 20v-6"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  layers: '<path d="M12 2l10 5-10 5L2 7l10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>',
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 17l.7 1.8 1.8.7-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7L19 17z"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 7l-10 7L2 7"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
};

export const ICON_PATHS: Record<string, string> = { ...BASE_ICON_PATHS, ...EXTRA_ICON_PATHS };

const toneOptions = [
  { value: 'default', label: 'Default' },
  { value: 'soft', label: 'Soft (surface)' },
  { value: 'brand', label: 'Brand colour' },
  { value: 'dark', label: 'Dark' },
];

/** Fields every section shares (shown under "Advanced"). */
export const COMMON_FIELDS: FieldDef[] = [
  { key: 'anchor', label: 'Anchor id (for #links)', type: 'text' },
  { key: 'tone', label: 'Background tone', type: 'select', options: toneOptions },
];

/** Sections that show cards and get the "Card look" box. */
export const CARD_TYPES = ['features', 'products', 'bento', 'pricing', 'testimonials', 'faq', 'downloads'];
export const LOOK_OPTIONS = [
  { value: '', label: 'Solid (default)' },
  { value: 'glass', label: 'Glass (see-through + blur)' },
  { value: 'frosted', label: 'Frosted (milky glass)' },
  { value: 'outline', label: 'Outline only' },
  { value: 'soft', label: 'Soft shadow, no border' },
];
export const LOOK_MAX_BLUR = 20; // performance cap
export const LOOK_MAX_CLEAR = 80; // keeps text readable
export const LOOK_LITE_ITEMS = 12; // more cards than this: blur is switched off

const ph = ''; // empty image = built-in gradient placeholder

export const BLOCKS: BlockDef[] = [
  {
    type: 'nav', label: 'Navigation', icon: '☰', desc: 'Logo, links and button',
    fields: [
      { key: 'brand', label: 'Logo text', type: 'text' },
      { key: 'logo', label: 'Logo image (optional)', type: 'image' },
      { key: 'linkMode', label: 'Links', type: 'select', options: [{ value: 'custom', label: 'Custom links' }, { value: 'pages', label: 'Pages of this site' }] },
      { key: 'links', label: 'Links', type: 'list', itemLabel: 'label', newItem: { label: 'Link', href: '#' }, itemFields: [{ key: 'label', label: 'Label', type: 'text' }, { key: 'href', label: 'Link', type: 'url' }] },
      { key: 'cta', label: 'Button text', type: 'text' },
      { key: 'ctaHref', label: 'Button link', type: 'url' },
    ],
    defaults: () => ({ brand: 'Brand', logo: ph, linkMode: 'custom', links: [{ label: 'Features', href: '#features' }, { label: 'About', href: '#about' }, { label: 'Contact', href: '#contact' }], cta: 'Get started', ctaHref: '#contact', anchor: 'top', tone: 'default' }),
  },
  {
    type: 'hero', label: 'Hero', icon: '🦸', desc: 'Big headline with buttons',
    fields: [
      { key: 'variant', label: 'Layout', type: 'select', options: [{ value: 'center', label: 'Centered' }, { value: 'split', label: 'Split with image' }] },
      { key: 'eyebrow', label: 'Small badge text', type: 'text' },
      { key: 'title', label: 'Headline', type: 'textarea' },
      { key: 'sub', label: 'Sub-headline', type: 'textarea' },
      { key: 'cta', label: 'Main button', type: 'text' },
      { key: 'ctaHref', label: 'Main button link', type: 'url' },
      { key: 'cta2', label: 'Second button', type: 'text' },
      { key: 'cta2Href', label: 'Second button link', type: 'url' },
      { key: 'image', label: 'Image', type: 'image', big: true },
    ],
    defaults: () => ({ variant: 'center', eyebrow: 'New · Now open', title: 'A headline that makes people stop', sub: 'One clear sentence about what you do and who it is for.', cta: 'Get started', ctaHref: '#contact', cta2: 'Learn more', cta2Href: '#features', image: ph, anchor: 'home', tone: 'default' }),
  },
  {
    type: 'marquee', label: 'Moving text', icon: '〰️', desc: 'Scrolling kinetic text strip',
    fields: [{ key: 'items', label: 'Words', type: 'list', itemLabel: 'text', newItem: { text: 'New word' }, itemFields: [{ key: 'text', label: 'Text', type: 'text' }] }],
    defaults: () => ({ items: [{ text: 'Design' }, { text: 'Build' }, { text: 'Launch' }, { text: 'Grow' }], anchor: '', tone: 'brand' }),
  },
  {
    type: 'features', label: 'Features', icon: '⭐', desc: 'Icon cards or list',
    fields: [
      { key: 'variant', label: 'Layout', type: 'select', options: [{ value: 'cards', label: 'Cards' }, { value: 'list', label: 'Open list' }] },
      { key: 'eyebrow', label: 'Small label', type: 'text' },
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'sub', label: 'Intro', type: 'textarea' },
      { key: 'items', label: 'Items', type: 'list', itemLabel: 'title', newItem: { icon: 'star', title: 'New feature', text: 'Describe it.' }, itemFields: [{ key: 'icon', label: 'Icon', type: 'icon' }, { key: 'title', label: 'Title', type: 'text' }, { key: 'text', label: 'Text', type: 'textarea' }, { key: 'href', label: 'Click opens', type: 'link' }] },
    ],
    defaults: () => ({ variant: 'cards', eyebrow: 'What we do', title: 'Everything you need', sub: 'A short intro to the section.', items: [{ icon: 'bolt', title: 'Fast', text: 'Quick to start and quick to deliver.' }, { icon: 'shield', title: 'Reliable', text: 'Built to last and easy to trust.' }, { icon: 'heart', title: 'Caring', text: 'Friendly people who listen first.' }], anchor: 'features', tone: 'default' }),
  },
  {
    type: 'products', label: 'Product cards', icon: '🛍️', desc: 'Photo or pattern cards for products',
    fields: [
      { key: 'eyebrow', label: 'Small label', type: 'text' },
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'sub', label: 'Intro', type: 'textarea' },
      { key: 'shape', label: 'Picture shape', type: 'select', options: [{ value: 'rounded', label: 'Rounded card' }, { value: 'arch', label: 'Arch' }, { value: 'circle', label: 'Circle' }] },
      { key: 'pattern', label: 'Pattern', type: 'select', options: [{ value: 'leaves', label: 'Leaves' }, { value: 'dots', label: 'Dots' }, { value: 'waves', label: 'Waves' }, { value: 'diamonds', label: 'Diamonds' }, { value: 'grid', label: 'Grid' }, { value: 'rays', label: 'Rays' }, { value: 'none', label: 'Plain colour' }] },
      { key: 'enquiry', label: 'Enquiry list (visitors tap Add to list, then send the whole list on WhatsApp)', type: 'toggle', hint: 'Needs your WhatsApp number in Site settings. Price and quantity are discussed on WhatsApp.' },
      { key: 'items', label: 'Products', type: 'list', itemLabel: 'title', newItem: { icon: 'spice-jar', tint: 'brand', title: 'New product', text: 'A short line about it.', price: '', image: '', button: 'Enquire', href: '' }, itemFields: [{ key: 'title', label: 'Name', type: 'text' }, { key: 'text', label: 'Short text', type: 'textarea' }, { key: 'price', label: 'Price or note (optional)', type: 'text', hint: 'For example: From Rs. 1,200' }, { key: 'icon', label: 'Icon (shown when there is no photo)', type: 'icon' }, { key: 'image', label: 'Photo (optional, replaces the icon)', type: 'image' }, { key: 'tint', label: 'Colour', type: 'select', options: [{ value: 'brand', label: 'Brand colour' }, { value: 'cinnamon', label: 'Cinnamon' }, { value: 'turmeric', label: 'Turmeric' }, { value: 'cardamom', label: 'Cardamom' }, { value: 'pepper', label: 'Pepper' }, { value: 'clove', label: 'Clove' }, { value: 'tea', label: 'Tea' }, { value: 'ocean', label: 'Ocean' }, { value: 'rose', label: 'Rose' }, { value: 'plum', label: 'Plum' }] }, { key: 'button', label: 'Button text', type: 'text' }, { key: 'href', label: 'Button opens (empty = WhatsApp or contact)', type: 'link' }] },
    ],
    defaults: () => ({ eyebrow: 'Our products', title: 'Choose your favourite', sub: 'Pure and fresh, packed with care.', style: 'pattern', shape: 'rounded', pattern: 'leaves', items: [{ icon: 'spice-cinnamon', tint: 'cinnamon', title: 'Ceylon cinnamon', text: 'True cinnamon quills with a sweet, delicate aroma.', price: '', image: '', button: 'Enquire', href: '' }, { icon: 'spice-cardamom', tint: 'cardamom', title: 'Green cardamom', text: 'Plump, fragrant pods for tea, sweets and curries.', price: '', image: '', button: 'Enquire', href: '' }, { icon: 'spice-pepper', tint: 'pepper', title: 'Black pepper', text: 'Bold, sharp and freshly packed.', price: '', image: '', button: 'Enquire', href: '' }, { icon: 'spice-giftpack', tint: 'turmeric', title: 'Gift packs', text: 'A curated selection, beautifully boxed.', price: '', image: '', button: 'Enquire', href: '' }], anchor: 'products', tone: 'default' }),
  },
  {
    type: 'bento', label: 'Bento grid', icon: '🧩', desc: 'Modern tile grid',
    fields: [
      { key: 'eyebrow', label: 'Small label', type: 'text' },
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'sub', label: 'Intro', type: 'textarea' },
      { key: 'items', label: 'Tiles', type: 'list', itemLabel: 'title', newItem: { size: 'normal', icon: 'star', title: 'New tile', text: 'Short text.', image: '' }, itemFields: [{ key: 'size', label: 'Size', type: 'select', options: [{ value: 'normal', label: 'Normal' }, { value: 'wide', label: 'Wide' }, { value: 'tall', label: 'Tall' }, { value: 'big', label: 'Big' }] }, { key: 'icon', label: 'Icon', type: 'icon' }, { key: 'title', label: 'Title', type: 'text' }, { key: 'text', label: 'Text', type: 'textarea' }, { key: 'image', label: 'Image (optional)', type: 'image' }, { key: 'href', label: 'Click opens', type: 'link' }] },
    ],
    defaults: () => ({ eyebrow: 'Highlights', title: 'Made to stand out', sub: 'A grid of the things that matter most.', items: [{ size: 'big', icon: 'sparkles', title: 'Your main strength', text: 'Use the biggest tile for what you are best at.', image: '' }, { size: 'normal', icon: 'bolt', title: 'Speed', text: 'Fast results.', image: '' }, { size: 'normal', icon: 'shield', title: 'Trust', text: 'Safe and reliable.', image: '' }, { size: 'wide', icon: 'chart', title: 'Results you can measure', text: 'Show proof, numbers or outcomes here.', image: '' }], anchor: 'features', tone: 'default' }),
  },
  {
    type: 'about', label: 'About', icon: '📖', desc: 'Story with image and points',
    fields: [
      { key: 'reverse', label: 'Image on the left', type: 'toggle' },
      { key: 'eyebrow', label: 'Small label', type: 'text' },
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'text', label: 'Story', type: 'textarea' },
      { key: 'points', label: 'Key points', type: 'list', itemLabel: 'text', newItem: { text: 'New point' }, itemFields: [{ key: 'text', label: 'Point', type: 'text' }] },
      { key: 'image', label: 'Image', type: 'image' },
    ],
    defaults: () => ({ reverse: false, eyebrow: 'About us', title: 'Our story', text: 'Tell visitors who you are, why you started and what you believe in.', points: [{ text: 'Experienced team' }, { text: 'Clear, honest pricing' }, { text: 'Support you can reach' }], image: ph, anchor: 'about', tone: 'default' }),
  },
  {
    type: 'stats', label: 'Numbers', icon: '🔢', desc: 'Big proof numbers',
    fields: [{ key: 'items', label: 'Numbers', type: 'list', itemLabel: 'label', newItem: { value: '100+', label: 'Label' }, itemFields: [{ key: 'value', label: 'Value', type: 'text' }, { key: 'label', label: 'Label', type: 'text' }] }],
    defaults: () => ({ items: [{ value: '10+', label: 'Years of experience' }, { value: '500+', label: 'Happy clients' }, { value: '24/7', label: 'Support' }, { value: '99%', label: 'Satisfaction' }], anchor: '', tone: 'soft' }),
  },
  {
    type: 'pricing', label: 'Services & pricing', icon: '💳', desc: 'Plans or price list',
    fields: [
      { key: 'eyebrow', label: 'Small label', type: 'text' },
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'sub', label: 'Intro', type: 'textarea' },
      { key: 'plans', label: 'Plans', type: 'list', itemLabel: 'name', newItem: { name: 'Plan', price: '$0', text: 'Short description', features: 'Feature one\nFeature two', cta: 'Choose', ctaHref: '#contact', highlight: false }, itemFields: [{ key: 'name', label: 'Name', type: 'text' }, { key: 'price', label: 'Price', type: 'text' }, { key: 'text', label: 'Description', type: 'text' }, { key: 'features', label: 'Features (one per line)', type: 'textarea' }, { key: 'cta', label: 'Button', type: 'text' }, { key: 'ctaHref', label: 'Button link', type: 'url' }, { key: 'highlight', label: 'Highlight this plan', type: 'toggle' }] },
    ],
    defaults: () => ({ eyebrow: 'Pricing', title: 'Simple, honest pricing', sub: 'Pick what fits. Change any time.', plans: [{ name: 'Starter', price: '$29', text: 'For getting going', features: 'One service\nEmail support\nMonthly report', cta: 'Choose Starter', ctaHref: '#contact', highlight: false }, { name: 'Growth', price: '$79', text: 'Most popular', features: 'Everything in Starter\nPriority support\nWeekly report', cta: 'Choose Growth', ctaHref: '#contact', highlight: true }, { name: 'Pro', price: '$149', text: 'For larger teams', features: 'Everything in Growth\nDedicated manager\nCustom work', cta: 'Choose Pro', ctaHref: '#contact', highlight: false }], anchor: 'pricing', tone: 'default' }),
  },
  {
    type: 'testimonials', label: 'Testimonials', icon: '💬', desc: 'Customer quotes',
    fields: [
      { key: 'eyebrow', label: 'Small label', type: 'text' },
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'items', label: 'Quotes', type: 'list', itemLabel: 'name', newItem: { quote: 'Great work!', name: 'Name', role: 'Role' }, itemFields: [{ key: 'quote', label: 'Quote', type: 'textarea' }, { key: 'name', label: 'Name', type: 'text' }, { key: 'role', label: 'Role', type: 'text' }] },
    ],
    defaults: () => ({ eyebrow: 'Kind words', title: 'People love working with us', items: [{ quote: 'Professional, quick and a pleasure to work with.', name: 'A. Perera', role: 'Customer' }, { quote: 'They understood exactly what we needed.', name: 'S. Fernando', role: 'Customer' }, { quote: 'Highly recommended to anyone.', name: 'M. Silva', role: 'Customer' }], anchor: 'reviews', tone: 'soft' }),
  },
  {
    type: 'gallery', label: 'Gallery', icon: '🖼️', desc: 'Photo grid',
    fields: [
      { key: 'eyebrow', label: 'Small label', type: 'text' },
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'items', label: 'Images', type: 'list', itemLabel: 'alt', newItem: { image: '', alt: 'Describe the image' }, itemFields: [{ key: 'image', label: 'Image', type: 'image' }, { key: 'alt', label: 'Description (for accessibility)', type: 'text' }] },
    ],
    defaults: () => ({ eyebrow: 'Gallery', title: 'A look inside', items: [{ image: ph, alt: 'Photo one' }, { image: ph, alt: 'Photo two' }, { image: ph, alt: 'Photo three' }, { image: ph, alt: 'Photo four' }, { image: ph, alt: 'Photo five' }, { image: ph, alt: 'Photo six' }], anchor: 'gallery', tone: 'default' }),
  },
  {
    type: 'faq', label: 'FAQ', icon: '❓', desc: 'Questions and answers',
    fields: [
      { key: 'eyebrow', label: 'Small label', type: 'text' },
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'items', label: 'Questions', type: 'list', itemLabel: 'q', newItem: { q: 'New question?', a: 'Answer.' }, itemFields: [{ key: 'q', label: 'Question', type: 'text' }, { key: 'a', label: 'Answer', type: 'textarea' }] },
    ],
    defaults: () => ({ eyebrow: 'FAQ', title: 'Questions, answered', items: [{ q: 'How do I get started?', a: 'Send us a message and we will reply within one working day.' }, { q: 'How much does it cost?', a: 'See the pricing above, or ask for a custom quote.' }, { q: 'Can I change my mind later?', a: 'Yes. We keep things flexible.' }], anchor: 'faq', tone: 'default' }),
  },
  {
    type: 'downloads', label: 'Downloads', icon: '📥', desc: 'Catalogs, brochures, files',
    fields: [
      { key: 'eyebrow', label: 'Small label', type: 'text' },
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'sub', label: 'Intro text', type: 'textarea' },
      { key: 'items', label: 'Files', type: 'list', itemLabel: 'title', newItem: { title: 'New download', text: 'What is inside this file.', file: '' }, itemFields: [{ key: 'title', label: 'Title', type: 'text' }, { key: 'text', label: 'Short description', type: 'textarea' }, { key: 'file', label: 'File (upload) or link', type: 'file', hint: 'PDF, Word, Excel, PowerPoint, ZIP, CSV, images. Size limit is set in Settings (4 MB by default). Or paste a link (Google Drive, Dropbox…).' }, { key: 'button', label: 'Button text', type: 'text' }] },
    ],
    defaults: () => ({ eyebrow: 'Downloads', title: 'Download our catalog', sub: 'Brochures, price lists and product catalogs. Free to download.', items: [{ title: 'Product catalog', text: 'Our full range with details and photos.', file: '', button: 'Download' }, { title: 'Price list', text: 'Current prices and minimum orders.', file: '', button: 'Download' }], anchor: 'downloads', tone: 'default' }),
  },
  {
    type: 'cta', label: 'Call to action', icon: '📣', desc: 'Final push banner',
    fields: [
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'text', label: 'Text', type: 'textarea' },
      { key: 'cta', label: 'Button', type: 'text' },
      { key: 'ctaHref', label: 'Button link', type: 'url' },
    ],
    defaults: () => ({ title: 'Ready to start?', text: 'Tell us what you need and we will take it from there.', cta: 'Contact us', ctaHref: '#contact', anchor: '', tone: 'brand' }),
  },
  {
    type: 'contact', label: 'Contact form', icon: '✉️', desc: 'Form + details',
    fields: [
      { key: 'eyebrow', label: 'Small label', type: 'text' },
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'text', label: 'Text', type: 'textarea' },
      { key: 'mode', label: 'When someone sends the form', type: 'select', options: [{ value: 'mailto', label: 'Open their email app' }, { value: 'whatsapp', label: 'Open WhatsApp' }, { value: 'formspree', label: 'Send via Formspree' }, { value: 'webhook', label: 'Send to a webhook (Zapier, Make, n8n)' }] },
      { key: 'target', label: 'Email / WhatsApp number / Formspree or webhook URL', type: 'text', hint: 'Leave empty to use the email or WhatsApp from Site settings. A webhook URL must start with https://' },
      { key: 'okText', label: 'Message after sending (webhook)', type: 'text' },
      { key: 'button', label: 'Button text', type: 'text' },
    ],
    defaults: () => ({ eyebrow: 'Contact', title: 'Let us talk', text: 'Send a message and we will get back to you soon.', mode: 'mailto', target: '', button: 'Send message', anchor: 'contact', tone: 'default' }),
  },
  {
    type: 'footer', label: 'Footer', icon: '⬇️', desc: 'Links and copyright',
    fields: [
      { key: 'brand', label: 'Name', type: 'text' },
      { key: 'text', label: 'Short text', type: 'textarea' },
      { key: 'links', label: 'Links', type: 'list', itemLabel: 'label', newItem: { label: 'Link', href: '#' }, itemFields: [{ key: 'label', label: 'Label', type: 'text' }, { key: 'href', label: 'Link', type: 'url' }] },
      { key: 'copyright', label: 'Copyright line', type: 'text' },
    ],
    defaults: () => ({ brand: 'Brand', text: 'Short line about your business.', links: [{ label: 'Home', href: '#top' }, { label: 'Contact', href: '#contact' }], copyright: '© ' + new Date().getFullYear() + ' Brand. All rights reserved.', anchor: '', tone: 'soft' }),
  },
  {
    type: 'richtext', label: 'Text page', icon: '📄', desc: 'Long text, like a privacy policy',
    fields: [
      { key: 'title', label: 'Page heading', type: 'text' },
      { key: 'updated', label: 'Small line under the heading', type: 'text' },
      { key: 'body', label: 'Text', type: 'textarea', hint: 'Blank line = new paragraph. Start a line with ## for a heading, or - for a bullet.' },
    ],
    defaults: () => ({ title: 'Page heading', updated: '', body: '## A heading\nWrite your text here.\n\n- First point\n- Second point', anchor: '', tone: 'default' }),
  },
];

export const getBlock = (t: BlockType) => BLOCKS.find((b) => b.type === t)!;

export function newSection(type: BlockType, overrides: Record<string, any> = {}): Section {
  return { id: uid('s'), type, props: { ...getBlock(type).defaults(), ...overrides } };
}

/** Paths of all text fields in a section (for AI rewrite). */
export function textPaths(sec: Section): { path: string; value: string }[] {
  const def = getBlock(sec.type);
  const out: { path: string; value: string }[] = [];
  const walk = (fields: FieldDef[], obj: any, prefix: string) => {
    for (const f of fields) {
      const v = obj?.[f.key];
      const p = prefix + f.key;
      if ((f.type === 'text' || f.type === 'textarea') && typeof v === 'string' && v.trim()) {
        if (f.key === 'anchor') continue;
        out.push({ path: p, value: v });
      } else if (f.type === 'list' && Array.isArray(v) && f.itemFields) {
        v.forEach((it, i) => walk(f.itemFields!, it, `${p}.${i}.`));
      }
    }
  };
  walk(def.fields, sec.props, '');
  return out;
}
