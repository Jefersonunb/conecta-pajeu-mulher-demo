// Regras de domínio compartilhadas pelo servidor.

export function cnsValido(c) {
  c = String(c || '').replace(/\D/g, '');
  if (c.length !== 15 || !/^[12789]/.test(c)) return false;
  let s = 0; for (let i = 0; i < 15; i++) s += (+c[i]) * (15 - i);
  return s % 11 === 0;
}
export function cpfValido(c) {
  c = String(c || '').replace(/\D/g, '');
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const dv = n => { let s = 0; for (let i = 0; i < n; i++) s += (+c[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === +c[9] && dv(10) === +c[10];
}
export function cnpjValido(c) {
  c = String(c || '').replace(/\D/g, '');
  if (c.length !== 14 || /^(\d)\1{13}$/.test(c)) return false;
  const dv = n => { const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let s = 0; for (let i = 0; i < n; i++) s += (+c[i]) * pesos[i]; const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === +c[12] && dv(13) === +c[13];
}
/** Telefone brasileiro em dígitos com DDD (10 ou 11 dígitos), sem o 55. */
export function telefoneBR(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  return /^\d{10,11}$/.test(d) ? d : null;
}

export const LINHAS = {
  pn: 'Pré-natal de alto risco',
  colo: 'Colo do útero',
  mama: 'Mama',
  mental: 'Saúde mental',
  gin: 'Outra ginecologia'
};

/** Classificação da pressão arterial (limites a validar com a obstetrícia da rede). */
// Os limites vêm do protocolo versionado 'pa-gestacao' (public/js/regras-cuidado.js, Gestão > Protocolos).
import '../public/js/regras-cuidado.js';
export const classificarPA = (s, d, comSintoma) => globalThis.REGRAS_CUIDADO.classificarPA(s, d, comSintoma);
export const SINTOMAS_PA = ['Dor de cabeça forte', 'Vista embaçada ou pontos de luz', 'Dor na boca do estômago', 'Inchaço repentino no rosto ou nas mãos', 'Falta de ar'];

/* Rastreamento e gestação (diretrizes do Ministério da Saúde vigentes em nov/2026):
 * - Colo do útero: 25 a 64 anos. Teste de DNA-HPV negativo: repetir em 5 anos.
 *   Citopatológico (onde o DNA-HPV ainda não chegou) normal: repetir em 3 anos.
 * - Mama: 50 a 74 anos, mamografia a cada 2 anos. 40 a 49 anos: sob demanda, decidida com a equipe. */
export const TIPOS_EXAME = {
  dnahpv: 'Teste de DNA-HPV', citopatologico: 'Preventivo (citopatológico)', mamografia: 'Mamografia',
  colposcopia: 'Colposcopia', usg_obstetrica: 'Ultrassom obstétrico', usg_mamas: 'Ultrassom das mamas',
  laboratorio: 'Exames de laboratório', outro: 'Outro exame'
};
const ANO = 365.25 * 864e5;
export function idadeEm(nasc, agora = Date.now()) { return Math.floor((agora - Date.parse(nasc + 'T12:00:00Z')) / ANO); }
export function situacaoCuidados(pac, exames, agora = Date.now()) {
  const idade = idadeEm(pac.nasc, agora);
  const ultimo = tipos => exames.filter(e => tipos.includes(e.tipo) && e.data).sort((a, b) => b.data.localeCompare(a.data))[0] || null;
  const itens = [];
  if (idade >= 25 && idade <= 64) {
    const u = ultimo(['dnahpv', 'citopatologico']);
    const anos = u ? (u.tipo === 'dnahpv' ? 5 : 3) : 0;
    const prox = u ? Date.parse(u.data + 'T12:00:00Z') + anos * ANO : null;
    itens.push({ id: 'colo', titulo: 'Prevenção do câncer do colo do útero',
      status: !u ? 'pendente' : u.conclusao === 'alterado' ? 'acompanhar' : prox < agora ? 'atrasado' : 'em_dia',
      ultimo: u ? { tipo: u.tipo, data: u.data } : null, proximo: prox,
      texto: !u ? 'Não há preventivo registrado. Converse com a equipe da sua unidade para fazer o exame.'
        : u.conclusao === 'alterado' ? 'Seu último exame precisa de acompanhamento. A equipe vai orientar os próximos passos.'
        : prox < agora ? 'Está na hora de repetir o exame. Procure sua unidade.' : 'Em dia. O próximo exame é a partir de ' + new Date(prox).toISOString().slice(0, 7).split('-').reverse().join('/') + '.' });
  }
  if (idade >= 50 && idade <= 74) {
    const u = ultimo(['mamografia']);
    const prox = u ? Date.parse(u.data + 'T12:00:00Z') + 2 * ANO : null;
    itens.push({ id: 'mama', titulo: 'Mamografia', status: !u ? 'pendente' : u.conclusao === 'alterado' ? 'acompanhar' : prox < agora ? 'atrasado' : 'em_dia',
      ultimo: u ? { tipo: u.tipo, data: u.data } : null, proximo: prox,
      texto: !u ? 'Na sua idade, a mamografia é recomendada a cada 2 anos. Não há exame registrado: converse com a equipe.'
        : u.conclusao === 'alterado' ? 'Sua última mamografia precisa de acompanhamento. A equipe vai orientar os próximos passos.'
        : prox < agora ? 'Está na hora de repetir a mamografia. Procure sua unidade ou a unidade móvel.' : 'Em dia. A próxima é a partir de ' + new Date(prox).toISOString().slice(0, 7).split('-').reverse().join('/') + '.' });
  } else if (idade >= 40 && idade <= 49) {
    itens.push({ id: 'mama', titulo: 'Mamografia', status: 'conversar', texto: 'Dos 40 aos 49 anos, você pode fazer a mamografia pelo SUS se decidir junto com a equipe, depois de conversar sobre os benefícios e os riscos.' });
  }
  let gestacao = null;
  if (pac.gestante && pac.gestante.dum) {
    const sem = Math.floor((agora - pac.gestante.dum) / (7 * 864e5));
    gestacao = { semanas: sem, dpp: pac.gestante.dum + 280 * 864e5, risco: pac.gestante.risco || null, coloDeMae: !!pac.coloDeMae };
  }
  return { idade, itens, gestacao };
}

export const ASSUNTOS = {
  prenatal: 'Estou grávida ou acho que estou',
  preventivo: 'Preventivo (colo do útero)',
  mama: 'Mama ou mamografia',
  planejamento: 'Planejar ou evitar gravidez',
  mental: 'Tristeza, ansiedade ou sofrimento',
  violencia: 'Violência: quero ajuda com sigilo',
  cadastro: 'Quero acesso ao Portal da Mulher',
  lgpd: 'Meus dados (LGPD): acesso, correção ou exclusão',
  duvida: 'Dúvida de saúde',
  outro: 'Outro assunto'
};
export const SERVICOS_ACAO = { mamografia: 'Mamografia', preventivo: 'Preventivo / DNA-HPV', colposcopia: 'Colposcopia', ultrassom: 'Ultrassom', consulta: 'Consulta de enfermagem', educacao: 'Roda de conversa' };
