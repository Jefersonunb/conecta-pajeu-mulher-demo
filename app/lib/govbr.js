// Login com gov.br (Identidade Digital do Governo Federal): OpenID Connect, fluxo "authorization code" com PKCE.
// Pré-requisitos (Ministério da Gestão e da Inovação): órgão público, sistema em domínio .gov.br, município aderido
// à Rede Nacional de Governo Digital e pedido de integração feito por gestor público com conta prata ou ouro.
// Depois da aprovação, o gov.br entrega o client_id e o segredo, que vão nas variáveis abaixo.
//   GOVBR_CLIENT_ID, GOVBR_CLIENT_SECRET, GOVBR_AMBIENTE=homologacao|producao (padrão: homologacao)
//   GOVBR_BASE (opcional, para testes): endereço do provedor no lugar do oficial.
// O "sub" do id_token é o CPF da pessoa. Equipe: entra quem tem o CPF no perfil. Cidadã: entra quem tem o CPF
// no cadastro da unidade; a conta do Portal é criada na hora, pois o gov.br já conferiu a identidade.
import crypto from 'node:crypto';

const BASES = { producao: 'https://sso.acesso.gov.br', homologacao: 'https://sso.staging.acesso.gov.br' };
const b64url = b => Buffer.from(b).toString('base64url');

export function criarGovbr({ param } = {}) {
  const cfg = () => {
    const id = process.env.GOVBR_CLIENT_ID || (param && param('govbr_client_id'));
    const segredo = process.env.GOVBR_CLIENT_SECRET || (param && param('govbr_segredo'));
    const amb = process.env.GOVBR_AMBIENTE || (param && param('govbr_ambiente')) || 'homologacao';
    return id && segredo ? { id, segredo, ambiente: amb, base: (process.env.GOVBR_BASE || BASES[amb] || BASES.homologacao).replace(/\/+$/, '') } : null;
  };
  const pendentes = new Map(); // state → { verificador, nonce, lado, at }
  setInterval(() => { for (const [k, v] of pendentes) if (Date.now() - v.at > 10 * 60e3) pendentes.delete(k); }, 60e3).unref?.();
  let jwks = null, jwksEm = 0;

  function urlEntrar(lado, redirect) {
    const c = cfg(); if (!c) throw Object.assign(new Error('Login gov.br não configurado.'), { status: 404 });
    const state = b64url(crypto.randomBytes(24)), nonce = b64url(crypto.randomBytes(24)), verificador = b64url(crypto.randomBytes(48));
    pendentes.set(state, { verificador, nonce, lado: lado === 'equipe' ? 'equipe' : 'portal', at: Date.now() });
    const desafio = b64url(crypto.createHash('sha256').update(verificador).digest());
    const q = new URLSearchParams({ response_type: 'code', client_id: c.id, scope: 'openid email profile govbr_confiabilidades', redirect_uri: redirect, nonce, state, code_challenge: desafio, code_challenge_method: 'S256' });
    return c.base + '/authorize?' + q.toString();
  }
  async function chavePublica(kid, c) {
    if (!jwks || Date.now() - jwksEm > 3600e3 || !jwks.keys.some(k => k.kid === kid)) {
      const r = await fetch(c.base + '/jwk', { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('Não foi possível obter as chaves do gov.br.');
      jwks = await r.json(); jwksEm = Date.now();
    }
    const jwk = jwks.keys.find(k => k.kid === kid) || (jwks.keys.length === 1 ? jwks.keys[0] : null);
    if (!jwk) throw new Error('Chave do gov.br não encontrada.');
    return crypto.createPublicKey({ key: jwk, format: 'jwk' });
  }
  async function validarIdToken(token, c, nonce) {
    const [h64, p64, s64] = String(token).split('.'); if (!s64) throw new Error('id_token inválido.');
    const cab = JSON.parse(Buffer.from(h64, 'base64url')); const corpo = JSON.parse(Buffer.from(p64, 'base64url'));
    if (cab.alg !== 'RS256') throw new Error('Algoritmo de assinatura não aceito.');
    const ok = crypto.verify('RSA-SHA256', Buffer.from(h64 + '.' + p64), await chavePublica(cab.kid, c), Buffer.from(s64, 'base64url'));
    if (!ok) throw new Error('Assinatura do gov.br inválida.');
    const agora = Math.floor(Date.now() / 1000);
    if (corpo.iss && corpo.iss.replace(/\/+$/, '') !== c.base) throw new Error('Emissor inesperado.');
    if ((Array.isArray(corpo.aud) ? !corpo.aud.includes(c.id) : corpo.aud !== c.id)) throw new Error('Token emitido para outro sistema.');
    if (!(corpo.exp > agora - 60)) throw new Error('Token vencido.');
    if (corpo.nonce !== nonce) throw new Error('Nonce não confere.');
    const cpf = String(corpo.sub || '').replace(/\D/g, '');
    if (cpf.length !== 11) throw new Error('CPF ausente no gov.br.');
    return { cpf, nome: corpo.name || null, email: corpo.email || null };
  }
  async function retorno(state, code, redirect) {
    const c = cfg(); if (!c) throw new Error('Login gov.br não configurado.');
    const p = pendentes.get(String(state || '')); pendentes.delete(String(state || ''));
    if (!p) throw new Error('Pedido de login expirou. Tente de novo.');
    const r = await fetch(c.base + '/token', {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + Buffer.from(c.id + ':' + c.segredo).toString('base64') },
      body: new URLSearchParams({ grant_type: 'authorization_code', code: String(code || ''), redirect_uri: redirect, code_verifier: p.verificador }).toString()
    });
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.id_token) throw new Error('O gov.br recusou o login (' + r.status + ').');
    return { lado: p.lado, ...(await validarIdToken(j.id_token, c, p.nonce)) };
  }
  return { ativo: () => !!cfg(), ambiente: () => (cfg() || {}).ambiente || null, urlEntrar, retorno };
}
