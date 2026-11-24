// Feriados: nacionais (calculados para qualquer ano) e os cadastrados pela gestão (estaduais e municipais).
// A agenda não abre horários em feriados.

// Data da Páscoa (algoritmo de Meeus/Jones/Butcher), em UTC
export function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(ano, mes - 1, dia));
}
const iso = d => d.toISOString().slice(0, 10);
const somarDias = (d, n) => new Date(d.getTime() + n * 864e5);

/** Feriados nacionais (Lei 662/1949, Lei 6.802/1980, Lei 14.759/2023) e a Sexta-feira Santa. */
export function feriadosNacionais(ano) {
  const fixos = [['01-01', 'Confraternização Universal'], ['04-21', 'Tiradentes'], ['05-01', 'Dia do Trabalho'], ['09-07', 'Independência do Brasil'],
    ['10-12', 'Nossa Senhora Aparecida'], ['11-02', 'Finados'], ['11-15', 'Proclamação da República'], ['11-20', 'Dia Nacional de Zumbi e da Consciência Negra'], ['12-25', 'Natal']];
  const out = fixos.map(([md, nome]) => ({ data: `${ano}-${md}`, nome, abrangencia: 'nacional' }));
  out.push({ data: iso(somarDias(pascoa(ano), -2)), nome: 'Sexta-feira Santa', abrangencia: 'nacional' });
  return out.sort((a, b) => a.data.localeCompare(b.data));
}
/** Pontos facultativos comuns (a gestão decide se a unidade abre): Carnaval e Corpus Christi. */
export function pontosFacultativos(ano) {
  const p = pascoa(ano);
  return [{ data: iso(somarDias(p, -48)), nome: 'Carnaval (segunda-feira)' }, { data: iso(somarDias(p, -47)), nome: 'Carnaval (terça-feira)' }, { data: iso(somarDias(p, 60)), nome: 'Corpus Christi' }];
}

export function criarFeriados(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS feriados (id TEXT PRIMARY KEY, data TEXT NOT NULL, nome TEXT NOT NULL, ibge TEXT, anual INTEGER NOT NULL DEFAULT 0, criado_por TEXT, criado INTEGER NOT NULL)`);
  const st = {
    todos: db.prepare('SELECT * FROM feriados ORDER BY data'),
    ins: db.prepare('INSERT INTO feriados (id, data, nome, ibge, anual, criado_por, criado) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    del: db.prepare('DELETE FROM feriados WHERE id = ?')
  };
  /** Nome do feriado nesta data para o município (ibge), ou null. data = 'AAAA-MM-DD'. */
  function feriado(ibge, data) {
    const ano = Number(data.slice(0, 4));
    const nac = feriadosNacionais(ano).find(f => f.data === data); if (nac) return nac.nome;
    for (const f of st.todos.all()) {
      if (f.ibge && f.ibge !== ibge) continue;
      if (f.anual ? f.data.slice(5) === data.slice(5) : f.data === data) return f.nome;
    }
    return null;
  }
  function listar(ano) {
    const cad = st.todos.all().map(f => ({ id: f.id, data: f.anual ? `${ano}-${f.data.slice(5)}` : f.data, nome: f.nome, ibge: f.ibge, anual: !!f.anual, abrangencia: f.ibge ? 'municipal' : 'estadual' }))
      .filter(f => f.data.startsWith(String(ano)));
    return { nacionais: feriadosNacionais(ano), cadastrados: cad.sort((a, b) => a.data.localeCompare(b.data)), facultativos: pontosFacultativos(ano) };
  }
  function cadastrar(c, por, idNovo) {
    const data = String(c.data || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || isNaN(Date.parse(data))) throw Object.assign(new Error('Informe a data.'), { status: 400 });
    const nome = String(c.nome || '').trim().slice(0, 80); if (nome.length < 3) throw Object.assign(new Error('Informe o nome do feriado.'), { status: 400 });
    const ibge = c.ibge ? String(c.ibge).replace(/\D/g, '') : null; if (ibge && ibge.length !== 7) throw Object.assign(new Error('Código IBGE inválido.'), { status: 400 });
    st.ins.run(idNovo, data, nome, ibge, c.anual ? 1 : 0, por, Date.now());
    return idNovo;
  }
  return { feriado, listar, cadastrar, remover: id => st.del.run(id) };
}
