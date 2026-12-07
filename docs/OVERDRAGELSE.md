# Overdragelse — sådan får en ny agent det hele op

```sh
cd ~/Documents/sa-mascot
pnpm install
pnpm dev          # http://localhost:5180  (standalone, host-demo, gate-a; LAN: http://<mac-ip>:5180)
pnpm mock         # mock-hjerne på http://localhost:4020
pnpm typecheck && pnpm test && pnpm e2e    # unit+brand (vitest) og e2e+kontrakt (Playwright, system-Chrome, lyd fra)
pnpm build        # dist/lib (pakke til appen) + dist/site
node tools/review-shots.mjs all            # review-skærmbilleder → review/out/
```

Kort: `src/core` (ren kerne) · `src/render` (sprite/rig) · `src/brain` (hjerne + banker) · `src/ui` (element, spil, quest, log, lyd) · `src/host` (kontrakt, bro, lagring) · `apps/*` (sider) · `proxy/` (mock) · `tools/` (atlas, rig, review) · `tests/`.

Råfiler til `tools/atlas.mjs` ligger i `assets-src/legacy` (gitignored) — kopieres fra `~/Documents/SENSE ARCHIVES/mummy-tamagotchi/`.

Push (KUN på Frederiks direkte ord):
```sh
gh repo create publicsoda-png/sa-mascot --public --source=. --push
pnpm build:pages   # og slå Pages til på dist/site via gh api
```
