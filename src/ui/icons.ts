import type { EmoteId, IconId } from '../brain/intent';
import { SPARK_SVG } from './styles';

/**
 * Ikoner. Fast regel (03-11): ikoner tegnes ikke som egne SVG'er — de genereres i Higgsfield NB Pro på Unlimited
 * og skæres til alfa-masker (kræver Frederiks ja, se TODO-FREDERIK). Indtil da: typografiske tegn (tekst-præsentation,
 * aldrig emoji) og små ord-chips. Firtakket sparkle er brandmotiv og laves i kode.
 * Når alfa-maskerne findes, lægges de i assets/icons/<id>.png og bruges automatisk via ICON_MASKS.
 */
const VS15 = '︎';
const GLYPH: Partial<Record<IconId, string>> = {
  heart: '♥' + VS15, star: '★' + VS15, moon: '☾' + VS15, sun: '☼' + VS15, cloud: '☁' + VS15, question: '?', exclaim: '!',
  clock: '◷' + VS15, coin: '✦', sleep: 'Z', meds: '+', dots: '…',
};
const WORD: Partial<Record<IconId, { en: string; da: string }>> = {
  food: { en: 'FOOD', da: 'MAD' }, clean: { en: 'CLEAN', da: 'REN' }, play: { en: 'PLAY', da: 'LEG' }, drop: { en: 'DROP', da: 'DROP' },
  box: { en: 'BOX', da: 'PAKKE' }, sticker: { en: 'STICKER', da: 'STICKER' }, archive: { en: 'ARCHIVE', da: 'ARKIV' }, home: { en: 'HOME', da: 'HJEM' },
};
/** Fyldes når de genererede alfa-masker er godkendt. */
export const ICON_MASKS: Partial<Record<IconId, string>> = {};

export function iconHTML(id: IconId, lang: 'en' | 'da', assetBase: string): string {
  if (ICON_MASKS[id]) return `<span class="ico" aria-hidden="true"><img src="${assetBase}${ICON_MASKS[id]}" alt="" width="16" height="16"></span>`;
  if (id === 'sparkle') return `<span class="ico" aria-hidden="true">${SPARK_SVG}</span>`;
  const g = GLYPH[id];
  if (g) return `<span class="ico" aria-hidden="true">${g}</span>`;
  const w = WORD[id];
  return `<span class="ico word" aria-hidden="true">${w ? w[lang] : id.toUpperCase()}</span>`;
}

export function iconLabel(id: IconId, lang: 'en' | 'da'): string {
  return WORD[id]?.[lang] || id;
}

const EMOTE: Record<EmoteId, string> = {
  question: '?', exclaim: '!', heart: '♥' + VS15, zzz: 'Z z', sparkle: '', cloud: '☁' + VS15, sweat: '!?', note: '♪' + VS15, clock: '◷' + VS15, dots: '…',
};
export function emoteHTML(id: EmoteId): string {
  return id === 'sparkle' ? SPARK_SVG : EMOTE[id] || '';
}

/** Scrap: tre buede streger (fra den gamle app, ikke et ikon men en rekvisit). */
export const SCRAP_SVG = `<svg viewBox="0 0 46 34" aria-hidden="true"><g fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"><path d="M4 26 Q10 14 22 18 T42 14"/><path d="M8 30 Q18 24 30 27 T44 22"/><path d="M14 10 q4 -6 9 -2"/></g></svg>`;
