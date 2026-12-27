# HANDOVER: DiniSite Builder (read this first)

## What it is
A website builder (wizards, editors, tools, optional DB) by Diniyo Apps (Sa, Colombo). Used to build small business sites. Phone is the main device.
Stack: Vite 5, React 18, TypeScript, zustand+immer, @dnd-kit, jszip, idb-keyval, PWA. Projects in IndexedDB, settings in localStorage `dinisite-settings`.

## Build, test, release
- Build: `npm i && npm run build`. Type check: `npx tsc --noEmit`.
- Tests: see `tests/README.md`. Run the full suite before every release.
- Release: bump version (package.json, package-lock.json lines 3 and 9, SYNC.md, DEPLOY.md, tests/sc.cjs), build, test, zip as `dinisite-builder-source.zip` (without node_modules and dist).
- User uploads the zip at github.com/diniyo-apps/dinisite-builder/upload/main (signed in as sajaanr). A workflow unpacks and builds; Vercel redeploys in about 3 min.
- The Oracle VM does NOT auto-update: user runs `dini update` on the VM after uploading.

## Where things live
- `src/` app. `src/ui/Deploy.tsx` + `src/lib/deploy.ts` deploy panel. `src/ui/Recovery.tsx` help in Settings.
- `tools/dini.sh` the `dini` command (self-updates). `tools/oracle-setup.sh`, `oracle-sync.sh`, `oracle-deploy.sh`, `oracle-recover.sh`, `add-site.sh`.
- `tools/sync/server.mjs` + `deploy.mjs` (VM server). `tools/deploy/worker.mjs` (root worker).
- `middleware.ts` Vercel login (PBKDF2 hash in env `DINISITE_AUTH`).
- Docs: `RECOVERY.md`, `SYNC.md`, `DEPLOY.md`.

## Live setup
Vercel: dinisite-builder.vercel.app. Oracle VM (Ubuntu 24.04, ~954 MB RAM): https://dinibuilder.duckdns.org. Sites repo checkout on VM: `~/dinisite-builder-src`.

## The user's rules (must keep)
1. Test everything thoroughly before release. Do not break anything or add bugs.
2. Every delete needs a typed confirmation. Tests never delete outside a fresh temp folder.
3. Performance is the top priority. Keep payloads small. Warn honestly about any risk.
4. Simple English, very short answers. Ask clarifying questions first. More detail only when asked.
5. Never ask for passwords or keys. Never put the Nginx password in code.
6. Free plan: no scheduled tasks, no browser or computer control.
7. Office laptop blocks GitHub, Google, Supabase and the VM. Only the Vercel builder opens there.

## Known limits (be honest about these)
- Tested only in Chromium (phone sizes imitated). Not on real iOS, Firefox, or the phone keyboard.
- VM scripts (deploy, recover, certbot, nginx, systemd) tested only with stand-in commands.
- Rollback copies of deployed sites are not in `dini backup`.
- Changing list structure can misalign index-based translations. Right-to-left pages need a manual look.

## Open items
User to: update to latest and re-test the WhatsApp switch on phone; do a real test deploy to rison1 and test rollback; `dini reboot` at a quiet time.
Ideas not done: `dini top`, `dini bigfiles`, fail2ban auto-ban (parked), booking forms, blog, gallery zoom, Google Maps and hours.

## v1.10.0: AI chat
Site panel > "AI chat assistant" adds `<server>/widget.js` to published pages (not the editor preview). Page.chat = portfolio name, '' (all) or 'off'.
The widget is served by the dini-mcp server (repo diniyo-apps/dini-mcp) and sits above `.fabs` and the cookie notice. Test: `tests/aichat.cjs`.

## v1.10.1: AI chat icon look
Site panel > AI chat assistant now has Chat icon (8 ready-made ids, one emoji, or own picture), Chat colour, Greeting bubble (max 40). Code: `src/ui/ChatLook.tsx`, `chatAvatar/chatColor/chatGreeting` in `src/lib/render.ts`.
Written as `data-avatar`, `data-color`, `data-greeting` on the widget script tag, plus `data-pos` next to the old `data-side` (same value). Empty = attribute left out = widget default.
Widget limits (set in dini-mcp): avatar ids chat|headset|robot|smile|leaf|cup|compass|pin, one emoji (no keycaps), https URL max 2048 chars, data:image max 100,000 chars. The builder keeps own pictures under 40,000 chars (about 30 KB, usually about 10 KB) because the picture sits inline in every page's script tag.
Export keeps the widget tag's picture inline (exporter.ts skips it when moving pictures to /images/); the widget cannot use a file path.
Test: `tests/aichat-look.cjs`. The widget itself is private (dini-mcp repo), so `tests/fixtures/dini-widget.js` is an old copy: new widget display is checked by hand on a real page.
