// Release B: eight industry templates built from one compact spec each.
import type { Brand, Section, Tokens } from '../types';
import { art, type ArtColors, type ArtKind } from './art';
import { newSection as S } from './blocks';
import type { TemplateDef } from './templates';

type Item = { icon?: string; title: string; text: string };
interface Spec {
  id: string; name: string; mode: 'light' | 'dark'; kind: string; businessType: string; blurb: string;
  swatch: [string, string, string]; tokens: Partial<Tokens>;
  defaults: { name: string; tagline: string; email: string }; title: string; description: string;
  nav: [string, string][]; navCta: string;
  hero: { variant: 'split' | 'center'; eyebrow: string; sub: string; cta: string; ctaHref: string; cta2: string; cta2Href: string; art: ArtKind; pal: ArtColors; seed: number };
  marquee?: { items: string[]; tone: string };
  feat: { variant: 'cards' | 'list'; eyebrow: string; title: string; sub: string; items: Item[] };
  bento?: { eyebrow: string; title: string; sub: string; items: { size: string; icon: string; title: string; text: string; art?: ArtKind }[] };
  about: { reverse?: boolean; eyebrow: string; title: string; text: string; points: string[]; art: ArtKind; seed: number };
  stats: [string, string][];
  gallery?: { eyebrow: string; title: string; alts: string[]; kinds: ArtKind[] };
  pricing?: { eyebrow: string; title: string; sub: string; plans: { name: string; price: string; text: string; features: string; cta: string; hl?: boolean }[] };
  downloads?: { eyebrow: string; title: string; sub: string; items: { title: string; text: string; button: string }[] };
  quotes: { eyebrow: string; title: string; items: [string, string, string][] };
  faq: [string, string][];
  cta: { title: string; text: string; button: string };
  contact: { title: string; text: string };
  footer: string;
}

const base: Tokens = {
  primary: '#4f46e5', accent: '#06b6d4', bg: '#ffffff', surface: '#ffffff', text: '#0f172a', muted: '#566074',
  headingFont: 'Plus Jakarta Sans', bodyFont: 'Inter', radius: 24, style: 'bento', mode: 'light', motion: true, density: 'comfortable', darkToggle: true,
};

function def(s: Spec): TemplateDef {
  return {
    id: s.id, name: s.name, mode: s.mode, kind: s.kind, blurb: s.blurb, businessType: s.businessType, swatch: s.swatch,
    tokens: { ...base, mode: s.mode, ...s.tokens },
    defaults: s.defaults, title: s.title, description: s.description,
    build: (n: string, b: Brand): Section[] => {
      const out: Section[] = [
        S('nav', { brand: n, links: s.nav.map(([label, href]) => ({ label, href })), cta: s.navCta, ctaHref: '#contact' }),
        S('hero', { variant: s.hero.variant, eyebrow: s.hero.eyebrow, title: b.tagline || s.defaults.tagline, sub: s.hero.sub.replace(/\{n\}/g, n), cta: s.hero.cta, ctaHref: s.hero.ctaHref, cta2: s.hero.cta2, cta2Href: s.hero.cta2Href, image: art(s.hero.art, s.hero.pal, s.hero.seed) }),
      ];
      if (s.marquee) out.push(S('marquee', { items: s.marquee.items.map((text) => ({ text })), tone: s.marquee.tone }));
      out.push(S('features', { variant: s.feat.variant, eyebrow: s.feat.eyebrow, title: s.feat.title, sub: s.feat.sub, items: s.feat.items.map((i) => ({ ...i, icon: i.icon || 'star' })), anchor: 'features' }));
      if (s.bento) out.push(S('bento', { eyebrow: s.bento.eyebrow, title: s.bento.title, sub: s.bento.sub, items: s.bento.items.map((i, k) => ({ size: i.size, icon: i.icon, title: i.title, text: i.text, image: i.art ? art(i.art, s.hero.pal, 20 + k) : '' })) }));
      out.push(S('about', { reverse: !!s.about.reverse, eyebrow: s.about.eyebrow, title: s.about.title, text: s.about.text.replace(/\{n\}/g, n), points: s.about.points.map((text) => ({ text })), image: art(s.about.art, s.hero.pal, s.about.seed), anchor: 'about' }));
      out.push(S('stats', { items: s.stats.map(([value, label]) => ({ value, label })), tone: 'soft' }));
      if (s.gallery) out.push(S('gallery', { eyebrow: s.gallery.eyebrow, title: s.gallery.title, items: s.gallery.alts.map((alt, i) => ({ alt, image: art(s.gallery!.kinds[i % s.gallery!.kinds.length], s.hero.pal, 40 + i * 3) })), anchor: 'gallery' }));
      if (s.pricing) out.push(S('pricing', { eyebrow: s.pricing.eyebrow, title: s.pricing.title, sub: s.pricing.sub, plans: s.pricing.plans.map((p) => ({ name: p.name, price: p.price, text: p.text, features: p.features, cta: p.cta, ctaHref: '#contact', highlight: !!p.hl })), anchor: 'pricing' }));
      if (s.downloads) out.push(S('downloads', { eyebrow: s.downloads.eyebrow, title: s.downloads.title, sub: s.downloads.sub, items: s.downloads.items.map((i) => ({ ...i, file: '' })), anchor: 'downloads', tone: 'soft' }));
      out.push(S('testimonials', { eyebrow: s.quotes.eyebrow, title: s.quotes.title, items: s.quotes.items.map(([quote, name, role]) => ({ quote, name, role })), anchor: 'reviews' }));
      out.push(S('faq', { eyebrow: 'FAQ', title: 'Good questions', items: s.faq.map(([q, a]) => ({ q, a })), tone: 'soft' }));
      out.push(S('cta', { title: s.cta.title, text: s.cta.text, cta: s.cta.button, ctaHref: '#contact', tone: 'brand' }));
      out.push(S('contact', { eyebrow: 'Contact', title: s.contact.title, text: s.contact.text, target: b.email || '', button: 'Send message' }));
      out.push(S('footer', { brand: n, text: s.footer, links: [{ label: 'Home', href: '#top' }, ...s.nav.slice(0, 3).map(([label, href]) => ({ label, href }))], copyright: `© ${new Date().getFullYear()} ${n}. All rights reserved.` }));
      return out;
    },
  };
}

