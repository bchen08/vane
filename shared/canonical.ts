/**
 * canonicalJson — a stable JSON encoding used for hashing the event chain.
 * Recursively sorted object keys, no whitespace, `undefined` (and functions/symbols) dropped
 * from objects and written as null inside arrays (as JSON.stringify does).
 */
export function canonicalJson(v: unknown): string {
  const out = enc(v);
  return out === undefined ? 'null' : out;
}

function enc(v: unknown): string | undefined {
  if (v === null) return 'null';
  switch (typeof v) {
    case 'undefined':
    case 'function':
    case 'symbol':
      return undefined;
    case 'number':
      return Number.isFinite(v) ? JSON.stringify(v) : 'null';
    case 'bigint':
      return JSON.stringify(v.toString());
    case 'boolean':
    case 'string':
      return JSON.stringify(v);
  }
  if (Array.isArray(v)) {
    return '[' + v.map((x) => enc(x) ?? 'null').join(',') + ']';
  }
  const obj = v as Record<string, unknown> & { toJSON?: () => unknown };
  if (typeof obj.toJSON === 'function') return enc(obj.toJSON());
  const parts: string[] = [];
  for (const k of Object.keys(obj).sort()) {
    const val = enc(obj[k]);
    if (val !== undefined) parts.push(JSON.stringify(k) + ':' + val);
  }
  return '{' + parts.join(',') + '}';
}
