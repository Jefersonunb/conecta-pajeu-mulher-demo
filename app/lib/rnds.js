// Conector com a Rede Nacional de Dados em Saúde (RNDS).
// O que envia:
//   - RATI: Registro de Atendimento de Teleinterconsulta (teleinterconsulta concluída e assinada).
//   - RAC-TC: Registro de Atendimento Clínico de Teleconsulta (teleconsulta da agenda marcada como realizada).
// Como autentica (Guia de Integração da RNDS, DATASUS):
//   1) o certificado digital ICP-Brasil (e-CNPJ A1, arquivo .pfx) do estabelecimento ou da secretaria abre uma conexão
//      TLS mútua com o serviço de autenticação e recebe um token de acesso (válido por alguns minutos);
//   2) o documento FHIR (Bundle) vai para o serviço do estado, com o token no cabeçalho X-Authorization-Server
//      e o CNS do profissional responsável no cabeçalho Authorization.
// Endereços padrão (homologação e produção) podem ser trocados pelas variáveis RNDS_AUTH_URL e RNDS_EHR_URL.
// IMPORTANTE: os perfis (StructureDefinition) do RAC-TC e do RATI são publicados pelo DATASUS no Simplifier.
// Informe-os em RNDS_PERFIL_RAC_TC e RNDS_PERFIL_RATI e valide os documentos no ambiente de homologação antes
// de ligar a produção. Este módulo monta os documentos com os recursos e identificadores já usados pela RNDS
// (CNS, CPF, CNES, CBO, CID-10) e guarda cada envio numa fila com nova tentativa automática.
import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import tls from 'node:tls';
import crypto from 'node:crypto';

const PADRAO = {
  homologacao: { auth: 'https://ehr-auth-hmg.saude.gov.br/api/token', ehr: 'https://ehr-services.hmg.saude.gov.br/api' },
  producao: { auth: 'https://ehr-auth.saude.gov.br/api/token', ehr: 'https://pe-ehr-services.saude.gov.br/api' }
};
export const TIPOS_RNDS = { RATI: 'Registro de Atendimento de Teleinterconsulta', 'RAC-TC': 'Registro de Atendimento Clínico de Teleconsulta' };

