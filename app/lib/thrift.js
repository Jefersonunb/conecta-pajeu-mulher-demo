// Codificador/decodificador Thrift TBinaryProtocol (o mesmo que o e-SUS APS usa nas fichas .esus).
// Dirigido por esquema: cada struct é uma lista de campos { id, nome, tipo, item?, struct? }.
// Tipos: bool, byte, double, i16, i32, i64, string, binary, struct, list.

const T = { stop: 0, bool: 2, byte: 3, double: 4, i16: 6, i32: 8, i64: 10, string: 11, binary: 11, struct: 12, map: 13, set: 14, list: 15 };
export const TIPOS = T;

class Escritor {
  constructor() { this.partes = []; this.tam = 0; }
  push(buf) { this.partes.push(buf); this.tam += buf.length; }
  u8(v) { const b = Buffer.alloc(1); b.writeUInt8(v & 0xff); this.push(b); }
  i8(v) { const b = Buffer.alloc(1); b.writeInt8(v); this.push(b); }
  i16(v) { const b = Buffer.alloc(2); b.writeInt16BE(v); this.push(b); }
  i32(v) { const b = Buffer.alloc(4); b.writeInt32BE(v); this.push(b); }
  i64(v) { const b = Buffer.alloc(8); b.writeBigInt64BE(BigInt(v)); this.push(b); }
  double(v) { const b = Buffer.alloc(8); b.writeDoubleBE(v); this.push(b); }
  bytes(buf) { this.i32(buf.length); this.push(buf); }
  fim() { return Buffer.concat(this.partes, this.tam); }
}

function escreverValor(w, campo, v, esquemas) {
  switch (campo.tipo) {
    case 'bool': w.u8(v ? 1 : 0); break;
    case 'byte': w.i8(v); break;
    case 'i16': w.i16(v); break;
    case 'i32': w.i32(v); break;
    case 'i64': w.i64(v); break;
    case 'double': w.double(v); break;
    case 'string': w.bytes(Buffer.from(String(v), 'utf8')); break;
    case 'binary': w.bytes(Buffer.isBuffer(v) ? v : Buffer.from(v)); break;
    case 'struct': escreverStruct(w, esquemas[campo.struct], v, esquemas, campo.struct); break;
    case 'list': {
      const item = campo.item;
      w.u8(T[item.tipo]); w.i32(v.length);
      for (const x of v) escreverValor(w, item, x, esquemas);
      break;
    }
    default: throw new Error('Tipo Thrift não suportado: ' + campo.tipo);
  }
}

function escreverStruct(w, esquema, obj, esquemas, nome) {
  if (!esquema) throw new Error('Esquema Thrift desconhecido: ' + nome);
  for (const campo of esquema) {
    const v = obj[campo.nome];
    if (v === undefined || v === null) {
      if (campo.obrigatorio) throw new Error(`Campo obrigatório ausente: ${nome}.${campo.nome}`);
      continue;
    }
    w.u8(T[campo.tipo]); w.i16(campo.id);
    escreverValor(w, campo, v, esquemas);
  }
  w.u8(T.stop);
}

export function serializar(nomeStruct, obj, esquemas) {
  const w = new Escritor();
  escreverStruct(w, esquemas[nomeStruct], obj, esquemas, nomeStruct);
  return w.fim();
}

/* ---------- Leitura ---------- */
class Leitor {
  constructor(buf) { this.b = buf; this.p = 0; }
  need(n) { if (this.p + n > this.b.length) throw new Error('Arquivo Thrift truncado'); }
  u8() { this.need(1); return this.b.readUInt8(this.p++); }
  i8() { this.need(1); return this.b.readInt8(this.p++); }
  i16() { this.need(2); const v = this.b.readInt16BE(this.p); this.p += 2; return v; }
  i32() { this.need(4); const v = this.b.readInt32BE(this.p); this.p += 4; return v; }
  i64() { this.need(8); const v = this.b.readBigInt64BE(this.p); this.p += 8; return Number(v); }
  double() { this.need(8); const v = this.b.readDoubleBE(this.p); this.p += 8; return v; }
  bytes() { const n = this.i32(); if (n < 0) throw new Error('Tamanho negativo'); this.need(n); const v = this.b.subarray(this.p, this.p + n); this.p += n; return v; }
}

function lerGenerico(r, tipo) {
  switch (tipo) {
    case T.bool: return r.u8() !== 0;
    case T.byte: return r.i8();
    case T.i16: return r.i16();
    case T.i32: return r.i32();
    case T.i64: return r.i64();
    case T.double: return r.double();
    case T.string: return r.bytes();
    case T.struct: { const o = {}; for (;;) { const t = r.u8(); if (t === T.stop) return o; const id = r.i16(); o['#' + id] = lerGenerico(r, t); } }
    case T.list: case T.set: { const et = r.u8(); const n = r.i32(); const a = []; for (let i = 0; i < n; i++) a.push(lerGenerico(r, et)); return a; }
    case T.map: { const kt = r.u8(), vt = r.u8(), n = r.i32(); const a = []; for (let i = 0; i < n; i++) a.push([lerGenerico(r, kt), lerGenerico(r, vt)]); return a; }
    default: throw new Error('Tipo Thrift inválido no arquivo: ' + tipo);
  }
}

function lerValor(r, campo, tipoArq, esquemas) {
  if (T[campo.tipo] !== tipoArq) throw new Error(`Tipo inesperado no campo ${campo.nome}: ${tipoArq}`);
  switch (campo.tipo) {
    case 'bool': return r.u8() !== 0;
    case 'byte': return r.i8();
    case 'i16': return r.i16();
    case 'i32': return r.i32();
    case 'i64': return r.i64();
    case 'double': return r.double();
    case 'string': return r.bytes().toString('utf8');
    case 'binary': return Buffer.from(r.bytes());
    case 'struct': return lerStruct(r, esquemas[campo.struct], esquemas, campo.struct);
    case 'list': { const et = r.u8(); const n = r.i32(); const a = []; for (let i = 0; i < n; i++) a.push(lerValor(r, campo.item, et, esquemas)); return a; }
  }
}

function lerStruct(r, esquema, esquemas, nome) {
  const porId = new Map(esquema.map(c => [c.id, c]));
  const o = {};
  for (;;) {
    const t = r.u8(); if (t === T.stop) break;
    const id = r.i16(); const campo = porId.get(id);
    if (campo) o[campo.nome] = lerValor(r, campo, t, esquemas);
    else { if (!o._desconhecidos) o._desconhecidos = {}; o._desconhecidos[id] = lerGenerico(r, t); }
  }
  for (const c of esquema) if (c.obrigatorio && o[c.nome] === undefined) throw new Error(`Campo obrigatório ausente no arquivo: ${nome}.${c.nome}`);
  return o;
}

export function desserializar(nomeStruct, buf, esquemas) {
  const r = new Leitor(buf);
  const o = lerStruct(r, esquemas[nomeStruct], esquemas, nomeStruct);
  if (r.p !== buf.length) throw new Error('Sobraram bytes após a estrutura ' + nomeStruct);
  return o;
}
