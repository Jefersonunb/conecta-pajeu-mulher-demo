'use strict';
/* Conecta Pajeú Mulher — criptografia das gravações (Web Crypto, no navegador).
   - Cofre: par de chaves RSA-OAEP 3072. A chave privada fica cifrada (AES-GCM) com uma frase
     que só a dona conhece (PBKDF2-SHA256, 600 mil iterações). O servidor guarda só o cofre cifrado.
   - Gravação: chave AES-GCM 256 nova a cada gravação, embrulhada para o cofre da profissional
     e para o cofre de custódia da coordenação. Cada parte (~5 s de vídeo) é cifrada com IV próprio
     e o número da parte como dado associado, o que impede reordenar ou trocar partes. */
const Cofre = (() => {
  const enc = new TextEncoder();
  const ITER = 600000;
  function b64(buf) {
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf); let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  const deb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  function juntar(...partes) { const t = partes.reduce((n, p) => n + p.byteLength, 0); const o = new Uint8Array(t); let k = 0; for (const p of partes) { o.set(new Uint8Array(p instanceof ArrayBuffer ? p : p.buffer.slice(p.byteOffset, p.byteOffset + p.byteLength)), k); k += p.byteLength; } return o; }
  async function derivar(frase, sal, iter) {
    const base = await crypto.subtle.importKey('raw', enc.encode(String(frase).normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sal, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function criarCofre(frase) {
    if (String(frase).length < 10) throw new Error('A frase precisa ter pelo menos 10 caracteres.');
    const par = await crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['wrapKey', 'unwrapKey']);
    const pub = await crypto.subtle.exportKey('jwk', par.publicKey);
    const pkcs8 = await crypto.subtle.exportKey('pkcs8', par.privateKey);
    const sal = crypto.getRandomValues(new Uint8Array(16));
    const k = await derivar(frase, sal, ITER);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, pkcs8);
    return { publica: JSON.stringify({ kty: pub.kty, n: pub.n, e: pub.e }), privada: b64(juntar(iv, ct)), sal: b64(sal), iter: ITER };
  }
  async function abrirCofre(cofre, frase) {
    const k = await derivar(frase, deb64(cofre.sal), cofre.iter);
    const d = deb64(cofre.privada);
    let pkcs8;
    try { pkcs8 = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, k, d.slice(12)); }
    catch (e) { throw new Error('A frase não confere.'); }
    return crypto.subtle.importKey('pkcs8', pkcs8, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['unwrapKey']);
  }
  async function importarPublica(jwkTexto) {
    const j = JSON.parse(jwkTexto);
    return crypto.subtle.importKey('jwk', { kty: 'RSA', n: j.n, e: j.e, alg: 'RSA-OAEP-256', ext: true }, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['wrapKey']);
  }
  // publicas: { 'u:ID': jwk, custodia: jwk }
  async function novaChaveGravacao(publicas) {
    const chave = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    const chaves = [];
    for (const [dono, pub] of Object.entries(publicas)) {
      const pk = await importarPublica(pub);
      chaves.push({ dono, chave: b64(await crypto.subtle.wrapKey('raw', chave, pk, { name: 'RSA-OAEP' })) });
    }
    return { chave, chaves };
  }
  async function cifrarParte(chave, dados, n) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode('cpm-parte-' + n) }, chave, dados);
    return juntar(iv, ct);
  }
  const abrirChaveGravacao = (privada, chaveB64) => crypto.subtle.unwrapKey('raw', deb64(chaveB64), privada, { name: 'RSA-OAEP' }, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  // Arquivo do servidor: [u32 tamanho][IV 12][cifra] repetido
  async function decifrar(chave, buffer, progresso) {
    const dv = new DataView(buffer); let off = 0, n = 0; const partes = [];
    while (off + 4 <= buffer.byteLength) {
      const len = dv.getUint32(off); off += 4;
      const q = new Uint8Array(buffer, off, len); off += len;
      try { partes.push(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: q.slice(0, 12), additionalData: enc.encode('cpm-parte-' + n) }, chave, q.slice(12))); }
      catch (e) { throw new Error('A parte ' + (n + 1) + ' da gravação não confere (arquivo alterado ou chave errada).'); }
      n++; if (progresso) progresso(off / buffer.byteLength);
    }
    return partes;
  }
  // Cópia cifrada para guardar fora do servidor (.cpmgrav): "CPMGRAV1" + u32 + cabeçalho JSON + quadros
  function empacotar(meta, buffer) {
    const cab = enc.encode(JSON.stringify(meta)); const t = new Uint8Array(4); new DataView(t.buffer).setUint32(0, cab.byteLength);
    return new Blob([enc.encode('CPMGRAV1'), t, cab, buffer], { type: 'application/octet-stream' });
  }
  function desempacotar(buffer) {
    const u = new Uint8Array(buffer);
    if (new TextDecoder().decode(u.slice(0, 8)) !== 'CPMGRAV1') throw new Error('Este arquivo não é uma gravação do Conecta (.cpmgrav).');
    const tam = new DataView(buffer).getUint32(8);
    const meta = JSON.parse(new TextDecoder().decode(u.slice(12, 12 + tam)));
    return { meta, quadros: buffer.slice(12 + tam) };
  }
  // Chaves abertas nesta aba (somem ao fechar)
  const abertas = {};
  return { criarCofre, abrirCofre, novaChaveGravacao, cifrarParte, abrirChaveGravacao, decifrar, empacotar, desempacotar, abertas, b64, deb64 };
})();
