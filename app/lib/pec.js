// Cliente da API de recebimento de fichas do e-SUS APS PEC (mesmo fluxo do exemplo oficial
// laboratoriobridge/esusaps-integracao, thrift-exemplo/java/.../api/ExemploEnvioApi.java):
//   1) POST {url}/api/recebimento/login  (multipart: usuario, senha) -> cookie JSESSIONID
//   2) POST {url}/api/v1/recebimento/ficha (multipart: ficha = <uuid>.esus) -> 201 Created
// A configuração é por município (código IBGE): cadastrada em Gestão > Integrações ou,
// como alternativa, nas variáveis de ambiente PEC_<IBGE>_URL, PEC_<IBGE>_USUARIO, PEC_<IBGE>_SENHA.

export function configPecAmbiente(ibge) {
  const url = (process.env[`PEC_${ibge}_URL`] || '').replace(/\/+$/, '');
  return url ? { url, usuario: process.env[`PEC_${ibge}_USUARIO`] || '', senha: process.env[`PEC_${ibge}_SENHA`] || '' } : null;
}

async function comPrazo(promessa, ms, ctrl) { const t = setTimeout(() => ctrl.abort(), ms); try { return await promessa; } finally { clearTimeout(t); } }

export async function enviarFicha(cfg, bytes, nomeArquivo, { prazoMs = 20000 } = {}) {
  const ctrl = new AbortController();
  let r;
  try {
    const login = new FormData(); login.append('usuario', cfg.usuario); login.append('senha', cfg.senha);
    r = await comPrazo(fetch(cfg.url + '/api/recebimento/login', { method: 'POST', body: login, signal: ctrl.signal, redirect: 'manual' }), prazoMs, ctrl);
  } catch (e) { return { ok: false, etapa: 'login', erro: 'PEC inacessível em ' + cfg.url + ' (' + (e.name === 'AbortError' ? 'tempo esgotado' : e.message) + ')' }; }
  const corpoLogin = await r.text();
  if (r.status !== 200) return { ok: false, etapa: 'login', http: r.status, erro: corpoLogin.slice(0, 500) || 'Login recusado' };
  const cookies = (r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get('set-cookie') || '']).map(c => c.split(';')[0]).filter(Boolean);
  if (!cookies.some(c => c.startsWith('JSESSIONID='))) return { ok: false, etapa: 'login', http: r.status, erro: 'O PEC não devolveu o cookie de sessão (JSESSIONID).' };
  const form = new FormData();
  form.append('ficha', new Blob([bytes], { type: 'application/octet-stream' }), nomeArquivo);
  const ctrl2 = new AbortController();
  try {
    r = await comPrazo(fetch(cfg.url + '/api/v1/recebimento/ficha', { method: 'POST', body: form, headers: { Cookie: cookies.join('; ') }, signal: ctrl2.signal }), prazoMs, ctrl2);
  } catch (e) { return { ok: false, etapa: 'envio', erro: 'Falha ao enviar a ficha (' + (e.name === 'AbortError' ? 'tempo esgotado' : e.message) + ')' }; }
  const corpo = await r.text();
  if (r.status === 201 || r.status === 200) return { ok: true, http: r.status, resposta: corpo.slice(0, 500) };
  return { ok: false, etapa: 'envio', http: r.status, erro: corpo.slice(0, 800) };
}

/** Só faz o login, para conferir URL e credencial. */
export async function testarLogin(cfg, { prazoMs = 15000 } = {}) {
  const ctrl = new AbortController();
  try {
    const login = new FormData(); login.append('usuario', cfg.usuario); login.append('senha', cfg.senha);
    const r = await comPrazo(fetch(cfg.url + '/api/recebimento/login', { method: 'POST', body: login, signal: ctrl.signal, redirect: 'manual' }), prazoMs, ctrl);
    const corpo = await r.text();
    const cookies = (r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get('set-cookie') || '']).join(';');
    if (r.status === 200 && /JSESSIONID=/.test(cookies)) return { ok: true, http: r.status };
    return { ok: false, http: r.status, erro: r.status === 200 ? 'O PEC respondeu, mas não devolveu o cookie de sessão.' : (corpo.slice(0, 300) || 'Login recusado') };
  } catch (e) { return { ok: false, erro: 'PEC inacessível em ' + cfg.url + ' (' + (e.name === 'AbortError' ? 'tempo esgotado' : e.message) + ')' }; }
}
