/** newId — a short, url-safe random id: prefix + 10 base36 characters. Works in the browser and in Node. */
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
const LEN = 10;

export function newId(prefix = ''): string {
  const bytes = new Uint8Array(LEN);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c && typeof c.getRandomValues === 'function') {
    c.getRandomValues(bytes);
  } else {
    for (let i = 0; i < LEN; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = prefix;
  // 252 = 7 * 36: reject the top few values so every character is equally likely.
  for (let i = 0; i < LEN; i++) {
    let b = bytes[i];
    while (b >= 252) b = Math.floor(Math.random() * 256);
    out += ALPHABET[b % 36];
  }
  return out;
}
