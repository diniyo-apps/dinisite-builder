# Tests

Everything that was tested before each release lives here. Read `../HANDOVER.md` first.

Set up once:
1. Repo root: `npm i && npm run build`
2. Here: `npm i && npx playwright install chromium`

Run all: `bash run-all.sh` (takes a long time, run it in the background).
Run some: `bash run-all.sh swhalf rec dep-ui`

Reading results: every line should end with no `FAIL`. Shell tests print `ok`/`PASS` lines.

Rules: tests never delete outside a fresh temp folder. Do not rebuild `dist` while tests run.
Only Chromium is tested (phone sizes are imitated). VM scripts are tested with stand-in commands, never on a real VM.
`fixtures/rison.dinisite.json` has a fake email because the repo is public.
