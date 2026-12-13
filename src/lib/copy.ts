import type { BlockType, Brand, Copy, Section } from '../types';
import { getBusiness } from './presets';
import { newSection } from './blocks';

type Seed = {
  heroTitle: string; heroSub: string; cta: string; ctaSecondary: string;
  features: { icon: string; title: string; text: string }[];
  aboutTitle: string; aboutText: string; aboutPoints: string[];
  marquee: string[];
};

const SEEDS: Record<string, Seed> = {
  agency: { heroTitle: 'We build brands people remember', heroSub: '{name} is a creative studio turning bold ideas into websites, identities and campaigns that get results.', cta: 'Start a project', ctaSecondary: 'See our work', marquee: ['Branding', 'Websites', 'Campaigns', 'Content', 'Strategy'], features: [{ icon: 'sparkles', title: 'Brand identity', text: 'Logos, colour and voice that feel unmistakably you.' }, { icon: 'globe', title: 'Websites that convert', text: 'Fast, beautiful sites designed to turn visitors into customers.' }, { icon: 'chart', title: 'Growth campaigns', text: 'Clear plans, honest reporting and real results.' }, { icon: 'chat', title: 'Content & social', text: 'Stories that earn attention and keep it.' }], aboutTitle: 'A small team with big ideas', aboutText: '{name} works with ambitious businesses who want design that does more than look good. We keep teams small, communication clear and quality high.', aboutPoints: ['Senior people on every project', 'Fixed, transparent pricing', 'Launch in weeks, not months'] },
  portfolio: { heroTitle: 'Hi, I am {name}. I make things that work beautifully.', heroSub: 'A selection of recent projects, and how I can help with yours.', cta: 'Work with me', ctaSecondary: 'View projects', marquee: ['Design', 'Development', 'Strategy'], features: [{ icon: 'layers', title: 'Design', text: 'Thoughtful, modern and easy to use.' }, { icon: 'bolt', title: 'Build', text: 'Clean, fast and built to last.' }, { icon: 'chat', title: 'Collaborate', text: 'Clear communication from start to finish.' }], aboutTitle: 'About me', aboutText: 'I help people and businesses turn ideas into polished results. Add your story, your skills and what you are proud of here.', aboutPoints: ['Years of hands-on experience', 'Clear process and timelines', 'Available for new projects'] },
  consulting: { heroTitle: 'Practical advice that moves your business forward', heroSub: '{name} helps teams solve real problems with clear plans and hands-on support.', cta: 'Book a consultation', ctaSecondary: 'Our services', marquee: ['Strategy', 'Planning', 'Delivery'], features: [{ icon: 'chart', title: 'Strategy', text: 'Know where you are going and how to get there.' }, { icon: 'layers', title: 'Planning', text: 'Turn big goals into a plan the team can follow.' }, { icon: 'check', title: 'Delivery', text: 'We stay involved until the work is done well.' }, { icon: 'shield', title: 'Risk & compliance', text: 'Stay safe, stay compliant, stay confident.' }], aboutTitle: 'Experience you can rely on', aboutText: '{name} brings years of real-world experience across projects, teams and industries. We give straight answers and practical next steps.', aboutPoints: ['Proven track record', 'Plain-language advice', 'Flexible engagement'] },
  saas: { heroTitle: 'The smarter way to run your work', heroSub: '{name} brings everything into one simple place, so your team can move faster with less effort.', cta: 'Start free', ctaSecondary: 'See how it works', marquee: ['Fast', 'Simple', 'Secure', 'Automated'], features: [{ icon: 'bolt', title: 'Lightning fast', text: 'Get set up in minutes, not days.' }, { icon: 'sparkles', title: 'Smart automation', text: 'Let the boring work run itself.' }, { icon: 'shield', title: 'Secure by default', text: 'Your data stays private and protected.' }, { icon: 'chart', title: 'Clear insights', text: 'See what is working at a glance.' }, { icon: 'globe', title: 'Works everywhere', text: 'On any device, anywhere.' }], aboutTitle: 'Built by people who use it', aboutText: '{name} started as a tool we needed ourselves. Today it helps teams of every size save time every single day.', aboutPoints: ['No credit card to start', 'Cancel any time', 'Friendly human support'] },
  restaurant: { heroTitle: 'Good food, made with care', heroSub: 'Welcome to {name}. Fresh ingredients, warm service and a table waiting for you.', cta: 'Reserve a table', ctaSecondary: 'See the menu', marquee: ['Fresh', 'Local', 'Homemade'], features: [{ icon: 'heart', title: 'Made fresh', text: 'Prepared daily with ingredients we trust.' }, { icon: 'pin', title: 'Local produce', text: 'Supporting nearby farmers and suppliers.' }, { icon: 'clock', title: 'Open late', text: 'Lunch, dinner and everything in between.' }], aboutTitle: 'Our kitchen, our story', aboutText: '{name} began with a simple idea: serve honest food people love to come back to. Every plate is made with care.', aboutPoints: ['Dine in or take away', 'Vegetarian options', 'Private events welcome'] },
  shop: { heroTitle: 'Products you will love using every day', heroSub: '{name} brings you carefully chosen, well-made things with fast delivery.', cta: 'Shop now', ctaSecondary: 'Why us', marquee: ['New', 'Bestsellers', 'Free delivery'], features: [{ icon: 'star', title: 'Quality first', text: 'Every item is checked before it ships.' }, { icon: 'bolt', title: 'Fast delivery', text: 'Quick, tracked shipping.' }, { icon: 'shield', title: 'Easy returns', text: 'Not happy? We make it right.' }, { icon: 'heart', title: 'Loved by customers', text: 'Thousands of repeat buyers.' }], aboutTitle: 'Why people choose us', aboutText: '{name} is built on honest products and friendly service.', aboutPoints: ['Secure checkout', 'Friendly support', 'Easy returns'] },
  fitness: { heroTitle: 'Stronger every single week', heroSub: '{name} is where real people build real strength, with coaches who care.', cta: 'Join today', ctaSecondary: 'View classes', marquee: ['Strength', 'Cardio', 'Community', 'Results'], features: [{ icon: 'bolt', title: 'Expert coaching', text: 'Plans built around your goals.' }, { icon: 'heart', title: 'Friendly community', text: 'Train with people who push you.' }, { icon: 'clock', title: 'Flexible hours', text: 'Early mornings to late nights.' }], aboutTitle: 'More than a gym', aboutText: '{name} is a community. Whether you are starting out or training hard, you will find your place here.', aboutPoints: ['Free first session', 'All levels welcome', 'Modern equipment'] },
  salon: { heroTitle: 'Feel as good as you look', heroSub: 'Relax and be pampered at {name}, where every visit is made just for you.', cta: 'Book an appointment', ctaSecondary: 'Our services', marquee: ['Hair', 'Skin', 'Nails'], features: [{ icon: 'sparkles', title: 'Hair & styling', text: 'Cuts, colour and care tailored to you.' }, { icon: 'heart', title: 'Skin & facials', text: 'Gentle treatments for glowing skin.' }, { icon: 'star', title: 'Nails & beauty', text: 'Polished, perfect and long-lasting.' }], aboutTitle: 'Your time to unwind', aboutText: '{name} is a calm, welcoming space where skilled stylists take the time to listen.', aboutPoints: ['Skilled, friendly team', 'Quality products', 'Easy online booking'] },
  medical: { heroTitle: 'Caring for your health, close to home', heroSub: '{name} provides trusted, compassionate care for you and your family.', cta: 'Book a visit', ctaSecondary: 'Our services', marquee: ['Care', 'Trust', 'Wellness'], features: [{ icon: 'heart', title: 'Family care', text: 'Care for every age and stage.' }, { icon: 'shield', title: 'Safe & clean', text: 'The highest standards of hygiene.' }, { icon: 'clock', title: 'Short waiting times', text: 'Your time matters to us.' }], aboutTitle: 'A caring, qualified team', aboutText: '{name} combines modern medicine with a personal touch. We take time to listen and explain.', aboutPoints: ['Qualified specialists', 'Modern facilities', 'Clear, honest advice'] },
  realestate: { heroTitle: 'Find the place you will love to call home', heroSub: '{name} helps you buy, sell and rent with confidence.', cta: 'View properties', ctaSecondary: 'Talk to an agent', marquee: ['Buy', 'Sell', 'Rent'], features: [{ icon: 'pin', title: 'Great locations', text: 'Homes in the areas people want.' }, { icon: 'shield', title: 'Trusted advice', text: 'Honest guidance at every step.' }, { icon: 'chart', title: 'Market knowledge', text: 'Fair prices backed by real data.' }], aboutTitle: 'Local experts you can trust', aboutText: '{name} knows the area inside out and handles every detail so you do not have to.', aboutPoints: ['Free valuation', 'Professional photography', 'Smooth paperwork'] },
  education: { heroTitle: 'Learn skills that open doors', heroSub: '{name} offers clear, practical courses taught by people who do the work.', cta: 'Enrol now', ctaSecondary: 'Browse courses', marquee: ['Learn', 'Practise', 'Grow'], features: [{ icon: 'star', title: 'Expert teachers', text: 'Learn from people with real experience.' }, { icon: 'layers', title: 'Step-by-step', text: 'Lessons that build one on another.' }, { icon: 'chat', title: 'Support', text: 'Ask questions and get answers fast.' }, { icon: 'check', title: 'Certificates', text: 'Show what you have achieved.' }], aboutTitle: 'Learning that fits your life', aboutText: '{name} makes learning simple, flexible and enjoyable for everyone.', aboutPoints: ['Learn at your own pace', 'Practical projects', 'Friendly community'] },
  community: { heroTitle: 'A place to belong, grow and serve', heroSub: 'Welcome to {name}. Everyone is invited.', cta: 'Plan a visit', ctaSecondary: 'Our events', marquee: ['Welcome', 'Together', 'Serve'], features: [{ icon: 'heart', title: 'Welcome', text: 'A warm, friendly place for every age.' }, { icon: 'users', title: 'Community', text: 'Groups and events through the week.' }, { icon: 'globe', title: 'Serving', text: 'Making a difference near and far.' }], aboutTitle: 'Who we are', aboutText: '{name} is a community of people who care about faith, family and serving others.', aboutPoints: ['Weekly gatherings', 'Groups for all ages', 'Opportunities to serve'] },
  other: { heroTitle: 'Welcome to {name}', heroSub: 'A clear, friendly introduction to what you do and who you help.', cta: 'Get in touch', ctaSecondary: 'Learn more', marquee: ['Quality', 'Care', 'Service'], features: [{ icon: 'star', title: 'Quality', text: 'We take pride in doing things well.' }, { icon: 'heart', title: 'Care', text: 'We treat people the way we want to be treated.' }, { icon: 'bolt', title: 'Speed', text: 'Quick, responsive and reliable.' }], aboutTitle: 'About us', aboutText: '{name} is dedicated to doing great work and building lasting relationships.', aboutPoints: ['Experienced team', 'Fair prices', 'Friendly support'] },
};

