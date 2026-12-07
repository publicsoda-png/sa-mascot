# Værtskontrakt v1 — MASCOT ⇄ vært (frosset 07-12-2026)

Kilde til typerne: `src/host/contract.ts`. Ændringer kræver en linje i `BESLUTNINGER.md` og nyt versionsnummer.

## Leverance
`pnpm build` → `dist/lib/`: `sa-mascot.js` (ESM, ~48 KB gzip i alt), `react.js`, `assets/`, `embed.html`.

| Vært | Sådan |
|---|---|
| Next.js / React (web) | `import { Mascot } from 'sa-mascot/react'` — klientkomponent, indlæses uden SSR |
| Expo web | samme React-indpakning |
| Expo native | `react-native-webview` med `embed.html`; samme beskeder over `postMessage` (`window.ReactNativeWebView` understøttes) |
| Alt andet | `<script type="module" src=".../sa-mascot.js">` + `<sa-mascot>` |

## Element
`<sa-mascot mode="full|mini|peek" lang="en|da" sound="off|on" asset-base="…" skin="legacy|rig">`
- `full`: hele rummet. `mini`: lille kort (figur + humør + OPEN → `request-navigate {to:'account', ref:'mascot'}`), skrivebeskyttet. `peek`: kun figuren, ingen HUD, ingen lyd, skrivebeskyttet.
- Lyd er altid fra som standard når den er indlejret.

## Vært → MASCOT
`el.configure(cfg: Partial<HostConfig>)` og `el.host({type, payload})`. Over broen: `{v:1, ns:'sa-mascot', type, payload, id?}` med `type: 'configure'` eller en hændelsestype.

`HostConfig = { account:{id|null, ageConfirmed}, level:{index,name}, unlocks: Unlock[], storage?: StorageAdapter, brain:{endpoint|null}, features:{minigames, quest:'safe'|'off', death:'runaway'|'reset'}, entitlements?: {id,kind?,source?}[] }`

Hændelser: `account.changed`, `level.changed`, `unlocks.changed`, `order.paid {orderRef, lines:[{sku,category}]}`, `order.refunded`, `drop.upcoming {startsAt}`, `drop.opened`, `cart.changed {count}`, `app.visibility {visible}`. Ukendte typer ignoreres stille.

`Unlock = { id, kind:'sticker'|'backdrop'|'prop', source:'level'|'order'|'drop'|'gift' }`. Regler og id'er: `assets/unlocks.json` (pladsholdere).

## MASCOT → vært
CustomEvent på elementet og samme navn over broen:
`mascot:ready {version, contract}` · `mascot:state {stage, mood, needs[], bond}` (højst hvert 30. s) · `mascot:milestone {id}` · `mascot:request-navigate {to:'drops'|'product'|'account', ref?}` · `mascot:resize {height}` · `mascot:error {code}`.

## Krav (del af kontrakten)
1. En milestone er en bedrift uden værdi. Værten må ALDRIG give level, rabat, adgang eller varer for den.
2. Der findes ingen vej fra ✦ eller pleje til shoppen. Retningen er kun vært → MASCOT (køb/level låser kosmetik op).
3. Uden `account.id` kører MASCOT som gæst (lokal lagring). Ved login flettes gæsten ind én gang (nyeste vinder, stickers/unlocks lægges sammen).
4. MASCOT kalder aldrig værtens API, læser aldrig cookies/tokens og sender intet konto-id til hjernen.
5. `v` i alle beskeder.

## Udvidelser (additivt, v1-kompatibelt)
- `entitlements` i `configure`: rettigheder fra appens level/konto (fx rum i MASCOT-arkivet). Ukendte id'er ignoreres. Se `LEVEL-BELONNINGER-PLAN.md` og kontrakt 1.1 nedenfor, når L-faserne er bygget.

## Test
`pnpm e2e tests/contract` kører pakken mod elementet direkte og mod iframe-broen i `apps/host-demo`. SA-appens byggere kan pege `baseURL` på deres egen vært og køre samme filer.
