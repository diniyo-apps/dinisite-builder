import type { BlockType, StyleId, Tokens } from '../types';

export interface StylePreset {
  id: StyleId;
  name: string;
  desc: string;
  tokens: Tokens;
}

const base: Tokens = {
  primary: '#4f46e5', accent: '#06b6d4', bg: '#f6f7fb', surface: '#ffffff', text: '#0f172a', muted: '#5b6477',
  headingFont: 'Plus Jakarta Sans', bodyFont: 'Inter', radius: 24, style: 'bento', mode: 'auto', motion: true,
  density: 'comfortable', darkToggle: true,
};

export const STYLE_PRESETS: StylePreset[] = [
  { id: 'bento', name: 'Bento Modern', desc: 'Rounded tiles, soft shadows, clean grids', tokens: { ...base } },
  {
    id: 'glass', name: 'Glass Dark', desc: 'Frosted glass cards on a deep glowing background',
    tokens: { ...base, primary: '#8b5cf6', accent: '#22d3ee', bg: '#0b1020', surface: '#151b33', text: '#f1f5f9', muted: '#9aa6c0', headingFont: 'Outfit', bodyFont: 'Inter', radius: 22, style: 'glass', mode: 'dark' },
  },
  {
    id: 'bold', name: 'Bold Type', desc: 'Huge uppercase headlines, hard shadows, loud colour',
    tokens: { ...base, primary: '#ff3d00', accent: '#ffd600', bg: '#fffdf5', surface: '#ffffff', text: '#0a0a0a', muted: '#4b4b4b', headingFont: 'Bricolage Grotesque', bodyFont: 'DM Sans', radius: 6, style: 'bold' },
  },
  {
    id: 'minimal', name: 'Warm Minimal', desc: 'Calm, spacious and natural',
    tokens: { ...base, primary: '#2f5d50', accent: '#c8794a', bg: '#faf7f2', surface: '#ffffff', text: '#1f2a26', muted: '#5f6b66', headingFont: 'Manrope', bodyFont: 'Manrope', radius: 14, style: 'minimal', density: 'spacious' },
  },
  {
    id: 'editorial', name: 'Editorial Serif', desc: 'Magazine feel with elegant serif headlines',
    tokens: { ...base, primary: '#b4532a', accent: '#1f3a5f', bg: '#fdfcf9', surface: '#ffffff', text: '#1a1a1a', muted: '#58554f', headingFont: 'Fraunces', bodyFont: 'Inter', radius: 3, style: 'editorial' },
  },
  {
    id: 'vibrant', name: 'Vibrant Maximal', desc: 'Gradients, big radius, playful colour',
    tokens: { ...base, primary: '#d946ef', accent: '#f59e0b', bg: '#fff6fc', surface: '#ffffff', text: '#2a0f33', muted: '#6b4a75', headingFont: 'Space Grotesk', bodyFont: 'Inter', radius: 30, style: 'vibrant' },
  },
];

export interface BusinessType {
  id: string;
  name: string;
  emoji: string;
  noun: string; // what customers are called
  style: StyleId;
  sections: BlockType[];
  primary: string;
}

const common: BlockType[] = ['nav', 'hero', 'features', 'about', 'stats', 'testimonials', 'faq', 'cta', 'contact', 'footer'];

export const BUSINESS_TYPES: BusinessType[] = [
  { id: 'agency', name: 'Agency / Studio', emoji: '🎯', noun: 'clients', style: 'bold', primary: '#ff3d00', sections: ['nav', 'hero', 'marquee', 'bento', 'about', 'stats', 'testimonials', 'cta', 'contact', 'footer'] },
  { id: 'portfolio', name: 'Portfolio', emoji: '🖼️', noun: 'clients', style: 'editorial', primary: '#b4532a', sections: ['nav', 'hero', 'gallery', 'about', 'testimonials', 'contact', 'footer'] },
  { id: 'consulting', name: 'Consulting / Services', emoji: '💼', noun: 'clients', style: 'bento', primary: '#2563eb', sections: ['nav', 'hero', 'features', 'about', 'pricing', 'testimonials', 'faq', 'cta', 'contact', 'footer'] },
  { id: 'saas', name: 'SaaS / App', emoji: '🚀', noun: 'users', style: 'glass', primary: '#8b5cf6', sections: ['nav', 'hero', 'bento', 'stats', 'pricing', 'testimonials', 'faq', 'cta', 'footer'] },
  { id: 'restaurant', name: 'Restaurant / Café', emoji: '🍽️', noun: 'guests', style: 'editorial', primary: '#b4532a', sections: ['nav', 'hero', 'about', 'gallery', 'testimonials', 'contact', 'footer'] },
  { id: 'shop', name: 'Shop / Product', emoji: '🛍️', noun: 'customers', style: 'vibrant', primary: '#d946ef', sections: ['nav', 'hero', 'features', 'gallery', 'pricing', 'testimonials', 'faq', 'cta', 'footer'] },
  { id: 'fitness', name: 'Fitness / Gym', emoji: '💪', noun: 'members', style: 'bold', primary: '#ef4444', sections: ['nav', 'hero', 'marquee', 'features', 'pricing', 'testimonials', 'cta', 'contact', 'footer'] },
  { id: 'salon', name: 'Salon / Beauty', emoji: '💅', noun: 'clients', style: 'minimal', primary: '#b4577a', sections: ['nav', 'hero', 'features', 'gallery', 'pricing', 'testimonials', 'contact', 'footer'] },
  { id: 'medical', name: 'Clinic / Health', emoji: '🩺', noun: 'patients', style: 'minimal', primary: '#0e7c86', sections: ['nav', 'hero', 'features', 'about', 'stats', 'faq', 'contact', 'footer'] },
  { id: 'realestate', name: 'Real Estate', emoji: '🏡', noun: 'clients', style: 'bento', primary: '#0f766e', sections: ['nav', 'hero', 'gallery', 'features', 'stats', 'testimonials', 'contact', 'footer'] },
  { id: 'education', name: 'Education / Courses', emoji: '🎓', noun: 'students', style: 'bento', primary: '#4f46e5', sections: ['nav', 'hero', 'features', 'about', 'pricing', 'testimonials', 'faq', 'cta', 'footer'] },
  { id: 'community', name: 'Church / Non-profit', emoji: '🤝', noun: 'members', style: 'minimal', primary: '#2f5d50', sections: ['nav', 'hero', 'about', 'features', 'gallery', 'cta', 'contact', 'footer'] },
  { id: 'other', name: 'Something else', emoji: '✨', noun: 'customers', style: 'bento', primary: '#4f46e5', sections: common },
];

export const getBusiness = (id: string) => BUSINESS_TYPES.find((b) => b.id === id) || BUSINESS_TYPES[BUSINESS_TYPES.length - 1];

export const MOODS: { name: string; primary: string }[] = [
  { name: 'Trust', primary: '#2563eb' },
  { name: 'Energy', primary: '#f97316' },
  { name: 'Calm', primary: '#0e7c86' },
  { name: 'Luxury', primary: '#7c3aed' },
  { name: 'Fresh', primary: '#16a34a' },
  { name: 'Warm', primary: '#b4532a' },
  { name: 'Playful', primary: '#d946ef' },
  { name: 'Bold', primary: '#ef4444' },
];
