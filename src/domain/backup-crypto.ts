/**
 * S5: piezas puras para el respaldo con contraseña. El cifrado AES-GCM lo hace expo-crypto
 * (nativo); aquí solo vive lo que expo-crypto no trae: derivar la clave de la contraseña
 * (PBKDF2-HMAC-SHA256) y convertir texto ↔ bytes ↔ base64 sin depender de APIs del motor JS.
 */

const K = new Int32Array([
  0x428a2f98, 0x71374491, -0x4a3f0431, -0x164a245b, 0x3956c25b, 0x59f111f1, -0x6dc07d5c, -0x54e3a12b, -0x27f85568, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, -0x7f214e02,
  -0x6423f959, -0x3e640e8c, -0x1b64963f, -0x1041b87a, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, -0x67c1aeae, -0x57ce3993, -0x4ffcd838, -0x40a68039,
  -0x391ff40d, -0x2a586eb9, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, -0x7e3d36d2, -0x6d8dd37b, -0x5d40175f, -0x57e599b5,
  -0x3db47490, -0x3893ae5d, -0x2e6d17e7, -0x2966f9dc, -0xbf1ca7b, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, -0x7b3787ec, -0x7338fdf8, -0x6f410006, -0x5baf9315, -0x41065c09, -0x398e870e,
]);

const IV = new Int32Array([0x6a09e667, -0x4498517b, 0x3c6ef372, -0x5ab00ac6, 0x510e527f, -0x64fa9774, 0x1f83d9ab, 0x5be0cd19]);

const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

/** Una ronda de SHA-256: `w` trae las 16 palabras del bloque y se usa como espacio de trabajo (64). */
function compress(h: Int32Array, w: Int32Array, out: Int32Array): void {
  for (let i = 16; i < 64; i++) {
    const x = w[i - 15];
    const y = w[i - 2];
    const s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
    const s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
  }
  let [a, b, c, d, e, f, g, hh] = h;
  for (let i = 0; i < 64; i++) {
    const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
    const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    hh = g;
    g = f;
    f = e;
    e = (d + t1) | 0;
    d = c;
    c = b;
    b = a;
    a = (t1 + t2) | 0;
  }
  const v = [a, b, c, d, e, f, g, hh];
  for (let i = 0; i < 8; i++) out[i] = (h[i] + v[i]) | 0;
}

/** SHA-256 de `data`, continuando desde `state` cuando ya se procesaron `prefixLen` bytes (múltiplo de 64). */
function sha256From(state: Int32Array, prefixLen: number, data: Uint8Array): Int32Array {
  const total = prefixLen + data.length;
  const padded = new Uint8Array((((data.length + 8) >> 6) + 1) << 6);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(total / 0x20000000));
  view.setUint32(padded.length - 4, (total * 8) >>> 0);
  const h = Int32Array.from(state);
  const w = new Int32Array(64);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getInt32(off + i * 4);
    compress(h, w, h);
  }
  return h;
}

const wordsToBytes = (words: Int32Array): Uint8Array => {
  const out = new Uint8Array(words.length * 4);
  const view = new DataView(out.buffer);
  words.forEach((v, i) => view.setInt32(i * 4, v));
  return out;
};

export function sha256(data: Uint8Array): Uint8Array {
  return wordsToBytes(sha256From(IV, 0, data));
}

/** Estados de HMAC después de procesar la clave con ipad y opad. */
function hmacStates(key: Uint8Array): { inner: Int32Array; outer: Int32Array } {
  const k = new Uint8Array(64);
  k.set(key.length > 64 ? sha256(key) : key);
  const pad = (byte: number) => {
    const w = new Int32Array(64);
    const view = new DataView(k.map((x) => x ^ byte).buffer);
    for (let i = 0; i < 16; i++) w[i] = view.getInt32(i * 4);
    const out = new Int32Array(8);
    compress(IV, w, out);
    return out;
  };
  return { inner: pad(0x36), outer: pad(0x5c) };
}

export function hmacSha256(key: Uint8Array, data: Uint8Array): Uint8Array {
  const { inner, outer } = hmacStates(key);
  return wordsToBytes(sha256From(outer, 64, wordsToBytes(sha256From(inner, 64, data))));
}

/**
 * PBKDF2-HMAC-SHA256 con una clave de hasta 32 bytes (un solo bloque, lo que pide AES-256).
 * `pause` se llama cada `PAUSE_EVERY` vueltas para no congelar la pantalla mientras deriva.
 */
export const PAUSE_EVERY = 2000;
export async function pbkdf2Sha256(password: Uint8Array, salt: Uint8Array, iterations: number, pause?: () => Promise<void>): Promise<Uint8Array> {
  const { inner, outer } = hmacStates(password);
  const first = new Uint8Array(salt.length + 4);
  first.set(salt);
  first[salt.length + 3] = 1;
  // U1 = HMAC(P, salt || 1). Después, U_i = HMAC(P, U_{i-1}) con un solo bloque por paso.
  const u = sha256From(outer, 64, wordsToBytes(sha256From(inner, 64, first)));
  const acc = Int32Array.from(u);
  const w = new Int32Array(64);
  for (let i = 1; i < iterations; i++) {
    w.set(u);
    w[8] = 0x80000000;
    w.fill(0, 9, 15);
    w[15] = 768; // (64 + 32) bytes * 8
    compress(inner, w, u);
    w.set(u);
    w[8] = 0x80000000;
    w.fill(0, 9, 15);
    w[15] = 768;
    compress(outer, w, u);
    for (let j = 0; j < 8; j++) acc[j] ^= u[j];
    if (pause && i % PAUSE_EVERY === 0) await pause();
  }
  return wordsToBytes(acc);
}

/** Texto → bytes UTF-8. */
export function utf8Encode(text: string): Uint8Array {
  const out: number[] = [];
  for (const ch of text) {
    const c = ch.codePointAt(0) as number;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}

/** Bytes UTF-8 → texto (los bytes salen de nuestro propio cifrado, que ya valida su integridad). */
export function utf8Decode(bytes: Uint8Array): string {
  const parts: string[] = [];
  let chunk: number[] = [];
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i];
    const len = b < 0x80 ? 1 : b < 0xe0 ? 2 : b < 0xf0 ? 3 : 4;
    let c = len === 1 ? b : b & (0xff >> (len + 1));
    for (let j = 1; j < len; j++) c = (c << 6) | (bytes[i + j] & 63);
    chunk.push(c);
    i += len;
    if (chunk.length >= 4096) {
      parts.push(String.fromCodePoint(...chunk));
      chunk = [];
    }
  }
  parts.push(String.fromCodePoint(...chunk));
  return parts.join('');
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[n >> 18] + B64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? B64[n & 63] : '=';
  }
  return out;
}

/** base64 → bytes. Regresa `null` si el texto no es base64 válido. */
export function fromBase64(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(text) || text.length % 4 !== 0) return null;
  const clean = text.replace(/=+$/, '');
  const out = new Uint8Array((clean.length * 3) >> 2);
  let bits = 0;
  let value = 0;
  let k = 0;
  for (const ch of clean) {
    value = (value << 6) | B64.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[k++] = (value >> bits) & 0xff;
    }
  }
  return out;
}
