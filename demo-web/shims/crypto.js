// node:crypto mínimo para o servidor no navegador (hashes, HMAC, scrypt, HKDF e aleatórios)
import { Buffer } from 'buffer';
import { sha256 } from '@noble/hashes/sha256';
import { sha1 } from '@noble/hashes/sha1';
import { hmac } from '@noble/hashes/hmac';
import { scrypt } from '@noble/hashes/scrypt';
import { hkdf } from '@noble/hashes/hkdf';
const ALG = { sha256, sha1 };
const bytes = (d, enc) => typeof d === 'string' ? Buffer.from(d, enc || 'utf8') : Buffer.from(d);
const saida = (b, enc) => { const x = Buffer.from(b); return enc ? x.toString(enc) : x; };
export function randomBytes(n) { const b = Buffer.alloc(n); crypto.getRandomValues(b); return b; }
export function randomUUID() { return globalThis.crypto.randomUUID(); }
function hashObj(fn) { const partes = []; const o = { update(d, enc) { partes.push(bytes(d, enc)); return o; }, digest(enc) { return saida(fn(Buffer.concat(partes)), enc); } }; return o; }
export function createHash(alg) { const h = ALG[String(alg).toLowerCase()]; if (!h) throw new Error('hash não suportado: ' + alg); return hashObj(m => h(m)); }
export function createHmac(alg, chave) { const h = ALG[String(alg).toLowerCase()]; return hashObj(m => hmac(h, bytes(chave), m)); }
// Mesmos parâmetros padrão do Node (N=16384, r=8, p=1): hashes de senha compatíveis
export function scryptSync(senha, sal, tam, op = {}) { return Buffer.from(scrypt(bytes(senha), bytes(sal), { N: op.N || op.cost || 16384, r: op.r || op.blockSize || 8, p: op.p || op.parallelization || 1, dkLen: tam })); }
export function hkdfSync(alg, ikm, sal, info, tam) { return hkdf(ALG[alg], bytes(ikm), bytes(sal), bytes(info), tam).buffer; }
export function timingSafeEqual(a, b) { if (a.length !== b.length) throw new RangeError('tamanhos diferentes'); let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; }
const indisponivel = n => () => { throw new Error(n + ' não está disponível na versão de demonstração.'); };
export const createECDH = indisponivel('createECDH'), createCipheriv = indisponivel('createCipheriv'), createPrivateKey = indisponivel('createPrivateKey'), sign = indisponivel('sign');
const webcrypto = globalThis.crypto;
export { webcrypto };
export default { randomBytes, randomUUID, createHash, createHmac, scryptSync, hkdfSync, timingSafeEqual, createECDH, createCipheriv, createPrivateKey, sign, webcrypto };
