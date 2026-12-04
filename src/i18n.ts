// All player-facing text goes through L('norsk', 'English'). The game runs in English (B-007);
// #no in the address switches to Norwegian. Code, comments and ARCHITECTURE.md stay in English.

export type Lang = 'no' | 'en';

function pick(): Lang {
  const h = typeof location !== 'undefined' ? location.hash : '';
  if (/\ben\b/.test(h)) return 'en';
  if (/\bno\b/.test(h)) return 'no';
  return 'en';
}

export const lang: Lang = pick();

export function L(no: string, en: string): string {
  return lang === 'no' ? no : en;
}
