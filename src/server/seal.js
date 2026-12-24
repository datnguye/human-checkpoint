const ALGORITHM = { name: 'HMAC', hash: 'SHA-256' };
const SIGNATURE = /^[0-9a-f]{64}$/;

const encode = (text) => new TextEncoder().encode(text);
const toHex = (buffer) => Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
const fromHex = (hex) => Uint8Array.from(hex.match(/../g), (pair) => Number.parseInt(pair, 16));

/** Sign small ASCII payloads so a browser can carry them without changing them. */
export function createSeal(secret) {
  if (typeof secret !== 'string' || secret.length < 32) throw new TypeError('secret needs at least 32 characters');
  const key = crypto.subtle.importKey('raw', encode(secret), ALGORITHM, false, ['sign', 'verify']);
  const sign = async (text) => crypto.subtle.sign('HMAC', await key, encode(text));
  const matches = async (signature, text) => crypto.subtle.verify('HMAC', await key, signature, encode(text));

  return {
    async seal(payload) {
      const body = btoa(JSON.stringify(payload));
      return `${body}.${toHex(await sign(body))}`;
    },
    async open(sealed) {
      if (typeof sealed !== 'string') return null;
      const [body, signature, ...rest] = sealed.split('.');
      if (rest.length || !SIGNATURE.test(signature)) return null;
      return (await matches(fromHex(signature), body)) ? JSON.parse(atob(body)) : null;
    },
    /** Compares signatures, so the time it takes tells nothing about the secret. */
    isSecret: async (candidate) => matches(await sign(candidate), secret),
  };
}
