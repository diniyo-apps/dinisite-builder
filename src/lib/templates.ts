import type { Brand, Section, Site, Tokens } from '../types';
import { art, type ArtColors } from './art';
import { newSection as S } from './blocks';
import { uid } from './util';

export type TemplateMode = 'light' | 'dark';

export interface TemplateDef {
  id: string;
  name: string;
  mode: TemplateMode;
  kind: string; // best for
  blurb: string;
  businessType: string;
  swatch: [string, string, string];
  tokens: Tokens;
  blank?: boolean;
  defaults: { name: string; tagline: string; email: string };
  title: string;
  description: string;
  build: (n: string, b: Brand) => Section[];
}

const base: Tokens = {
  primary: '#4f46e5', accent: '#06b6d4', bg: '#ffffff', surface: '#ffffff', text: '#0f172a', muted: '#566074',
  headingFont: 'Plus Jakarta Sans', bodyFont: 'Inter', radius: 24, style: 'bento', mode: 'light', motion: true,
  density: 'comfortable', darkToggle: true,
};

const nav = (n: string, links: [string, string][], cta: string) => S('nav', { brand: n, links: links.map(([label, href]) => ({ label, href })), cta, ctaHref: '#contact' });
const foot = (n: string, text: string, links: [string, string][]) =>
  S('footer', { brand: n, text, links: [{ label: 'Home', href: '#top' }, ...links.map(([label, href]) => ({ label, href }))], copyright: `© ${new Date().getFullYear()} ${n}. All rights reserved.` });
const contact = (b: Brand, title: string, text: string) => S('contact', { eyebrow: 'Contact', title, text, target: b.email || '', button: 'Send message' });

/* ------------------------------- LIGHT -------------------------------- */

const lumenArt: ArtColors = { a: '#c4c6ff', b: '#a4f0e0', c: '#ffd3ee', bg: '#f1f2ff' };
const lumen: TemplateDef = {
  id: 'lumen', name: 'Lumen', mode: 'light', kind: 'SaaS · apps · startups', businessType: 'saas',
  blurb: 'Bright, airy and modern. Soft gradients, rounded tiles and calm confidence.',
  swatch: ['#5b5ef0', '#14b8a6', '#f1f2ff'],
  tokens: { ...base, primary: '#5457e8', accent: '#0ea5a0', bg: '#fbfbff', surface: '#ffffff', text: '#0e1330', muted: '#545b78', headingFont: 'Plus Jakarta Sans', bodyFont: 'Inter', radius: 26, style: 'bento' },
  defaults: { name: 'Lumen', tagline: 'Plan, build and ship in one calm workspace.', email: 'hello@lumen.app' },
  title: 'Lumen | Plan, build and ship in one calm workspace', description: 'Lumen brings tasks, docs and chat into one calm workspace so small teams ship faster with less noise.',
  build: (n, b) => [
    nav(n, [['Features', '#features'], ['Pricing', '#pricing'], ['FAQ', '#faq']], 'Start free'),
    S('hero', { variant: 'split', eyebrow: 'New · Version 2 is here', title: b.tagline || 'Plan, build and ship in one calm workspace', sub: `${n} brings tasks, docs and conversations together, so your team spends less time juggling tools and more time doing great work.`, cta: 'Start free', ctaHref: '#pricing', cta2: 'See how it works', cta2Href: '#features', image: art('mesh', lumenArt, 3) }),
    S('marquee', { items: ['Fast setup', 'No clutter', 'Works offline', 'Private by default', 'Loved by small teams'].map((text) => ({ text })), tone: 'brand' }),
    S('bento', { eyebrow: 'Why teams switch', title: 'Everything in its place', sub: 'Powerful where it counts. Quiet everywhere else.', items: [
      { size: 'big', icon: 'sparkles', title: 'Smart by default', text: `${n} organises your work for you, so the right thing is always at the top.`, image: art('grid', { a: '#c4c6ff', b: '#a4f0e0', c: '#ffd3ee', bg: '#f6f7ff', ink: '#0e1330' }, 5) },
      { size: 'normal', icon: 'bolt', title: 'Lightning quick', text: 'Opens instantly. Searches in a blink.', image: '' },
      { size: 'normal', icon: 'shield', title: 'Private', text: 'Your data stays yours, always.', image: '' },
      { size: 'wide', icon: 'chart', title: 'See progress at a glance', text: 'Clear dashboards show what is moving and what is stuck, without a single meeting.', image: '' },
    ] }),
    S('stats', { items: [{ value: '12k+', label: 'Teams on board' }, { value: '3.2x', label: 'Faster delivery' }, { value: '99.99%', label: 'Uptime' }, { value: '4.9★', label: 'Average rating' }], tone: 'soft' }),
    S('pricing', { eyebrow: 'Pricing', title: 'Simple plans that scale with you', sub: 'Start free. Upgrade only when you are ready.', plans: [
      { name: 'Free', price: '$0', text: 'For individuals', features: 'Up to 3 projects\nCore features\nCommunity support', cta: 'Start free', ctaHref: '#contact', highlight: false },
      { name: 'Team', price: '$12', text: 'Per person, per month', features: 'Unlimited projects\nAutomations\nPriority support\nAdmin controls', cta: 'Try Team free', ctaHref: '#contact', highlight: true },
      { name: 'Business', price: '$29', text: 'For larger teams', features: 'Everything in Team\nSSO and audit log\nDedicated manager', cta: 'Talk to us', ctaHref: '#contact', highlight: false },
    ] }),
    S('testimonials', { eyebrow: 'Loved by teams', title: 'The calm they were looking for', items: [
      { quote: `We dropped four tools for ${n}. Our Mondays are finally quiet.`, name: 'Priya N.', role: 'Head of Product' },
      { quote: 'The cleanest, fastest app our team uses every single day.', name: 'Daniel R.', role: 'Engineering lead' },
      { quote: 'Setup took ten minutes. Adoption took zero convincing.', name: 'Amaya S.', role: 'Operations manager' },
    ], tone: 'default' }),
    S('faq', { eyebrow: 'FAQ', title: 'Questions, answered', items: [
      { q: 'Is there a free plan?', a: 'Yes. The Free plan is free forever and needs no credit card.' },
      { q: 'Can I import from other tools?', a: 'Yes. Bring your projects in with a single file or connect your existing account.' },
      { q: 'Is my data safe?', a: 'Everything is encrypted in transit and at rest, and you can export or delete it any time.' },
    ], tone: 'soft' }),
    S('cta', { title: 'Give your team a calmer way to work', text: 'Start free today. No credit card, no setup call.', cta: 'Start free', ctaHref: '#contact', tone: 'brand' }),
    contact(b, 'Say hello', `Questions about ${n}? We reply within one working day.`),
    foot(n, 'The calm workspace for small teams.', [['Features', '#features'], ['Pricing', '#pricing'], ['FAQ', '#faq']]),
  ],
};

