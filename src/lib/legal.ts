import type { Site } from '../types';

export const GA_RE = /^G-[A-Z0-9]{4,14}$/;

/** Plain-language privacy policy template, filled from the site settings. Not legal advice. */
export function privacyBody(site: Site): string {
  const n = site.brand.name || site.name;
  const mail = site.brand.email;
  const modes = new Set<string>();
  site.pages.forEach((p) => p.sections.forEach((s) => { if (s.type === 'contact') modes.add(String(s.props.mode || 'mailto')); }));
  const ga = !!(site.legal?.banner && GA_RE.test((site.legal.ga4 || '').trim()));
  const form: string[] = [];
  if (modes.has('mailto')) form.push('When you use the contact form, it opens your own email app with your message ready to send. We only receive what you choose to send.');
  if (modes.has('whatsapp')) form.push('When you use the contact form, it opens WhatsApp with your message ready to send. We only receive what you choose to send.');
  if (modes.has('formspree')) form.push('Contact form messages are sent to us through Formspree, a form service that passes them on to us by email.');
  if (modes.has('webhook')) form.push('Contact form messages are sent to a form-handling service we use, and then to us.');
  const when = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return [
    `This policy explains what information ${n} collects through this website, and how it is used. Last updated ${when}.`,
    '## Information we collect',
    '- Details you send us yourself, such as your name, email address and message.',
    ga ? '- With your permission, anonymous visit statistics (pages viewed, device type, country) from Google Analytics.' : '- We do not use advertising trackers.',
    '## How we use it',
    '- To reply to your enquiry and provide the service you asked for.',
    '- To keep our records, and to improve this website.',
    ...(form.length ? ['## Contact forms', ...form] : []),
    '## Cookies and similar storage',
    ga
      ? 'This website remembers your light or dark choice and your cookie choice on your device. Analytics cookies are only set if you press Accept on the cookie notice. You can change your mind by clearing this site\'s data in your browser.'
      : 'This website only stores your light or dark choice, and your cookie notice choice, on your own device. It sets no tracking cookies.',
    '## Services that load on this site',
    '- Fonts are loaded from Google Fonts, so your browser connects to Google servers and your IP address is shared with them.',
    ...(ga ? ['- Google Analytics (only after you accept), operated by Google.'] : []),
    '## How long we keep information',
    'We keep your messages only as long as needed to deal with your enquiry and meet legal or accounting duties, then delete them.',
    '## Your rights',
    'Depending on where you live (for example under GDPR in Europe or CCPA in California), you can ask to see, correct, delete or move your information, and to withdraw consent at any time. We do not sell personal information.',
    '## Contact us',
    mail ? `For any privacy question or request, email ${mail}.` : `For any privacy question or request, use the contact details on this website.`,
  ].join('\n');
}
