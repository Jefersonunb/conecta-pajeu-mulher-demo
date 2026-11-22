// Notificações no celular (Web Push), sem dependências externas.
// Criptografia da mensagem: RFC 8291 (aes128gcm, RFC 8188). Identificação do servidor: VAPID (RFC 8292).
import crypto from 'node:crypto';

const b64u = b => Buffer.from(b).toString('base64url');
const de64 = s => Buffer.from(String(s), 'base64url');

export function gerarChavesVapid() {
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  return { publica: b64u(ecdh.getPublicKey()), privada: b64u(ecdh.getPrivateKey()) };
}

/** Cifra o conteúdo para a assinatura do navegador (RFC 8291). `teste` permite fixar chave e sal. */
export function cifrar(conteudo, uaPublica, authSecret, teste = {}) {
  const ecdh = crypto.createECDH('prime256v1');
  if (teste.asPrivada) ecdh.setPrivateKey(de64(teste.asPrivada)); else ecdh.generateKeys();
  const asPub = ecdh.getPublicKey();
  const ua = de64(uaPublica);
  if (ua.length !== 65 || ua[0] !== 4) throw new Error('Chave p256dh inválida.');
  const segredo = ecdh.computeSecret(ua);
  const infoChave = Buffer.concat([Buffer.from('WebPush: info\0'), ua, asPub]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', segredo, de64(authSecret), infoChave, 32));
  const sal = teste.sal ? de64(teste.sal) : crypto.randomBytes(16);
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, sal, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, sal, Buffer.from('Content-Encoding: nonce\0'), 12));
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const cifrado = Buffer.concat([c.update(Buffer.concat([Buffer.from(conteudo), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return { corpo: Buffer.concat([sal, rs, Buffer.from([asPub.length]), asPub, cifrado]), cek, nonce };
}

export function jwtVapid(audiencia, contato, chaves, validadeS = 12 * 3600) {
  const pub = de64(chaves.publica);
  const chave = crypto.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)), d: chaves.privada }, format: 'jwk' });
  const cab = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const dados = b64u(JSON.stringify({ aud: audiencia, exp: Math.floor(Date.now() / 1000) + validadeS, sub: contato }));
  const assinatura = crypto.sign('sha256', Buffer.from(cab + '.' + dados), { key: chave, dsaEncoding: 'ieee-p1363' });
  return cab + '.' + dados + '.' + b64u(assinatura);
}

/** Envia uma notificação. Devolve { ok, status, expirada } (expirada: a assinatura deve ser apagada). */
export async function enviarPush(assinatura, mensagem, chaves, contato, { urgencia = 'normal', ttl = 86400, prazoMs = 10000 } = {}) {
  const url = new URL(assinatura.endpoint);
  const { corpo } = cifrar(JSON.stringify(mensagem), assinatura.p256dh, assinatura.auth);
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), prazoMs);
  try {
    const r = await fetch(url, { method: 'POST', signal: ctrl.signal, body: corpo, headers: {
      TTL: String(ttl), Urgency: urgencia, 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
      Authorization: `vapid t=${jwtVapid(url.origin, contato, chaves)}, k=${chaves.publica}`
    } });
    await r.arrayBuffer().catch(() => {});
    return { ok: r.status >= 200 && r.status < 300, status: r.status, expirada: r.status === 404 || r.status === 410 };
  } catch (e) { return { ok: false, status: 0, erro: e.message }; }
  finally { clearTimeout(t); }
}