const atelierArt: ArtColors = { a: '#e9cdb8', b: '#cf8f6b', c: '#2f3e46', bg: '#f4ece1', ink: '#1c1917' };
const atelier: TemplateDef = {
  id: 'atelier', name: 'Atelier', mode: 'light', kind: 'Portfolio · studios · creatives', businessType: 'portfolio',
  blurb: 'Warm paper, elegant serif headlines and gallery-style layouts. Feels like a printed monograph.',
  swatch: ['#b4411b', '#1f2937', '#f4ece1'],
  tokens: { ...base, primary: '#b4411b', accent: '#1f2937', bg: '#fbf8f3', surface: '#ffffff', text: '#1c1917', muted: '#57534e', headingFont: 'Fraunces', bodyFont: 'Inter', radius: 4, style: 'editorial', density: 'spacious' },
  defaults: { name: 'Studio Marlowe', tagline: 'Quiet design for loud ideas.', email: 'hello@studiomarlowe.com' },
  title: 'Studio Marlowe | Quiet design for loud ideas', description: 'An independent design studio crafting identities, websites and printed work for people with something to say.',
  build: (n, b) => [
    nav(n, [['Work', '#gallery'], ['Studio', '#about'], ['Kind words', '#reviews']], 'Start a project'),
    S('hero', { variant: 'center', eyebrow: 'Independent design studio', title: b.tagline || 'Quiet design for loud ideas.', sub: `${n} makes identities, websites and printed work for people with something worth saying. Small team, careful craft.`, cta: 'See selected work', ctaHref: '#gallery', cta2: 'Start a project', cta2Href: '#contact', image: art('arch', atelierArt, 2) }),
    S('gallery', { eyebrow: 'Selected work', title: 'Recent projects', items: [
      { image: art('petals', { a: '#e9cdb8', b: '#cf8f6b', c: '#7a9a8a', bg: '#f4ece1', ink: '#1c1917' }, 1), alt: 'Botanical identity for a flower studio' },
      { image: art('sun', { a: '#e9a36b', b: '#b4411b', c: '#f6d9a8', bg: '#2a1d17' }, 2), alt: 'Poster series for a jazz festival' },
      { image: art('waves', { a: '#2f3e46', b: '#84a98c', c: '#cad2c5', bg: '#f1efe8' }, 3), alt: 'Packaging for a coastal tea brand' },
      { image: art('rings', { a: '#b4411b', b: '#1f2937', c: '#cf8f6b', bg: '#f4ece1' }, 4), alt: 'Website for an architecture practice' },
      { image: art('blocks', { a: '#f2c14e', b: '#e3705a', c: '#7fb7be', bg: '#fbf8f3', ink: '#1c1917' }, 5), alt: 'Children\'s book illustration system' },
      { image: art('mesh', { a: '#e9cdb8', b: '#cf8f6b', c: '#9bb1a1', bg: '#f4ece1' }, 6), alt: 'Brand guidelines for a ceramics maker' },
    ] }),
    S('about', { reverse: true, eyebrow: 'The studio', title: 'Thoughtful work, made slowly', text: `${n} is a small independent studio. We work with a handful of clients each year so every project gets full attention, honest conversation and the craft it deserves.`, points: ['Identity and brand systems', 'Websites and digital products', 'Print, packaging and editorial'].map((text) => ({ text })), image: art('arch', { a: '#cf8f6b', b: '#2f3e46', c: '#e9cdb8', bg: '#f4ece1', ink: '#1c1917' }, 8) }),
    S('stats', { items: [{ value: '14', label: 'Years of practice' }, { value: '120+', label: 'Projects shipped' }, { value: '9', label: 'Design awards' }, { value: '3', label: 'Weeks to first draft' }], tone: 'soft' }),
    S('testimonials', { eyebrow: 'Kind words', title: 'From people we have worked with', items: [
      { quote: 'They listened first, then made something better than we asked for.', name: 'Helena V.', role: 'Founder, Oak & Ember' },
      { quote: 'Precise, warm and refreshingly honest about what would work.', name: 'Rahul M.', role: 'Creative director' },
      { quote: 'Our brand finally looks the way it always felt.', name: 'Sofia L.', role: 'Owner, Café Lune' },
    ], tone: 'default' }),
    S('cta', { title: 'Have something worth saying?', text: 'We take on a few new projects each season. Tell us about yours.', cta: 'Start a project', ctaHref: '#contact', tone: 'dark' }),
    contact(b, 'Let us talk', 'Tell us a little about your project, timing and budget. We reply within two working days.'),
    foot(n, 'Independent design studio.', [['Work', '#gallery'], ['Studio', '#about'], ['Contact', '#contact']]),
  ],
};