const SPECS: Spec[] = [
  /* ---------------- TRAVEL · light ---------------- */
  {
    id: 'wanderlust', name: 'Wanderlust', mode: 'light', kind: 'Travel · tours · hospitality', businessType: 'travel',
    blurb: 'Sunny, adventurous and inviting. Ocean teal with a coral spark and big, confident headlines.',
    swatch: ['#0a7f86', '#ff6b4a', '#eefaf9'],
    tokens: { primary: '#0a7a82', accent: '#e8553a', bg: '#f7fcfb', surface: '#ffffff', text: '#0d2b2e', muted: '#4b6568', headingFont: 'Outfit', bodyFont: 'Inter', radius: 30, style: 'vibrant' },
    defaults: { name: 'Wanderlust Tours', tagline: 'Travel that feels like coming home.', email: 'hello@wanderlust.travel' },
    title: 'Wanderlust Tours | Travel that feels like coming home', description: 'Small-group tours and tailor-made journeys led by local experts. Real places, real people, unforgettable days.',
    nav: [['Tours', '#features'], ['Packages', '#pricing'], ['Stories', '#reviews']], navCta: 'Plan my trip',
    hero: { variant: 'split', eyebrow: 'Small groups · Local guides', sub: '{n} designs journeys with local experts: quiet beaches, hill-country trains, spice-scented markets and the stories in between.', cta: 'See our packages', ctaHref: '#pricing', cta2: 'Talk to a planner', cta2Href: '#contact', art: 'sun', pal: { a: '#7fd6d1', b: '#ff8f6b', c: '#ffe3b3', bg: '#e9f8f6', ink: '#0d2b2e' }, seed: 3 },
    marquee: { items: ['Tailor-made journeys', 'Local expert guides', 'Small groups of 12 or fewer', 'Fully insured', '24/7 trip support'], tone: 'brand' },
    feat: { variant: 'cards', eyebrow: 'Why travel with us', title: 'Journeys planned by people who live here', sub: 'Every day is crafted by a local, so you see the places guidebooks miss.', items: [
      { icon: 'globe', title: 'Authentic routes', text: 'Quiet corners, family-run stays and meals you will talk about for years.' },
      { icon: 'users', title: 'Small groups', text: 'Twelve travellers at most, so every voice and every question counts.' },
      { icon: 'shield', title: 'Worry-free', text: 'Insured, licensed and supported by a human any hour of the day.' },
    ] },
    bento: { eyebrow: 'Signature journeys', title: 'Pick your kind of adventure', sub: 'Every itinerary can be adjusted to your pace.', items: [
      { size: 'big', icon: 'pin', title: 'Coast and culture', text: 'Seven days along the southern coast with temples, forts and surf.', art: 'waves' },
      { size: 'normal', icon: 'sparkles', title: 'Hill country', text: 'Tea trails, waterfalls and the famous blue train.' },
      { size: 'normal', icon: 'heart', title: 'Honeymoons', text: 'Private, romantic and effortless.' },
      { size: 'wide', icon: 'users', title: 'Family adventures', text: 'Safaris, beaches and activities that keep every age happy.' },
    ] },
    about: { reverse: true, eyebrow: 'Our story', title: 'Born from a love of showing people home', text: '{n} started with one guide, one van and a promise to show visitors the island we grew up on. Today a team of local planners and guides keeps that promise on every trip.', points: ['Licensed local guides', 'Carbon-aware travel choices', 'Fair pay for every supplier'], art: 'arch', seed: 6 },
    stats: [['4,800+', 'Happy travellers'], ['60+', 'Routes'], ['4.9★', 'Average rating'], ['12', 'Years running']],
    gallery: { eyebrow: 'Moments', title: 'A glimpse of the road', alts: ['Sunrise over a quiet beach', 'Train through tea country', 'Spice market stall', 'Elephant at a national park', 'Lantern-lit old town', 'Mountain viewpoint'], kinds: ['sun', 'waves', 'petals', 'orbs', 'mesh', 'arch'] },
    pricing: { eyebrow: 'Packages', title: 'Choose your journey', sub: 'Prices per person, based on two sharing. Flights not included.', plans: [
      { name: 'Explorer', price: '$890', text: '5 days · small group', features: 'Guided sightseeing\nComfortable hotels\nBreakfast daily\nAirport transfers', cta: 'Enquire' },
      { name: 'Signature', price: '$1,650', text: '9 days · most popular', features: 'Private driver and guide\nBoutique stays\nAll breakfasts, 4 dinners\nOne experience of your choice', cta: 'Enquire', hl: true },
      { name: 'Bespoke', price: 'Custom', text: 'Built around you', features: 'Your dates and pace\nLuxury or budget\nDedicated planner', cta: 'Get a quote' },
    ] },
    downloads: { eyebrow: 'Plan ahead', title: 'Brochures and trip guides', sub: 'Everything you need to compare itineraries and plan with your family.', items: [{ title: 'Tour brochure', text: 'All journeys, dates and inclusions.', button: 'Download PDF' }, { title: 'Travel checklist', text: 'Visas, packing and health tips.', button: 'Download PDF' }] },
    quotes: { eyebrow: 'Traveller stories', title: 'Postcards from happy guests', items: [['Our guide felt like a friend by day two. Best trip we have taken as a family.', 'Hannah & Tom', 'Family of four'], ['Every detail was handled. We simply showed up and enjoyed it.', 'Ravi P.', 'Honeymoon'], ['Quiet, personal and full of surprises. Already planning the next one.', 'Marta K.', 'Solo traveller']] },
    faq: [['When should I book?', 'Three to six months ahead is ideal, especially for peak season.'], ['Can you change a package to suit us?', 'Yes. Every itinerary can be adjusted, and our planners will help you do it.'], ['What if plans change?', 'Most bookings can be moved free of charge up to 30 days before departure.']],
    cta: { title: 'Ready for your next adventure?', text: 'Tell us your dream and we will shape the journey around it.', button: 'Plan my trip' },
    contact: { title: 'Plan your trip', text: 'Share your dates, group size and interests. A planner will reply within one working day.' },
    footer: 'Small-group tours and tailor-made journeys.',
  },
  /* ---------------- RESTAURANT · light ---------------- */
  {
    id: 'saffron', name: 'Saffron', mode: 'light', kind: 'Restaurants · bistros · bakeries', businessType: 'restaurant',
    blurb: 'Golden, appetising and warm. Deep maroon, saffron and elegant serif type for menus that sell.',
    swatch: ['#8a1f2d', '#e0a526', '#fff6e4'],
    tokens: { primary: '#8a1f2d', accent: '#b9770e', bg: '#fffaf0', surface: '#ffffff', text: '#2a1710', muted: '#6a5446', headingFont: 'Playfair Display', bodyFont: 'DM Sans', radius: 14, style: 'editorial', density: 'spacious' },
    defaults: { name: 'Saffron & Salt', tagline: 'Food that tastes like a memory.', email: 'table@saffronandsalt.com' },
    title: 'Saffron & Salt | Food that tastes like a memory', description: 'A family-run restaurant serving fragrant, slow-cooked food made from scratch, every day.',
    nav: [['Menu', '#pricing'], ['Story', '#about'], ['Visit', '#contact']], navCta: 'Book a table',
    hero: { variant: 'split', eyebrow: 'Lunch and dinner · Tue to Sun', sub: '{n} cooks the way our grandmothers did: slowly, generously and with a lot of spice. Come hungry, leave happy.', cta: 'Book a table', ctaHref: '#contact', cta2: 'See the menu', cta2Href: '#pricing', art: 'petals', pal: { a: '#e8b04a', b: '#b8323f', c: '#f6dca0', bg: '#fbefd2', ink: '#2a1710' }, seed: 8 },
    feat: { variant: 'cards', eyebrow: 'What makes us different', title: 'Cooked from scratch, shared at the table', sub: 'Our kitchen is small, our spice jars are big.', items: [
      { icon: 'heart', title: 'Family recipes', text: 'Dishes handed down for three generations and perfected in our kitchen.' },
      { icon: 'sparkles', title: 'Fresh daily', text: 'Spices ground in-house and produce delivered every morning.' },
      { icon: 'users', title: 'Made to share', text: 'Generous plates designed for the middle of the table.' },
    ] },
    about: { eyebrow: 'Our story', title: 'A kitchen built on memory', text: '{n} opened with a few borrowed pots and a lot of family recipes. Today the dining room is full most nights, and the food still tastes exactly like home.', points: ['Spices ground in-house', 'Vegetarian and vegan friendly', 'Private dining for up to 24'], art: 'sun', seed: 4 },
    stats: [['3', 'Generations of recipes'], ['40+', 'Dishes on the menu'], ['4.8★', 'Guest rating'], ['7 days', 'Fresh deliveries']],
    gallery: { eyebrow: 'From the kitchen', title: 'Dishes worth the trip', alts: ['Slow-cooked curry in a copper pot', 'Fresh flatbreads from the oven', 'Spice jars on the shelf', 'Dessert with saffron cream'], kinds: ['petals', 'sun', 'blocks', 'orbs'] },
    pricing: { eyebrow: 'Menu highlights', title: 'Set menus for every appetite', sub: 'Priced per person. Ask about our vegetarian and vegan options.', plans: [
      { name: 'Lunch', price: '$24', text: 'Tue to Sat, noon to 3pm', features: 'Starter and main\nFlatbread and rice\nSeasonal pickle', cta: 'Book' },
      { name: 'Feast', price: '$48', text: 'Shared, for the table', features: 'Five shared dishes\nBreads and rice\nDessert to share', cta: 'Book', hl: true },
      { name: 'Chef\'s table', price: '$85', text: 'Seven courses', features: 'Tasting menu\nPairing available\nMeet the chef', cta: 'Book' },
    ] },
    downloads: { eyebrow: 'Take it with you', title: 'Menus and event packs', sub: 'Download our full menu or our catering and events brochure.', items: [{ title: 'Full menu', text: 'Food, drinks and allergen notes.', button: 'Download menu' }, { title: 'Catering and events', text: 'Packages for parties and corporate lunches.', button: 'Download PDF' }] },
    quotes: { eyebrow: 'Kind words', title: 'From our guests', items: [['The best meal we had all year. Warm, generous and unforgettable.', 'Olivia & James', 'Anniversary dinner'], ['Every dish tasted like someone cared. Because they did.', 'Rashid N.', 'Regular guest'], ['Our wedding party still talks about the lamb.', 'Mei L.', 'Private dining']] },
    faq: [['Do you take reservations?', 'Yes, and we recommend booking for weekends. Walk-ins are welcome when we have space.'], ['Can you cater for allergies?', 'Absolutely. Tell us when you book and the chef will plan around it.'], ['Do you do private events?', 'We host groups of up to 24 and offer catering. Download the events pack or ask us.']],
    cta: { title: 'Your table is waiting', text: 'Weekend evenings fill fast. Reserve yours today.', button: 'Book a table' },
    contact: { title: 'Reservations and events', text: 'Tell us the date, number of guests and anything we should know.' },
    footer: 'Family-run kitchen. Slow food, big flavour.',
  },
  /* ---------------- REAL ESTATE · dark ---------------- */
  {
    id: 'keystone', name: 'Keystone', mode: 'dark', kind: 'Real estate · developers · architects', businessType: 'realestate',
    blurb: 'Deep navy with emerald light. Confident, premium and made for showing off properties.',
    swatch: ['#34d399', '#60a5fa', '#0b1424'],
    tokens: { primary: '#34d399', accent: '#60a5fa', bg: '#0a1220', surface: '#131d30', text: '#eef3fb', muted: '#a5b3cb', headingFont: 'Sora', bodyFont: 'Inter', radius: 14, style: 'editorial', density: 'spacious' },
    defaults: { name: 'Keystone Estates', tagline: 'Find the place you will love coming home to.', email: 'enquiries@keystone.estate' },
    title: 'Keystone Estates | Find the place you will love coming home to', description: 'Premium homes, apartments and land, with honest advice from agents who know every street.',
    nav: [['Listings', '#gallery'], ['Why us', '#features'], ['Brochures', '#downloads']], navCta: 'Book a viewing',
    hero: { variant: 'split', eyebrow: 'Sales · Lettings · Development', sub: '{n} helps families, investors and first-time buyers find the right property, with advice you can trust at every step.', cta: 'Browse listings', ctaHref: '#gallery', cta2: 'Book a viewing', cta2Href: '#contact', art: 'blocks', pal: { a: '#1d4b5e', b: '#34d399', c: '#60a5fa', bg: '#0d1a2c', ink: '#eef3fb' }, seed: 5 },
    feat: { variant: 'cards', eyebrow: 'Why Keystone', title: 'Local knowledge, global standards', sub: 'We buy, sell and let with the care we would want for our own homes.', items: [
      { icon: 'pin', title: 'Prime locations', text: 'Homes in the neighbourhoods people actually want to live in.' },
      { icon: 'shield', title: 'Clear, honest advice', text: 'Transparent fees, realistic valuations and no pressure.' },
      { icon: 'chart', title: 'Investment insight', text: 'Yield, growth and rental demand explained in plain language.' },
    ] },
    about: { reverse: true, eyebrow: 'About Keystone', title: 'Twenty years of finding the right fit', text: '{n} is an independent agency. Our team has helped thousands of people buy, sell and rent, and we still answer the phone ourselves.', points: ['Free valuation', 'Legal and mortgage partners', 'Professional photography and video'], art: 'grid', seed: 2 },
    stats: [['1,200+', 'Homes sold'], ['18 days', 'Average time to offer'], ['98%', 'Of asking price achieved'], ['20', 'Years in the market']],
    gallery: { eyebrow: 'Featured properties', title: 'Handpicked listings', alts: ['Modern villa with a pool', 'Sea-view penthouse apartment', 'Garden townhouse', 'Investment apartment block', 'Hillside family home', 'Build-ready residential plot'], kinds: ['blocks', 'grid', 'arch', 'rings', 'mesh', 'waves'] },
    downloads: { eyebrow: 'Brochures', title: 'Property brochures and price lists', sub: 'Full details, floor plans and payment plans for our current developments.', items: [{ title: 'Current listings', text: 'All properties for sale this month.', button: 'Download PDF' }, { title: 'New development brochure', text: 'Floor plans, finishes and payment plans.', button: 'Download PDF' }, { title: 'Buyer\'s guide', text: 'Costs, taxes and steps explained.', button: 'Download PDF' }] },
    quotes: { eyebrow: 'Client stories', title: 'Keys handed over, trust earned', items: [['They sold our home in under three weeks and for more than we hoped.', 'The Fernando family', 'Sellers'], ['Patient, honest and always one step ahead. Our first home was a breeze.', 'Aisha & Dan', 'First-time buyers'], ['Their investment advice paid for itself within a year.', 'Mr. Perera', 'Investor']] },
    faq: [['Do you charge for a valuation?', 'No. We offer a free, no-obligation valuation for every property.'], ['Can you help with finance?', 'Yes. We work with trusted mortgage advisers and legal partners.'], ['Do you manage rentals?', 'Yes, from tenant search to maintenance and rent collection.']],
    cta: { title: 'Ready to make a move?', text: 'Book a viewing or ask for a free valuation. We reply within a few hours.', button: 'Book a viewing' },
    contact: { title: 'Speak to an agent', text: 'Tell us what you are looking for, or the property you would like valued.' },
    footer: 'Independent estate agents. Sales, lettings and development.',
  },
  /* ---------------- CLINIC · light ---------------- */
  {
    id: 'vitalis', name: 'Vitalis', mode: 'light', kind: 'Clinics · dentists · wellness', businessType: 'health',
    blurb: 'Clean, calm and trustworthy. Soft blue and mint with friendly type that puts patients at ease.',
    swatch: ['#1d6fb8', '#2fb39a', '#eef6fc'],
    tokens: { primary: '#1766ad', accent: '#157a68', bg: '#f6fafd', surface: '#ffffff', text: '#12263a', muted: '#4a5f73', headingFont: 'Nunito Sans', bodyFont: 'Source Sans 3', radius: 20, style: 'minimal' },
    defaults: { name: 'Vitalis Clinic', tagline: 'Caring for you and your family, every step of the way.', email: 'care@vitalis.clinic' },
    title: 'Vitalis Clinic | Caring for you and your family', description: 'Friendly, modern healthcare for the whole family. Same-week appointments, clear advice and gentle care.',
    nav: [['Services', '#features'], ['Team', '#about'], ['Patient info', '#downloads']], navCta: 'Book appointment',
    hero: { variant: 'split', eyebrow: 'Same-week appointments', sub: '{n} brings doctors, nurses and specialists together under one roof, so you get clear answers and gentle care without the long wait.', cta: 'Book appointment', ctaHref: '#contact', cta2: 'Our services', cta2Href: '#features', art: 'orbs', pal: { a: '#9cc9f0', b: '#8fe0cc', c: '#d8ecfb', bg: '#eaf4fc', ink: '#12263a' }, seed: 9 },
    marquee: { items: ['Same-week appointments', 'Family-friendly', 'Modern equipment', 'Clear, honest advice', 'Open 6 days a week'], tone: 'soft' },
    feat: { variant: 'cards', eyebrow: 'Our care', title: 'Everything your family needs', sub: 'From check-ups to specialist treatment, in one welcoming place.', items: [
      { icon: 'heart', title: 'General health', text: 'Check-ups, vaccinations and long-term care for all ages.' },
      { icon: 'shield', title: 'Preventive care', text: 'Screenings and advice to keep you well, not just treat illness.' },
      { icon: 'users', title: 'Family and children', text: 'Gentle, patient care that children and parents trust.' },
      { icon: 'sparkles', title: 'Specialist clinics', text: 'Dental, skin, women\'s health and more, with referrals handled for you.' },
      { icon: 'clock', title: 'Urgent care', text: 'Walk-in slots every day for the things that cannot wait.' },
      { icon: 'chat', title: 'Online consults', text: 'Speak to a doctor from home when a visit is not needed.' },
    ] },
    about: { reverse: true, eyebrow: 'Meet the team', title: 'Doctors who take the time to listen', text: 'At {n} every visit starts with a conversation. Our clinicians are experienced, kind and committed to explaining things in plain language.', points: ['Registered doctors and nurses', 'Modern, spotless facilities', 'Clear fees, no surprises'], art: 'rings', seed: 3 },
    stats: [['25,000+', 'Patients cared for'], ['18', 'Clinicians'], ['4.9★', 'Patient rating'], ['6 days', 'Open every week']],
    downloads: { eyebrow: 'Patient information', title: 'Forms, guides and price lists', sub: 'Save time by completing forms before your visit.', items: [{ title: 'New patient form', text: 'Fill in before your first appointment.', button: 'Download form' }, { title: 'Services and fees', text: 'A clear price list for all treatments.', button: 'Download PDF' }, { title: 'Health check packages', text: 'Annual check-ups explained.', button: 'Download PDF' }] },
    quotes: { eyebrow: 'Patient voices', title: 'Care people trust', items: [['The doctor listened properly and explained everything. I felt completely at ease.', 'Sarah M.', 'Patient'], ['Our kids actually enjoy their check-ups here. That says it all.', 'Kamal & Nisha', 'Parents'], ['Booked in two days, seen on time and treated with real kindness.', 'Michael T.', 'Patient']] },
    faq: [['Do I need an appointment?', 'Appointments are best, but we keep daily walk-in slots for urgent needs.'], ['Do you accept insurance?', 'Yes, most major insurers. Contact us with your provider and we will confirm.'], ['Can I see my results online?', 'Yes. Results are shared securely with you as soon as they are ready.']],
    cta: { title: 'Your health, handled with care', text: 'Book online or call us. We will find a time that suits you.', button: 'Book appointment' },
    contact: { title: 'Book an appointment', text: 'Tell us what you need and your preferred time. We will confirm shortly.' },
    footer: 'Modern family healthcare. Open six days a week.',
  },
  /* ---------------- EDUCATION · light ---------------- */
  {
    id: 'scholar', name: 'Scholar', mode: 'light', kind: 'Schools · academies · courses', businessType: 'education',
    blurb: 'Bright, optimistic and structured. Indigo with a sunny amber accent and bold, friendly headings.',
    swatch: ['#4338ca', '#f5a524', '#f3f1ff'],
    tokens: { primary: '#3f35c0', accent: '#b45f06', bg: '#fbfaff', surface: '#ffffff', text: '#17153a', muted: '#55587a', headingFont: 'Poppins', bodyFont: 'Open Sans', radius: 20, style: 'bold' },
    defaults: { name: 'Bright Path Academy', tagline: 'Learning that lights the way.', email: 'admissions@brightpath.edu' },
    title: 'Bright Path Academy | Learning that lights the way', description: 'A modern academy with small classes, caring teachers and courses that prepare students for what comes next.',
    nav: [['Programmes', '#features'], ['Fees', '#pricing'], ['Prospectus', '#downloads']], navCta: 'Apply now',
    hero: { variant: 'split', eyebrow: 'Admissions open', sub: '{n} gives every learner the attention, challenge and confidence to reach their goals. Small classes. Big ambitions.', cta: 'Apply now', ctaHref: '#contact', cta2: 'View programmes', cta2Href: '#features', art: 'rings', pal: { a: '#c9c4ff', b: '#ffd58a', c: '#b8e4ff', bg: '#efecff', ink: '#17153a' }, seed: 2 },
    marquee: { items: ['Small classes', 'Experienced teachers', 'Modern facilities', 'Scholarships available', 'Results that speak'], tone: 'brand' },
    feat: { variant: 'cards', eyebrow: 'Programmes', title: 'A path for every learner', sub: 'Courses designed around real outcomes, taught by people who care.', items: [
      { icon: 'star', title: 'Primary years', text: 'Curious minds, strong foundations and a love of learning.' },
      { icon: 'layers', title: 'Secondary', text: 'Rigorous subjects, mentoring and exam support.' },
      { icon: 'bolt', title: 'Skills courses', text: 'Short, practical courses in languages, coding and business.' },
    ] },
    bento: { eyebrow: 'Life at the academy', title: 'More than lessons', sub: 'Clubs, sport and projects that build character.', items: [
      { size: 'big', icon: 'users', title: 'A caring community', text: 'Mentors, small classes and a team that knows every student by name.', art: 'orbs' },
      { size: 'normal', icon: 'sparkles', title: 'Clubs and arts', text: 'Music, robotics, debate and more.' },
      { size: 'normal', icon: 'heart', title: 'Wellbeing', text: 'Counsellors and calm spaces.' },
      { size: 'wide', icon: 'globe', title: 'Global outlook', text: 'Exchanges, guest speakers and international partners.' },
    ] },
    about: { reverse: true, eyebrow: 'About us', title: 'Where teachers have time to teach', text: '{n} was founded on a simple idea: students learn best when they are known. Our classes stay small and our teachers stay curious.', points: ['Maximum 18 students per class', 'Qualified, experienced staff', 'Scholarships for talented learners'], art: 'arch', seed: 5 },
    stats: [['1,800+', 'Alumni'], ['18', 'Students per class'], ['96%', 'Exam pass rate'], ['35', 'Clubs and societies']],
    pricing: { eyebrow: 'Fees', title: 'Clear, fair fees', sub: 'Per term. Sibling discounts and scholarships available.', plans: [
      { name: 'Primary', price: '$450', text: 'Ages 5 to 11', features: 'Core subjects\nClubs and sport\nTerm reports', cta: 'Enquire' },
      { name: 'Secondary', price: '$620', text: 'Ages 12 to 18', features: 'Full curriculum\nExam preparation\nCareers guidance', cta: 'Enquire', hl: true },
      { name: 'Short courses', price: '$180', text: 'Per course', features: 'Evenings or weekends\nCertificate on completion\nSmall groups', cta: 'Enquire' },
    ] },
    downloads: { eyebrow: 'Prospectus', title: 'Download our prospectus', sub: 'Programmes, fees, term dates and how to apply.', items: [{ title: 'Prospectus', text: 'Everything about life and learning here.', button: 'Download PDF' }, { title: 'Fee schedule', text: 'Fees, discounts and payment options.', button: 'Download PDF' }, { title: 'Application form', text: 'Print, complete and send back.', button: 'Download PDF' }] },
    quotes: { eyebrow: 'Parents and students', title: 'What our community says', items: [['My daughter has gone from shy to speaking at assemblies. The teachers made that happen.', 'Nadeesha P.', 'Parent'], ['Small classes mean you can actually ask questions. I got into my first-choice university.', 'Arjun R.', 'Alumnus'], ['Warm, organised and genuinely ambitious for every child.', 'Fiona C.', 'Parent']] },
    faq: [['How do I apply?', 'Complete the application form or send us a message. We will arrange a visit and an informal chat.'], ['Are scholarships available?', 'Yes, for academic, arts and sport excellence. Ask the admissions team.'], ['Can we visit the campus?', 'Of course. Book a tour and meet the teachers.']],
    cta: { title: 'Give them a head start', text: 'Admissions are open. Book a campus tour or apply today.', button: 'Apply now' },
    contact: { title: 'Contact admissions', text: 'Ask about programmes, fees or booking a campus visit.' },
    footer: 'Small classes. Big ambitions.',
  },
  /* ---------------- SHOP · light ---------------- */
  {
    id: 'marketly', name: 'Marketly', mode: 'light', kind: 'Shops · brands · wholesale', businessType: 'shop',
    blurb: 'Fresh, punchy and product-first. Warm cream with a coral pop, built to show off a range.',
    swatch: ['#d6402a', '#1f2937', '#fff3e6'],
    tokens: { primary: '#c63a25', accent: '#1f2937', bg: '#fffaf4', surface: '#ffffff', text: '#1d1a17', muted: '#5f5750', headingFont: 'Bricolage Grotesque', bodyFont: 'DM Sans', radius: 12, style: 'bold' },
    defaults: { name: 'Marketly Goods', tagline: 'Everyday things, made to be loved.', email: 'orders@marketly.shop' },
    title: 'Marketly Goods | Everyday things, made to be loved', description: 'Thoughtfully made products for home and life. Shop the range, download our catalog or order wholesale.',
    nav: [['Collections', '#gallery'], ['Catalog', '#downloads'], ['Wholesale', '#pricing']], navCta: 'Order now',
    hero: { variant: 'split', eyebrow: 'New season range', sub: '{n} makes useful, beautiful things in small batches. Browse the range, download the catalog or order direct.', cta: 'Shop the range', ctaHref: '#gallery', cta2: 'Get the catalog', cta2Href: '#downloads', art: 'blocks', pal: { a: '#f4a58a', b: '#d6402a', c: '#ffe0a8', bg: '#fff0e0', ink: '#1d1a17' }, seed: 11 },
    marquee: { items: ['Free delivery over $60', 'Small-batch quality', 'Easy 30-day returns', 'Wholesale welcome', 'Made with care'], tone: 'dark' },
    feat: { variant: 'cards', eyebrow: 'Why shop with us', title: 'Quality you can feel', sub: 'Honest materials, fair prices and service that picks up the phone.', items: [
      { icon: 'check', title: 'Made to last', text: 'Well-made products from materials we trust.' },
      { icon: 'globe', title: 'Fast delivery', text: 'Orders leave within 24 hours, tracked all the way.' },
      { icon: 'heart', title: 'Love it or return it', text: '30 days to change your mind, no fuss.' },
    ] },
    about: { reverse: false, eyebrow: 'Our story', title: 'Small batches, big care', text: '{n} began at a kitchen table with a handful of products. We still make in small runs, check every item and keep prices fair.', points: ['Small-batch production', 'Ethical suppliers', 'Plastic-free packaging'], art: 'petals', seed: 7 },
    stats: [['120+', 'Products'], ['15,000', 'Orders shipped'], ['4.8★', 'Customer rating'], ['30 days', 'Easy returns']],
    gallery: { eyebrow: 'Collections', title: 'Shop by collection', alts: ['Kitchen and dining collection', 'Home and living collection', 'Gifts and sets', 'New arrivals', 'Best sellers', 'Seasonal edit'], kinds: ['blocks', 'petals', 'orbs', 'mesh', 'rings', 'sun'] },
    pricing: { eyebrow: 'Wholesale', title: 'Stock our range', sub: 'Simple trade terms for shops, cafés and gift stores.', plans: [
      { name: 'Starter', price: '$250', text: 'Minimum first order', features: 'Choose any 20 lines\nTrade pricing\nFree delivery', cta: 'Apply' },
      { name: 'Retailer', price: '$600', text: 'Most popular', features: 'Full range access\nDisplay materials\nDedicated contact', cta: 'Apply', hl: true },
      { name: 'Distributor', price: 'Custom', text: 'Volume pricing', features: 'Exclusive territory\nPriority production\nCo-branding', cta: 'Talk to us' },
    ] },
    downloads: { eyebrow: 'Catalog', title: 'Download the catalog and price list', sub: 'Browse offline, share with your team, or print for your shop.', items: [{ title: 'Product catalog 2027', text: 'Every product with photos and specs.', button: 'Download catalog' }, { title: 'Wholesale price list', text: 'Trade prices and minimum quantities.', button: 'Download PDF' }, { title: 'Care and warranty guide', text: 'Look after your purchase.', button: 'Download PDF' }] },
    quotes: { eyebrow: 'Reviews', title: 'Loved by customers', items: [['Beautifully made and arrived in two days. I have already ordered more.', 'Priya S.', 'Customer'], ['Our shoppers ask for these every week. Great service from the team.', 'Greg H.', 'Retailer'], ['Quality that is hard to find at this price.', 'Leila A.', 'Customer']] },
    faq: [['How long does delivery take?', 'Most orders arrive within 2 to 4 working days.'], ['Can I return an item?', 'Yes, within 30 days if it is unused and in its packaging.'], ['Do you offer wholesale?', 'Yes. Download the price list or send us a message.']],
    cta: { title: 'Find something you will love', text: 'Browse the full range or ask us for a recommendation.', button: 'Order now' },
    contact: { title: 'Orders and enquiries', text: 'Questions about an order or wholesale? We reply within one working day.' },
    footer: 'Small-batch goods, made with care.',
  },
  /* ---------------- PHOTOGRAPHER · dark ---------------- */
  {
    id: 'aperture', name: 'Aperture', mode: 'dark', kind: 'Photographers · film · visual artists', businessType: 'portfolio',
    blurb: 'Near-black, gallery-first and quietly dramatic. Lets the images do the talking.',
    swatch: ['#f5f5f4', '#c9a36a', '#0c0c0d'],
    tokens: { primary: '#e8d9bf', accent: '#c9a36a', bg: '#0b0b0c', surface: '#161617', text: '#f3f2ef', muted: '#a8a59f', headingFont: 'Syne', bodyFont: 'Inter', radius: 2, style: 'editorial', density: 'spacious' },
    defaults: { name: 'Aperture Studio', tagline: 'Light, patience and the right moment.', email: 'book@aperture.studio' },
    title: 'Aperture Studio | Light, patience and the right moment', description: 'Wedding, portrait and editorial photography with a calm, cinematic eye.',
    nav: [['Portfolio', '#gallery'], ['About', '#about'], ['Packages', '#pricing']], navCta: 'Check availability',
    hero: { variant: 'center', eyebrow: 'Weddings · Portraits · Editorial', sub: '{n} photographs real moments with a calm, cinematic eye. Natural light, honest emotion and images you will keep for life.', cta: 'View portfolio', ctaHref: '#gallery', cta2: 'Check availability', cta2Href: '#contact', art: 'mesh', pal: { a: '#3a3226', b: '#c9a36a', c: '#1c1c1e', bg: '#0f0f10', ink: '#f3f2ef' }, seed: 12 },
    feat: { variant: 'list', eyebrow: 'Approach', title: 'Calm, unobtrusive, unforgettable', sub: 'You will barely notice us. You will love what we catch.', items: [
      { icon: 'sparkles', title: 'Natural light', text: 'Soft, honest light and a documentary eye for real moments.' },
      { icon: 'heart', title: 'Relaxed direction', text: 'Gentle guidance so you look and feel like yourselves.' },
      { icon: 'clock', title: 'Fast delivery', text: 'Previews in 48 hours and the full gallery within three weeks.' },
    ] },
    about: { reverse: true, eyebrow: 'The photographer', title: 'Fifteen years chasing good light', text: 'I started {n} after a decade of documentary work. I believe the best photographs happen when people forget the camera is there.', points: ['Published in leading magazines', 'Travels worldwide', 'Printed albums and fine-art prints'], art: 'arch', seed: 9 },
    stats: [['15', 'Years behind the lens'], ['400+', 'Weddings'], ['30', 'Countries'], ['48 h', 'Sneak peek delivery']],
    gallery: { eyebrow: 'Portfolio', title: 'Selected work', alts: ['Bride in window light', 'Mountain engagement session', 'Studio portrait, low key', 'Street editorial at dusk', 'Candid family moment', 'Detail shot of wedding rings', 'Seaside portrait', 'Evening reception'], kinds: ['mesh', 'sun', 'rings', 'waves', 'orbs', 'arch', 'petals', 'blocks'] },
    pricing: { eyebrow: 'Packages', title: 'Collections', sub: 'Every shoot includes an online gallery and print rights.', plans: [
      { name: 'Portrait', price: '$450', text: '90-minute session', features: '30 edited images\nOnline gallery\nPrint rights', cta: 'Enquire' },
      { name: 'Wedding', price: '$2,900', text: 'Full day coverage', features: 'Two photographers\n600+ edited images\nPrinted album', cta: 'Enquire', hl: true },
      { name: 'Editorial', price: 'Custom', text: 'Brands and magazines', features: 'Licensing included\nStyling support\nRush delivery', cta: 'Get a quote' },
    ] },
    downloads: { eyebrow: 'Information', title: 'Pricing guide and portfolio', sub: 'Download my full pricing guide and PDF portfolio.', items: [{ title: 'Pricing guide', text: 'Collections, add-ons and travel.', button: 'Download PDF' }, { title: 'Portfolio PDF', text: 'A longer selection of recent work.', button: 'Download PDF' }] },
    quotes: { eyebrow: 'Kind words', title: 'From clients', items: [['He disappeared into the day and somehow caught everything that mattered.', 'Anna & Luke', 'Wedding clients'], ['The most relaxed portrait session I have ever had. The photos look like me.', 'Dev M.', 'Portrait client'], ['Reliable, creative and a pleasure to work with on a tight deadline.', 'Claire B.', 'Magazine editor']] },
    faq: [['How far ahead should I book?', 'Weddings book 9 to 12 months ahead. Portraits usually need 2 to 3 weeks.'], ['Do you travel?', 'Yes. Travel is included within 50 km and quoted beyond that.'], ['When do we get the photos?', 'A preview within 48 hours and the full gallery within three weeks.']],
    cta: { title: 'Let us make something timeless', text: 'Dates fill early. Check availability today.', button: 'Check availability' },
    contact: { title: 'Check availability', text: 'Share your date, location and a little about what you have in mind.' },
    footer: 'Photography for weddings, portraits and editorial.',
  },
  /* ---------------- CORPORATE · dark ---------------- */
  {
    id: 'meridian', name: 'Meridian', mode: 'dark', kind: 'Corporate · consulting · B2B', businessType: 'corporate',
    blurb: 'Deep slate and electric cyan. Sharp, credible and built for companies that mean business.',
    swatch: ['#38bdf8', '#818cf8', '#0b1220'],
    tokens: { primary: '#38bdf8', accent: '#818cf8', bg: '#0a101c', surface: '#121b2d', text: '#eaf0fa', muted: '#a3b0c7', headingFont: 'Space Grotesk', bodyFont: 'Inter', radius: 12, style: 'glass' },
    defaults: { name: 'Meridian Group', tagline: 'Strategy and delivery for ambitious companies.', email: 'contact@meridian.group' },
    title: 'Meridian Group | Strategy and delivery for ambitious companies', description: 'A consulting and technology group helping ambitious companies plan, build and grow with confidence.',
    nav: [['Services', '#features'], ['Results', '#about'], ['Resources', '#downloads']], navCta: 'Talk to us',
    hero: { variant: 'split', eyebrow: 'Consulting · Technology · Growth', sub: '{n} partners with leadership teams to turn strategy into results, from first workshop to final delivery.', cta: 'Our services', ctaHref: '#features', cta2: 'Talk to us', cta2Href: '#contact', art: 'grid', pal: { a: '#16405e', b: '#38bdf8', c: '#818cf8', bg: '#0b1424', ink: '#eaf0fa' }, seed: 6 },
    marquee: { items: ['Strategy', 'Digital transformation', 'Operations', 'Data and AI', 'Change management'], tone: 'soft' },
    feat: { variant: 'cards', eyebrow: 'What we do', title: 'Practical help across the business', sub: 'Senior teams, clear plans and results you can measure.', items: [
      { icon: 'chart', title: 'Strategy', text: 'Market, growth and portfolio decisions backed by evidence.' },
      { icon: 'layers', title: 'Transformation', text: 'Modernise processes and technology without disrupting the business.' },
      { icon: 'bolt', title: 'Data and AI', text: 'Turn data into decisions and automate the work that slows you down.' },
      { icon: 'users', title: 'People and change', text: 'Leadership, culture and adoption that make change stick.' },
      { icon: 'shield', title: 'Risk and compliance', text: 'Controls and governance that protect value.' },
      { icon: 'globe', title: 'Global delivery', text: 'Teams in four regions, working as one.' },
    ] },
    about: { reverse: true, eyebrow: 'About Meridian', title: 'Advice you can act on', text: '{n} works with leadership teams in finance, retail, health and technology. We stay until the results are real, not just reported.', points: ['Senior experts on every engagement', 'Fixed-scope options available', 'Measured outcomes, shared openly'], art: 'rings', seed: 4 },
    stats: [['250+', 'Engagements delivered'], ['18', 'Countries'], ['94%', 'Clients return'], ['3.4x', 'Average ROI']],
    downloads: { eyebrow: 'Resources', title: 'Company profile and insights', sub: 'Download our profile, capability statements and latest research.', items: [{ title: 'Company profile', text: 'Who we are, how we work and where.', button: 'Download PDF' }, { title: 'Capability statement', text: 'Services, credentials and case studies.', button: 'Download PDF' }, { title: 'Annual insights report', text: 'Trends our clients are acting on.', button: 'Download PDF' }] },
    quotes: { eyebrow: 'Client voices', title: 'Trusted by leadership teams', items: [['Meridian turned a stalled programme into delivered value in six months.', 'Elena V.', 'COO, retail group'], ['Sharp thinking, no fluff, and they stayed until it worked.', 'James O.', 'CEO, fintech'], ['The most useful consulting engagement we have run.', 'Dr. Patel', 'Director, healthcare']] },
    faq: [['How do engagements start?', 'With a short, free discovery call and a scoped proposal within a week.'], ['Do you work with smaller companies?', 'Yes. We offer fixed-scope packages for growing businesses.'], ['Can you work with our team?', 'That is how we prefer to work. We build alongside your people.']],
    cta: { title: 'Let us build your next chapter', text: 'Book a free discovery call. We will tell you honestly how we can help.', button: 'Talk to us' },
    contact: { title: 'Start a conversation', text: 'Tell us about your goals and challenges. A partner will reply within one working day.' },
    footer: 'Consulting, technology and growth.',
  },
];

export const NEW_TEMPLATES: TemplateDef[] = SPECS.map(def);