const fill = (s: string, name: string) => s.replace(/\{name\}/g, name);

export function templateCopy(businessType: string, brand: Brand): Copy {
  const b = getBusiness(businessType);
  const seed = SEEDS[b.id] || SEEDS.other;
  const name = brand.name || 'Your Business';
  const f = (s: string) => fill(s, name);
  return {
    heroTitle: f(seed.heroTitle),
    heroSub: brand.tagline || f(seed.heroSub),
    cta: seed.cta,
    ctaSecondary: seed.ctaSecondary,
    marquee: seed.marquee,
    features: seed.features.map((x) => ({ ...x, text: f(x.text) })),
    aboutTitle: f(seed.aboutTitle),
    aboutText: f(seed.aboutText),
    aboutPoints: seed.aboutPoints,
    stats: [
      { value: '10+', label: 'Years of experience' },
      { value: '500+', label: `Happy ${b.noun}` },
      { value: '24/7', label: 'Support' },
      { value: '4.9★', label: 'Average rating' },
    ],
    plans: [
      { name: 'Starter', price: '$29', text: 'A great place to begin', features: 'Core service\nEmail support\nMonthly check-in' },
      { name: 'Standard', price: '$79', text: 'Our most popular choice', features: 'Everything in Starter\nPriority support\nWeekly check-in', highlight: true },
      { name: 'Premium', price: '$149', text: 'The full experience', features: 'Everything in Standard\nDedicated contact\nCustom requests' },
    ],
    testimonials: [
      { quote: `${name} made everything easy. Friendly, quick and exactly what we needed.`, name: 'A. Perera', role: b.noun.replace(/s$/, '') },
      { quote: 'Honest advice and great results. I recommend them to everyone.', name: 'S. Fernando', role: b.noun.replace(/s$/, '') },
      { quote: 'From the first message to the final result, a wonderful experience.', name: 'M. Silva', role: b.noun.replace(/s$/, '') },
    ],
    faq: [
      { q: 'How do I get started?', a: 'Just send us a message using the contact form and we will reply within one working day.' },
      { q: 'How much does it cost?', a: 'Our prices are listed on this page. For anything custom, ask and we will give you a clear quote.' },
      { q: 'Where are you based?', a: brand.address ? `You can find us at ${brand.address}.` : 'Get in touch and we will share all the details.' },
    ],
    ctaTitle: 'Ready when you are',
    ctaText: `Say hello to ${name} today. We would love to hear from you.`,
  };
}