const botanica: TemplateDef = {
  id: 'botanica', name: 'Botanica', mode: 'light', kind: 'Cafés · wellness · local business', businessType: 'restaurant',
  blurb: 'Soft, natural and welcoming. Sage greens, warm paper and generous breathing room.',
  swatch: ['#2f6f55', '#d98a3d', '#f7f4ec'],
  tokens: { ...base, primary: '#2b6a50', accent: '#c9792a', bg: '#f7f4ec', surface: '#fffdf8', text: '#1e2a24', muted: '#56635b', headingFont: 'DM Serif Display', bodyFont: 'Manrope', radius: 22, style: 'minimal', density: 'spacious' },
  defaults: { name: 'Botanica', tagline: 'Slow mornings, honest food, good company.', email: 'hello@botanica.cafe' },
  title: 'Botanica | Slow mornings, honest food', description: 'A neighbourhood plant-based café and wellness space serving seasonal food, great coffee and slow mornings.',
  build: (n, b) => [
    nav(n, [['About', '#about'], ['Menu', '#pricing'], ['Visit', '#contact']], 'Reserve a table'),
    S('hero', { variant: 'split', eyebrow: 'Open daily · 7am to 6pm', title: b.tagline || 'Slow mornings, honest food, good company.', sub: `Welcome to ${n}. Seasonal plates, small-batch coffee and a sunny corner that feels like home.`, cta: 'Reserve a table', ctaHref: '#contact', cta2: 'See the menu', cta2Href: '#pricing', image: art('petals', { a: '#9fc4ae', b: '#e8b36f', c: '#cfe0d3', bg: '#efe9d9', ink: '#1e2a24' }, 4) }),
    S('features', { variant: 'cards', eyebrow: 'What we care about', title: 'Simple things, done well', sub: 'We cook the way we like to eat: seasonal, local and made with care.', items: [
      { icon: 'heart', title: 'Plant-forward', text: 'Vegetables take centre stage, with plenty for everyone at the table.' },
      { icon: 'pin', title: 'Locally sourced', text: 'Grown by neighbours within an hour of our kitchen.' },
      { icon: 'clock', title: 'Made fresh', text: 'Baked, brewed and chopped every morning, never reheated.' },
    ] }),
    S('about', { reverse: false, eyebrow: 'Our story', title: 'A small place with a big heart', text: `${n} started as a weekend market stall and grew into the corner café we always wished existed. Everyone is welcome, dogs included.`, points: ['Fresh pastries from 7am', 'Vegan and gluten-free options', 'Private events and workshops'].map((text) => ({ text })), image: art('arch', { a: '#9fc4ae', b: '#e8b36f', c: '#2b6a50', bg: '#efe9d9', ink: '#1e2a24' }, 11), tone: 'soft' }),
    S('gallery', { eyebrow: `Inside ${n}`, title: 'Come hungry', items: [
      { image: art('petals', { a: '#9fc4ae', b: '#e8b36f', c: '#f2cfa3', bg: '#efe9d9', ink: '#1e2a24' }, 21), alt: 'Seasonal salad' },
      { image: art('waves', { a: '#2b6a50', b: '#9fc4ae', c: '#e8b36f', bg: '#f7f4ec' }, 22), alt: 'Morning light in the café' },
      { image: art('sun', { a: '#e8b36f', b: '#c9792a', c: '#f6e3c1', bg: '#f7f4ec' }, 23), alt: 'Fresh bakes' },
      { image: art('arch', { a: '#cfe0d3', b: '#9fc4ae', c: '#e8b36f', bg: '#f7f4ec', ink: '#1e2a24' }, 24), alt: 'The sunny corner' },
    ] }),
    S('pricing', { eyebrow: 'Menu highlights', title: 'Our favourites', sub: 'The full menu changes with the seasons.', plans: [
      { name: 'Breakfast', price: '$9', text: 'Until 11am', features: 'Avocado sourdough\nBerry oat bowl\nFlat white', cta: 'Reserve', ctaHref: '#contact', highlight: false },
      { name: 'Lunch plate', price: '$14', text: 'Most loved', features: 'Seasonal bowl\nHouse lemonade\nSweet bite', cta: 'Reserve', ctaHref: '#contact', highlight: true },
      { name: 'Afternoon tea', price: '$12', text: 'From 3pm', features: 'Pot of tea\nScone and jam\nFruit cake', cta: 'Reserve', ctaHref: '#contact', highlight: false },
    ] }),
    S('testimonials', { eyebrow: 'Kind words', title: 'Our regulars say', items: [
      { quote: 'The best flat white in town and a seat that never feels rushed.', name: 'Nadia K.', role: 'Regular' },
      { quote: 'Fresh, generous and made with obvious love.', name: 'Tom H.', role: 'Neighbour' },
      { quote: 'We hold every birthday brunch here now.', name: 'Isha P.', role: 'Guest' },
    ], tone: 'soft' }),
    S('cta', { title: 'Save a seat for the weekend', text: 'Tables go quickly on Saturdays. Book yours today.', cta: 'Reserve a table', ctaHref: '#contact', tone: 'brand' }),
    contact(b, 'Come and visit', 'Booking, events or just saying hi? We would love to hear from you.'),
    foot(n, 'A neighbourhood café and wellness space.', [['About', '#about'], ['Menu', '#pricing'], ['Visit', '#contact']]),
  ],
};

