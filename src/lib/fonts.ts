/** Google Fonts we support, with the weights that actually exist (an invalid weight breaks the whole CSS request). */
export const FONT_WEIGHTS: Record<string, string> = {
  'Plus Jakarta Sans': '400;500;600;700;800',
  'Inter': '400;500;600;700',
  'Outfit': '400;500;600;700;800',
  'Bricolage Grotesque': '400;500;600;700;800',
  'DM Sans': '400;500;600;700',
  'Manrope': '400;500;600;700;800',
  'Fraunces': '400;500;600;700;800',
  'Playfair Display': '400;500;600;700;800',
  'Source Sans 3': '400;500;600;700',
  'Space Grotesk': '400;500;600;700',
  'Syne': '400;500;600;700;800',
  'Work Sans': '400;500;600;700',
  'DM Serif Display': '400',
  'Sora': '400;500;600;700;800',
  'Poppins': '400;500;600;700',
  'Open Sans': '400;500;600;700',
  'Lora': '400;500;600;700',
  'Nunito Sans': '400;500;600;700;800',
  'Montserrat': '400;500;600;700;800',
  'Cormorant Garamond': '400;500;600;700',
};

export const FONT_NAMES = Object.keys(FONT_WEIGHTS);

export interface Pairing {
  name: string;
  heading: string;
  body: string;
  mood: string;
}

export const PAIRINGS: Pairing[] = [
  { name: 'Modern SaaS', heading: 'Plus Jakarta Sans', body: 'Inter', mood: 'Clean, friendly, trusted' },
  { name: 'Glass Tech', heading: 'Outfit', body: 'Inter', mood: 'Sleek, futuristic' },
  { name: 'Bold Poster', heading: 'Bricolage Grotesque', body: 'DM Sans', mood: 'Loud, confident' },
  { name: 'Editorial', heading: 'Fraunces', body: 'Inter', mood: 'Elegant, story-driven' },
  { name: 'Classic Serif', heading: 'Playfair Display', body: 'Source Sans 3', mood: 'Premium, timeless' },
  { name: 'Creative Studio', heading: 'Syne', body: 'Work Sans', mood: 'Artistic, edgy' },
  { name: 'Tech Grotesk', heading: 'Space Grotesk', body: 'Inter', mood: 'Technical, sharp' },
  { name: 'Luxury', heading: 'DM Serif Display', body: 'DM Sans', mood: 'High-end, calm' },
  { name: 'Friendly Round', heading: 'Poppins', body: 'Open Sans', mood: 'Warm, approachable' },
  { name: 'Calm Wellness', heading: 'Lora', body: 'Nunito Sans', mood: 'Soft, human' },
  { name: 'Corporate', heading: 'Montserrat', body: 'Source Sans 3', mood: 'Professional' },
  { name: 'Boutique', heading: 'Cormorant Garamond', body: 'Manrope', mood: 'Refined, fashion' },
];

export function fontsHref(heading: string, body: string): string {
  const names = Array.from(new Set([heading, body])).filter((n) => FONT_WEIGHTS[n]);
  if (!names.length) return '';
  const q = names.map((n) => `family=${n.replace(/ /g, '+')}:wght@${FONT_WEIGHTS[n]}`).join('&');
  return `https://fonts.googleapis.com/css2?${q}&display=swap`;
}

export const stack = (name: string, kind: 'sans' | 'serif' = 'sans') =>
  `'${name}',${
    ['Fraunces', 'Playfair Display', 'DM Serif Display', 'Lora', 'Cormorant Garamond'].includes(name) ? 'Georgia,serif' : 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif'
  }`;
