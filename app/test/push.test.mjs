// Web Push: confere a criptografia com os valores do Apêndice A da RFC 8291 e o VAPID (ES256).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { cifrar, jwtVapid, gerarChavesVapid } from '../lib/push.js';

test('RFC 8291, Apêndice A: mesma chave, mesmo nonce, mesmo resultado', () => {
  const r = cifrar('When I grow up, I want to be a watermelon',
    'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg',
    { asPrivada: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', sal: 'DGv6ra1nlYgDCS1FRnbzlw' });
  assert.equal(r.cek.toString('base64url'), 'oIhVW04MRdy2XN9CiKLxTg');
  assert.equal(r.nonce.toString('base64url'), '4h_95klXJ5E_qnoN');
  assert.equal(r.corpo.subarray(0, 86).toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8');
  assert.equal(r.corpo.subarray(86).toString('base64url'), '8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ');
});

test('VAPID: JWT ES256 verificável com a chave pública', () => {
  const ch = gerarChavesVapid();
  const jwt = jwtVapid('https://fcm.googleapis.com', 'mailto:coordenacao@exemplo.org', ch);
  const [h, p, s] = jwt.split('.');
  const pub = Buffer.from(ch.publica, 'base64url');
  const chave = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') }, format: 'jwk' });
  assert.ok(crypto.verify('sha256', Buffer.from(h + '.' + p), { key: chave, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')));
  assert.equal(JSON.parse(Buffer.from(p, 'base64url')).aud, 'https://fcm.googleapis.com');
});