const sorbet: TemplateDef = {
  id: 'sorbet', name: 'Sorbet', mode: 'light', kind: 'Shops · beauty · creators', businessType: 'shop',
  blurb: 'Playful, juicy and confident. Big colour, round shapes and a retro sunset.',
  swatch: ['#d6248f', '#ff9f1c', '#fff1f8'],
  tokens: { ...base, primary: '#c71f86', accent: '#f08c00', bg: '#fff8fc', surface: '#ffffff', text: '#2b0a24', muted: '#6b4a63', headingFont: 'Space Grotesk', bodyFont: 'Inter', radius: 32, style: 'vibrant' },
  defaults: { name: 'Sorbet & Co', tagline: 'Little luxuries that make every day sweeter.', email: 'hello@sorbet.co' },
  title: 'Sorbet & Co | Little luxuries for every day', description: 'Handmade body care, candles and gifts in joyful colours, made in small batches and shipped with love.',
  build: (n, b) => [
    nav(n, [['Why us', '#features'], ['Shop', '#gallery'], ['Reviews', '#reviews']], 'Shop now'),
    S('hero', { variant: 'center', eyebrow: 'New · Summer collection', title: b.tagline || 'Little luxuries that make every day sweeter.', sub: `${n} makes small-batch body care, candles and gifts in joyful colours. Kind to skin, kind to the planet.`, cta: 'Shop the collection', ctaHref: '#gallery', cta2: 'Why people love us', cta2Href: '#features', image: art('sun', { a: '#ff9f1c', b: '#d6248f', c: '#ffd166', bg: '#fff1f8' }, 6) }),
    S('marquee', { items: ['Handmade', 'Vegan', 'Cruelty free', 'Plastic free', 'Small batch'].map((text) => ({ text })), tone: 'brand' }),
    S('features', { variant: 'cards', eyebrow: 'Why you will love it', title: 'Good for you, fun to use', sub: 'Every product is made by hand, tested on friends and never on animals.', items: [
      { icon: 'heart', title: 'Kind ingredients', text: 'Skin-friendly, plant-based and beautifully scented.' },
      { icon: 'sparkles', title: 'Joy in every jar', text: 'Colour, texture and scent designed to lift your mood.' },
      { icon: 'globe', title: 'Planet-friendly', text: 'Refillable, recyclable and plastic-free packaging.' },
      { icon: 'bolt', title: 'Fast delivery', text: 'Packed with love and shipped within 48 hours.' },
    ] }),
    S('gallery', { eyebrow: 'The collection', title: 'Fresh from the studio', items: [
      { image: art('mesh', { a: '#ff9f1c', b: '#d6248f', c: '#ffd166', bg: '#fff1f8' }, 31), alt: 'Citrus sorbet body scrub' },
      { image: art('petals', { a: '#d6248f', b: '#ff9f1c', c: '#ffb3d9', bg: '#fff8fc', ink: '#2b0a24' }, 32), alt: 'Rose petal candle' },
      { image: art('orbs', { a: '#d6248f', b: '#7b2cbf', c: '#ffd166', bg: '#2b0a24' }, 33), alt: 'Midnight bath bomb' },
      { image: art('blocks', { a: '#ff9f1c', b: '#d6248f', c: '#4cc9f0', bg: '#fff8fc', ink: '#2b0a24' }, 34), alt: 'Gift box set' },
      { image: art('waves', { a: '#d6248f', b: '#ff9f1c', c: '#ffd166', bg: '#fff8fc' }, 35), alt: 'Mango butter' },
      { image: art('rings', { a: '#d6248f', b: '#ff9f1c', c: '#7b2cbf', bg: '#fff8fc' }, 36), alt: 'Hand cream trio' },
    ] }),
    S('pricing', { eyebrow: 'Gift sets', title: 'Pick a treat', sub: 'Wrapped in recycled paper with a handwritten note.', plans: [
      { name: 'Little Joy', price: '$18', text: 'A small hello', features: 'One candle\nOne soap bar\nGift tag', cta: 'Add to basket', ctaHref: '#contact', highlight: false },
      { name: 'Big Smile', price: '$42', text: 'Our bestseller', features: 'Two candles\nBody scrub\nHand cream\nGift wrap', cta: 'Add to basket', ctaHref: '#contact', highlight: true },
      { name: 'Pure Bliss', price: '$78', text: 'The full treat', features: 'Everything in Big Smile\nBath bombs\nRefill voucher', cta: 'Add to basket', ctaHref: '#contact', highlight: false },
    ] }),
    S('testimonials', { eyebrow: 'Reviews', title: 'Happy customers', items: [
      { quote: 'My bathroom smells like a summer holiday. Obsessed.', name: 'Maya J.', role: 'Verified buyer' },
      { quote: 'Beautifully wrapped and arrived the next day. Perfect gift.', name: 'Chloe R.', role: 'Verified buyer' },
      { quote: 'Finally skincare that is gentle and joyful.', name: 'Ayesha D.', role: 'Verified buyer' },
    ], tone: 'soft' }),
    S('faq', { eyebrow: 'FAQ', title: 'Good to know', items: [
      { q: 'How long does delivery take?', a: 'Orders ship in 48 hours and usually arrive in 2 to 4 working days.' },
      { q: 'Are your products vegan?', a: 'Yes. Everything is vegan and never tested on animals.' },
      { q: 'Can I return something?', a: 'Of course. Tell us within 30 days and we will make it right.' },
    ] }),
    S('cta', { title: 'Treat yourself (or someone lovely)', text: 'Free delivery on orders over $40.', cta: 'Shop now', ctaHref: '#gallery', tone: 'brand' }),
    contact(b, 'Say hi', 'Questions about an order, wholesale or a custom gift? Write to us.'),
    foot(n, 'Small-batch joy, made by hand.', [['Shop', '#gallery'], ['Reviews', '#reviews'], ['FAQ', '#faq']]),
  ],
};

/* -------------------------------- DARK -------------------------------- */

