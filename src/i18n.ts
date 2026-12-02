// All player-facing text goes through L('norsk', 'English'). The language comes from the address
// (#en or #no) or else from the browser. Code, comments and ARCHITECTURE.md stay in English.

export type Lang = 'no' | 'en';

function pick(): Lang {
  const h = typeof location !== 'undefined' ? location.hash : '';
  if (/\ben\b/.test(h)) return 'en';
  if (/\bno\b/.test(h)) return 'no';
  const nav = typeof navigator !== 'undefined' ? navigator.language : 'no';
  return /^(nb|nn|no)\b/i.test(nav) ? 'no' : 'en';
}

export const lang: Lang = pick();

export function L(no: string, en: string): string {
  return lang === 'no' ? no : en;
}
