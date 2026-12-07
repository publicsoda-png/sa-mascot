/**
 * Brugervendt tekst. Engelsk i versaler som standard, dansk som andet sprog.
 * Figuren hedder altid MASCOT. "SENSE ARCHIVES" altid i versaler.
 */
export const TEXT = {
  en: {
    product: 'MASCOT', sub: 'VIRTUAL PET · KING SIZE CARE', brand: 'SENSE ARCHIVES',
    bond: 'BOND', coins: '✦',
    stat: { hunger: 'FOOD', mood: 'MOOD', hygiene: 'CLEAN', energy: 'ENERGY', health: 'HEALTH' },
    act: { feed: 'FEED', play: 'PLAY', clean: 'CLEAN', lights: 'LIGHTS', meds: 'MEDS', run: 'RUN', archive: 'ARCHIVE', log: 'LOG' },
    foods: { cookie: ['COOKIE', '+30 FOOD'], ramen: ['RAMEN', '+45 FOOD −5 CLEAN'], snack: ['SNACKS', '+15 FOOD +15 MOOD'] },
    close: 'CLOSE', feedTitle: 'FEED', tapEgg: 'TAP THE WRAP…', sleeping: 'SHHH… SLEEPING',
    gone: 'MASCOT LEFT THE ARCHIVE', goneSub: 'IT GOT LONELY', comeBack: 'TAP FOR A NEW EGG',
    dead: 'GAME OVER', deadSub: 'YOUR MASCOT IS GONE', startOver: 'TAP TO START OVER',
    refused: {
      not_hungry: 'NOT HUNGRY', already_fresh: 'ALREADY FRESH', too_hungry_to_sleep: 'TOO HUNGRY TO SLEEP',
      too_dirty_to_sleep: 'TOO DIRTY TO SLEEP', too_upset_to_sleep: 'TOO UPSET TO SLEEP', sleeping: 'SHHH… SLEEPING',
      egg: 'TAP THE WRAP…', gone: '…', too_tired: 'TOO TIRED…', not_sick: 'NOT SICK', no_coins: 'NOT ENOUGH ✦',
      already_chill: 'ALREADY CHILL…', already_bought: 'GOT IT ALREADY', order: 'ARCHIVE FIRST',
    },
    sound: 'SOUND', on: 'ON', off: 'OFF', save: 'SAVE CODE', load: 'LOAD', copy: 'COPY', invalid: 'INVALID CODE',
    saveHelp: 'COPY THIS CODE TO MOVE YOUR MASCOT — OR PASTE A CODE AND PRESS LOAD',
    archiveTitle: 'ARCHIVE', locked: 'LOCKED', bondN: (n: number) => `BOND ${n}`, fromShop: 'FROM THE ARCHIVE',
    games: { says: 'MASCOT SAYS', saysSub: 'WATCH THE ORDER — REPEAT IT', jump: 'SCRAP JUMP', jumpSub: 'TAP TO JUMP OVER THE SCRAPS', tap: "TAP 'EM", tapSub: 'TAP MASCOTS ✦ AVOID SCRAPS', round: 'RND', exit: 'EXIT', score: 'SCORE' },
    run: {
      title: 'SUPPLY RUN', archive: 'SENSE ARCHIVES', archiveSub: 'STICKER PACK −5✦', kiosk: 'KIOSK', kioskSub: 'SNACKS −10✦', home: 'HOME',
      hint1: '1 · GRAB A STICKER PACK AT SENSE ARCHIVES', hint2: '2 · SNACKS AT THE KIOSK', hint3: 'GOT IT ALL — HEAD HOME', chilling: 'SETTLING IN…',
      noCoins: 'NOT ENOUGH ✦ — PLAY GAMES TO EARN', done: 'CHILL MODE · 4H · SNACK MODE ON',
    },
    log: { title: 'ARCHIVE LOG', save: 'SAVE IMAGE', share: 'SHARE', day: 'DAY' },
    reduced: 'CALM MODE',
    mini: { open: 'OPEN', mood: { great: 'DOING GREAT', ok: 'DOING OK', low: 'NEEDS YOU', critical: 'CRITICAL', asleep: 'ASLEEP', egg: 'WAITING TO HATCH', gone: 'AWAY' } },
    bondUp: (n: number) => `BOND ${n}!`, newSticker: 'NEW STICKER', hello: 'HELLO, FRIEND', welcome: 'WELCOME BACK',
    stickers: { cowboy: 'COWBOY', spray: 'SPRAY CAN', real: 'REAL RECOGNIZE REAL', flag: 'RACE FLAG', vitruv: 'VITRUVIUS', sa: 'SA MONOGRAM', '1312': '1312', king: 'KING SIZE' } as Record<string, string>,
  },
  da: {
    product: 'MASCOT', sub: 'VIRTUELT KÆLEDYR · KING SIZE CARE', brand: 'SENSE ARCHIVES',
    bond: 'BOND', coins: '✦',
    stat: { hunger: 'MAD', mood: 'HUMØR', hygiene: 'REN', energy: 'ENERGI', health: 'HELBRED' },
    act: { feed: 'MAD', play: 'LEG', clean: 'VASK', lights: 'LYS', meds: 'PLASTER', run: 'TUR', archive: 'ARKIV', log: 'LOG' },
    foods: { cookie: ['KIKS', '+30 MAD'], ramen: ['RAMEN', '+45 MAD −5 REN'], snack: ['SNACKS', '+15 MAD +15 HUMØR'] },
    close: 'LUK', feedTitle: 'MAD', tapEgg: 'TRYK PÅ ÆGGET…', sleeping: 'SHHH… SOVER',
    gone: 'MASCOT FORLOD ARKIVET', goneSub: 'DEN BLEV ENSOM', comeBack: 'TRYK FOR ET NYT ÆG',
    dead: 'GAME OVER', deadSub: 'DIN MASCOT ER VÆK', startOver: 'TRYK FOR AT STARTE FORFRA',
    refused: {
      not_hungry: 'IKKE SULTEN', already_fresh: 'ALLEREDE REN', too_hungry_to_sleep: 'FOR SULTEN TIL AT SOVE',
      too_dirty_to_sleep: 'FOR BESKIDT TIL AT SOVE', too_upset_to_sleep: 'FOR SUR TIL AT SOVE', sleeping: 'SHHH… SOVER',
      egg: 'TRYK PÅ ÆGGET…', gone: '…', too_tired: 'FOR TRÆT…', not_sick: 'IKKE SYG', no_coins: 'IKKE NOK ✦',
      already_chill: 'ALLEREDE CHILL…', already_bought: 'HAR DET ALLEREDE', order: 'ARKIVET FØRST',
    },
    sound: 'LYD', on: 'TIL', off: 'FRA', save: 'GEMME-KODE', load: 'HENT', copy: 'KOPIÉR', invalid: 'UGYLDIG KODE',
    saveHelp: 'KOPIÉR KODEN FOR AT FLYTTE DIN MASCOT — ELLER INDSÆT EN KODE OG TRYK HENT',
    archiveTitle: 'ARKIV', locked: 'LÅST', bondN: (n: number) => `BOND ${n}`, fromShop: 'FRA ARKIVET',
    games: { says: 'MASCOT SIGER', saysSub: 'SE RÆKKEFØLGEN — GENTAG DEN', jump: 'SCRAP-HOP', jumpSub: 'TRYK FOR AT HOPPE OVER', tap: 'TRYK DEM', tapSub: 'TRYK PÅ MASCOTS ✦ UNDGÅ SCRAPS', round: 'RUNDE', exit: 'UD', score: 'POINT' },
    run: {
      title: 'SUPPLY RUN', archive: 'SENSE ARCHIVES', archiveSub: 'STICKERPAKKE −5✦', kiosk: 'KIOSK', kioskSub: 'SNACKS −10✦', home: 'HJEM',
      hint1: '1 · HENT EN STICKERPAKKE I SENSE ARCHIVES', hint2: '2 · SNACKS I KIOSKEN', hint3: 'ALT ER HENTET — GÅ HJEM', chilling: 'FINDER RO…',
      noCoins: 'IKKE NOK ✦ — SPIL FOR AT TJENE', done: 'CHILL MODE · 4 T · SNACK MODE',
    },
    log: { title: 'ARCHIVE LOG', save: 'GEM BILLEDE', share: 'DEL', day: 'DAG' },
    reduced: 'ROLIG',
    mini: { open: 'ÅBN', mood: { great: 'HAR DET GODT', ok: 'HAR DET OK', low: 'MANGLER DIG', critical: 'KRITISK', asleep: 'SOVER', egg: 'VENTER PÅ AT KLÆKKE', gone: 'VÆK' } },
    bondUp: (n: number) => `BOND ${n}!`, newSticker: 'NY STICKER', hello: 'HEJ, VEN', welcome: 'VELKOMMEN TILBAGE',
    stickers: { cowboy: 'COWBOY', spray: 'SPRAYDÅSE', real: 'REAL RECOGNIZE REAL', flag: 'RACERFLAG', vitruv: 'VITRUVIUS', sa: 'SA-MONOGRAM', '1312': '1312', king: 'KING SIZE' } as Record<string, string>,
  },
};
export type Texts = typeof TEXT.en;