const nebula: TemplateDef = {
  id: 'nebula', name: 'Nebula', mode: 'dark', kind: 'SaaS · AI · tech', businessType: 'saas',
  blurb: 'Deep space glass. Frosted cards, glowing gradients and a cinematic hero.',
  swatch: ['#8b5cf6', '#22d3ee', '#0a0e1f'],
  tokens: { ...base, primary: '#8b5cf6', accent: '#22d3ee', bg: '#090d1c', surface: '#141a33', text: '#eef1fb', muted: '#a6aec9', headingFont: 'Outfit', bodyFont: 'Inter', radius: 24, style: 'glass', mode: 'dark' },
  defaults: { name: 'Nebula', tagline: 'The AI copilot that runs your busywork.', email: 'hello@nebula.ai' },
  title: 'Nebula | The AI copilot for your busywork', description: 'Nebula automates reports, emails and repetitive tasks so your team can focus on the work that matters.',
  build: (n, b) => [
    nav(n, [['Features', '#features'], ['Pricing', '#pricing'], ['FAQ', '#faq']], 'Get early access'),
    S('hero', { variant: 'center', eyebrow: 'Now in public beta', title: b.tagline || 'The AI copilot that runs your busywork.', sub: `${n} reads, writes and organises for you, so your team can spend its energy on the work only people can do.`, cta: 'Get early access', ctaHref: '#contact', cta2: 'See what it does', cta2Href: '#features', image: art('orbs', { a: '#8b5cf6', b: '#312e81', c: '#67e8f9', bg: '#090d1c' }, 2) }),
    S('marquee', { items: ['Summaries', 'Automations', 'Reports', 'Inbox zero', 'Meeting notes'].map((text) => ({ text })), tone: 'brand' }),
    S('bento', { eyebrow: 'Capabilities', title: 'One copilot, a hundred small wins', sub: `Connect your tools once. ${n} does the rest.`, items: [
      { size: 'big', icon: 'sparkles', title: 'Understands your work', text: 'Learns your tone, your files and your priorities, then drafts the first version for you.', image: art('mesh', { a: '#8b5cf6', b: '#22d3ee', c: '#4c1d95', bg: '#0e1430' }, 9) },
      { size: 'normal', icon: 'bolt', title: 'Instant', text: 'Answers in under a second.', image: '' },
      { size: 'normal', icon: 'shield', title: 'Private', text: 'Your data never trains a model.', image: '' },
      { size: 'wide', icon: 'layers', title: 'Plugs into everything', text: 'Email, calendar, docs, chat and 200+ more tools, connected in a click.', image: '' },
    ] }),
    S('stats', { items: [{ value: '6 hrs', label: 'Saved per person, per week' }, { value: '200+', label: 'Integrations' }, { value: 'SOC 2', label: 'Certified security' }, { value: '4.9★', label: 'Beta rating' }], tone: 'soft' }),
    S('pricing', { eyebrow: 'Pricing', title: 'Start free, grow when ready', sub: 'No credit card. Cancel any time.', plans: [
      { name: 'Explorer', price: '$0', text: 'For trying it out', features: '100 actions a month\n3 integrations\nCommunity help', cta: 'Start free', ctaHref: '#contact', highlight: false },
      { name: 'Pilot', price: '$24', text: 'Most popular', features: 'Unlimited actions\nAll integrations\nPriority support\nTeam sharing', cta: 'Get early access', ctaHref: '#contact', highlight: true },
      { name: 'Fleet', price: '$79', text: 'For companies', features: 'Everything in Pilot\nSSO and audit log\nDedicated success manager', cta: 'Talk to sales', ctaHref: '#contact', highlight: false },
    ] }),
    S('testimonials', { eyebrow: 'Early users', title: 'It feels like magic, and it is on time', items: [
      { quote: 'Nebula wrote our weekly report before I finished my coffee.', name: 'Elena V.', role: 'COO' },
      { quote: 'The first AI tool my whole team actually uses.', name: 'Marcus T.', role: 'Head of Ops' },
      { quote: 'Inbox zero for the first time in years.', name: 'Anika B.', role: 'Founder' },
    ], tone: 'default' }),
    S('faq', { eyebrow: 'FAQ', title: 'Good questions', items: [
      { q: 'Does Nebula train on my data?', a: 'Never. Your content stays yours and is never used to train any model.' },
      { q: 'Which tools does it connect to?', a: 'Over 200, including email, calendar, docs and chat. New ones are added every week.' },
      { q: 'Can my team try it first?', a: 'Yes. Invite teammates on any plan and share what works.' },
    ], tone: 'soft' }),
    S('cta', { title: 'Hand off the busywork', text: 'Join the beta and get your first month free.', cta: 'Get early access', ctaHref: '#contact', tone: 'brand' }),
    contact(b, 'Talk to us', 'Questions, partnerships or press? We read every message.'),
    foot(n, 'The AI copilot for busywork.', [['Features', '#features'], ['Pricing', '#pricing'], ['FAQ', '#faq']]),
  ],
};