/** Turn Copy + a list of block types into real sections. */
export function buildSections(types: BlockType[], copy: Copy, brand: Brand, variant: { hero: 'center' | 'split'; featuresVariant?: 'cards' | 'list' } = { hero: 'center' }): Section[] {
  const name = brand.name || 'Your Business';
  return types.map((t) => {
    switch (t) {
      case 'nav': return newSection('nav', { brand: name, cta: copy.cta });
      case 'hero': return newSection('hero', { variant: variant.hero, title: copy.heroTitle, sub: copy.heroSub, cta: copy.cta, cta2: copy.ctaSecondary, eyebrow: brand.address ? brand.address.split(',').slice(-1)[0].trim() : 'Welcome' });
      case 'marquee': return newSection('marquee', { items: copy.marquee.map((text) => ({ text })) });
      case 'features': return newSection('features', { variant: variant.featuresVariant || 'cards', items: copy.features.slice(0, 4) });
      case 'bento': return newSection('bento', {
        items: copy.features.slice(0, 5).map((f, i) => ({ size: ['big', 'normal', 'normal', 'wide', 'normal'][i] || 'normal', icon: f.icon, title: f.title, text: f.text, image: '' })),
      });
      case 'about': return newSection('about', { title: copy.aboutTitle, text: copy.aboutText, points: copy.aboutPoints.map((text) => ({ text })) });
      case 'stats': return newSection('stats', { items: copy.stats });
      case 'pricing': return newSection('pricing', { plans: copy.plans.map((p) => ({ ...p, cta: 'Choose ' + p.name, ctaHref: '#contact', highlight: !!p.highlight })) });
      case 'testimonials': return newSection('testimonials', { items: copy.testimonials });
      case 'gallery': return newSection('gallery');
      case 'faq': return newSection('faq', { items: copy.faq });
      case 'cta': return newSection('cta', { title: copy.ctaTitle, text: copy.ctaText, cta: copy.cta });
      case 'contact': return newSection('contact', { target: brand.email || '', text: `Questions or ideas? Message ${name} and we will reply soon.` });
      case 'footer': return newSection('footer', { brand: name, text: brand.tagline || copy.heroSub.slice(0, 90), copyright: `© ${new Date().getFullYear()} ${name}. All rights reserved.` });
      default: return newSection(t);
    }
  });
}
