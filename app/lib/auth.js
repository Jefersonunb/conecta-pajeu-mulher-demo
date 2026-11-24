// Usuários (profissionais e cidadãs), senhas (scrypt) e sessões por cookie.
import crypto from 'node:crypto';
import { cnsValido, cpfValido } from './dominio.js';
import { ORDEM_PERFIS, PERFIS_EQUIPE as EQUIPE, PERFIS_INFO } from './perfis.js';

export const PERFIS = ORDEM_PERFIS;
export const PERFIS_EQUIPE = EQUIPE;
export const COOKIE = 'cpm_sessao';
const DURACAO = { equipe: 12 * 3600e3, cidada: 7 * 24 * 3600e3 };

export function hashSenha(senha, sal = crypto.randomBytes(16).toString('hex')) {
  return { sal, hash: crypto.scryptSync(String(senha), sal, 64).toString('hex') };
}
export function conferirSenha(senha, sal, hash) {
  const a = Buffer.from(crypto.scryptSync(String(senha), sal, 64).toString('hex'), 'hex');
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export function lerCookie(req, nome) {
  const m = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(nome + '='));
  return m ? decodeURIComponent(m.slice(nome.length + 1)) : null;
}
const erro = (status, msg) => Object.assign(new Error(msg), { status });
// login simples (ana.lucia) ou e-mail; contas do Portal usam o prefixo cid: (cid:email ou cid-paciente)
const LOGIN_RE = /^(cid:)?([a-z0-9._-]{3,40}|[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,120}\.[a-z]{2,24})$/;