const obsidian: TemplateDef = {
  id: 'obsidian', name: 'Obsidian', mode: 'dark', kind: 'Luxury · agencies · studios', businessType: 'agency',
  blurb: 'Black, gold and serif. Quiet confidence for premium brands and high-end studios.',
  swatch: ['#d4af6a', '#8a6f3f', '#0b0b0c'],
  tokens: { ...base, primary: '#d4af6a', accent: '#a58650', bg: '#0b0b0c', surface: '#151517', text: '#f4f1ea', muted: '#aaa59a', headingFont: 'Fraunces', bodyFont: 'Inter', radius: 3, style: 'editorial', mode: 'dark', density: 'spacious' },
  defaults: { name: 'Maison Noir', tagline: 'Brands with the quiet confidence of luxury.', email: 'studio@maisonnoir.com' },
  title: 'Maison Noir | Brands with quiet confidence', description: 'A brand and web studio for premium businesses: identity, packaging, websites and campaigns with a luxury finish.',
  build: (n, b) => [
    nav(n, [['Services', '#features'], ['Work', '#gallery'], ['Studio', '#about']], 'Enquire'),
    S('hero', { variant: 'split', eyebrow: 'Brand and web studio', title: b.tagline || 'Brands with the quiet confidence of luxury.', sub: `${n} creates identities, packaging and websites for premium businesses that prefer to be remembered, not shouted about.`, cta: 'Enquire', ctaHref: '#contact', cta2: 'View our work', cta2Href: '#gallery', image: art('rings', { a: '#d4af6a', b: '#8a6f3f', c: '#f4f1ea', bg: '#0b0b0c' }, 12) }),
    S('marquee', { items: ['Identity', 'Packaging', 'Websites', 'Campaigns', 'Art direction'].map((text) => ({ text })), tone: 'brand' }),
    S('features', { variant: 'list', eyebrow: 'Services', title: 'Crafted from first sketch to final pixel', sub: 'A focused set of disciplines, delivered by senior people.', items: [
      { icon: 'sparkles', title: 'Brand identity', text: 'Strategy, naming, logo and visual language built to last decades.' },
      { icon: 'layers', title: 'Packaging and print', text: 'Tactile, considered materials that make a product feel inevitable.' },
      { icon: 'globe', title: 'Websites', text: 'Fast, elegant and quietly persuasive digital flagships.' },
      { icon: 'star', title: 'Art direction', text: 'Photography and film direction with a consistent, cinematic eye.' },
    ] }),
    S('gallery', { eyebrow: 'Selected work', title: 'Recent commissions', items: [
      { image: art('rings', { a: '#d4af6a', b: '#6b5326', c: '#f4f1ea', bg: '#0b0b0c' }, 41), alt: 'Identity for a private bank' },
      { image: art('orbs', { a: '#d4af6a', b: '#2a2a2e', c: '#f4f1ea', bg: '#0b0b0c' }, 42), alt: 'Fragrance packaging' },
      { image: art('waves', { a: '#d4af6a', b: '#3a3a3f', c: '#8a6f3f', bg: '#0b0b0c' }, 43), alt: 'Hotel brand and website' },
      { image: art('arch', { a: '#2a2a2e', b: '#d4af6a', c: '#8a6f3f', bg: '#0b0b0c', ink: '#f4f1ea' }, 44), alt: 'Gallery exhibition identity' },
      { image: art('sun', { a: '#d4af6a', b: '#6b5326', c: '#f4e2b8', bg: '#0b0b0c' }, 45), alt: 'Whisky label design' },
      { image: art('grid', { a: '#d4af6a', b: '#6b5326', c: '#2a2a2e', bg: '#0b0b0c', ink: '#f4f1ea' }, 46), alt: 'Watchmaker website' },
    ] }),
    S('about', { reverse: true, eyebrow: 'The studio', title: 'Fewer clients. Finer work.', text: `${n} takes on a handful of commissions a year. Every project is led by a principal and shaped by a belief that restraint is the highest form of luxury.`, points: ['Led by principals, not juniors', 'Fixed scope and fixed fees', 'Global clients, one calm studio'].map((text) => ({ text })), image: art('orbs', { a: '#d4af6a', b: '#6b5326', c: '#f4e2b8', bg: '#0b0b0c' }, 14) }),
    S('stats', { items: [{ value: '16', label: 'Years in practice' }, { value: '48', label: 'Brands launched' }, { value: '11', label: 'Countries' }, { value: '7', label: 'Industry awards' }], tone: 'soft' }),
    S('testimonials', { eyebrow: 'Praise', title: 'In their words', items: [
      { quote: 'Elegant, exacting and utterly reliable. They elevated everything.', name: 'Camille D.', role: 'CEO, Atelier Rive' },
      { quote: 'The most considered brand process we have ever been through.', name: 'James W.', role: 'Founding partner' },
      { quote: 'Our sales rose the quarter after the relaunch.', name: 'Leila A.', role: 'Managing director' },
    ], tone: 'default' }),
    S('cta', { title: 'Let us make something timeless', text: 'Commissions open for the coming season. Tell us about yours.', cta: 'Enquire', ctaHref: '#contact', tone: 'brand' }),
    contact(b, 'Begin a conversation', 'Share a few lines about the project. A principal will reply within two working days.'),
    foot(n, 'Brand and web studio.', [['Services', '#features'], ['Work', '#gallery'], ['Studio', '#about']]),
  ],
};

