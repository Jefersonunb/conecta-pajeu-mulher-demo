// Conecta Pajeú Mulher — servidor
// Node 22+, sem dependências externas (http, sqlite, crypto, fetch).

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { paraTransacao, resumoResposta } from './lib/fhir.js';
import { criarAuth, lerCookie, COOKIE, PERFIS_EQUIPE } from './lib/auth.js';
import { montarFAI, previa as previaLedi, versaoLedi, instalacao } from './lib/ledi.js';
import { configPecAmbiente, enviarFicha, testarLogin } from './lib/pec.js';
import { ESTABELECIMENTOS, MUNICIPIOS, TIPOS_ESTABELECIMENTO, ORDEM_TIPOS, FONTE_ESTABELECIMENTOS, estabelecimentoPorCnes } from './lib/estabelecimentos.js';
import { gerarChavesVapid, enviarPush } from './lib/push.js';
import { CONTEUDOS_PADRAO, TEMAS_CONTEUDO } from './lib/conteudos.js';
import { criarTelessaude } from './lib/telessaude.js';
import { criarAgenda } from './lib/agenda.js';
import { PERFIS_INFO, ESCRITA as ESCRITA_PERFIS, naUnidade, ehAdmin, veTudo, podeAgenda, ehClinico, escopo } from './lib/perfis.js';
import { cnsValido, cpfValido, cnpjValido, telefoneBR, LINHAS, classificarPA, SINTOMAS_PA, TIPOS_EXAME, situacaoCuidados, ASSUNTOS, SERVICOS_ACAO } from './lib/dominio.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VERSAO = '1.7.2';
// Versão de demonstração: faixa de aviso em todas as telas (MODO_DEMO=0 desliga)
const MODO_DEMO = process.env.MODO_DEMO !== '0';
const PORT = Number(process.env.PORT || 8080);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'dados');
const FHIR_URL = (process.env.FHIR_URL || '').replace(/\/+$/, '');
const FHIR_URL_PUBLICA = (process.env.FHIR_URL_PUBLICA || '').replace(/\/+$/, '');
const COOKIE_SEGURO = process.env.COOKIE_SEGURO === '1';
const PUBLIC_DIR = path.join(__dirname, 'public');
const ANEXOS_DIR = path.join(DATA_DIR, 'anexos');
const COLS = ['pacientes', 'pedidos', 'medidas', 'alertas', 'conversas', 'contatos', 'solicitacoes', 'exames', 'acoes'];
const ID_RE = /^[A-Za-z0-9_\-.:]{1,80}$/;
const MAX_BODY = 2 * 1024 * 1024, MAX_ANEXO = 10 * 1024 * 1024;
const TIPOS_ANEXO = /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/;
const TIPOS_AUDIO = /^audio\/(webm|ogg|mp4|mpeg|aac|x-m4a|m4a|wav|x-wav)$/, MAX_AUDIO = 4 * 1024 * 1024;
const AUDIO_CT_DIR = path.join(DATA_DIR, 'conteudos-audio');

