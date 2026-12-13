# DiniSite Builder

Website builder by Diniyo Apps: guided wizard, drag-and-drop editor, live desktop/tablet/mobile preview, design tokens, built-in tools, ZIP export and one-click publishing.

## Run it
    npm install
    npm run dev        # development at http://localhost:5173
    npm run build      # production files in dist/
    npm run preview    # test the production build

Host the `dist/` folder anywhere (GitHub Pages, Vercel, Netlify, Cloudflare Pages). It installs as a PWA on phones.

## Features
- Wizard: business type, look, colours/fonts, sections, extra pages, content (template or AI)
- Editor: drag to reorder, click-to-type, image upload (auto WebP), duplicate/hide/delete, undo/redo, auto-save
- 14 blocks: nav, hero, moving text, features, bento grid, about, numbers, pricing, testimonials, gallery, FAQ, call to action, contact form, footer
- 6 styles: Bento, Glass Dark, Bold Type, Warm Minimal, Editorial Serif, Vibrant; light/dark mode generated automatically
- Tools: SEO + speed checker, accessibility checker (contrast, labels, alt text), palette generator, font pairing, image optimiser
- Multi-page sites with per-page SEO title and description
- Export: clean HTML/CSS ZIP with images as files, sitemap.xml, robots.txt, 404 page, schema.org data
- Publish: GitHub Pages or Vercel (tokens in Settings)
- AI (your own keys): OpenRouter or Claude, for whole-site copy and per-section rewrite
- Storage: this browser (IndexedDB) by default, optional Supabase sync per project (run the SQL shown in Settings once)

## Notes
- API keys and tokens are stored only in this browser (localStorage).
- Calling the Claude API straight from the browser needs your own key; keep it private.
- Vercel direct deploy may be blocked by browser CORS; if so unzip the ZIP and run `npx vercel --prod` in the folder, or use Netlify Drop or GitHub Pages.
- Android APK later: wrap `dist/` with Capacitor (`npx cap add android`).
