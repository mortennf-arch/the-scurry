// A short fingerprint of the whole world. Two machines that simulate alike get the same hash; the
// determinism check compares these across Chromium, Firefox and WebKit and against expected.json.
// Numbers are hashed through their exact text form, so the last bit of a double counts.

export function stateHash(state: unknown): string {
  const text = JSON.stringify(state, (_k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v));
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x5bd1e995);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}