export function criarRnds({ db, param, stParSet, DATA_DIR }) {
  db.exec(`CREATE TABLE IF NOT EXISTS rnds_envios (id TEXT PRIMARY KEY, tipo TEXT NOT NULL, ref TEXT NOT NULL, pac TEXT, status TEXT NOT NULL,
    tentativas INTEGER NOT NULL DEFAULT 0, ultima INTEGER, resposta TEXT, erro TEXT, criado INTEGER NOT NULL, enviado INTEGER, UNIQUE (tipo, ref))`);
  const st = {
    ins: db.prepare("INSERT OR IGNORE INTO rnds_envios (id, tipo, ref, pac, status, criado) VALUES (?, ?, ?, ?, 'pendente', ?)"),
    pend: db.prepare("SELECT * FROM rnds_envios WHERE status IN ('pendente', 'erro') AND tentativas < 10 ORDER BY criado LIMIT 20"),
    upd: db.prepare('UPDATE rnds_envios SET status = ?, tentativas = tentativas + 1, ultima = ?, resposta = ?, erro = ?, enviado = ? WHERE id = ?'),
    get: db.prepare('SELECT * FROM rnds_envios WHERE id = ?'),
    reabrir: db.prepare("UPDATE rnds_envios SET status = 'pendente', tentativas = 0, erro = NULL WHERE id = ?"),
    lista: db.prepare('SELECT * FROM rnds_envios ORDER BY criado DESC LIMIT 100'),
    porRef: db.prepare('SELECT * FROM rnds_envios WHERE ref = ?')
  };
  const ARQ_CERT = path.join(DATA_DIR, 'rnds', 'certificado.pfx');
  const cfg = () => {
    const ambiente = (process.env.RNDS_AMBIENTE || param('rnds_ambiente') || 'homologacao') === 'producao' ? 'producao' : 'homologacao';
    const certArq = process.env.RNDS_CERT_PFX || ARQ_CERT;
    const pfx = fs.existsSync(certArq) ? fs.readFileSync(certArq) : null;
    const solicitante = process.env.RNDS_SOLICITANTE || param('rnds_solicitante') || null; // identificador recebido no credenciamento
    const semCert = process.env.RNDS_TESTE_SEM_CERTIFICADO === '1'; // só para os testes automáticos (servidor falso em http)
    return { ambiente, pfx, senha: process.env.RNDS_CERT_SENHA || param('rnds_pfx_senha') || '', solicitante, semCert,
      authUrl: process.env.RNDS_AUTH_URL || PADRAO[ambiente].auth, ehrUrl: (process.env.RNDS_EHR_URL || PADRAO[ambiente].ehr).replace(/\/+$/, ''),
      perfis: { RATI: process.env.RNDS_PERFIL_RATI || param('rnds_perfil_rati') || null, 'RAC-TC': process.env.RNDS_PERFIL_RAC_TC || param('rnds_perfil_rac_tc') || null } };
  };
  const configurado = () => { const c = cfg(); return !!(c.solicitante && (c.pfx || c.semCert)); };

  // Requisição HTTPS com o certificado do cliente (TLS mútuo); em teste, http simples
  function requisicao(url, { metodo = 'GET', cabecalhos = {}, corpo } = {}) {
    const c = cfg(); const u = new URL(url);
    if (u.protocol === 'http:' && c.semCert) return fetch(url, { method: metodo, headers: cabecalhos, body: corpo, signal: AbortSignal.timeout(20000) }).then(async r => ({ status: r.status, cabecalhos: Object.fromEntries(r.headers), texto: await r.text() }));
    if (!c.pfx) return Promise.reject(new Error('Certificado digital não instalado.'));
    return new Promise((ok, falha) => {
      const req = https.request(u, { method: metodo, headers: cabecalhos, pfx: c.pfx, passphrase: c.senha, timeout: 20000 }, res => {
        const partes = []; res.on('data', d => partes.push(d)); res.on('end', () => ok({ status: res.statusCode, cabecalhos: res.headers, texto: Buffer.concat(partes).toString('utf8') }));
      });
      req.on('timeout', () => req.destroy(new Error('Tempo esgotado falando com a RNDS.'))); req.on('error', falha);
      if (corpo) req.write(corpo); req.end();
    });
  }
  let token = null, tokenAte = 0;
  async function obterToken() {
    if (token && Date.now() < tokenAte) return token;
    const r = await requisicao(cfg().authUrl);
    if (r.status !== 200) throw new Error('Autenticação na RNDS recusada (' + r.status + ').');
    const j = JSON.parse(r.texto); token = j.access_token; tokenAte = Date.now() + Math.max(60, (Number(j.expires_in) || 1800) - 120) * 1000;
    return token;
  }
  function certificadoOk() {
    const c = cfg(); if (!c.pfx) return { presente: false };
    try { tls.createSecureContext({ pfx: c.pfx, passphrase: c.senha }); return { presente: true, senhaOk: true }; }
    catch (e) { return { presente: true, senhaOk: false, erro: /mac verify|password|bad decrypt/i.test(e.message) ? 'Senha do certificado incorreta.' : e.message.slice(0, 120) }; }
  }

  /* Adapta o documento FHIR assinado no Conecta ao envio para a RNDS */
  function adaptar(tipo, fhir, solicitante) {
    const b = structuredClone(fhir);
    b.identifier = { system: 'http://www.saude.gov.br/fhir/r4/NamingSystem/BRRNDS-' + solicitante, value: String(b.id || crypto.randomUUID()) };
    const perfil = cfg().perfis[tipo]; if (perfil) b.meta = Object.assign({}, b.meta, { profile: [perfil] });
    const comp = (b.entry || []).find(e => e.resource && e.resource.resourceType === 'Composition');
    if (comp) comp.resource.type = { coding: [{ system: 'http://www.saude.gov.br/fhir/r4/CodeSystem/BRTipoDocumento', code: tipo, display: TIPOS_RNDS[tipo] }], text: TIPOS_RNDS[tipo] };
    return b;
  }
  /* RAC-TC a partir de uma teleconsulta realizada na agenda */
  function montarRacTc({ a, pac, prof, un, motivo }) {
    const uid = () => 'urn:uuid:' + crypto.randomUUID(); const ids = { pac: uid(), prof: uid(), org: uid(), enc: uid(), comp: uid() };
    const quando = new Date(a.inicio).toISOString(), fim = new Date(a.inicio + (a.duracao || 30) * 60e3).toISOString();
    const ident = [].concat(pac.cns ? [{ system: 'http://rnds.saude.gov.br/fhir/r4/NamingSystem/cns', value: pac.cns }] : []).concat(pac.cpf ? [{ system: 'http://rnds.saude.gov.br/fhir/r4/NamingSystem/cpf', value: pac.cpf }] : []);
    return { resourceType: 'Bundle', id: a.id, meta: { lastUpdated: new Date().toISOString() }, type: 'document', timestamp: fim, entry: [
      { fullUrl: ids.comp, resource: { resourceType: 'Composition', status: 'final', type: { text: TIPOS_RNDS['RAC-TC'] }, subject: { reference: ids.pac }, encounter: { reference: ids.enc }, date: fim, author: [{ reference: ids.prof }, { reference: ids.org }], title: 'Teleconsulta', extension: [{ url: 'http://www.saude.gov.br/fhir/r4/StructureDefinition/BRModalidadeTelessaude', valueCode: 'teleconsulta' }], section: [{ title: 'Motivo', text: { status: 'generated', div: '<div xmlns="http://www.w3.org/1999/xhtml">' + String(motivo || 'Teleconsulta').replace(/[<>&]/g, '') + '</div>' } }] } },
      { fullUrl: ids.pac, resource: { resourceType: 'Patient', identifier: ident, name: [{ text: pac.nome }], gender: 'female', birthDate: pac.nasc } },
      { fullUrl: ids.prof, resource: { resourceType: 'Practitioner', identifier: prof && prof.cns ? [{ system: 'http://rnds.saude.gov.br/fhir/r4/NamingSystem/cns', value: prof.cns }] : [], name: [{ text: prof ? prof.nome : 'Profissional' }], qualification: prof && prof.cbo ? [{ code: { coding: [{ system: 'http://www.saude.gov.br/fhir/r4/CodeSystem/BRCBO', code: prof.cbo }] } }] : [] } },
      { fullUrl: ids.org, resource: { resourceType: 'Organization', identifier: [{ system: 'http://rnds.saude.gov.br/fhir/r4/NamingSystem/cnes', value: un.cnes }], name: un.nome } },
      { fullUrl: ids.enc, resource: { resourceType: 'Encounter', status: 'finished', class: { system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode', code: 'VR', display: 'virtual' }, subject: { reference: ids.pac }, participant: [{ individual: { reference: ids.prof } }], period: { start: quando, end: fim }, serviceProvider: { reference: ids.org } } }
    ] };
  }

  async function enviar(tipo, bundle, cnsProfissional) {
    const c = cfg(); const tk = await obterToken();
    const corpo = JSON.stringify(adaptar(tipo, bundle, c.solicitante));
    const r = await requisicao(c.ehrUrl + '/fhir/r4/Bundle', { metodo: 'POST', corpo, cabecalhos: { 'Content-Type': 'application/json', 'X-Authorization-Server': 'Bearer ' + tk, Authorization: String(cnsProfissional || '') } });
    if (r.status === 201 || r.status === 200) return { ok: true, local: r.cabecalhos.location || r.cabecalhos['content-location'] || null };
    let detalhe = ''; try { const j = JSON.parse(r.texto); detalhe = (j.issue || []).map(i => i.diagnostics || (i.details && i.details.text) || i.code).filter(Boolean).join('; '); } catch {}
    return { ok: false, status: r.status, detalhe: (detalhe || r.texto || '').slice(0, 500) };
  }
  const enfileirar = (tipo, ref, pac) => st.ins.run('rn' + crypto.randomBytes(6).toString('hex'), tipo, ref, pac || null, Date.now());

  /* Processa a fila: monta o documento com os dados atuais (callback montar) e envia */
  async function processar(montar) {
    if (!configurado()) return { enviados: 0, motivo: 'não configurada' };
    let n = 0;
    for (const e of st.pend.all()) {
      try {
        const m = montar(e); if (!m) { st.upd.run('descartado', Date.now(), null, 'Registro de origem não encontrado.', null, e.id); continue; }
        const r = await enviar(e.tipo, m.bundle, m.cnsProfissional);
        if (r.ok) { st.upd.run('enviado', Date.now(), r.local, null, Date.now(), e.id); n++; }
        else st.upd.run(r.status >= 500 ? 'erro' : 'recusado', Date.now(), null, ('HTTP ' + r.status + ': ' + r.detalhe).slice(0, 500), null, e.id);
      } catch (err) { st.upd.run('erro', Date.now(), null, err.message.slice(0, 300), null, e.id); }
    }
    return { enviados: n };
  }
  async function testar() { token = null; tokenAte = 0; await obterToken(); return { ok: true, ambiente: cfg().ambiente }; }
  function salvarCertificado(buf) {
    if (!buf || buf.length < 100 || buf.length > 64 * 1024) throw Object.assign(new Error('Arquivo de certificado inválido (.pfx de até 64 KB).'), { status: 400 });
    fs.mkdirSync(path.dirname(ARQ_CERT), { recursive: true }); fs.writeFileSync(ARQ_CERT, buf, { mode: 0o600 }); token = null;
  }
  function status() {
    const c = cfg();
    return { configurado: configurado(), ambiente: c.ambiente, solicitante: c.solicitante, certificado: certificadoOk(), perfis: c.perfis, authUrl: c.authUrl, ehrUrl: c.ehrUrl,
      fila: st.lista.all().map(e => ({ id: e.id, tipo: e.tipo, ref: e.ref, status: e.status, tentativas: e.tentativas, ultima: e.ultima, erro: e.erro, resposta: e.resposta, criado: e.criado, enviado: e.enviado })) };
  }
  return { configurado, enfileirar, processar, testar, status, salvarCertificado, montarRacTc, adaptar, reabrir: id => st.reabrir.run(id), get: id => st.get.get(id), porRef: ref => st.porRef.all(ref) };
}