const voltage: TemplateDef = {
  id: 'voltage', name: 'Voltage', mode: 'dark', kind: 'Fitness · sport · events', businessType: 'fitness',
  blurb: 'High-contrast, loud and electric. Neon lime on black with huge uppercase type.',
  swatch: ['#c6ff1a', '#ff4d00', '#0a0a0a'],
  tokens: { ...base, primary: '#c6ff1a', accent: '#ff4d00', bg: '#0a0a0a', surface: '#161616', text: '#fafafa', muted: '#b5b5b5', headingFont: 'Bricolage Grotesque', bodyFont: 'DM Sans', radius: 8, style: 'bold', mode: 'dark' },
  defaults: { name: 'VOLT Gym', tagline: 'Train harder. Recover smarter. Repeat.', email: 'join@voltgym.com' },
  title: 'VOLT Gym | Train harder. Recover smarter.', description: 'A high-energy strength and conditioning gym with expert coaches, small-group classes and recovery.',
  build: (n, b) => [
    nav(n, [['Classes', '#features'], ['Memberships', '#pricing'], ['Results', '#reviews']], 'Free trial'),
    S('hero', { variant: 'center', eyebrow: 'First week free', title: b.tagline || 'Train harder. Recover smarter. Repeat.', sub: `${n} is a strength and conditioning gym built for people who want real results and a crew that pushes back.`, cta: 'Claim free week', ctaHref: '#contact', cta2: 'See memberships', cta2Href: '#pricing', image: art('blocks', { a: '#c6ff1a', b: '#ff4d00', c: '#fafafa', bg: '#161616', ink: '#fafafa' }, 3) }),
    S('marquee', { items: ['Strength', 'Conditioning', 'Mobility', 'Boxing', 'Recovery'].map((text) => ({ text })), tone: 'brand' }),
    S('features', { variant: 'cards', eyebrow: 'Classes', title: 'Find your fire', sub: 'Small groups, big energy and coaches who know your name.', items: [
      { icon: 'bolt', title: 'Power Hour', text: 'Heavy lifts and explosive work in a coached group of eight.' },
      { icon: 'heart', title: 'Engine Room', text: 'Interval cardio that builds the lungs of an athlete.' },
      { icon: 'users', title: 'Crew Circuit', text: 'Fast, fun and friendly. Perfect for beginners.' },
      { icon: 'clock', title: 'Reset', text: 'Mobility, stretch and breathwork to recover for tomorrow.' },
    ] }),
    S('stats', { items: [{ value: '24/7', label: 'Member access' }, { value: '40+', label: 'Classes a week' }, { value: '1,800', label: 'Active members' }, { value: '4.9★', label: 'Google rating' }], tone: 'soft' }),
    S('pricing', { eyebrow: 'Memberships', title: 'Pick your pace', sub: 'No joining fees. Pause or cancel any time.', plans: [
      { name: 'Drop-in', price: '$18', text: 'Per class', features: 'Any class\nShower and towel\nNo commitment', cta: 'Book a class', ctaHref: '#contact', highlight: false },
      { name: 'Unlimited', price: '$89', text: 'Per month', features: 'Unlimited classes\n24/7 gym access\nFree recovery zone\nBring a friend monthly', cta: 'Start free week', ctaHref: '#contact', highlight: true },
      { name: 'Coached', price: '$199', text: 'Per month', features: 'Everything in Unlimited\n1:1 coaching\nNutrition plan', cta: 'Book a call', ctaHref: '#contact', highlight: false },
    ] }),
    S('gallery', { eyebrow: 'Inside the gym', title: 'Where it happens', items: [
      { image: art('blocks', { a: '#c6ff1a', b: '#ff4d00', c: '#fafafa', bg: '#161616', ink: '#fafafa' }, 51), alt: 'Strength floor' },
      { image: art('rings', { a: '#c6ff1a', b: '#ff4d00', c: '#fafafa', bg: '#0a0a0a' }, 52), alt: 'Conditioning zone' },
      { image: art('grid', { a: '#c6ff1a', b: '#ff4d00', c: '#2a2a2a', bg: '#0a0a0a', ink: '#fafafa' }, 53), alt: 'Boxing ring' },
      { image: art('sun', { a: '#ff4d00', b: '#c6ff1a', c: '#ffd166', bg: '#0a0a0a' }, 54), alt: 'Recovery suite' },
    ] }),
    S('testimonials', { eyebrow: 'Results', title: 'Real people. Real change.', items: [
      { quote: 'Lost 14kg and found a family. Best decision I made all year.', name: 'Dilan P.', role: 'Member, 1 year' },
      { quote: 'The coaches actually watch your form. It shows.', name: 'Sarah K.', role: 'Member, 6 months' },
      { quote: 'Never thought I would love 6am training. Now I cannot skip it.', name: 'Arjun M.', role: 'Member, 2 years' },
    ], tone: 'default' }),
    S('cta', { title: 'Your first week is on us', text: 'Walk in, try any class, no strings attached.', cta: 'Claim free week', ctaHref: '#contact', tone: 'brand' }),
    contact(b, 'Join the crew', 'Questions about classes, memberships or tours? Drop us a line.'),
    foot(n, 'Strength and conditioning for real people.', [['Classes', '#features'], ['Memberships', '#pricing'], ['Results', '#reviews']]),
  ],
};

