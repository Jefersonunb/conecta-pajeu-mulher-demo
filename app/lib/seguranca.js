// Segurança do servidor: IP real atrás de proxy, limites de tentativa, cifra de segredos,
// segundo fator (TOTP, RFC 6238) e cabeçalhos HTTP de proteção.
import crypto from 'node:crypto';

/* ---------- IP real do visitante ----------
 * Só confiamos nos cabeçalhos de proxy (CF-Connecting-IP, X-Forwarded-For) quando a conexão
 * vem de um proxy conhecido. Por padrão: a própria máquina e a rede interna do Docker (172.16/12),
 * onde roda o túnel. Outros proxies: variável PROXIES_CONFIAVEIS (lista de IPs ou faixas CIDR IPv4). */
const PADRAO_PROXIES = '127.0.0.1,::1,172.16.0.0/12';
const normIp = ip => String(ip || '').trim().replace(/^::ffff:/, '');
function ipv4Num(ip) { const p = ip.split('.'); if (p.length !== 4 || p.some(x => !/^\d{1,3}$/.test(x) || +x > 255)) return null; return ((+p[0] << 24) >>> 0) + (+p[1] << 16) + (+p[2] << 8) + +p[3]; }
export function criarConfiancaProxy(lista = process.env.PROXIES_CONFIAVEIS || PADRAO_PROXIES) {
  const regras = String(lista).split(',').map(s => s.trim()).filter(Boolean).map(r => {
    const [base, bits] = r.split('/'); const n = ipv4Num(base);
    if (n === null) return ip => ip === normIp(base);
    const b = bits === undefined ? 32 : Math.max(0, Math.min(32, +bits)); const mask = b === 0 ? 0 : (~0 << (32 - b)) >>> 0;
    return ip => { const x = ipv4Num(ip); return x !== null && ((x & mask) >>> 0) === ((n & mask) >>> 0); };
  });
  const confiavel = ip => regras.some(f => f(normIp(ip)));
  const ipDe = req => {
    const direto = normIp(req.socket && req.socket.remoteAddress);
    if (!confiavel(direto)) return direto;
    const cf = normIp(req.headers['cf-connecting-ip']);
    if (cf) return cf;
    const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(normIp).filter(Boolean);
    for (let i = xff.length - 1; i >= 0; i--) if (!confiavel(xff.at(i))) return xff.at(i);
    return xff[0] || direto;
  };
  return { confiavel, ipDe };
}

/* ---------- Limite de tentativas (por IP e por conta) ---------- */
export function criarLimite({ max, janelaMs }) {
  const m = new Map();
  const limpar = () => { const agora = Date.now(); for (const [k, t] of m) if (agora - t.ini > janelaMs) m.delete(k); };
  setInterval(limpar, Math.min(janelaMs, 10 * 60e3)).unref?.();
  return {
    bloqueado: k => { const t = m.get(k); return !!t && t.n >= max && Date.now() - t.ini < janelaMs; },
    falhou: k => { const t = m.get(k); if (!t || Date.now() - t.ini > janelaMs) m.set(k, { n: 1, ini: Date.now() }); else t.n++; },
    limpar: k => m.delete(k),
    tamanho: () => m.size,
    limparVencidos: limpar
  };
}

/* ---------- Cifra de segredos guardados no banco ----------
 * Chave em CHAVE_SEGREDOS (texto qualquer, mínimo 16 caracteres; derivada com scrypt).
 * Sem a chave, os segredos ficam como estão e o painel de integrações mostra o aviso. */
const PREFIXO = 'cifra:v1:';
// contexto: 'segredos' (senhas e tokens de integração, CHAVE_SEGREDOS) ou 'dados-sensiveis' (v1.18: registros de
// violência e saúde mental, CHAVE_DADOS). Cada contexto deriva uma chave diferente.
export function criarCofre(chaveTexto = process.env.CHAVE_SEGREDOS, contexto = 'segredos') {
  const ativo = !!(chaveTexto && String(chaveTexto).length >= 16);
  const chave = ativo ? crypto.scryptSync(String(chaveTexto), 'conecta-pajeu:' + contexto, 32) : null;
  const cifrado = v => typeof v === 'string' && v.startsWith(PREFIXO);
  return {
    ativo,
    cifrado,
    cifrar(v) {
      if (!ativo || v === null || v === undefined || v === '' || cifrado(v)) return v;
      const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', chave, iv);
      const dados = Buffer.concat([c.update(String(v), 'utf8'), c.final()]);
      return PREFIXO + Buffer.concat([iv, c.getAuthTag(), dados]).toString('base64');
    },
    decifrar(v) {
      if (!cifrado(v)) return v;
      if (!ativo) throw new Error('Segredo cifrado no banco, mas CHAVE_SEGREDOS não foi informada.');
      const b = Buffer.from(v.slice(PREFIXO.length), 'base64');
      const d = crypto.createDecipheriv('aes-256-gcm', chave, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28));
      return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
    }
  };
}