fs.mkdirSync(ANEXOS_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, 'conecta.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS docs (col TEXT NOT NULL, id TEXT NOT NULL, body TEXT NOT NULL, atualizado INTEGER NOT NULL, PRIMARY KEY (col, id));
  CREATE TABLE IF NOT EXISTS auditoria (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, usuario TEXT, nome TEXT, perfil TEXT, acao TEXT NOT NULL, alvo TEXT, paciente TEXT, ip TEXT);
  CREATE TABLE IF NOT EXISTS unidades (id TEXT PRIMARY KEY, nome TEXT NOT NULL, municipio TEXT NOT NULL, ibge TEXT NOT NULL, cnes TEXT NOT NULL, ine TEXT, telefone TEXT, ativo INTEGER NOT NULL DEFAULT 1, criado INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS pec_municipios (ibge TEXT PRIMARY KEY, url TEXT NOT NULL, usuario TEXT NOT NULL, senha TEXT NOT NULL, atualizado INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS parametros (chave TEXT PRIMARY KEY, valor TEXT);
  CREATE TABLE IF NOT EXISTS convites (hash TEXT PRIMARY KEY, paciente TEXT NOT NULL, expira INTEGER NOT NULL, usado INTEGER, criado INTEGER NOT NULL, por TEXT);
  CREATE TABLE IF NOT EXISTS push_assinaturas (endpoint TEXT PRIMARY KEY, usuario TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, criado INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS conteudos (id TEXT PRIMARY KEY, corpo TEXT NOT NULL, revisado_por TEXT, revisado_em INTEGER, atualizado INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS anexos (id TEXT PRIMARY KEY, paciente TEXT NOT NULL, nome TEXT NOT NULL, tipo TEXT NOT NULL, tamanho INTEGER NOT NULL, at INTEGER NOT NULL, por TEXT);
`);
const stPut = db.prepare('INSERT INTO docs (col, id, body, atualizado) VALUES (?, ?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET body = excluded.body, atualizado = excluded.atualizado');
const stDel = db.prepare('DELETE FROM docs WHERE col = ? AND id = ?');
const stGet = db.prepare('SELECT body FROM docs WHERE col = ? AND id = ?');
const stAll = db.prepare('SELECT col, id, body FROM docs');
const stCol = db.prepare('SELECT id, body FROM docs WHERE col = ?');
const stAud = db.prepare('INSERT INTO auditoria (at, usuario, nome, perfil, acao, alvo, paciente, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
const stAudLer = db.prepare('SELECT at, nome, perfil, acao, alvo, paciente FROM auditoria ORDER BY id DESC LIMIT ?');
const stUnAll = db.prepare('SELECT * FROM unidades ORDER BY municipio, nome');
const stUnGet = db.prepare('SELECT * FROM unidades WHERE id = ?');
const stUnIns = db.prepare('INSERT INTO unidades (id, nome, municipio, ibge, cnes, ine, telefone, ativo, criado) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)');
const stUnUpd = db.prepare('UPDATE unidades SET nome = ?, municipio = ?, ibge = ?, cnes = ?, ine = ?, telefone = ?, ativo = ? WHERE id = ?');
const stPecGet = db.prepare('SELECT * FROM pec_municipios WHERE ibge = ?');
const stPecSet = db.prepare('INSERT INTO pec_municipios (ibge, url, usuario, senha, atualizado) VALUES (?, ?, ?, ?, ?) ON CONFLICT(ibge) DO UPDATE SET url = excluded.url, usuario = excluded.usuario, senha = excluded.senha, atualizado = excluded.atualizado');
const stPecDel = db.prepare('DELETE FROM pec_municipios WHERE ibge = ?');
const stParGet = db.prepare('SELECT valor FROM parametros WHERE chave = ?');
const stParSet = db.prepare('INSERT INTO parametros (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor');
const stConvIns = db.prepare('INSERT INTO convites (hash, paciente, expira, usado, criado, por) VALUES (?, ?, ?, NULL, ?, ?)');
const stConvGet = db.prepare('SELECT * FROM convites WHERE hash = ?');
const stConvUsar = db.prepare('UPDATE convites SET usado = ? WHERE hash = ?');
const stConvAnular = db.prepare('UPDATE convites SET usado = ? WHERE paciente = ? AND usado IS NULL');
const stAnxIns = db.prepare('INSERT INTO anexos (id, paciente, nome, tipo, tamanho, at, por) VALUES (?, ?, ?, ?, ?, ?, ?)');
const stAnxGet = db.prepare('SELECT * FROM anexos WHERE id = ?');
const doc = (col, id) => { const r = stGet.get(col, id); return r ? JSON.parse(r.body) : null; };
const docs = col => stCol.all(col).map(r => ({ id: r.id, ...JSON.parse(r.body) }));
const gravar = (col, id, body) => stPut.run(col, id, JSON.stringify(body), Date.now());
const param = k => (stParGet.get(k) || {}).valor || null;
const novoId = (pref, n = 6) => pref + crypto.randomBytes(n).toString('hex');
const auth = criarAuth(db);
if (!param('ledi_uuid_instalacao')) stParSet.run('ledi_uuid_instalacao', crypto.randomUUID());
if (!param('vapid_publica')) { const v = gerarChavesVapid(); stParSet.run('vapid_publica', v.publica); stParSet.run('vapid_privada', v.privada); }
const enderecoPublico = () => param('endereco_publico') || param('endereco_detectado') || null;

/* ---------- Notificações no celular (Web Push) ---------- */
const stPushIns = db.prepare('INSERT INTO push_assinaturas (endpoint, usuario, p256dh, auth, criado) VALUES (?, ?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET usuario = excluded.usuario, p256dh = excluded.p256dh, auth = excluded.auth');
const stPushDel = db.prepare('DELETE FROM push_assinaturas WHERE endpoint = ?');
const stPushDe = db.prepare('SELECT * FROM push_assinaturas WHERE usuario = ?');
const stPushContar = db.prepare('SELECT COUNT(*) AS n FROM push_assinaturas WHERE usuario = ?');
function notificar(usuarios, mensagem, urgencia = 'normal') {
  const chaves = { publica: param('vapid_publica'), privada: param('vapid_privada') };
  const end = enderecoPublico();
  const contato = process.env.VAPID_CONTATO || (end && end.startsWith('https://') ? end : 'mailto:coordenacao@conecta-pajeu.invalid');
  for (const id of new Set(usuarios.filter(Boolean))) {
    for (const a of stPushDe.all(id)) {
      enviarPush(a, { ...mensagem, urgencia }, chaves, contato, { urgencia }).then(r => { if (r.expirada) stPushDel.run(a.endpoint); else if (!r.ok) console.warn('push', r.status, r.erro || ''); }).catch(() => {});
    }
  }
}
// Quem responde pela unidade: perfis da UBS que atendem a agenda (todos menos ACS e ACE)
const enfermeirasDaUnidade = un => auth.listarEquipe().filter(x => x.ativo && naUnidade(x) && podeAgenda(x) && x.unidade === un).map(x => x.id);
const acsDaMicroarea = (un, ma) => ma ? auth.listarEquipe().find(x => x.ativo && x.perfil === 'acs' && x.unidade === un && x.microarea === ma) || null : null;

/* ---------- Conteúdos educativos (revisados pela coordenação) ---------- */
const stCtAll = db.prepare('SELECT * FROM conteudos');
const stCtSet = db.prepare('INSERT INTO conteudos (id, corpo, revisado_por, revisado_em, atualizado) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET corpo = excluded.corpo, revisado_por = excluded.revisado_por, revisado_em = excluded.revisado_em, atualizado = excluded.atualizado');
function conteudos(apenasAtivos = true) {
  const salvos = new Map(stCtAll.all().map(r => [r.id, r]));
  const lista = CONTEUDOS_PADRAO.map(c => ({ ...c, padrao: true }));
  for (const [id, r] of salvos) { const c = JSON.parse(r.corpo); const i = lista.findIndex(x => x.id === id); const item = { ...(i >= 0 ? lista[i] : {}), ...c, id, padrao: i >= 0, revisadoPor: r.revisado_por, revisadoEm: r.revisado_em, revisadoRaw: [r.revisado_por, r.revisado_em] }; if (i >= 0) lista[i] = item; else lista.push(item); }
  return apenasAtivos ? lista.filter(c => c.ativo !== false).map(({ padrao, revisadoRaw, ...c }) => c) : lista.map(({ revisadoRaw, ...c }) => c);
}
const conteudoBruto = id => { const r = stCtAll.all().find(x => x.id === id); return r ? { ...JSON.parse(r.corpo), revisadoPor: r.revisado_por, revisadoEm: r.revisado_em } : null; };
// Normaliza o corpo de um conteúdo: parágrafo (texto), lista (array) ou estrofe em verso ({ estrofe: [versos] })
function limparCorpo(corpo) {
  return (Array.isArray(corpo) ? corpo : []).map(x => {
    if (x && typeof x === 'object' && Array.isArray(x.estrofe)) { const v = x.estrofe.map(i => String(i).trim()).filter(Boolean).slice(0, 12); return v.length ? { estrofe: v } : ''; }
    return Array.isArray(x) ? x.map(i => String(i).trim()).filter(Boolean).slice(0, 30) : String(x).trim();
  }).filter(x => x.length || x.estrofe).slice(0, 40);
}
// Tema do folheto (agrupa o Saiba mais) e fontes consultadas (só links https)
const limparTema = t => Object.hasOwn(TEMAS_CONTEUDO, t) ? t : undefined;
function limparFontes(f) {
  if (!Array.isArray(f)) return undefined;
  return f.map(x => ({ titulo: String((x && x.titulo) || '').trim().slice(0, 200), url: String((x && x.url) || '').trim().slice(0, 500) }))
    .filter(x => x.titulo && /^https:\/\/[^\s<>"]+$/i.test(x.url)).slice(0, 8);
}
function tipoAudio(req) { return String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase(); }
async function salvarAudioPaciente(req, url, pac, porId) {
  const tipo = tipoAudio(req);
  if (!TIPOS_AUDIO.test(tipo)) throw erro(415, 'Formato de áudio não aceito.');
  const dados = await lerBruto(req, MAX_AUDIO);
  if (dados.length < 200) throw erro(400, 'O áudio ficou vazio. Segure o botão enquanto fala.');
  const id = novoId('x', 10);
  fs.writeFileSync(path.join(ANEXOS_DIR, id), dados, { mode: 0o600 });
  stAnxIns.run(id, pac, 'mensagem-de-voz', tipo, dados.length, Date.now(), porId);
  const dur = Math.max(1, Math.min(300, Math.round(Number(url.searchParams.get('dur')) || 0) || 1));
  return { id, dur };
}

/* ---------- Cópia de segurança diária do banco (VACUUM INTO) ---------- */
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
function backupDiario() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const dia = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const arq = path.join(BACKUP_DIR, `conecta-${dia}.db`);
  if (fs.existsSync(arq)) return;
  db.exec(`VACUUM INTO '${arq.replace(/'/g, "''")}'`);
  const todos = fs.readdirSync(BACKUP_DIR).filter(f => /^conecta-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort();
  for (const f of todos.slice(0, Math.max(0, todos.length - 14))) fs.unlinkSync(path.join(BACKUP_DIR, f));
  console.log('Cópia de segurança do banco: ' + arq);
}

/* ---------- Primeiro acesso: administrador ---------- */
if (auth.vazio()) {
  const senhaAdmin = process.env.ADMIN_SENHA || crypto.randomBytes(9).toString('base64url');
  auth.criarUsuario({ login: 'admin', nome: 'Administração', perfil: 'admin', senha: senhaAdmin, trocarSenha: !process.env.ADMIN_SENHA });
  if (!process.env.ADMIN_SENHA) {
    fs.writeFileSync(path.join(DATA_DIR, 'senha-inicial-admin.txt'), `login: admin\nsenha: ${senhaAdmin}\n(o sistema pede a troca no primeiro acesso)\n`, { mode: 0o600 });
    console.log(`Primeiro acesso: login "admin", senha "${senhaAdmin}" (troque no primeiro acesso)`);
  }
}

/* ---------- Cadastros de referência ---------- */
const unidadePub = u => u && { id: u.id, nome: u.nome, municipio: u.municipio, ibge: u.ibge, cnes: u.cnes, ine: u.ine || null, telefone: u.telefone || null, ativo: !!u.ativo };
const unidades = () => stUnAll.all().map(unidadePub);
// Ficha pública da unidade: cadastro do sistema + dados do CNES (endereço, contatos, horário, serviços, equipes)
function unidadeFicha(x) {
  const e = estabelecimentoPorCnes(x.cnes) || {};
  // o telefone corrigido pela coordenação (Gestão > Unidades) substitui o primeiro telefone do CNES
  const cat = e.telefones || [];
  const tel = !x.telefone ? cat : cat.includes(x.telefone) ? cat : [x.telefone].concat(cat.slice(1));
  return { id: x.id, nome: x.nome, municipio: x.municipio, ibge: x.ibge, cnes: x.cnes, tipo: e.tipo || 'outra', endereco: e.endereco || null, bairro: e.bairro || null, cep: e.cep || null,
    telefones: Array.from(new Set(tel)), telefoneObs: e.telefoneObs && tel.includes(cat[0]) ? e.telefoneObs : null, horario: e.horario || null, servicos: e.servicos || [], equipes: (e.equipes || []).map(q => ({ nome: q.nome, tipo: q.tipo, ine: q.ine })), coords: e.coords || null, telefone: x.telefone || (e.telefones || [])[0] || null };
}
const ordemTipo = t => { const i = ORDEM_TIPOS.indexOf(t); return i < 0 ? 99 : i; };
const unidadesPublicas = () => unidades().filter(x => x.ativo).map(unidadeFicha).sort((a, b) => a.municipio.localeCompare(b.municipio) || ordemTipo(a.tipo) - ordemTipo(b.tipo) || a.nome.localeCompare(b.nome, 'pt-BR'));
const contatosMunicipais = () => Object.entries(MUNICIPIOS).map(([ibge, m]) => ({ ibge, municipio: m.nome, contatos: m.contatos }));
// Inclui no cadastro as unidades públicas de Tabira e Solidão que ainda não estão (pelo CNES). Unidades já cadastradas não mudam.
function sincronizarEstabelecimentos() {
  const existentes = new Set(stUnAll.all().map(x => x.cnes));
  let n = 0;
  for (const e of ESTABELECIMENTOS) {
    if (existentes.has(e.cnes)) continue;
    const ine = (e.equipes.find(q => /Fam/.test(q.tipo)) || {}).ine || null;
    stUnIns.run('un' + e.cnes, e.nome, e.municipio, e.ibge, e.cnes, ine, e.telefones[0] || null, Date.now()); n++;
  }
  if (n) console.log(`Unidades de saúde do CNES incluídas no cadastro: ${n}`);
}
const unidade = id => unidadePub(stUnGet.get(id));
function configPec(ibge) {
  const r = stPecGet.get(ibge);
  return r ? { url: r.url, usuario: r.usuario, senha: r.senha, origem: 'cadastro' } : (configPecAmbiente(ibge) ? { ...configPecAmbiente(ibge), origem: 'ambiente' } : null);
}
const municipios = () => { const m = new Map(); for (const u of unidades()) if (!m.has(u.ibge)) m.set(u.ibge, u.municipio); return m; };
const identificacaoLedi = () => instalacao({ contraChave: param('ledi_contra_chave'), uuidInstalacao: param('ledi_uuid_instalacao'), cnpj: param('ledi_cnpj'), razaoSocial: param('ledi_razao_social'), versao: VERSAO });

/* ---------- Auditoria ---------- */
function auditar(u, acao, { alvo = null, paciente = null, ip = null } = {}) {
  let nomePac = null;
  if (paciente) { const p = doc('pacientes', paciente); nomePac = p ? p.nome : paciente; }
  stAud.run(Date.now(), u ? u.id : null, u ? u.nome : 'Sistema', u ? u.perfil : null, String(acao).slice(0, 300), alvo, nomePac, ip);
}

/* ---------- Permissões ---------- */
const ESCRITA = ESCRITA_PERFIS;
const ehCoord = u => veTudo(u); // administração e coordenação do consórcio: veem todos os dados
const ehEquipe = u => !!u && PERFIS_EQUIPE.includes(u.perfil);
const servicoLocal = u => naUnidade(u) || veTudo(u) || escopo(u) === 'municipio'; // atende a mulher diretamente
function unidadeNoEscopo(u, unId) {
  const e = escopo(u);
  if (e === 'tudo') return true;
  if (e === 'municipio') { const x = unidade(unId); return !!x && x.ibge === u.municipio; }
  if (e === 'unidade' || e === 'microarea') return unId === u.unidade;
  return false;
}
function noEscopoPac(u, p) {
  if (!u || !p) return false;
  const e = escopo(u);
  if (e === 'tudo') return true;
  if (e === 'municipio' || e === 'unidade') return unidadeNoEscopo(u, p.un);
  if (e === 'microarea') return p.un === u.unidade && (p.microarea || '') === u.microarea;
  if (e === 'especialista') return pacsDoEspecialista(u).has(p.id);
  return false;
}
function solicitacaoNoEscopo(u, x) {
  const e = escopo(u);
  if (e === 'tudo') return true;
  if (e === 'municipio' || e === 'unidade') return unidadeNoEscopo(u, x.un);
  if (e === 'microarea') return x.acs === u.id;
  return false;
}
const pacDe = (col, id, body) => col === 'pacientes' || col === 'conversas' ? id : (body && body.pac) || (doc(col, id) || {}).pac || null;
const pacsDoEspecialista = u => new Set(docs('pedidos').filter(p => p.esp === u.esp).map(p => p.pac));
function podeAcessarPaciente(u, pacId) {
  if (!u || !pacId) return false;
  if (u.perfil === 'regulacao') return !!doc('pacientes', pacId);
  if (u.perfil === 'cidada') return u.paciente === pacId;
  const p = doc('pacientes', pacId); if (!p) return false;
  return noEscopoPac(u, { ...p, id: pacId });
}
// Minimização (LGPD): cada perfil recebe só o que precisa.
function filtroDe(u) {
  if (ehCoord(u)) return () => true;
  if (u.perfil === 'regulacao') return col => col !== 'solicitacoes';
  if (u.perfil === 'cidada') return (col, id, body) => col === 'acoes' ? true : pacDe(col, id, body) === u.paciente;
  if (u.perfil === 'especialista') {
    let cache = null;
    return (col, id, body) => {
      if (col === 'acoes') return true;
      if (col === 'solicitacoes') return false;
      if (col === 'pedidos') return !!body && body.esp === u.esp;
      if (!cache) cache = pacsDoEspecialista(u);
      return cache.has(pacDe(col, id, body));
    };
  }
  if (!servicoLocal(u)) return () => false;
  // unidade, microárea (ACS) e município (secretaria)
  return (col, id, body) => {
    if (col === 'acoes') return true;
    if (col === 'solicitacoes') return !!body && solicitacaoNoEscopo(u, body);
    if (col === 'pacientes') return !!body && noEscopoPac(u, { ...body, id });
    const pac = pacDe(col, id, body); const p = pac && doc('pacientes', pac);
    return !!p && noEscopoPac(u, { ...p, id: pac });
  };
}
function estado(u) {
  const out = {}; for (const c of COLS) out[c] = {};
  const ok = filtroDe(u);
  for (const r of stAll.all()) { const b = JSON.parse(r.body); if (out[r.col] && ok(r.col, r.id, b)) out[r.col][r.id] = b; }
  return out;
}

/* ---------- Validação dos documentos gravados pela equipe ---------- */
const erro = (status, msg) => Object.assign(new Error(msg), { status });
const proibido = () => erro(403, 'Seu perfil não pode alterar este registro.');
function validarPaciente(u, id, b) {
  const atual = doc('pacientes', id);
  if (!unidadeNoEscopo(u, b.un) || (atual && !noEscopoPac(u, { ...atual, id }))) throw proibido();
  b.microarea = b.microarea ? String(b.microarea).replace(/\D/g, '').padStart(2, '0').slice(-2) : null;
  if (u.perfil === 'acs') b.microarea = u.microarea; // o ACS cadastra na própria microárea
  if (!unidade(b.un)) throw erro(400, 'Escolha uma unidade cadastrada.');
  b.nome = String(b.nome || '').trim().replace(/\s+/g, ' ');
  if (b.nome.length < 5 || !b.nome.includes(' ')) throw erro(400, 'Informe o nome completo.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.nasc || '') || Date.parse(b.nasc) > Date.now()) throw erro(400, 'Informe a data de nascimento.');
  b.cns = String(b.cns || '').replace(/\D/g, '') || null;
  b.cpf = String(b.cpf || '').replace(/\D/g, '') || null;
  if (!b.cns && !b.cpf) throw erro(400, 'Informe o CNS ou o CPF.');
  if (b.cns && !cnsValido(b.cns)) throw erro(400, 'CNS inválido: confira os 15 números.');
  if (b.cpf && !cpfValido(b.cpf)) throw erro(400, 'CPF inválido.');
  if (b.tel) { const t = telefoneBR(b.tel); if (!t) throw erro(400, 'Telefone inválido: use DDD + número.'); b.tel = t; }
  for (const o of docs('pacientes')) {
    if (o.id === id) continue;
    if (b.cns && o.cns === b.cns) throw erro(409, 'Já existe uma mulher cadastrada com este CNS.');
    if (b.cpf && o.cpf === b.cpf) throw erro(409, 'Já existe uma mulher cadastrada com este CPF.');
  }
  if (b.gestante && !(Number(b.gestante.dum) > 0 && b.gestante.dum <= Date.now())) throw erro(400, 'Informe a data da última menstruação (DUM).');
  b.portal = atual ? atual.portal : undefined; // gerenciado pelo servidor
  b.atualizadoPor = u.nome; b.atualizadoEm = Date.now();
  if (!atual) { b.criadoPor = u.nome; b.criadoEm = Date.now(); } else { b.criadoPor = atual.criadoPor; b.criadoEm = atual.criadoEm; }
  return b;
}
function validarPedido(u, id, b) {
  const atual = doc('pedidos', id);
  if (!LINHAS[b.linha]) throw erro(400, 'Linha de cuidado inválida.');
  const pac = doc('pacientes', b.pac);
  if (!pac) throw erro(400, 'Paciente não encontrada.');
  if (naUnidade(u) && !noEscopoPac(u, { ...pac, id: b.pac })) throw proibido();
  if (!atual) {
    if (!((naUnidade(u) && ehClinico(u)) || ehCoord(u))) throw proibido();
    Object.assign(b, { status: 'fila', criadoPorId: u.id, criadoPor: u.nome, criadoEm: Date.now(), un: pac.un, envios: {} });
    delete b.esp; delete b.quando;
    return b;
  }
  for (const k of ['criadoPorId', 'criadoPor', 'criadoEm', 'pac', 'un']) b[k] = atual[k];
  b.envios = atual.envios || {};
  const mesmaHora = atual.quando === b.quando && atual.esp === b.esp;
  for (const k of ['lembrete', 'confirmado', 'confirmadoEm']) { if (mesmaHora && atual[k] !== undefined) b[k] = atual[k]; else delete b[k]; }
  const muda = atual.status !== b.status;
  if (u.perfil === 'especialista') {
    if (atual.esp !== u.esp || b.esp !== u.esp) throw proibido();
    if (muda && !(atual.status === 'agendado' && b.status === 'concluido')) throw proibido();
  }
  if (naUnidade(u) && muda && !(b.status === 'cancelado' && atual.status !== 'concluido')) throw proibido();
  if (u.perfil === 'regulacao' && muda && !['agendado', 'fila', 'cancelado'].includes(b.status)) throw proibido();
  if (atual.status === 'concluido' && !ehCoord(u) && JSON.stringify(atual.registro) !== JSON.stringify(b.registro)) throw erro(409, 'Atendimento já assinado não pode ser alterado.');
  if (b.status === 'agendado') {
    const esp = b.esp && auth.ativoPorId(b.esp);
    if (!esp || esp.perfil !== 'especialista') throw erro(400, 'Escolha um especialista cadastrado.');
    if (!(Number(b.quando) > 0)) throw erro(400, 'Escolha data e hora.');
    if (muda) { b.agendadoPor = u.nome; b.agendadoEm = Date.now(); }
  }
  if (b.status === 'concluido' && muda) { b.concluidoEm = Date.now(); b.assinadoPor = u.nome; b.assinadoPorId = u.id; }
  return b;
}
const dataISO = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !isNaN(Date.parse(v));
// Solicitação direta (sem agendamento): vai para o ACS da microárea da cidadã, que dá seguimento com a unidade.
// Status: nova -> em_contato (ACS ou unidade falou com a cidadã) -> encaminhada (ACS passou para a unidade) -> resolvida.
// Responder = sair de "nova" (prazo de PRAZO_RESPOSTA_HORAS, padrão 48 h). Toda mudança é informada à cidadã.
const STATUS_SOL = { nova: 'Recebida', em_contato: 'Em contato', encaminhada: 'Encaminhada à unidade', resolvida: 'Resolvida' };
function validarSolicitacao(u, id, b) {
  const atual = doc('solicitacoes', id);
  if (!atual) throw erro(400, 'Solicitações são criadas pelas cidadãs, no Portal ou na área pública.');
  if (!solicitacaoNoEscopo(u, atual)) throw proibido();
  const status = STATUS_SOL[b.status] ? b.status : atual.status;
  if (status === 'nova' && atual.status !== 'nova') throw erro(400, 'A solicitação já foi respondida.');
  if (status === 'encaminhada' && !atual.acs) throw erro(400, 'Só pedidos recebidos pelo ACS são encaminhados à unidade.');
  const out = { ...atual, status, desfecho: String(b.desfecho || atual.desfecho || '').slice(0, 300) };
  if (b.pac !== undefined) { if (b.pac && !doc('pacientes', b.pac)) throw erro(400, 'Paciente não encontrada.'); out.pac = b.pac || atual.pac || null; }
  if (out.status !== atual.status) {
    out.porNome = u.nome; out.porId = u.id; out.statusEm = Date.now();
    if (atual.status === 'nova') { out.respondidaEm = Date.now(); out.respondidaPor = u.nome; }
    if (status === 'encaminhada') out.encaminhadaEm = Date.now();
    out.historico = (atual.historico || []).concat([{ at: Date.now(), por: u.nome, status, desfecho: out.desfecho }]).slice(-30);
    const txt = status === 'em_contato' ? (u.nome.split(' ')[0] + ', da equipe de saúde, recebeu seu pedido' + (atual.sigiloso ? '' : ' (' + (ASSUNTOS[atual.assunto] || 'atendimento').toLowerCase() + ')') + ' e vai entrar em contato.')
      : status === 'encaminhada' ? 'Seu pedido foi encaminhado à equipe da ' + ((unidade(atual.un) || {}).nome || 'unidade') + ', que vai dar seguimento.'
      : status === 'resolvida' ? 'Seu pedido foi concluído' + (out.desfecho && !atual.sigiloso ? ': ' + out.desfecho : '.') : '';
    if (txt) setImmediate(() => avisarCidada(u, { pac: out.pac, tel: atual.tel, sigiloso: atual.sigiloso }, txt + (txt.endsWith('.') ? '' : '.')));
  }
  return out;
}
function validarExame(u, id, b) {
  const atual = doc('exames', id);
  const pac = doc('pacientes', b.pac);
  if (!pac || (atual && atual.pac !== b.pac)) throw erro(400, 'Paciente não encontrada.');
  if (!noEscopoPac(u, { ...pac, id: b.pac })) throw proibido();
  if (!TIPOS_EXAME[b.tipo]) throw erro(400, 'Tipo de exame inválido.');
  if (!dataISO(b.data) || Date.parse(b.data) > Date.now() + 864e5) throw erro(400, 'Informe a data do exame.');
  if (!['normal', 'alterado', 'inconclusivo', 'aguardando'].includes(b.conclusao)) throw erro(400, 'Informe a conclusão do exame.');
  const out = { pac: b.pac, tipo: b.tipo, data: b.data, conclusao: b.conclusao, resultado: String(b.resultado || '').slice(0, 2000), orientacao: String(b.orientacao || '').slice(0, 1000), liberado: !!b.liberado };
  if (b.anexo && b.anexo.id) { const a = stAnxGet.get(b.anexo.id); if (!a || a.paciente !== b.pac) throw erro(400, 'Anexo inválido.'); out.anexo = { id: a.id, nome: a.nome, tipo: a.tipo }; }
  out.criadoPor = atual ? atual.criadoPor : u.nome; out.criadoEm = atual ? atual.criadoEm : Date.now(); out.atualizadoPor = u.nome;
  if (out.liberado && !(atual && atual.liberado)) {
    out.liberadoEm = Date.now(); out.liberadoPor = u.nome;
    if (out.conclusao === 'aguardando') throw erro(400, 'Só libere para a paciente depois que o resultado chegar.');
    setImmediate(() => acrescentarMensagem(b.pac, { de: 'sistema', txt: 'O resultado do seu exame (' + TIPOS_EXAME[b.tipo].toLowerCase() + ') está disponível em Meus cuidados.' + (out.orientacao ? ' Orientação da equipe: ' + out.orientacao : '') }));
  } else if (atual) { out.liberadoEm = atual.liberadoEm; out.liberadoPor = atual.liberadoPor; }
  return out;
}
function validarAcao(u, id, b) {
  const atual = doc('acoes', id);
  if (!dataISO(b.data)) throw erro(400, 'Informe a data da ação.');
  if (!/^\d{2}:\d{2}$/.test(b.hora || '')) throw erro(400, 'Informe o horário de início.');
  if (!municipios().has(b.ibge)) throw erro(400, 'Escolha um município com unidade cadastrada.');
  const servicos = (Array.isArray(b.servicos) ? b.servicos : []).filter(x => SERVICOS_ACAO[x]);
  if (!servicos.length) throw erro(400, 'Escolha pelo menos um serviço.');
  const local = String(b.local || '').trim(); if (local.length < 3) throw erro(400, 'Informe o local.');
  return { data: b.data, hora: b.hora, ibge: b.ibge, municipio: municipios().get(b.ibge), local: local.slice(0, 160), servicos, vagas: Math.max(0, Math.min(2000, parseInt(b.vagas, 10) || 0)), publico: String(b.publico || '').slice(0, 200), obs: String(b.obs || '').slice(0, 500), status: b.status === 'cancelada' ? 'cancelada' : 'agendada', inscritas: atual ? atual.inscritas || [] : [], criadoPor: atual ? atual.criadoPor : u.nome };
}
function validarDoc(u, col, id, b) {
  if (!ESCRITA[u.perfil] || !ESCRITA[u.perfil].has(col)) throw proibido();
  if (col === 'pacientes') return validarPaciente(u, id, b);
  if (col === 'pedidos') return validarPedido(u, id, b);
  if (col === 'solicitacoes') return validarSolicitacao(u, id, b);
  if (col === 'exames') return validarExame(u, id, b);
  if (col === 'acoes') return validarAcao(u, id, b);
  const pac = doc('pacientes', b.pac);
  if (!pac || !noEscopoPac(u, { ...pac, id: b.pac })) throw proibido();
  if (col === 'alertas') {
    const atual = doc('alertas', id); if (!atual) throw erro(400, 'Alertas são criados pelo sistema.');
    b = { ...atual, status: b.status, desfecho: b.desfecho };
    if (atual.status === 'aberto' && b.status === 'resolvido') { b.resolvidoEm = Date.now(); b.por = u.nome; b.porId = u.id; }
    return b;
  }
  if (col === 'medidas') {
    const s = Number(b.s), d = Number(b.d);
    if (!(s >= 60 && s <= 260 && d >= 30 && d <= 160 && d < s)) throw erro(400, 'Valores de pressão fora do esperado.');
    return { pac: b.pac, s, d, at: Date.now(), nivel: classificarPA(s, d, false), sintoma: '', origem: 'ubs', por: u.nome };
  }
  return b;
}

/* ---------- Tempo real (Server-Sent Events) ---------- */
const clientes = new Set();
function difundir(msg) {
  for (const c of clientes) {
    if (msg.col && !c.filtro(msg.col, msg.id, msg.body || doc(msg.col, msg.id))) continue;
    // A cidadã recebe só o aviso de que algo dela mudou; o portal busca o resumo.
    const dado = c.cidada ? { tipo: 'portal' } : msg;
    try { c.res.write('data: ' + JSON.stringify(dado) + '\n\n'); } catch { clientes.delete(c); }
  }
}
function difundirPara(userId, msg) { for (const c of clientes) if (c.userId === userId) { try { c.res.write('data: ' + JSON.stringify(msg) + '\n\n'); } catch { clientes.delete(c); } } }
function salvarEDifundir(col, id, body) { gravar(col, id, body); difundir({ tipo: 'put', col, id, body }); }
setInterval(() => { for (const c of clientes) { try { c.res.write(': ping\n\n'); } catch { clientes.delete(c); } } }, 25000).unref();

/* ---------- Utilidades HTTP ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const SEG = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' };
function json(res, status, obj, extra = {}) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEG, ...extra }); res.end(JSON.stringify(obj)); }
function lerBruto(req, max) {
  return new Promise((ok, falha) => {
    let tam = 0; const partes = [];
    req.on('data', c => { tam += c.length; if (tam > max) { falha(erro(413, 'Arquivo ou corpo grande demais.')); req.destroy(); } else partes.push(c); });
    req.on('end', () => ok(Buffer.concat(partes)));
    req.on('error', falha);
  });
}
async function lerCorpo(req) {
  const b = await lerBruto(req, MAX_BODY);
  if (!b.length) return null;
  try { return JSON.parse(b.toString('utf8')); } catch { throw erro(400, 'JSON inválido'); }
}
const ipDe = req => (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const cookieSessao = (req, token, maxAge) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${COOKIE_SEGURO || req.seguro ? '; Secure' : ''}`;
function servirArquivo(req, res, urlPath) {
  let rel; try { rel = decodeURIComponent(urlPath).replace(/^\/+/, '') || 'index.html'; } catch { res.writeHead(400); return res.end(); }
  const alvo = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!alvo.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end(); }
  fs.stat(alvo, (err, st) => {
    const arq = !err && st.isFile() ? alvo : path.join(PUBLIC_DIR, 'index.html');
    const ext = path.extname(arq);
    const semCache = ext === '.html' || ext === '.js' || ext === '.webmanifest';
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': semCache ? 'no-cache' : 'public, max-age=3600', ...SEG });
    fs.createReadStream(arq).pipe(res);
  });
}
// Limite de tentativas de login por IP
const tentativas = new Map();
function bloqueado(ip) { const t = tentativas.get(ip); return t && t.n >= 8 && Date.now() - t.ini < 10 * 60e3; }
function falhou(ip) { const t = tentativas.get(ip); if (!t || Date.now() - t.ini > 10 * 60e3) tentativas.set(ip, { n: 1, ini: Date.now() }); else t.n++; }

/* ---------- FHIR ---------- */
async function fhirFetch(caminho, opcoes = {}, limiteMs = 20000) {
  if (!FHIR_URL) throw erro(400, 'Nenhum repositório FHIR configurado (variável FHIR_URL).');
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), limiteMs);
  try {
    const r = await fetch(FHIR_URL + caminho, { ...opcoes, signal: ctrl.signal, headers: { Accept: 'application/fhir+json', ...(opcoes.body ? { 'Content-Type': 'application/fhir+json' } : {}) } });
    const texto = await r.text(); let corpo; try { corpo = JSON.parse(texto); } catch { corpo = { texto: texto.slice(0, 500) }; }
    return { status: r.status, ok: r.ok, corpo };
  } catch (e) {
    throw erro(502, 'Repositório FHIR inacessível em ' + FHIR_URL + ' (' + (e.name === 'AbortError' ? 'tempo esgotado' : e.message) + ').');
  } finally { clearTimeout(t); }
}
function extrairErro(corpo) {
  if (corpo && corpo.resourceType === 'OperationOutcome') return (corpo.issue || []).map(i => i.diagnostics || (i.details && i.details.text) || i.code).filter(Boolean).join(' | ').slice(0, 800);
  return JSON.stringify(corpo).slice(0, 500);
}

/* ---------- LEDI ---------- */
function enfermeiraResponsavel(ped, un) {
  const criador = ped.criadoPorId && auth.porId(ped.criadoPorId);
  if (criador && criador.perfil === 'enfermeira' && criador.cns) return criador;
  return auth.listarEquipe().find(x => x.ativo && x.perfil === 'enfermeira' && x.unidade === un.id && x.cns) || criador || null;
}
function montarLedi(id) {
  const ped = doc('pedidos', id);
  if (!ped) throw erro(404, 'Atendimento não encontrado.');
  if (ped.status !== 'concluido' || !ped.registro) throw erro(409, 'Este atendimento ainda não foi assinado.');
  const pac = doc('pacientes', ped.pac);
  if (!pac) throw erro(404, 'Paciente do atendimento não encontrada.');
  const un = unidade(pac.un);
  if (!un) throw erro(409, 'A unidade da paciente não está cadastrada.');
  const enf = enfermeiraResponsavel(ped, un);
  const unLedi = { ...un, enfCns: enf ? enf.cns : null, enfCbo: enf ? (enf.cbo || '223505') : '223505' };
  const medidas = docs('medidas').filter(m => m.pac === ped.pac && m.at <= (ped.concluidoEm || Date.now())).sort((a, b) => b.at - a.at);
  return { ped, pac, unidade: un, ...montarFAI({ pedido: ped, paciente: pac, unidade: unLedi, medida: medidas[0], inst: identificacaoLedi() }) };
}
const podeVerAtendimento = (u, ped, pac) => ehCoord(u) || u.perfil === 'regulacao' || (u.perfil === 'especialista' && ped.esp === u.esp) || (servicoLocal(u) && !!pac && noEscopoPac(u, { ...pac, id: ped.pac }));

/* ---------- Conversas e contatos ---------- */
function conversa(pac) { return doc('conversas', pac) || { msgs: [], aguardando: false }; }
function acrescentarMensagem(pac, msg) {
  const c = conversa(pac);
  c.msgs.push({ id: novoId('g', 5), at: Date.now(), ...msg });
  if (c.msgs.length > 500) c.msgs = c.msgs.slice(-500);
  if (msg.de === 'mulher') { c.aguardando = true; c.ultimaDaMulher = Date.now(); }
  if (msg.de === 'equipe') c.aguardando = false;
  salvarEDifundir('conversas', pac, c);
  if (msg.de === 'mulher') { const pc = doc('pacientes', pac); if (pc) notificar(enfermeirasDaUnidade(pc.un), { titulo: 'Conecta Pajeú Mulher', corpo: 'Nova mensagem de uma mulher no Portal.', url: '/#enfermeira-mensagens' }); }
  else { const cid = auth.cidadaDoPaciente(pac); if (cid && cid.ativo) notificar([cid.id], { titulo: 'Portal da Mulher', corpo: msg.urg ? 'Sua pressão precisa de atenção agora. Abra o Portal.' : /^Lembrete/.test(msg.txt || '') ? 'Você tem um lembrete da sua unidade de saúde.' : 'Você tem uma nova mensagem da sua unidade de saúde.', url: '/#portal' }, msg.urg ? 'high' : 'normal'); }
  return c;
}
function registrarContato(u, pac, dados) {
  const id = novoId('k');
  const k = { pac, at: Date.now(), por: u.nome, porId: u.id, perfil: u.perfil, ...dados };
  salvarEDifundir('contatos', id, k);
  return { id, ...k };
}
const CANAIS = { portal: 'Mensagem pelo Portal', whatsapp: 'WhatsApp', telefone: 'Ligação', sms: 'SMS', video: 'Videochamada', presencial: 'Presencial' };
const funcao = u => ({ enfermeira: 'Enfermagem', regulacao: 'Regulação', especialista: u.area || 'Especialista', gestao: 'Coordenação', admin: 'Administração', secretario: 'Secretaria de Saúde', supervisor: 'Supervisão da UBS', medico: 'Medicina', dentista: 'Odontologia', emulti: u.area || 'eMulti', tecenf: 'Técnica de enfermagem', saudebucal: 'Saúde bucal', recepcao: 'Recepção', acs: 'Agente comunitário de saúde', ace: 'Agente de endemias' }[u.perfil] || '');

/* ---------- Unidade móvel e ações itinerantes ---------- */
const inicioAcao = a => Date.parse(a.data + 'T' + (a.hora || '08:00') + ':00-03:00');
const fmtRecife = ms => new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Recife' }).format(ms);
function acoesFuturas(ibge) {
  return docs('acoes').filter(a => a.status !== 'cancelada' && inicioAcao(a) > Date.now() - 6 * 3600e3 && (!ibge || a.ibge === ibge)).sort((a, b) => inicioAcao(a) - inicioAcao(b));
}
const acaoPublica = (a, pac) => ({ id: a.id, data: a.data, hora: a.hora, municipio: a.municipio, local: a.local, servicos: a.servicos.map(x => SERVICOS_ACAO[x]), publico: a.publico, obs: a.obs, vagasRestantes: a.vagas ? Math.max(0, a.vagas - (a.inscritas || []).length) : null, inscrita: pac ? (a.inscritas || []).some(i => i.pac === pac) : undefined });
const limitePublico = new Map();
function limitado(ip, max = 5) { const t = limitePublico.get(ip); if (!t || Date.now() - t.ini > 3600e3) { limitePublico.set(ip, { n: 1, ini: Date.now() }); return false; } t.n++; return t.n > max; }
const PRAZO_RESPOSTA_MS = () => Number(process.env.PRAZO_RESPOSTA_HORAS || 48) * 3600e3;
function novaSolicitacao(dados) {
  const id = novoId('s');
  const sol = { at: Date.now(), status: 'nova', ...dados };
  sol.prazo = sol.at + PRAZO_RESPOSTA_MS();
  // Pedido direto de quem tem cadastro: vai para o ACS da microárea. Pedidos sigilosos (violência) vão só para a unidade.
  const pac = sol.pac && doc('pacientes', sol.pac);
  const acs = pac && !sol.sigiloso ? acsDaMicroarea(pac.un, pac.microarea) : null;
  if (acs) { sol.acs = acs.id; sol.acsNome = acs.nome; }
  salvarEDifundir('solicitacoes', id, sol);
  notificar(acs ? [acs.id] : enfermeirasDaUnidade(sol.un), { titulo: 'Conecta Pajeú', corpo: sol.sigiloso ? 'Novo pedido de ajuda sigiloso na sua unidade.' : acs ? 'Novo pedido de uma pessoa da sua microárea. Responda em até 48 horas.' : 'Novo pedido de atendimento. Responda em até 48 horas.', url: '/#enfermeira-mensagens' }, sol.sigiloso ? 'high' : 'normal');
  return id;
}
// Informa a cidadã no Portal (com aviso no celular) e, quando há canal configurado e ela autorizou, por WhatsApp ou SMS.
function avisarCidada(u, { pac, tel, sigiloso }, txt, extra) {
  if (pac && doc('pacientes', pac)) acrescentarMensagem(pac, u ? { de: 'equipe', quem: u.nome, funcao: funcao(u), quemId: u.id, txt, ...(extra || {}) } : { de: 'sistema', txt, ...(extra || {}) });
  if (sigiloso) return; // nada fora do Portal em pedidos sigilosos
  tele.avisarExterno(u, pac, tel, txt).catch(() => {});
}
function inscrever(a, pessoa) {
  const ins = a.inscritas || [];
  if (pessoa.pac && ins.some(i => i.pac === pessoa.pac)) return { ok: true, ja: true };
  if (!pessoa.pac && ins.some(i => i.tel && i.tel === pessoa.tel)) return { ok: true, ja: true };
  if (a.vagas && ins.length >= a.vagas) return { ok: false, erro: 'As vagas desta ação acabaram. Procure sua unidade.' };
  ins.push({ ...pessoa, at: Date.now() });
  const { id, ...corpo } = a; corpo.inscritas = ins; salvarEDifundir('acoes', id, corpo);
  return { ok: true };
}

/* ---------- Lembretes automáticos no Portal ---------- */
function lembretes() {
  const t = Date.now();
  for (const p of docs('pedidos')) {
    if (p.status !== 'agendado' || p.lembrete || !(p.quando - t > 0 && p.quando - t < 26 * 3600e3)) continue;
    const pac = doc('pacientes', p.pac); if (!pac) continue;
    const un = unidade(pac.un) || {};
    acrescentarMensagem(p.pac, { de: 'sistema', txt: 'Lembrete: sua consulta por vídeo é ' + fmtRecife(p.quando) + ', na ' + (un.nome || 'sua unidade') + '. Chegue 15 minutos antes e leve seus documentos' + (pac.gestante ? ' e o cartão da gestante' : '') + '.' + (p.confirmado ? '' : ' Confirme sua presença em Início.') });
    const { id, ...b } = p; b.lembrete = t; salvarEDifundir('pedidos', id, b);
  }
  for (const a of docs('acoes')) {
    if (a.status === 'cancelada') continue;
    const ini = inicioAcao(a); if (!(ini - t > 0 && ini - t < 48 * 3600e3)) continue;
    let mudou = false;
    for (const i of a.inscritas || []) if (i.pac && !i.lembrete) { acrescentarMensagem(i.pac, { de: 'sistema', txt: 'Lembrete: a unidade móvel estará em ' + a.local + ' (' + a.municipio + ') ' + fmtRecife(ini) + '. Leve documento com foto e o cartão do SUS.' }); i.lembrete = t; mudou = true; }
    if (mudou) { const { id, ...b } = a; salvarEDifundir('acoes', id, b); }
  }
}

/* ---------- Portal da Mulher ---------- */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const normCodigo = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const hashCodigo = c => crypto.createHash('sha256').update('convite:' + normCodigo(c)).digest('hex');
function pacientePorDocumento(documento) {
  const d = String(documento || '').replace(/\D/g, '');
  if (d.length !== 11 && d.length !== 15) return null;
  return docs('pacientes').find(p => p.cns === d || p.cpf === d) || null;
}
function resumoPortal(u) {
  const p = doc('pacientes', u.paciente); if (!p) throw erro(404, 'Cadastro não encontrado.');
  const un = unidade(p.un) || {};
  const c = conversa(u.paciente);
  // Marca como lidas as mensagens da equipe
  let mudou = false;
  for (const m of c.msgs) if (m.de !== 'mulher' && !m.lidaEm) { m.lidaEm = Date.now(); mudou = true; }
  if (mudou) { gravar('conversas', u.paciente, c); difundir({ tipo: 'put', col: 'conversas', id: u.paciente, body: c }); }
  const consultas = docs('pedidos').filter(x => x.pac === u.paciente && ['fila', 'agendado', 'concluido'].includes(x.status))
    .sort((a, b) => (b.quando || b.criadoEm) - (a.quando || a.criadoEm)).slice(0, 10)
    .map(x => { const esp = x.esp && auth.porId(x.esp); return { id: x.id, linha: LINHAS[x.linha], status: x.status, quando: x.quando || null, confirmado: !!x.confirmado, especialidade: esp ? (esp.area || 'Especialista') : null, criadoEm: x.criadoEm, concluidoEm: x.concluidoEm || null }; });
  const medidas = docs('medidas').filter(m => m.pac === u.paciente).sort((a, b) => b.at - a.at).slice(0, 12).map(m => ({ s: m.s, d: m.d, at: m.at, nivel: m.nivel }));
  const exames = docs('exames').filter(e => e.pac === u.paciente);
  const cuidados = situacaoCuidados(p, exames.filter(e => e.conclusao !== 'aguardando'));
  const examesLiberados = exames.filter(e => e.liberado).sort((a, b) => b.data.localeCompare(a.data)).map(e => ({ id: e.id, tipo: TIPOS_EXAME[e.tipo], data: e.data, conclusao: e.conclusao, resultado: e.resultado, orientacao: e.orientacao, anexo: e.anexo ? { id: e.anexo.id, nome: e.anexo.nome } : null, liberadoEm: e.liberadoEm }));
  const acoes = acoesFuturas(un.ibge).slice(0, 6).map(a => acaoPublica(a, u.paciente));
  const solicitacoes = docs('solicitacoes').filter(x => x.pac === u.paciente && !x.sigiloso).sort((a, b) => b.at - a.at).slice(0, 10).map(x => ({ assunto: ASSUNTOS[x.assunto] || x.assunto, status: x.status, statusNome: STATUS_SOL[x.status] || x.status, at: x.at, prazo: x.prazo || null, acsNome: x.acsNome || null, desfecho: x.status === 'resolvida' ? x.desfecho || '' : '', obs: x.obs || '' }));
  const acs = acsDaMicroarea(p.un, p.microarea);
  return {
    cuidados, exames: examesLiberados, acoes, solicitacoes, assuntos: ASSUNTOS, conteudos: conteudos(),
    nome: p.nome, primeiroNome: p.nome.split(' ')[0],
    gestante: p.gestante ? { semanas: Math.floor((Date.now() - p.gestante.dum) / (7 * 864e5)) } : null,
    monitorarPressao: !!(p.gestante || p.monitorarPA),
    unidade: { id: un.id, nome: un.nome, municipio: un.municipio, telefone: unidadeFicha(un).telefone },
    consultas, medidas, mensagens: c.msgs.slice(-100), sintomas: SINTOMAS_PA, salas: tele.salasDaPaciente(u.paciente),
    agenda: agenda.agendaDaCidada(u.paciente), meuAcs: acs ? { nome: acs.nome, microarea: acs.microarea } : null, prazoHoras: PRAZO_RESPOSTA_MS() / 3600e3
  };
}
function orientacaoPA(nivel, nome, sintomas) {
  if (nivel === 'urgente') return { urg: true, txt: `${nome}, essa pressão está alta e precisa de atendimento agora. Vá à maternidade ou ao pronto-atendimento mais próximo ou ligue 192 (SAMU). Não espere passar. A equipe da sua unidade também foi avisada.` };
  if (nivel === 'atencao') return { urg: false, txt: `A pressão está acima do esperado${sintomas ? ' e você relatou sintomas' : ''}. A equipe da sua unidade foi avisada e vai falar com você hoje. Se aparecer dor de cabeça forte, vista embaçada ou dor na boca do estômago, procure a maternidade ou ligue 192.` };
  return { urg: false, txt: 'Pressão registrada. Está dentro do esperado. Continue medindo como a equipe orientou.' };
}

/* ---------- Telessaúde: salas, gravações cifradas e canais (lib/telessaude.js) ---------- */
const tele = criarTelessaude({ db, auth, json, lerCorpo, lerBruto, erro, auditar, doc, docs, param, stParSet, notificar, acrescentarMensagem, registrarContato, enderecoPublico, podeAcessarPaciente, ehCoord, ehEquipe, novoId, DATA_DIR, difundir, difundirPara, SEG, unidade, funcao, ID_RE, novaSolicitacao });
const agenda = criarAgenda({ db, auth, json, lerCorpo, erro, auditar, doc, docs, unidade, unidadeNoEscopo, solicitacaoNoEscopo, avisarCidada, notificar, enfermeirasDaUnidade, difundir, ID_RE, tele });

/* ---------- Rotas ---------- */
async function rotasPortalPublicas(req, res, p, ip) {
  if (p === '/api/publico' && req.method === 'GET') {
    return json(res, 200, { servico: param('servico_nome') || 'Conecta Pajeú Mulher', conteudos: conteudos(), temasConteudo: TEMAS_CONTEUDO, unidades: unidadesPublicas(), tiposUnidade: TIPOS_ESTABELECIMENTO, contatosMunicipais: contatosMunicipais(), fonteUnidades: FONTE_ESTABELECIMENTOS, acoes: acoesFuturas().slice(0, 12).map(a => acaoPublica(a)), assuntos: ASSUNTOS });
  }
  const ma0 = p.match(/^\/api\/publico\/audio\/([a-z0-9-]{3,40})$/);
  if (ma0 && req.method === 'GET') {
    const c = conteudos().find(x => x.id === ma0[1]);
    const arq = path.join(AUDIO_CT_DIR, ma0[1]);
    if (!c || !c.audio || !fs.existsSync(arq)) return json(res, 404, { erro: 'Áudio não encontrado.' });
    const tam = fs.statSync(arq).size;
    res.writeHead(200, { 'Content-Type': c.audio.tipo, 'Content-Length': tam, 'Accept-Ranges': 'none', 'Cache-Control': 'public, max-age=86400', ...SEG });
    return fs.createReadStream(arq).pipe(res);
  }
  if (p === '/api/publico/solicitacao' && req.method === 'POST') {
    const c = await lerCorpo(req) || {};
    if (c.site) return json(res, 200, { ok: true }); // armadilha para robôs
    if (limitado(ip + ':pedido')) return json(res, 429, { erro: 'Muitos pedidos deste aparelho. Tente de novo mais tarde ou ligue para a sua unidade.' });
    if (!unidade(c.un)) return json(res, 400, { erro: 'Escolha a unidade de saúde mais perto de você.' });
    const nome = String(c.nome || '').trim(); if (nome.length < 2) return json(res, 400, { erro: c.sigiloso ? 'Informe um nome ou apelido para a equipe chamar você.' : 'Informe seu nome.' });
    const tel = telefoneBR(c.tel); if (!tel) return json(res, 400, { erro: 'Informe um celular com DDD para a equipe retornar.' });
    if (!ASSUNTOS[c.assunto]) return json(res, 400, { erro: 'Escolha o assunto.' });
    if (!c.lgpd) return json(res, 400, { erro: 'Para a equipe entrar em contato, é preciso concordar com o uso dos seus dados para este atendimento.' });
    const sig = !!c.sigiloso || c.assunto === 'violencia';
    novaSolicitacao({ un: c.un, nome: nome.slice(0, 120), nasc: dataISO(c.nasc) ? c.nasc : null, tel, assunto: sig ? 'violencia' : c.assunto, obs: String(c.obs || '').slice(0, 1000), horario: String(c.horario || '').slice(0, 120), sigiloso: sig, origem: 'publico', pac: null });
    auditar(null, sig ? 'Pedido de ajuda sigiloso recebido (área pública)' : 'Pedido de atendimento recebido (área pública)', { ip });
    return json(res, 201, { ok: true });
  }
  let mp = p.match(/^\/api\/publico\/acao\/([^/]+)\/inscrever$/);
  if (mp && req.method === 'POST') {
    const c = await lerCorpo(req) || {};
    if (c.site) return json(res, 200, { ok: true });
    if (limitado(ip + ':inscricao', 10)) return json(res, 429, { erro: 'Muitos pedidos deste aparelho. Tente mais tarde.' });
    const a = ID_RE.test(mp[1]) && doc('acoes', mp[1]); if (!a || a.status === 'cancelada') return json(res, 404, { erro: 'Ação não encontrada.' });
    const nome = String(c.nome || '').trim(), tel = telefoneBR(c.tel);
    if (nome.length < 3 || !tel) return json(res, 400, { erro: 'Informe nome e celular com DDD.' });
    if (!c.lgpd) return json(res, 400, { erro: 'É preciso concordar com o uso dos seus dados para a inscrição.' });
    const r = inscrever({ id: mp[1], ...a }, { nome: nome.slice(0, 120), tel, nasc: dataISO(c.nasc) ? c.nasc : null, origem: 'publico' });
    if (!r.ok) return json(res, 409, { erro: r.erro });
    auditar(null, 'Inscrição pública na ação da unidade móvel ' + mp[1], { ip });
    return json(res, 201, { ok: true });
  }
  if (p === '/api/portal/ativar' && req.method === 'POST') {
    if (bloqueado(ip)) return json(res, 429, { erro: 'Muitas tentativas. Espere 10 minutos e tente de novo.' });
    const c = await lerCorpo(req) || {};
    const pac = pacientePorDocumento(c.documento);
    const conv = stConvGet.get(hashCodigo(c.codigo));
    const ok = pac && conv && conv.paciente === pac.id && !conv.usado && conv.expira > Date.now() && pac.nasc === c.nascimento;
    if (!ok) { falhou(ip); auditar(null, 'Ativação do Portal recusada', { ip }); return json(res, 400, { erro: 'Os dados não conferem ou o código expirou. Confira o CNS ou CPF, a data de nascimento e o código, ou peça um novo código na sua unidade.' }); }
    if (!c.senha || String(c.senha).length < 6) return json(res, 400, { erro: 'A senha precisa de pelo menos 6 caracteres.' });
    let cid = auth.cidadaDoPaciente(pac.id);
    if (cid) { auth.trocarSenha(cid.id, c.senha, false); auth.definirAtivo(cid.id, true); }
    else cid = auth.criarUsuario({ login: 'cid-' + pac.id.toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 30) + '-' + crypto.randomBytes(2).toString('hex'), nome: pac.nome, perfil: 'cidada', senha: c.senha, paciente: pac.id });
    stConvUsar.run(Date.now(), conv.hash);
    const pc = doc('pacientes', pac.id); pc.portal = { status: 'ativo', ativadoEm: Date.now() }; salvarEDifundir('pacientes', pac.id, pc);
    const conta = auth.conferirCidada(pac.id, c.senha); const s = auth.iniciarSessao(conta);
    tentativas.delete(ip); auditar(s.usuario, 'Ativou o acesso ao Portal da Mulher', { paciente: pac.id, ip });
    acrescentarMensagem(pac.id, { de: 'sistema', txt: 'Acesso ao Portal da Mulher ativado. Por aqui você recebe os avisos da equipe da sua unidade, pede atendimento e acompanha sua agenda' + (pac.gestante ? ', e envia sua pressão' : '') + '.' });
    return json(res, 200, { usuario: s.usuario }, { 'Set-Cookie': cookieSessao(req, s.token, s.maxAge) });
  }
  if (p === '/api/portal/entrar' && req.method === 'POST') {
    if (bloqueado(ip)) return json(res, 429, { erro: 'Muitas tentativas. Espere 10 minutos e tente de novo.' });
    const c = await lerCorpo(req) || {};
    // CNS, CPF ou e-mail (contas do Portal com e-mail usam o login "cid:e-mail")
    const doc0 = String(c.documento || '').trim().toLowerCase();
    let conta = null;
    if (doc0.includes('@')) { const x = auth.conferirLogin('cid:' + doc0, c.senha); conta = x && x.perfil === 'cidada' && x.paciente && doc('pacientes', x.paciente) ? x : null; }
    else { const pac = pacientePorDocumento(c.documento); conta = pac && auth.conferirCidada(pac.id, c.senha); }
    if (!conta) { falhou(ip); auditar(null, 'Login no Portal recusado', { ip }); return json(res, 401, { erro: 'CNS, CPF, e-mail ou senha incorretos.' }); }
    const s = auth.iniciarSessao(conta); tentativas.delete(ip); auditar(s.usuario, 'Entrou no Portal da Mulher', { paciente: conta.paciente, ip });
    return json(res, 200, { usuario: s.usuario }, { 'Set-Cookie': cookieSessao(req, s.token, s.maxAge) });
  }
  return null;
}

async function rotasPortal(req, res, p, u, ip, url) {
  if (p === '/api/portal' && req.method === 'GET') return json(res, 200, resumoPortal(u));
  if (await agenda.rotasPortal(req, res, p, u, ip)) return;
  if (p === '/api/portal/solicitacao' && req.method === 'POST') {
    const c = await lerCorpo(req) || {};
    if (!ASSUNTOS[c.assunto]) return json(res, 400, { erro: 'Escolha o assunto.' });
    const pac = doc('pacientes', u.paciente);
    const sig = !!c.sigiloso || c.assunto === 'violencia';
    const tel = c.telSeguro ? telefoneBR(c.telSeguro) : pac.tel;
    if (c.telSeguro && !tel) return json(res, 400, { erro: 'Telefone inválido: use DDD + número.' });
    novaSolicitacao({ un: pac.un, pac: u.paciente, nome: pac.nome, nasc: pac.nasc, tel: tel || null, assunto: sig ? 'violencia' : c.assunto, obs: String(c.obs || '').slice(0, 1000), horario: String(c.horario || '').slice(0, 120), sigiloso: sig, origem: 'portal' });
    auditar(u, sig ? 'Pediu ajuda sigilosa pelo Portal' : 'Pediu atendimento pelo Portal', { paciente: u.paciente, ip });
    return json(res, 201, { ok: true });
  }
  let ma = p.match(/^\/api\/portal\/acao\/([^/]+)\/(inscrever|cancelar)$/);
  if (ma && req.method === 'POST') {
    const a = ID_RE.test(ma[1]) && doc('acoes', ma[1]); if (!a || a.status === 'cancelada') return json(res, 404, { erro: 'Ação não encontrada.' });
    const pac = doc('pacientes', u.paciente);
    if (ma[2] === 'cancelar') { a.inscritas = (a.inscritas || []).filter(i => i.pac !== u.paciente); salvarEDifundir('acoes', ma[1], a); auditar(u, 'Cancelou inscrição na unidade móvel', { paciente: u.paciente, ip }); return json(res, 200, { ok: true }); }
    const r = inscrever({ id: ma[1], ...a }, { pac: u.paciente, nome: pac.nome, tel: pac.tel || null, nasc: pac.nasc, origem: 'portal' });
    if (!r.ok) return json(res, 409, { erro: r.erro });
    auditar(u, 'Inscreveu-se na ação da unidade móvel', { paciente: u.paciente, ip });
    return json(res, 200, { ok: true });
  }
  ma = p.match(/^\/api\/portal\/anexo\/([a-z0-9]+)$/);
  if (ma && req.method === 'GET') {
    const ex = docs('exames').find(e => e.pac === u.paciente && e.liberado && e.anexo && e.anexo.id === ma[1]);
    const daConversa = !ex && conversa(u.paciente).msgs.some(x => x.audio && x.audio.id === ma[1]);
    const a = (ex || daConversa) && stAnxGet.get(ma[1]);
    if (!a) return json(res, 404, { erro: 'Arquivo não encontrado.' });
    if (ex) auditar(u, 'Abriu o resultado de exame no Portal', { paciente: u.paciente, ip });
    res.writeHead(200, { 'Content-Type': a.tipo, 'Content-Length': a.tamanho, 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(a.nome)}`, 'Cache-Control': 'private, no-store', ...SEG });
    return fs.createReadStream(path.join(ANEXOS_DIR, a.id)).pipe(res);
  }
  // Regra do serviço: só a equipe envia mensagens. A cidadã pede atendimento (agenda ou pedido direto ao ACS).
  if ((p === '/api/portal/audio' || p === '/api/portal/mensagem') && req.method === 'POST') return json(res, 403, { erro: 'O Portal não envia mensagens para a equipe. Para falar com a unidade, peça um horário na agenda ou faça um pedido ao seu agente de saúde em "Pedir atendimento".' });
  if (p === '/api/portal/pressao' && req.method === 'POST') {
    const c = await lerCorpo(req) || {}; const s = Number(c.s), d = Number(c.d);
    if (!(s >= 60 && s <= 260 && d >= 30 && d <= 160 && d < s)) return json(res, 400, { erro: 'Esses números parecem trocados ou fora do normal. Meça de novo: o primeiro número (máxima) é maior que o segundo (mínima).' });
    const sint = (Array.isArray(c.sintomas) ? c.sintomas : []).filter(x => SINTOMAS_PA.includes(x));
    const nivel = classificarPA(s, d, sint.length > 0);
    const mid = novoId('m');
    salvarEDifundir('medidas', mid, { pac: u.paciente, s, d, at: Date.now(), nivel, sintoma: sint.join(', '), origem: 'portal' });
    if (nivel !== 'ok') { salvarEDifundir('alertas', novoId('a'), { pac: u.paciente, medida: mid, nivel, s, d, sintoma: sint.join(', '), at: Date.now(), status: 'aberto' }); const pc0 = doc('pacientes', u.paciente); notificar(enfermeirasDaUnidade(pc0.un), { titulo: 'Conecta Pajeú Mulher', corpo: nivel === 'urgente' ? 'Alerta URGENTE de pressão na sua unidade.' : 'Alerta de pressão na sua unidade: contato hoje.', url: '/#enfermeira-alertas' }, nivel === 'urgente' ? 'high' : 'normal'); }
    const pac = doc('pacientes', u.paciente); const o = orientacaoPA(nivel, pac.nome.split(' ')[0], sint.length > 0);
    acrescentarMensagem(u.paciente, { de: 'sistema', txt: `Pressão enviada: ${s}/${d}.` + (sint.length ? ' Sintomas: ' + sint.join(', ').toLowerCase() + '.' : '') + '\n' + o.txt, urg: o.urg });
    auditar(u, `Enviou pressão ${s}/${d} pelo Portal` + (nivel !== 'ok' ? ` (alerta ${nivel === 'urgente' ? 'urgente' : 'de atenção'})` : ''), { paciente: u.paciente, ip });
    return json(res, 200, { nivel, orientacao: o.txt });
  }
  const m = p.match(/^\/api\/portal\/confirmar\/([^/]+)$/);
  if (m && req.method === 'POST') {
    const ped = ID_RE.test(m[1]) && doc('pedidos', m[1]);
    if (!ped || ped.pac !== u.paciente || ped.status !== 'agendado') return json(res, 404, { erro: 'Consulta não encontrada.' });
    ped.confirmado = true; ped.confirmadoEm = Date.now(); salvarEDifundir('pedidos', m[1], ped);
    acrescentarMensagem(u.paciente, { de: 'sistema', txt: 'Você confirmou presença na consulta.' });
    auditar(u, 'Confirmou a consulta pelo Portal', { paciente: u.paciente, ip });
    return json(res, 200, { ok: true });
  }
  return json(res, 404, { erro: 'Rota não encontrada.' });
}

// Rotas que continuam abertas durante o bloqueio por prazo vencido (para responder às demandas)
function liberadoNoBloqueio(p, metodo) {
  if (metodo === 'GET' && ['/api/config', '/api/estado', '/api/pendencias', '/api/agenda', '/api/canais', '/api/push/chave'].includes(p)) return true;
  if (/^\/api\/agenda\/agendamentos\/ag[a-f0-9]{14}\/(confirmar|indeferir|reagendar|pedido)$/.test(p) && metodo === 'POST') return true;
  if (/^\/api\/doc\/solicitacoes\/[^/]+$/.test(p) && ['PUT', 'GET'].includes(metodo)) return true;
  if (/^\/api\/contato\/[^/]+\/(mensagem|registro|sms|whatsapp|ligar)$/.test(p) && metodo === 'POST') return true;
  if (p === '/api/auditoria' && metodo === 'POST') return true;
  return false;
}
async function api(req, res, url, u) {
  const p = url.pathname, ip = ipDe(req);
  if (p === '/api/saude') return json(res, 200, { ok: true, versao: VERSAO, versaoDemo: MODO_DEMO, clientes: clientes.size });
  if (await tele.rotasPublicas(req, res, p, url, u, ip)) return;

  if (p === '/api/entrar' && req.method === 'POST') {
    if (bloqueado(ip)) return json(res, 429, { erro: 'Muitas tentativas. Espere 10 minutos e tente de novo.' });
    const c = await lerCorpo(req) || {};
    const r = auth.entrar(c.login, c.senha);
    if (!r || r.usuario.perfil === 'cidada') { if (r) auth.sair(r.token); falhou(ip); auditar(null, 'Tentativa de login recusada: ' + String(c.login || '').slice(0, 40), { ip }); return json(res, 401, { erro: 'Login ou senha incorretos.' }); }
    tentativas.delete(ip); auditar(r.usuario, 'Entrou no sistema', { ip });
    return json(res, 200, { usuario: r.usuario }, { 'Set-Cookie': cookieSessao(req, r.token, r.maxAge) });
  }
  const pub = await rotasPortalPublicas(req, res, p, ip); if (pub !== null) return;
  if (!u) return json(res, 401, { erro: 'Faça login.' });
  if (p === '/api/sair' && req.method === 'POST') {
    auth.sair(lerCookie(req, COOKIE)); auditar(u, 'Saiu do sistema', { ip, paciente: u.paciente });
    return json(res, 200, { ok: true }, { 'Set-Cookie': cookieSessao(req, '', 0) });
  }
  if (p === '/api/eu') return json(res, 200, { usuario: u });
  if (p === '/api/eu/senha' && req.method === 'POST') {
    const c = await lerCorpo(req) || {};
    if (!auth.conferir(u.id, c.atual)) return json(res, 400, { erro: 'A senha atual não confere.' });
    auth.trocarSenha(u.id, c.nova); auditar(u, 'Trocou a própria senha', { ip, paciente: u.paciente });
    if (u.login === 'admin') { try { fs.unlinkSync(path.join(DATA_DIR, 'senha-inicial-admin.txt')); } catch {} }
    const s = auth.sessaoPara(u.id);
    return json(res, 200, { ok: true }, { 'Set-Cookie': cookieSessao(req, s.token, s.maxAge) });
  }
  if (p === '/api/push/chave' && req.method === 'GET') return json(res, 200, { chave: param('vapid_publica'), ativo: stPushContar.get(u.id).n > 0 });
  if (p === '/api/push/assinar' && req.method === 'POST') {
    const c = await lerCorpo(req) || {}; const k = c.keys || {};
    if (!/^https:\/\//.test(c.endpoint || '') || !k.p256dh || !k.auth) return json(res, 400, { erro: 'Assinatura de notificação inválida.' });
    stPushIns.run(String(c.endpoint).slice(0, 1000), u.id, String(k.p256dh), String(k.auth), Date.now());
    auditar(u, 'Ativou avisos no celular', { ip, paciente: u.paciente });
    return json(res, 200, { ok: true });
  }
  if (p === '/api/push/cancelar' && req.method === 'POST') { const c = await lerCorpo(req) || {}; if (c.endpoint) stPushDel.run(String(c.endpoint)); return json(res, 200, { ok: true }); }
  if (p === '/api/eventos' && req.method === 'GET') {
    if (u.trocarSenha) return json(res, 403, { erro: 'Troque a senha inicial antes de continuar.', trocarSenha: true });
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no', ...SEG });
    res.write('retry: 3000\n\n'); const c = { res, filtro: filtroDe(u), cidada: u.perfil === 'cidada', userId: u.id }; clientes.add(c);
    req.on('close', () => clientes.delete(c));
    return;
  }
  if (u.perfil !== 'cidada' && !u.trocarSenha) {
    // Prazo de resposta: com demanda vencida, o usuário só consegue responder às demandas
    const venc = agenda.vencidasDe(u);
    if (venc.length && !liberadoNoBloqueio(p, req.method)) return json(res, 423, { erro: `Há ${venc.length} pedido(s) de cidadãs sem resposta há mais de ${PRAZO_RESPOSTA_MS() / 3600e3} horas. Responda antes de continuar.`, bloqueio: true, vencidas: venc.length });
    if (await agenda.rotas(req, res, p, u, ip, url)) return;
  }
  if (!u.trocarSenha && await tele.rotas(req, res, p, u, ip, url)) return;
  if (u.perfil === 'cidada') return rotasPortal(req, res, p, u, ip, url);
  if (u.trocarSenha) return json(res, 403, { erro: 'Troque a senha inicial antes de continuar.', trocarSenha: true });

  /* ----- Equipe ----- */
  if (p === '/api/config' && req.method === 'GET') {
    const profissionais = {};
    for (const x of auth.listarEquipe()) if (x.ativo && x.perfil !== 'admin') profissionais[x.id] = { nome: x.nome, perfil: x.perfil, unidade: x.unidade, cns: x.cns, cbo: x.cbo, area: x.area, vinculo: x.vinculo, linhas: x.linhas, microarea: x.microarea, municipio: x.municipio };
    const lediMun = {}; for (const [ibge, nome] of municipios()) lediMun[ibge] = { municipio: nome, configurado: !!configPec(ibge) };
    const v = versaoLedi();
    return json(res, 200, {
      versao: VERSAO, versaoDemo: MODO_DEMO, contasTeste: process.env.CONTAS_TESTE === '1', servico: param('servico_nome') || 'Conecta Pajeú Mulher', enderecoPublico: enderecoPublico(), unidades: Object.fromEntries(unidades().map(x => [x.id, x])),
      profissionais, perfis: Object.fromEntries(Object.entries(PERFIS_INFO).filter(([k]) => k !== 'cidada').map(([k, v]) => [k, { nome: v.nome, escopo: v.escopo, ui: v.ui, agenda: !!v.agenda, clinico: !!v.clinico }])), linhas: LINHAS, sintomas: SINTOMAS_PA, tiposExame: TIPOS_EXAME, assuntos: ASSUNTOS, servicosAcao: SERVICOS_ACAO, fhir: !!FHIR_URL,
      ledi: { versao: `${v.major}.${v.minor}.${v.revision}`, municipios: lediMun, remetenteOk: cnpjValido(param('ledi_cnpj')) && !!param('ledi_razao_social') }
    });
  }
  if (p === '/api/estado' && req.method === 'GET') return json(res, 200, estado(u));
  let m = p.match(/^\/api\/doc\/([a-z]+)\/([^/]+)$/);
  if (m) {
    const [, col, id] = m;
    if (!COLS.includes(col) || !ID_RE.test(id)) return json(res, 400, { erro: 'Coleção ou identificador inválido.' });
    if (req.method === 'PUT') {
      const corpo = await lerCorpo(req);
      if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return json(res, 400, { erro: 'O documento deve ser um objeto JSON.' });
      let final;
      try { final = validarDoc(u, col, id, corpo); }
      catch (e) { if (e.status === 403) auditar(u, `Gravação negada em ${col}/${id}`, { alvo: `${col}/${id}`, ip }); throw e; }
      gravar(col, id, final);
      auditar(u, `Gravou ${col}`, { alvo: `${col}/${id}`, paciente: pacDe(col, id, final), ip });
      difundir({ tipo: 'put', col, id, body: final, origem: req.headers['x-cliente'] || '' });
      return json(res, 200, { ok: true, doc: final });
    }
    if (req.method === 'DELETE') {
      const antes = doc(col, id);
      if (col === 'conversas' || col === 'contatos' || !antes || !(ESCRITA[u.perfil] && ESCRITA[u.perfil].has(col)) || !filtroDe(u)(col, id, antes)) return json(res, 403, { erro: 'Seu perfil não pode apagar este registro.' });
      stDel.run(col, id); auditar(u, `Apagou ${col}`, { alvo: `${col}/${id}`, paciente: pacDe(col, id, antes), ip });
      difundir({ tipo: 'del', col, id, body: antes, origem: req.headers['x-cliente'] || '' });
      return json(res, 200, { ok: true });
    }
    if (req.method === 'GET') { const b = doc(col, id); return b && filtroDe(u)(col, id, b) ? json(res, 200, b) : json(res, 404, { erro: 'Não encontrado.' }); }
  }

  /* ----- Contato com a paciente ----- */
  m = p.match(/^\/api\/contato\/([^/]+)\/audio$/);
  if (m && req.method === 'POST') {
    const pac = m[1];
    if (!ID_RE.test(pac) || !podeAcessarPaciente(u, pac) || !servicoLocal(u)) return json(res, 403, { erro: 'Sem acesso a esta paciente.' });
    const audio = await salvarAudioPaciente(req, url, pac, u.id);
    acrescentarMensagem(pac, { de: 'equipe', quem: u.nome, funcao: funcao(u), quemId: u.id, txt: 'Mensagem de voz', audio });
    registrarContato(u, pac, { canal: 'portal', desfecho: 'Mensagem de voz enviada' });
    auditar(u, 'Enviou mensagem de voz à paciente pelo Portal', { paciente: pac, ip });
    return json(res, 200, { ok: true });
  }
  m = p.match(/^\/api\/contato\/([^/]+)\/(mensagem|registro|video|lida)$/);
  if (m && req.method === 'POST') {
    const [, pac, acao] = m;
    if (!ID_RE.test(pac) || !podeAcessarPaciente(u, pac)) return json(res, 403, { erro: 'Sem acesso a esta paciente.' });
    const c = await lerCorpo(req) || {};
    if (acao === 'mensagem') {
      const txt = String(c.txt || '').trim().slice(0, 2000);
      if (!txt) return json(res, 400, { erro: 'Escreva a mensagem.' });
      acrescentarMensagem(pac, { de: 'equipe', quem: u.nome, funcao: funcao(u), quemId: u.id, txt });
      registrarContato(u, pac, { canal: 'portal', desfecho: 'Mensagem enviada', obs: txt.slice(0, 200) });
      auditar(u, 'Enviou mensagem à paciente pelo Portal', { paciente: pac, ip });
      return json(res, 200, { ok: true });
    }
    if (acao === 'video') {
      const r = await tele.salaImediata(u, pac, { sms: !!c.sms, whatsapp: !!c.whatsapp });
      registrarContato(u, pac, { canal: 'video', desfecho: 'Teleconsulta aberta (sala ' + r.id + ')' });
      auditar(u, 'Abriu teleconsulta com a paciente (sala ' + r.id + ')', { paciente: pac, ip });
      return json(res, 200, r);
    }
    if (acao === 'lida') {
      const cv = conversa(pac); cv.aguardando = false; salvarEDifundir('conversas', pac, cv);
      return json(res, 200, { ok: true });
    }
    // registro de contato feito por WhatsApp, ligação, SMS ou presencial
    if (!CANAIS[c.canal] || c.canal === 'portal') return json(res, 400, { erro: 'Canal de contato inválido.' });
    const k = registrarContato(u, pac, { canal: c.canal, desfecho: String(c.desfecho || '').slice(0, 120), obs: String(c.obs || '').slice(0, 500), alerta: c.alerta && ID_RE.test(c.alerta) ? c.alerta : undefined });
    auditar(u, `Registrou contato (${CANAIS[c.canal]}): ${k.desfecho}`, { paciente: pac, ip });
    return json(res, 200, k);
  }
  m = p.match(/^\/api\/pacientes\/([^/]+)\/(convite|portal)$/);
  if (m && req.method === 'POST') {
    const [, pac, acao] = m;
    if (!ID_RE.test(pac) || !podeAcessarPaciente(u, pac) || !servicoLocal(u)) return json(res, 403, { erro: 'Sem permissão.' });
    const pc = doc('pacientes', pac);
    if (acao === 'convite') {
      if (!pc.nasc || (!pc.cns && !pc.cpf)) return json(res, 400, { erro: 'Complete o cadastro (CNS ou CPF e data de nascimento) antes de convidar.' });
      stConvAnular.run(Date.now(), pac);
      const bytes = crypto.randomBytes(8); const codigo = Array.from(bytes, b => ALFABETO[b % ALFABETO.length]).join('');
      const expira = Date.now() + 7 * 864e5;
      stConvIns.run(hashCodigo(codigo), pac, expira, Date.now(), u.id);
      if (!pc.portal || pc.portal.status !== 'ativo') { pc.portal = { status: 'convidada', convidadaEm: Date.now(), expira }; salvarEDifundir('pacientes', pac, pc); }
      auditar(u, 'Gerou código de acesso ao Portal', { paciente: pac, ip });
      return json(res, 200, { codigo: codigo.slice(0, 4) + '-' + codigo.slice(4), expira });
    }
    // portal: desativar o acesso
    const conta = auth.cidadaDoPaciente(pac);
    if (conta) auth.definirAtivo(conta.id, false);
    stConvAnular.run(Date.now(), pac);
    pc.portal = { status: 'bloqueado', em: Date.now() }; salvarEDifundir('pacientes', pac, pc);
    auditar(u, 'Bloqueou o acesso da paciente ao Portal', { paciente: pac, ip });
    return json(res, 200, { ok: true });
  }

  /* ----- Anexos (fotos de exames, cartão da gestante, laudos) ----- */
  if (p === '/api/anexos' && req.method === 'POST') {
    const pac = url.searchParams.get('pac'); const tipo = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    if (!ID_RE.test(pac || '') || !podeAcessarPaciente(u, pac) || !(servicoLocal(u) || u.perfil === 'especialista')) return json(res, 403, { erro: 'Sem acesso a esta paciente.' });
    if (!TIPOS_ANEXO.test(tipo)) return json(res, 415, { erro: 'Envie foto (JPG, PNG, WEBP, HEIC) ou PDF.' });
    const dados = await lerBruto(req, MAX_ANEXO);
    if (!dados.length) return json(res, 400, { erro: 'Arquivo vazio.' });
    const id = novoId('x', 10); const nome = String(url.searchParams.get('nome') || 'anexo').replace(/[\\/\0]/g, '_').slice(0, 120);
    fs.writeFileSync(path.join(ANEXOS_DIR, id), dados, { mode: 0o600 });
    stAnxIns.run(id, pac, nome, tipo, dados.length, Date.now(), u.id);
    auditar(u, 'Anexou arquivo: ' + nome, { paciente: pac, ip });
    return json(res, 201, { id, nome, tipo, tamanho: dados.length });
  }
  m = p.match(/^\/api\/anexos\/([a-z0-9]+)$/);
  if (m && req.method === 'GET') {
    const a = stAnxGet.get(m[1]);
    if (!a || !podeAcessarPaciente(u, a.paciente)) return json(res, 404, { erro: 'Anexo não encontrado.' });
    auditar(u, 'Abriu anexo: ' + a.nome, { paciente: a.paciente, ip });
    res.writeHead(200, { 'Content-Type': a.tipo, 'Content-Length': a.tamanho, 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(a.nome)}`, 'Cache-Control': 'private, no-store', ...SEG });
    return fs.createReadStream(path.join(ANEXOS_DIR, a.id)).pipe(res);
  }

  /* ----- Auditoria ----- */
  if (p === '/api/auditoria') {
    if (req.method === 'POST') { const c = await lerCorpo(req) || {}; if (c.acao) auditar(u, String(c.acao).slice(0, 200), { paciente: c.pac && ID_RE.test(c.pac) ? c.pac : null, ip }); return json(res, 200, { ok: true }); }
    if (!ehCoord(u)) return json(res, 403, { erro: 'Só a coordenação vê o registro de acessos.' });
    const lim = Math.min(2000, Number(url.searchParams.get('limite')) || 300);
    return json(res, 200, stAudLer.all(lim));
  }

  /* ----- Gestão: usuários, unidades, integrações ----- */
  // Funções (perfis) e códigos (usuários, CNES, INE, CBO, microáreas, integrações): só a administração
  if (p.startsWith('/api/usuarios') || p.startsWith('/api/unidades') || p.startsWith('/api/integracoes')) {
    if (!ehAdmin(u)) return json(res, 403, { erro: 'Só a administração do sistema inclui, exclui ou altera funções, usuários e códigos.' });
  }
  if (p.startsWith('/api/conteudos') && !(ehCoord(u) || u.perfil === 'secretario')) return json(res, 403, { erro: 'Só a coordenação e a secretaria revisam os conteúdos.' });
  if (p === '/api/conteudos' && req.method === 'GET') return json(res, 200, conteudos(false));
  m = p.match(/^\/api\/conteudos\/([a-z0-9-]{3,40})$/);
  if (m && req.method === 'PUT') {
    const c = await lerCorpo(req) || {};
    const titulo = String(c.titulo || '').trim(), resumo = String(c.resumo || '').trim();
    const corpo = limparCorpo(c.corpo);
    const antes = conteudoBruto(m[1]) || {};
    if (titulo.length < 3 || !corpo.length) return json(res, 400, { erro: 'Informe o título e o texto.' });
    stCtSet.run(m[1], JSON.stringify({ titulo: titulo.slice(0, 120), resumo: resumo.slice(0, 200), corpo, ativo: c.ativo !== false, autoria: String(c.autoria || '').trim().slice(0, 160), audio: antes.audio, tema: 'tema' in c ? limparTema(c.tema) : antes.tema, fontes: 'fontes' in c ? limparFontes(c.fontes) : antes.fontes }), c.revisado ? u.nome : null, c.revisado ? Date.now() : null, Date.now());
    auditar(u, (c.revisado ? 'Revisou' : 'Editou') + ' o conteúdo educativo "' + titulo.slice(0, 60) + '"', { ip });
    return json(res, 200, conteudos(false).find(x => x.id === m[1]));
  }
  m = p.match(/^\/api\/conteudos\/([a-z0-9-]{3,40})\/audio$/);
  if (m && (req.method === 'POST' || req.method === 'DELETE')) {
    const atual = conteudos(false).find(x => x.id === m[1]);
    if (!atual) return json(res, 404, { erro: 'Conteúdo não encontrado.' });
    const bruto = conteudoBruto(m[1]);
    const base = { titulo: atual.titulo, resumo: atual.resumo || '', corpo: atual.corpo, ativo: atual.ativo !== false, autoria: atual.autoria || '', tema: bruto && bruto.tema, fontes: bruto && bruto.fontes };
    fs.mkdirSync(AUDIO_CT_DIR, { recursive: true });
    const arq = path.join(AUDIO_CT_DIR, m[1]);
    let audio;
    if (req.method === 'POST') {
      const tipo = tipoAudio(req);
      if (!TIPOS_AUDIO.test(tipo)) return json(res, 415, { erro: 'Envie o áudio em MP3, M4A, OGG, WEBM ou WAV.' });
      const dados = await lerBruto(req, 12 * 1024 * 1024);
      if (dados.length < 200) return json(res, 400, { erro: 'Arquivo de áudio vazio.' });
      fs.writeFileSync(arq, dados);
      audio = { tipo, tamanho: dados.length, at: Date.now() };
    } else { try { fs.unlinkSync(arq); } catch {} }
    // o áudio não muda o texto: a revisão continua valendo
    stCtSet.run(m[1], JSON.stringify({ ...base, audio }), bruto ? bruto.revisadoPor : null, bruto ? bruto.revisadoEm : null, Date.now());
    auditar(u, (audio ? 'Enviou o áudio' : 'Removeu o áudio') + ' do conteúdo "' + atual.titulo.slice(0, 60) + '"', { ip });
    return json(res, 200, conteudos(false).find(x => x.id === m[1]));
  }
  if (p === '/api/usuarios') {
    if (req.method === 'GET') return json(res, 200, auth.listarEquipe());
    if (req.method === 'POST') {
      const c = await lerCorpo(req) || {};
      if (!PERFIS_EQUIPE.includes(c.perfil)) return json(res, 400, { erro: 'Perfil inválido.' });
      if (c.perfil === 'admin' && u.perfil !== 'admin') return json(res, 403, { erro: 'Só a administração cria administradores.' });
      if (naUnidade({ perfil: c.perfil }) && !unidade(c.unidade)) return json(res, 400, { erro: 'Escolha a unidade de saúde do profissional.' });
      const novo = auth.criarUsuario({ ...c, unidade: naUnidade({ perfil: c.perfil }) ? c.unidade : null, trocarSenha: true });
      auditar(u, `Criou o usuário ${novo.login} (${novo.perfil})`, { ip });
      return json(res, 201, novo);
    }
  }
  m = p.match(/^\/api\/usuarios\/([a-z0-9]+)$/);
  if (m && req.method === 'PUT') {
    const alvo = auth.porId(m[1]); if (!alvo || alvo.perfil === 'cidada') return json(res, 404, { erro: 'Usuário não encontrado.' });
    if (alvo.perfil === 'admin' && u.perfil !== 'admin') return json(res, 403, { erro: 'Só a administração altera administradores.' });
    const c = await lerCorpo(req) || {};
    if (typeof c.ativo === 'boolean') { if (alvo.id === u.id && !c.ativo) return json(res, 400, { erro: 'Você não pode desativar a si mesmo.' }); auth.definirAtivo(alvo.id, c.ativo); auditar(u, `${c.ativo ? 'Reativou' : 'Desativou'} o usuário ${alvo.login}`, { ip }); }
    if (c.senha) { auth.trocarSenha(alvo.id, c.senha, true); auditar(u, `Redefiniu a senha de ${alvo.login}`, { ip }); }
    if (c.dados) {
      const perfilFinal = (c.dados && c.dados.perfil) || alvo.perfil;
      if (perfilFinal === 'admin' && u.perfil !== 'admin') return json(res, 403, { erro: 'Só a administração cria administradores.' });
      if (naUnidade({ perfil: perfilFinal }) && c.dados.unidade !== undefined && !unidade(c.dados.unidade)) return json(res, 400, { erro: 'Unidade inválida.' });
      auth.atualizar(alvo.id, c.dados); auditar(u, `Atualizou o cadastro de ${alvo.login}`, { ip });
    }
    difundir({ tipo: 'config' });
    return json(res, 200, auth.porId(alvo.id));
  }
  if (p === '/api/unidades' && req.method === 'POST') {
    const c = await lerCorpo(req) || {}; const v = validarUnidade(c);
    const id = novoId('un', 4); stUnIns.run(id, v.nome, v.municipio, v.ibge, v.cnes, v.ine, v.telefone, Date.now());
    auditar(u, `Cadastrou a unidade ${v.nome} (${v.municipio})`, { ip }); difundir({ tipo: 'config' });
    return json(res, 201, unidade(id));
  }
  m = p.match(/^\/api\/unidades\/([a-z0-9]+)$/);
  if (m && req.method === 'PUT') {
    const atual = unidade(m[1]); if (!atual) return json(res, 404, { erro: 'Unidade não encontrada.' });
    const c = await lerCorpo(req) || {}; const v = validarUnidade({ ...atual, ...c });
    stUnUpd.run(v.nome, v.municipio, v.ibge, v.cnes, v.ine, v.telefone, c.ativo === false ? 0 : 1, m[1]);
    auditar(u, `Atualizou a unidade ${v.nome}`, { ip }); difundir({ tipo: 'config' });
    return json(res, 200, unidade(m[1]));
  }
  if (p === '/api/integracoes' && req.method === 'GET') {
    const pec = [...municipios()].map(([ibge, nome]) => { const c = configPec(ibge); return { ibge, municipio: nome, configurado: !!c, origem: c ? c.origem : null, url: c ? c.url : null, usuario: c ? c.usuario : null }; });
    return json(res, 200, { pec, ledi: { contraChave: param('ledi_contra_chave') || 'CONECTA-PAJEU-MULHER', uuidInstalacao: param('ledi_uuid_instalacao'), cnpj: param('ledi_cnpj') || '', razaoSocial: param('ledi_razao_social') || '' }, servico: param('servico_nome') || '', enderecoPublico: param('endereco_publico') || '', enderecoDetectado: param('endereco_detectado') || '', fhir: { configurado: !!FHIR_URL, url: FHIR_URL_PUBLICA || FHIR_URL || null }, canais: tele.resumoCanais() });
  }
  if (p === '/api/integracoes/geral' && req.method === 'PUT') {
    const c = await lerCorpo(req) || {};
    const end = String(c.enderecoPublico || '').trim().replace(/\/+$/, '');
    if (end && !/^https?:\/\/[^\s/]+(\/[^\s]*)?$/.test(end)) return json(res, 400, { erro: 'Endereço público inválido. Ex.: https://conecta.consorcio.pe.gov.br' });
    stParSet.run('servico_nome', String(c.servico || '').trim().slice(0, 80)); stParSet.run('endereco_publico', end);
    auditar(u, 'Atualizou os dados do serviço', { ip }); difundir({ tipo: 'config' });
    return json(res, 200, { ok: true });
  }
  if (p === '/api/integracoes/ledi' && req.method === 'PUT') {
    const c = await lerCorpo(req) || {};
    const cnpj = String(c.cnpj || '').replace(/\D/g, '');
    if (!cnpjValido(cnpj)) return json(res, 400, { erro: 'CNPJ inválido.' });
    if (!c.razaoSocial || String(c.razaoSocial).trim().length < 3) return json(res, 400, { erro: 'Informe a razão social.' });
    stParSet.run('ledi_cnpj', cnpj); stParSet.run('ledi_razao_social', String(c.razaoSocial).trim().slice(0, 120));
    if (c.contraChave) stParSet.run('ledi_contra_chave', String(c.contraChave).trim().slice(0, 60));
    if (c.servico !== undefined) stParSet.run('servico_nome', String(c.servico).trim().slice(0, 80));
    auditar(u, 'Atualizou a identificação do sistema no LEDI', { ip }); difundir({ tipo: 'config' });
    return json(res, 200, { ok: true });
  }
  m = p.match(/^\/api\/integracoes\/pec\/(\d{7})(\/testar)?$/);
  if (m) {
    const ibge = m[1];
    if (!municipios().has(ibge)) return json(res, 404, { erro: 'Cadastre uma unidade deste município primeiro.' });
    if (m[2] && req.method === 'POST') {
      const cfg = configPec(ibge); if (!cfg) return json(res, 409, { erro: 'PEC não configurado.' });
      const r = await testarLogin(cfg); auditar(u, `Testou a conexão com o PEC (${ibge}): ${r.ok ? 'ok' : 'falhou'}`, { ip });
      return json(res, 200, r);
    }
    if (req.method === 'PUT') {
      const c = await lerCorpo(req) || {};
      const url2 = String(c.url || '').trim().replace(/\/+$/, '');
      if (!/^https?:\/\/[^\s]+$/.test(url2)) return json(res, 400, { erro: 'Informe a URL da instalação do PEC (ex.: https://pec.municipio.pe.gov.br).' });
      if (!c.usuario) return json(res, 400, { erro: 'Informe o usuário da credencial de integração.' });
      const atual = stPecGet.get(ibge);
      const senha = c.senha || (atual && atual.senha);
      if (!senha) return json(res, 400, { erro: 'Informe a senha da credencial de integração.' });
      stPecSet.run(ibge, url2, String(c.usuario).trim(), senha, Date.now());
      auditar(u, `Configurou o PEC do município ${ibge}`, { ip }); difundir({ tipo: 'config' });
      return json(res, 200, { ok: true, aviso: url2.startsWith('http://') ? 'Atenção: o PEC exige HTTPS em produção.' : null });
    }
    if (req.method === 'DELETE') { stPecDel.run(ibge); auditar(u, `Removeu a configuração do PEC (${ibge})`, { ip }); difundir({ tipo: 'config' }); return json(res, 200, { ok: true }); }
  }

  /* ----- FHIR ----- */
  if (p === '/api/fhir/status' && req.method === 'GET') {
    if (!FHIR_URL) return json(res, 200, { configurado: false });
    try {
      const r = await fhirFetch('/metadata?_summary=true', {}, 4000); const c = r.corpo || {};
      return json(res, 200, { configurado: true, url: FHIR_URL, publico: FHIR_URL_PUBLICA || FHIR_URL, online: r.ok, software: c.software ? (c.software.name + ' ' + (c.software.version || '')).trim() : null, fhirVersion: c.fhirVersion || null });
    } catch (e) { return json(res, 200, { configurado: true, url: FHIR_URL, publico: FHIR_URL_PUBLICA || FHIR_URL, online: false, erro: e.message }); }
  }
  m = p.match(/^\/api\/fhir\/enviar\/([^/]+)$/);
  if (m && req.method === 'POST') {
    const id = m[1]; const ped = ID_RE.test(id) && doc('pedidos', id);
    if (!ped) return json(res, 404, { erro: 'Atendimento não encontrado.' });
    if (!(ehCoord(u) || (u.perfil === 'especialista' && ped.esp === u.esp))) return json(res, 403, { erro: 'Só o especialista do atendimento ou a coordenação podem enviar.' });
    if (!ped.interop || !ped.interop.fhir) return json(res, 409, { erro: 'Este atendimento ainda não foi assinado.' });
    const r = await fhirFetch('', { method: 'POST', body: JSON.stringify(paraTransacao(ped.interop.fhir)) });
    const envio = r.ok ? { status: 'enviado', at: Date.now(), servidor: FHIR_URL, recursos: resumoResposta(r.corpo) } : { status: 'recusado', at: Date.now(), servidor: FHIR_URL, http: r.status, detalhe: extrairErro(r.corpo) };
    ped.envios = Object.assign({}, ped.envios, { fhir: envio });
    salvarEDifundir('pedidos', id, ped);
    auditar(u, r.ok ? 'Enviou o atendimento ao repositório FHIR' : 'Repositório FHIR recusou o atendimento', { alvo: `pedidos/${id}`, paciente: ped.pac, ip });
    return json(res, r.ok ? 200 : 502, envio);
  }

  /* ----- LEDI / e-SUS APS PEC ----- */
  if (p === '/api/ledi/status') {
    const mun = {}; for (const [ibge, nome] of municipios()) mun[ibge] = { municipio: nome, configurado: !!configPec(ibge) };
    const v = versaoLedi();
    return json(res, 200, { versao: `${v.major}.${v.minor}.${v.revision}`, municipios: mun });
  }
  m = p.match(/^\/api\/ledi\/(previa|arquivo|enviar)\/([^/]+)$/);
  if (m) {
    const [, acao, id] = m;
    if (!ID_RE.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
    const r = montarLedi(id);
    if (!podeVerAtendimento(u, r.ped, r.pac)) return json(res, 403, { erro: 'Sem acesso a este atendimento.' });
    if (acao === 'previa') return json(res, 200, { ...previaLedi(r.transporte, r.master), erros: r.erros, nomeArquivo: r.nomeArquivo, bytes: r.bytes.length });
    if (acao === 'arquivo') {
      auditar(u, 'Baixou a ficha LEDI (.esus)', { alvo: `pedidos/${id}`, paciente: r.ped.pac, ip });
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="${r.nomeArquivo}"`, 'Cache-Control': 'no-store', ...SEG });
      return res.end(r.bytes);
    }
    if (acao === 'enviar' && req.method === 'POST') {
      if (!(ehCoord(u) || (naUnidade(u) && ehClinico(u) && r.pac.un === u.unidade) || (u.perfil === 'especialista' && r.ped.esp === u.esp))) return json(res, 403, { erro: 'Sem permissão para enviar esta ficha.' });
      if (r.erros.length) return json(res, 422, { erro: 'A ficha não passou nas regras do LEDI.', erros: r.erros });
      const cfg = configPec(r.unidade.ibge);
      if (!cfg) return json(res, 409, { erro: `O PEC de ${r.unidade.municipio} não está configurado. Peça à coordenação para configurar em Gestão > Integrações.` });
      const env = await enviarFicha(cfg, r.bytes, r.nomeArquivo);
      const envio = env.ok ? { status: 'enviado', at: Date.now(), destino: cfg.url, http: env.http, uuid: r.master.uuidFicha } : { status: 'recusado', at: Date.now(), destino: cfg.url, http: env.http || null, etapa: env.etapa, detalhe: env.erro };
      const ped = doc('pedidos', id); ped.envios = Object.assign({}, ped.envios, { pec: envio });
      salvarEDifundir('pedidos', id, ped);
      auditar(u, env.ok ? `Enviou a ficha ao PEC de ${r.unidade.municipio}` : `PEC de ${r.unidade.municipio} recusou a ficha`, { alvo: `pedidos/${id}`, paciente: ped.pac, ip });
      return json(res, env.ok ? 200 : 502, envio);
    }
  }
  return json(res, 404, { erro: 'Rota não encontrada.' });
}
function validarUnidade(c) {
  const v = { nome: String(c.nome || '').trim(), municipio: String(c.municipio || '').trim(), ibge: String(c.ibge || '').replace(/\D/g, ''), cnes: String(c.cnes || '').replace(/\D/g, ''), ine: String(c.ine || '').replace(/\D/g, '') || null, telefone: c.telefone ? String(c.telefone).trim().slice(0, 30) : null };
  if (v.nome.length < 3) throw erro(400, 'Informe o nome da unidade.');
  if (v.municipio.length < 2) throw erro(400, 'Informe o município.');
  if (!/^\d{7}$/.test(v.ibge)) throw erro(400, 'O código IBGE do município tem 7 dígitos.');
  if (!/^\d{7}$/.test(v.cnes)) throw erro(400, 'O CNES tem 7 dígitos.');
  if (v.ine && !/^\d{10}$/.test(v.ine)) throw erro(400, 'O INE da equipe tem 10 dígitos.');
  return v;
}

const servidor = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    // Atrás de HTTPS (proxy ou túnel): cookie Secure e endereço público detectado automaticamente
    req.seguro = /https/.test(String(req.headers['x-forwarded-proto'] || '') + String(req.headers['cf-visitor'] || ''));
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    if (req.seguro && /^[a-z0-9.-]+(:\d+)?$/i.test(host) && !/^(localhost|127\.|10\.|192\.168\.|172\.)/.test(host) && param('endereco_detectado') !== 'https://' + host) stParSet.run('endereco_detectado', 'https://' + host);
    if (url.pathname.startsWith('/api/')) {
      // Proteção contra CSRF: escrita só com o cabeçalho que o app sempre envia
      if (!['GET', 'HEAD'].includes(req.method) && !req.headers['x-cliente'] && url.pathname !== '/api/whatsapp/webhook') return json(res, 400, { erro: 'Requisição sem cabeçalho X-Cliente.' });
      const u = auth.usuarioDaSessao(lerCookie(req, COOKIE));
      return await api(req, res, url, u);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    return servirArquivo(req, res, url.pathname);
  } catch (e) {
    if (!res.headersSent) json(res, e.status || 500, { erro: e.status ? e.message : 'Erro interno.' });
    if (!e.status) console.error(e);
  }
});
setInterval(() => { try { lembretes(); } catch (e) { console.error('lembretes', e); } }, Number(process.env.LEMBRETES_INTERVALO_MS) || 10 * 60e3).unref();
setTimeout(() => { try { lembretes(); } catch (e) { console.error('lembretes', e); } }, 3000).unref();
if (process.env.SINCRONIZAR_UNIDADES !== '0') { try { sincronizarEstabelecimentos(); } catch (e) { console.error('unidades', e); } }
/* ---------- Contas de teste (só com CONTAS_TESTE=1) ----------
   Serviço: administrador com acesso total. Cidadã: cadastro de teste com Portal ativo e login por e-mail.
   As senhas voltam ao valor definido a cada início do servidor. Desligue (CONTAS_TESTE=0) antes do uso real. */
function cnsDeTeste(seed) {
  for (let k = 0; k < 60; k++) {
    const base = ('898' + String(seed * 7919 + k * 13 + 3000000).padStart(11, '0')).slice(0, 14);
    let soma = 0; for (let i = 0; i < 14; i++) soma += (+base[i]) * (15 - i);
    const dv = (11 - (soma % 11)) % 11; if (dv < 10 && cnsValido(base + dv)) return base + dv;
  }
  return null;
}
function contasDeTeste() {
  const email = String(process.env.CONTAS_TESTE_EMAIL || 'demo@conecta-pajeu.exemplo').trim().toLowerCase();
  const senhaServico = process.env.CONTAS_TESTE_SENHA_SERVICO || 'demo-servico', senhaCidada = process.env.CONTAS_TESTE_SENHA_CIDADA || 'demo-cidada';
  let sv = auth.porLogin(email);
  if (!sv) sv = auth.criarUsuario({ login: email, nome: 'Conta de teste do serviço', perfil: 'admin', senha: senhaServico });
  else { if (sv.perfil !== 'admin') auth.atualizar(sv.id, { perfil: 'admin' }); auth.definirAtivo(sv.id, true); if (!auth.conferirLogin(email, senhaServico)) auth.trocarSenha(sv.id, senhaServico, false); }
  const ativas = unidades().filter(x => x.ativo);
  const un = ativas.find(x => x.ibge === '2614600' && /^ESF Centro/i.test(x.nome)) || ativas.find(x => x.ibge === '2614600' && /^(ESF|USF|UBS)\b/i.test(x.nome)) || ativas.find(x => /^(ESF|USF|UBS)\b/i.test(x.nome)) || ativas[0];
  if (!un) { console.log('Contas de teste: cadastre uma unidade para criar a cidadã de teste.'); return; }
  // a conta de teste do serviço abre na unidade da cidadã de teste (o administrador continua vendo todas)
  if (sv.unidade !== un.id) auth.atualizar(sv.id, { unidade: un.id });
  const pacId = 'p-teste-cidada';
  if (!doc('pacientes', pacId)) {
    gravar('pacientes', pacId, { nome: 'Cidadã de Teste', nasc: '1990-01-01', cns: cnsDeTeste(4242), cpf: null, un: un.id, tel: null, microarea: '01', email, autoriza: { ligacao: true, whatsapp: false, sms: false }, portal: { status: 'ativo', ativadoEm: Date.now() }, atualizadoPor: 'Sistema (conta de teste)', atualizadoEm: Date.now() });
    difundir({ tipo: 'put', col: 'pacientes', id: pacId, body: doc('pacientes', pacId) });
  }
  const login = 'cid:' + email;
  const cid = auth.porLogin(login);
  if (!cid) auth.criarUsuario({ login, nome: 'Cidadã de Teste', perfil: 'cidada', senha: senhaCidada, paciente: pacId });
  else { auth.definirAtivo(cid.id, true); if (!auth.conferirLogin(login, senhaCidada)) auth.trocarSenha(cid.id, senhaCidada, false); }
  // Horários livres de exemplo na unidade da cidadã de teste, se a agenda dela estiver vazia
  const pac = doc('pacientes', pacId);
  const temVagas = db.prepare("SELECT COUNT(*) AS n FROM vagas WHERE un = ? AND inicio > ?").get(pac.un, Date.now()).n;
  if (!temVagas) {
    const amanha = new Date(Date.now() + 864e5 - 3 * 3600e3).toISOString().slice(0, 10);
    const admin = auth.porLogin(email);
    agenda.criarVagas(admin, { un: pac.un, tipo: 'enfermagem', modalidade: 'presencial', data: amanha, inicio: '08:00', fim: '11:00', duracao: 30, dias: 5 });
    agenda.criarVagas(admin, { un: pac.un, tipo: 'preventivo', modalidade: 'presencial', data: amanha, inicio: '13:30', fim: '15:00', duracao: 30, dias: 5 });
    agenda.criarVagas(admin, { un: pac.un, tipo: 'enfermagem', modalidade: 'teleconsulta', data: amanha, inicio: '15:30', fim: '16:30', duracao: 30, dias: 5 });
  }
  console.log(`Contas de teste ativas: serviço e cidadã com o e-mail ${email} (unidade ${un.nome}).`);
}
if (process.env.CONTAS_TESTE === '1') { try { contasDeTeste(); } catch (e) { console.error('contas de teste', e); } }
setInterval(() => { try { backupDiario(); } catch (e) { console.error('backup', e); } }, 6 * 3600e3).unref();
setTimeout(() => { try { backupDiario(); } catch (e) { console.error('backup', e); } }, Number(process.env.BACKUP_ATRASO_MS || 8000)).unref();
servidor.listen(PORT, () => {
  console.log(`Conecta Pajeú Mulher ${VERSAO} em http://localhost:${PORT}`);
  console.log(`Dados: ${DATA_DIR} · FHIR: ${FHIR_URL || 'não configurado'} · Vídeo: salas próprias (WebRTC direto entre aparelhos)`);
  for (const [ibge, nome] of municipios()) { const c = configPec(ibge); console.log(`PEC ${nome} (${ibge}): ${c ? c.url : 'não configurado'}`); }
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { servidor.close(); try { db.close(); } catch {} process.exit(0); });
export { servidor };