const ember: TemplateDef = {
  id: 'ember', name: 'Ember', mode: 'dark', kind: 'Restaurants · hotels · events', businessType: 'restaurant',
  blurb: 'Candle-lit and cosy. Warm copper on deep charcoal for evenings worth remembering.',
  swatch: ['#e0975a', '#b4532a', '#120d0a'],
  tokens: { ...base, primary: '#e0975a', accent: '#c4613a', bg: '#120d0a', surface: '#1d1612', text: '#f6ece1', muted: '#baa998', headingFont: 'DM Serif Display', bodyFont: 'Manrope', radius: 16, style: 'minimal', mode: 'dark', density: 'spacious' },
  defaults: { name: 'Ember Table', tagline: 'Fire, smoke and a table worth coming back to.', email: 'book@embertable.com' },
  title: 'Ember Table | Fire, smoke and a table worth returning to', description: 'A wood-fire restaurant serving seasonal plates, natural wines and unhurried evenings.',
  build: (n, b) => [
    nav(n, [['Story', '#about'], ['Menu', '#pricing'], ['Visit', '#contact']], 'Book a table'),
    S('hero', { variant: 'split', eyebrow: 'Wood-fire kitchen · Open Tue to Sun', title: b.tagline || 'Fire, smoke and a table worth coming back to.', sub: `${n} cooks over open flame with seasonal produce, slow-aged meats and a wine list that loves a conversation.`, cta: 'Book a table', ctaHref: '#contact', cta2: 'See the menu', cta2Href: '#pricing', image: art('sun', { a: '#e0975a', b: '#b4532a', c: '#ffd9a0', bg: '#120d0a' }, 7) }),
    S('about', { reverse: false, eyebrow: 'Our story', title: 'Cooked slowly, served warmly', text: `${n} began with a single grill and a simple belief: great food is made with patience. Our chefs work with local farms and let the fire do the talking.`, points: ['Seasonal menu, changed weekly', 'Natural and small-producer wines', 'Private dining for up to 24 guests'].map((text) => ({ text })), image: art('waves', { a: '#e0975a', b: '#b4532a', c: '#6b2d14', bg: '#1d1612' }, 17) }),
    S('gallery', { eyebrow: 'From the pass', title: 'A taste of the evening', items: [
      { image: art('sun', { a: '#e0975a', b: '#b4532a', c: '#ffd9a0', bg: '#1d1612' }, 61), alt: 'Charred flatbread' },
      { image: art('petals', { a: '#e0975a', b: '#b4532a', c: '#c9d6a3', bg: '#120d0a', ink: '#f6ece1' }, 62), alt: 'Roasted vegetables' },
      { image: art('orbs', { a: '#e0975a', b: '#6b2d14', c: '#ffd9a0', bg: '#120d0a' }, 63), alt: 'Slow-cooked lamb' },
      { image: art('mesh', { a: '#b4532a', b: '#e0975a', c: '#3b1f12', bg: '#120d0a' }, 64), alt: 'Dessert and dessert wine' },
    ] }),
    S('pricing', { eyebrow: 'Menus', title: 'Choose your evening', sub: 'Seasonal, shared and made to be passed around.', plans: [
      { name: 'Lunch', price: '$28', text: 'Tue to Sat, noon to 3pm', features: 'Two courses\nGlass of wine\nSeasonal dessert', cta: 'Book', ctaHref: '#contact', highlight: false },
      { name: 'Feast', price: '$68', text: 'Shared, for the table', features: 'Six shared plates\nFire-grilled main\nDessert to share', cta: 'Book', ctaHref: '#contact', highlight: true },
      { name: 'Chef\'s table', price: '$120', text: 'Eight courses', features: 'Tasting menu\nWine pairing\nChef at the pass', cta: 'Book', ctaHref: '#contact', highlight: false },
    ] }),
    S('testimonials', { eyebrow: 'Kind words', title: 'From our guests', items: [
      { quote: 'The best meal we had all year. Warm, generous, unforgettable.', name: 'Olivia & James', role: 'Anniversary dinner' },
      { quote: 'Every plate tasted like someone cared. Because they did.', name: 'Rashid N.', role: 'Regular' },
      { quote: 'Our wedding party still talks about the lamb.', name: 'Mei L.', role: 'Private dining' },
    ], tone: 'soft' }),
    S('cta', { title: 'Your table is waiting', text: 'Weekend evenings fill fast. Reserve yours now.', cta: 'Book a table', ctaHref: '#contact', tone: 'brand' }),
    contact(b, 'Reservations and events', 'Tell us the date, number of guests and anything we should know.'),
    foot(n, 'Wood-fire kitchen and wine bar.', [['Story', '#about'], ['Menu', '#pricing'], ['Visit', '#contact']]),
  ],
};

/* ------------------------------- BLANK -------------------------------- */

const blankLight: TemplateDef = {
  id: 'blank-light', name: 'Blank canvas · Light', mode: 'light', kind: 'Start from nothing', businessType: 'other', blank: true,
  blurb: 'An empty white page with a clean design system and a step-by-step coach. Build exactly what you want.',
  swatch: ['#4f46e5', '#06b6d4', '#ffffff'],
  tokens: { ...base, primary: '#4f46e5', accent: '#06b6d4', bg: '#ffffff', surface: '#f6f7fb', text: '#0f172a', muted: '#566074', radius: 22, style: 'bento' },
  defaults: { name: 'My Website', tagline: '', email: '' },
  title: 'My Website', description: '',
  build: () => [],
};
const blankDark: TemplateDef = {
  id: 'blank-dark', name: 'Blank canvas · Dark', mode: 'dark', kind: 'Start from nothing', businessType: 'other', blank: true,
  blurb: 'An empty dark page with a polished glass design system and a step-by-step coach.',
  swatch: ['#8b5cf6', '#22d3ee', '#0b0f1a'],
  tokens: { ...base, primary: '#8b5cf6', accent: '#22d3ee', bg: '#0b0f1a', surface: '#151b2e', text: '#f1f5f9', muted: '#a3adc2', headingFont: 'Outfit', radius: 22, style: 'glass', mode: 'dark' },
  defaults: { name: 'My Website', tagline: '', email: '' },
  title: 'My Website', description: '',
  build: () => [],
};

import { NEW_TEMPLATES } from './templates2';
export const TEMPLATES: TemplateDef[] = [lumen, atelier, botanica, sorbet, nebula, obsidian, voltage, ember, ...NEW_TEMPLATES, blankLight, blankDark];
export const getTemplate = (id: string) => TEMPLATES.find((t) => t.id === id);

export interface FromTemplateOpts { name?: string; tagline?: string; email?: string; phone?: string; whatsapp?: string; address?: string; siteUrl?: string }

export function siteFromTemplate(t: TemplateDef, o: FromTemplateOpts = {}): Site {
  const name = (o.name || '').trim() || t.defaults.name;
  const customName = !!(o.name || '').trim() && name !== t.defaults.name;
  const tagline = (o.tagline || '').trim() || (customName ? '' : t.defaults.tagline);
  const brand: Brand = { name, tagline, email: (o.email || '').trim() || (customName ? '' : t.defaults.email), phone: o.phone || '', whatsapp: o.whatsapp || '', address: o.address || '' };
  const sections = t.build(name, brand);
  const now = Date.now();
  return {
    id: uid('site'),
    name,
    businessType: t.businessType,
    lang: 'en',
    siteUrl: o.siteUrl || '',
    brand,
    tokens: { ...t.tokens },
    pages: [{ id: uid('p'), name: 'Home', slug: '', title: t.blank ? name : (customName ? `${name} | ${tagline || t.title.split('|')[1]?.trim() || ''}`.replace(/\s\|\s$/, '') : t.title).slice(0, 70), description: customName ? t.description.split(t.defaults.name).join(name) : t.description, sections }],
    storage: 'local',
    templateId: t.id,
    guide: !!t.blank,
    createdAt: now,
    updatedAt: now,
  };
}