export function criarAuth(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, nome TEXT NOT NULL, perfil TEXT NOT NULL,
      unidade TEXT, esp TEXT, sal TEXT NOT NULL, hash TEXT NOT NULL, ativo INTEGER NOT NULL DEFAULT 1,
      trocar_senha INTEGER NOT NULL DEFAULT 0, criado INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessoes (token TEXT PRIMARY KEY, usuario TEXT NOT NULL, expira INTEGER NOT NULL);
  `);
  // Colunas acrescentadas depois da primeira versão
  const colunas = new Set(db.prepare('PRAGMA table_info(usuarios)').all().map(c => c.name));
  for (const [c, tipo] of [['cns', 'TEXT'], ['cbo', 'TEXT'], ['area', 'TEXT'], ['vinculo', 'TEXT'], ['linhas', 'TEXT'], ['telefone', 'TEXT'], ['paciente', 'TEXT'], ['ultimo_acesso', 'INTEGER'], ['municipio', 'TEXT'], ['microarea', 'TEXT'], ['cpf', 'TEXT'], ['totp_segredo', 'TEXT'], ['totp_ativo', 'INTEGER'], ['totp_ultimo', 'INTEGER']]) {
    if (!colunas.has(c)) db.exec(`ALTER TABLE usuarios ADD COLUMN ${c} ${tipo}`);
  }
  const st = {
    porLogin: db.prepare('SELECT * FROM usuarios WHERE login = ?'),
    porId: db.prepare('SELECT * FROM usuarios WHERE id = ?'),
    porPaciente: db.prepare("SELECT * FROM usuarios WHERE perfil = 'cidada' AND paciente = ?"),
    equipe: db.prepare("SELECT * FROM usuarios WHERE perfil != 'cidada' ORDER BY perfil, nome"),
    contar: db.prepare("SELECT COUNT(*) AS n FROM usuarios WHERE perfil != 'cidada'"),
    inserir: db.prepare('INSERT INTO usuarios (id, login, nome, perfil, unidade, esp, sal, hash, ativo, trocar_senha, criado, cns, cbo, area, vinculo, linhas, telefone, paciente) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    senha: db.prepare('UPDATE usuarios SET sal = ?, hash = ?, trocar_senha = ? WHERE id = ?'),
    ativo: db.prepare('UPDATE usuarios SET ativo = ? WHERE id = ?'),
    dados: db.prepare('UPDATE usuarios SET nome = ?, unidade = ?, cns = ?, cbo = ?, area = ?, vinculo = ?, linhas = ?, telefone = ?, municipio = ?, microarea = ? WHERE id = ?'),
    perfil: db.prepare('UPDATE usuarios SET perfil = ? WHERE id = ?'),
    acesso: db.prepare('UPDATE usuarios SET ultimo_acesso = ? WHERE id = ?'),
    cpf: db.prepare('UPDATE usuarios SET cpf = ? WHERE id = ?'),
    porCpf: db.prepare("SELECT * FROM usuarios WHERE cpf = ? AND perfil != 'cidada'"),
    totp: db.prepare('UPDATE usuarios SET totp_segredo = ?, totp_ativo = ?, totp_ultimo = ? WHERE id = ?'),
    totpUsado: db.prepare('UPDATE usuarios SET totp_ultimo = ? WHERE id = ?'),
    novaSessao: db.prepare('INSERT INTO sessoes (token, usuario, expira) VALUES (?, ?, ?)'),
    sessao: db.prepare('SELECT * FROM sessoes WHERE token = ?'),
    renovar: db.prepare('UPDATE sessoes SET expira = ? WHERE token = ?'),
    sair: db.prepare('DELETE FROM sessoes WHERE token = ?'),
    sairTodas: db.prepare('DELETE FROM sessoes WHERE usuario = ?'),
    limpar: db.prepare('DELETE FROM sessoes WHERE expira < ?')
  };
  const lista = v => { try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
  const publico = u => u && {
    id: u.id, login: u.login, nome: u.nome, perfil: u.perfil, unidade: u.unidade || null,
    esp: u.perfil === 'especialista' ? u.id : null, cns: u.cns || null, cbo: u.cbo || null, area: u.area || null,
    vinculo: u.vinculo || null, linhas: lista(u.linhas), telefone: u.telefone || null, paciente: u.paciente || null,
    municipio: u.municipio || null, microarea: u.microarea || null, trocarSenha: !!u.trocar_senha,
    cpf: u.perfil === 'cidada' ? null : (u.cpf || null), segundoFator: !!u.totp_ativo
  };
  const duracao = u => u.perfil === 'cidada' ? DURACAO.cidada : DURACAO.equipe;

  function normalizar(c, perfil) {
    const cns = String(c.cns || '').replace(/\D/g, '') || null;
    const cbo = String(c.cbo || '').replace(/\D/g, '') || null;
    if (cns && !cnsValido(cns)) throw erro(400, 'CNS do profissional inválido.');
    if (cbo && !/^\d{6}$/.test(cbo)) throw erro(400, 'CBO deve ter 6 dígitos.');
    const pi = PERFIS_INFO[perfil] || {};
    if (pi.exigeCns && !cns) throw erro(400, 'Informe o CNS do profissional (necessário para o registro no e-SUS APS).');
    if (pi.exigeCns && !cbo) throw erro(400, 'Informe o CBO do profissional.');
    const ma = String(c.microarea || '').replace(/\D/g, '');
    const microarea = perfil === 'acs' && ma && Number(ma) > 0 ? ma.padStart(2, '0').slice(-2) : null;
    if (perfil === 'acs' && !/^\d{2}$/.test(microarea || '') ) throw erro(400, 'Informe a microárea do ACS (2 dígitos).');
    const municipio = perfil === 'secretario' ? String(c.municipio || '').replace(/\D/g, '') : null;
    if (perfil === 'secretario' && !/^\d{7}$/.test(municipio)) throw erro(400, 'Informe o município (código IBGE de 7 dígitos) da secretaria.');
    const linhas = Array.isArray(c.linhas) ? c.linhas.filter(x => typeof x === 'string').slice(0, 10) : [];
    const cpf = String(c.cpf || '').replace(/\D/g, '') || null;
    if (cpf && !cpfValido(cpf)) throw erro(400, 'CPF do profissional inválido.');
    return { cpf, cns, cbo, area: c.area ? String(c.area).trim().slice(0, 80) : null, vinculo: c.vinculo ? String(c.vinculo).trim().slice(0, 80) : null, linhas: JSON.stringify(linhas), telefone: c.telefone ? String(c.telefone).trim().slice(0, 30) : null, microarea, municipio };
  }
  function criarUsuario({ login, nome, perfil, unidade = null, senha, trocarSenha = false, paciente = null, ...resto }) {
    login = String(login || '').trim().toLowerCase();
    if (!LOGIN_RE.test(login)) throw erro(400, 'Login: de 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado, ou um e-mail.');
    if (!PERFIS.includes(perfil)) throw erro(400, 'Perfil inválido.');
    if (!nome || String(nome).trim().length < 3) throw erro(400, 'Informe o nome.');
    if (!senha || String(senha).length < 8) throw erro(400, 'A senha precisa de pelo menos 8 caracteres.');
    if (st.porLogin.get(login)) throw erro(409, 'Esse login já existe.');
    const n = perfil === 'cidada' ? { cns: null, cbo: null, area: null, vinculo: null, linhas: '[]', telefone: null, microarea: null, municipio: null } : normalizar(resto, perfil);
    const { sal, hash } = hashSenha(senha); const id = 'u' + crypto.randomBytes(6).toString('hex');
    st.inserir.run(id, login, String(nome).trim(), perfil, unidade, sal, hash, trocarSenha ? 1 : 0, Date.now(), n.cns, n.cbo, n.area, n.vinculo, n.linhas, n.telefone, paciente);
    if (n.microarea || n.municipio) st.dados.run(String(nome).trim(), unidade, n.cns, n.cbo, n.area, n.vinculo, n.linhas, n.telefone, n.municipio, n.microarea, id);
    if (n.cpf) { const outro = st.porCpf.get(n.cpf); if (outro) throw erro(409, 'Já existe um profissional com esse CPF.'); st.cpf.run(n.cpf, id); }
    return publico(st.porId.get(id));
  }
  function iniciarSessao(u) {
    const token = crypto.randomBytes(32).toString('hex');
    st.novaSessao.run(token, u.id, Date.now() + duracao(u)); st.acesso.run(Date.now(), u.id);
    return { token, usuario: publico(u), maxAge: Math.floor(duracao(u) / 1000) };
  }
  function entrar(login, senha) {
    const u = st.porLogin.get(String(login || '').trim().toLowerCase());
    if (!u || !u.ativo || !conferirSenha(senha, u.sal, u.hash)) return null;
    return iniciarSessao(u);
  }
  function usuarioDaSessao(token) {
    if (!token) return null;
    const s = st.sessao.get(token); if (!s) return null;
    if (s.expira < Date.now()) { st.sair.run(token); return null; }
    const u = st.porId.get(s.usuario); if (!u || !u.ativo) return null;
    const d = duracao(u);
    if (s.expira - Date.now() < d / 2) st.renovar.run(Date.now() + d, token);
    return publico(u);
  }
  function trocarSenha(id, senha, exigirTroca = false) {
    const min = 8;
    if (!senha || String(senha).length < min) throw erro(400, `A senha precisa de pelo menos ${min} caracteres.`);
    const { sal, hash } = hashSenha(senha); st.senha.run(sal, hash, exigirTroca ? 1 : 0, id); st.sairTodas.run(id);
  }
  function atualizar(id, c) {
    const u = st.porId.get(id); if (!u) throw erro(404, 'Usuário não encontrado.');
    const atual = publico(u);
    const perfil = c.perfil && PERFIS.includes(c.perfil) && c.perfil !== 'cidada' && u.perfil !== 'cidada' ? c.perfil : u.perfil;
    const n = normalizar({ ...atual, ...c }, perfil);
    if (perfil !== u.perfil) st.perfil.run(perfil, id);
    st.dados.run(c.nome ? String(c.nome).trim() : u.nome, c.unidade !== undefined ? c.unidade : u.unidade, n.cns, n.cbo, n.area, n.vinculo, n.linhas, n.telefone, n.municipio, n.microarea, id);
    if (u.perfil !== 'cidada' && c.cpf !== undefined) { if (n.cpf) { const outro = st.porCpf.get(n.cpf); if (outro && outro.id !== id) throw erro(409, 'Já existe um profissional com esse CPF.'); } st.cpf.run(n.cpf, id); }
    return publico(st.porId.get(id));
  }
  setInterval(() => st.limpar.run(Date.now()), 3600e3).unref();
  return {
    criarUsuario, entrar, iniciarSessao, sessaoPara: id => iniciarSessao(st.porId.get(id)), usuarioDaSessao, trocarSenha, publico, atualizar,
    sair: token => st.sair.run(token),
    listarEquipe: () => st.equipe.all().map(u => ({ ...publico(u), ativo: !!u.ativo, criado: u.criado, ultimoAcesso: u.ultimo_acesso || null })),
    porId: id => publico(st.porId.get(id)),
    ativoPorId: id => { const u = st.porId.get(id); return u && u.ativo ? publico(u) : null; },
    cidadaDoPaciente: pac => { const u = st.porPaciente.get(pac); return u ? { ...publico(u), ativo: !!u.ativo, ultimoAcesso: u.ultimo_acesso || null } : null; },
    conferir: (id, senha) => { const u = st.porId.get(id); return !!u && conferirSenha(senha, u.sal, u.hash); },
    porLogin: login => publico(st.porLogin.get(String(login || '').trim().toLowerCase())),
    conferirLogin: (login, senha) => { const u = st.porLogin.get(String(login || '').trim().toLowerCase()); return u && u.ativo && conferirSenha(senha, u.sal, u.hash) ? u : null; },
    conferirCidada: (pac, senha) => { const u = st.porPaciente.get(pac); return u && u.ativo && conferirSenha(senha, u.sal, u.hash) ? u : null; },
    definirAtivo: (id, ativo) => { st.ativo.run(ativo ? 1 : 0, id); if (!ativo) st.sairTodas.run(id); },
    encerrarSessoes: id => st.sairTodas.run(id),
    sessaoValida: token => { const s = token && st.sessao.get(token); return !!s && s.expira >= Date.now(); },
    porCpf: cpf => { const u = st.porCpf.get(String(cpf || '').replace(/\D/g, '')); return u && u.ativo ? u : null; },
    iniciarSessaoId: id => { const u = st.porId.get(id); return u && u.ativo ? iniciarSessao(u) : null; },
    // Segundo fator (TOTP): segredo pendente até a primeira confirmação
    totpDe: id => { const u = st.porId.get(id); return u ? { segredo: u.totp_segredo || null, ativo: !!u.totp_ativo, ultimo: u.totp_ultimo ?? -1 } : null; },
    totpPreparar: (id, segredo) => st.totp.run(segredo, 0, -1, id),
    totpAtivar: (id, ultimo) => { const u = st.porId.get(id); st.totp.run(u.totp_segredo, 1, ultimo, id); },
    totpUsado: (id, ultimo) => st.totpUsado.run(ultimo, id),
    totpDesativar: id => st.totp.run(null, 0, -1, id),
    vazio: () => st.contar.get().n === 0
  };
}