/* ---------- Cifra de arquivos (cópias de segurança) ----------
 * Formato: "CPMBK1" + iv(12) + tag(16) + dados. Chave em CHAVE_BACKUP (mínimo 16 caracteres). */
export function cifrarArquivo(buf, chaveTexto) {
  const chave = crypto.scryptSync(String(chaveTexto), 'conecta-pajeu:backup', 32); const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', chave, iv); const d = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([Buffer.from('CPMBK1'), iv, c.getAuthTag(), d]);
}
export function decifrarArquivo(buf, chaveTexto) {
  if (buf.subarray(0, 6).toString() !== 'CPMBK1') throw new Error('Arquivo não é uma cópia cifrada do Conecta.');
  const chave = crypto.scryptSync(String(chaveTexto), 'conecta-pajeu:backup', 32);
  const d = crypto.createDecipheriv('aes-256-gcm', chave, buf.subarray(6, 18)); d.setAuthTag(buf.subarray(18, 34));
  return Buffer.concat([d.update(buf.subarray(34)), d.final()]);
}

/* ---------- Segundo fator: TOTP (RFC 6238, 6 dígitos, 30 s, SHA-1) ----------
 * Compatível com Google Authenticator, Microsoft Authenticator, FreeOTP e similares. */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(buf) {
  let bits = 0, val = 0, out = '';
  for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
export function deBase32(s) {
  const limpo = String(s || '').toUpperCase().replace(/[^A-Z2-7]/g, ''); let bits = 0, val = 0; const out = [];
  for (const ch of limpo) { val = (val << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
export const novoSegredoTotp = () => base32(crypto.randomBytes(20));
export function codigoTotp(segredo, instante = Date.now(), passo = 30) {
  const ctr = Math.floor(instante / 1000 / passo); const msg = Buffer.alloc(8);
  msg.writeUInt32BE(Math.floor(ctr / 2 ** 32), 0); msg.writeUInt32BE(ctr % 2 ** 32, 4);
  const h = crypto.createHmac('sha1', deBase32(segredo)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1e6).padStart(6, '0');
}
/** Confere o código aceitando 1 passo de diferença no relógio. Devolve o contador usado (para impedir reuso). */
export function conferirTotp(segredo, codigo, ultimoUsado = -1, instante = Date.now()) {
  const c = String(codigo || '').replace(/\D/g, ''); if (c.length !== 6 || !segredo) return null;
  const base = Math.floor(instante / 30000);
  for (const d of [0, -1, 1]) {
    const ctr = base + d;
    if (ctr <= ultimoUsado) continue;
    const esperado = codigoTotp(segredo, ctr * 30000);
    if (crypto.timingSafeEqual(Buffer.from(esperado), Buffer.from(c))) return ctr;
  }
  return null;
}
export const uriTotp = (segredo, conta, emissor = 'Conecta Pajeú Mulher') =>
  `otpauth://totp/${encodeURIComponent(emissor)}:${encodeURIComponent(conta)}?secret=${segredo}&issuer=${encodeURIComponent(emissor)}&algorithm=SHA1&digits=6&period=30`;

/* ---------- Cabeçalhos de proteção ----------
 * O app não usa scripts externos nem scripts embutidos no HTML; estilos embutidos são usados nos templates.
 * Imagens externas: só os ladrilhos dos mapas de fundo abertos da Sala de Cooperação Social (OpenStreetMap e OpenTopoMap). */
export const TILES = ['https://tile.openstreetmap.org', 'https://a.tile.opentopomap.org', 'https://b.tile.opentopomap.org', 'https://c.tile.opentopomap.org'];
export const CSP = ["default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: " + TILES.join(' '),
  "media-src 'self' blob:", "font-src 'self'", "connect-src 'self'", "worker-src 'self'", "manifest-src 'self'",
  "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"].join('; ');
// Sala de Cooperação Social: página só de exibição. Nenhum formulário pode ser enviado a partir dela.
export const CSP_SALA = CSP.replace("form-action 'self'", "form-action 'none'");
export const HSTS = 'max-age=31536000; includeSubDomains';
