// @ts-check
// Portable SHA-256, including Node.js 20+ and modern WebViews. No Node-only imports.
const enc = new TextEncoder();
/** @param {unknown} obj @returns {obj is Record<string, unknown>} */
const plainObject = (obj) => obj !== null && typeof obj === 'object' && (Object.getPrototypeOf(obj) === Object.prototype || Object.getPrototypeOf(obj) === null);

/** Canonical UTF-16-key ordered JSON for safe integer domain values.
 * @param {unknown} value @returns {string} */
export function canonical(value) {
  /** @param {unknown} v @returns {string} */
  const walk = (v) => {
    if (v === null || typeof v === 'boolean' || typeof v === 'string') return JSON.stringify(v);
    if (typeof v === 'number') {
      if (!Number.isSafeInteger(v) || Object.is(v, -0)) throw new Error('UNSAFE_NUMBER');
      return JSON.stringify(v);
    }
    if (Array.isArray(v)) return '[' + v.map(walk).join(',') + ']';
    if (plainObject(v)) {
      return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + walk(v[k])).join(',') + '}';
    }
    throw new Error('UNSAFE_JSON_VALUE');
  };
  return walk(value);
}
/** JSON round-trip boundary; result remains dynamic until campaign schemas are typed.
 * @param {unknown} value @returns {any} */
export const clone = (value) => JSON.parse(JSON.stringify(value));
/** @param {unknown} text @returns {Promise<string>} */
export async function sha256(text) {
  if (!globalThis.crypto?.subtle) throw new Error('WEBCRYPTO_REQUIRED');
  const buf = await globalThis.crypto.subtle.digest('SHA-256', enc.encode(String(text)));
  return Array.from(new Uint8Array(buf), n => n.toString(16).padStart(2, '0')).join('');
}
/** @param {unknown} value */
export async function hashObject(value) { return sha256(canonical(value)); }
/** @param {unknown} value @param {number} [low] @param {number} [high] @returns {number} */
export function checked(value, low = 0, high = Number.MAX_SAFE_INTEGER) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < low || value > high) throw new Error('INVALID_INTEGER');
  return value;
}
/** @param {number} a @param {number} b */
export function safeAdd(a, b) { return checked(checked(a,Number.MIN_SAFE_INTEGER) + checked(b,Number.MIN_SAFE_INTEGER)); }
/** @param {unknown} id @returns {string} */
export function safeId(id) {
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error('INVALID_ID');
  return id;
}
