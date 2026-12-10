import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'crypto';

import { PAUSE_EVERY, fromBase64, hmacSha256, pbkdf2Sha256, sha256, toBase64, utf8Decode, utf8Encode } from '../backup-crypto';

const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');
const bytes = (s: string) => new Uint8Array(Buffer.from(s, 'utf8'));

describe('S5: criptografía pura del respaldo', () => {
  it('SHA-256 coincide con el de Node en varios tamaños (incluye el borde de 55/56/64 bytes)', () => {
    for (const n of [0, 1, 55, 56, 63, 64, 65, 200]) {
      const data = new Uint8Array(randomBytes(n));
      expect(hex(sha256(data))).toBe(createHash('sha256').update(data).digest('hex'));
    }
  });
  it('HMAC-SHA256 coincide con Node, con clave corta y con clave de más de 64 bytes', () => {
    for (const k of [3, 64, 100]) {
      const key = new Uint8Array(randomBytes(k));
      const data = bytes('mensaje de prueba');
      expect(hex(hmacSha256(key, data))).toBe(createHmac('sha256', key).update(data).digest('hex'));
    }
  });
  it('PBKDF2 da los vectores conocidos (RFC 7914) y coincide con Node', async () => {
    expect(hex(await pbkdf2Sha256(bytes('password'), bytes('salt'), 1))).toBe('120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b');
    expect(hex(await pbkdf2Sha256(bytes('password'), bytes('salt'), 2))).toBe('ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43');
    expect(hex(await pbkdf2Sha256(bytes('password'), bytes('salt'), 4096))).toBe('c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a');
    const pw = bytes('contraseña-ñ-🔒');
    const salt = new Uint8Array(randomBytes(16));
    expect(hex(await pbkdf2Sha256(pw, salt, 3000))).toBe(pbkdf2Sync(pw, salt, 3000, 32, 'sha256').toString('hex'));
  });
  it('PBKDF2 hace pausas para no congelar la pantalla', async () => {
    const pause = jest.fn(() => Promise.resolve());
    await pbkdf2Sha256(bytes('a'), bytes('b'), PAUSE_EVERY * 2 + 1, pause);
    expect(pause).toHaveBeenCalledTimes(2);
  });
  it('UTF-8 de ida y vuelta, igual que Node (acentos, ñ, emoji)', () => {
    const text = 'Café ñandú € 💸 «Apretado» $1,234.50 ' + 'x'.repeat(5000);
    expect(Buffer.from(utf8Encode(text)).toString('utf8')).toBe(text);
    expect(utf8Decode(new Uint8Array(Buffer.from(text, 'utf8')))).toBe(text);
  });
  it('base64 de ida y vuelta, igual que Node, y rechaza texto inválido', () => {
    for (const n of [0, 1, 2, 3, 31]) {
      const data = new Uint8Array(randomBytes(n));
      const b64 = toBase64(data);
      expect(b64).toBe(Buffer.from(data).toString('base64'));
      expect(hex(fromBase64(b64) as Uint8Array)).toBe(hex(data));
    }
    expect(fromBase64('abc')).toBeNull();
    expect(fromBase64('ab$=')).toBeNull();
  });
});
