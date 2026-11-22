// Geradores de documentos com dígito verificador válido, só para os testes.
export function cnsTeste(n) {
  for (let k = 0; k < 40; k++) {
    const base = ('898' + String(n * 7919 + k * 13 + 1000000).padStart(11, '0')).slice(0, 14);
    let s = 0; for (let i = 0; i < 14; i++) s += (+base[i]) * (15 - i);
    const d = (11 - (s % 11)) % 11; if (d < 10) return base + d;
  }
  return null;
}
export function cpfTeste(n) {
  const b = String(100000000 + n * 7).slice(0, 9).split('').map(Number);
  const dv = arr => { let s = 0; for (let i = 0; i < arr.length; i++) s += arr[i] * (arr.length + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  b.push(dv(b)); b.push(dv(b)); return b.join('');
}
export function cnpjTeste() {
  const b = [1, 1, 2, 2, 2, 3, 3, 3, 0, 0, 0, 1];
  const dv = (arr, pesos) => { let s = 0; arr.forEach((x, i) => s += x * pesos[i]); const r = s % 11; return r < 2 ? 0 : 11 - r; };
  b.push(dv(b, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])); b.push(dv(b, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]));
  return b.join('');
}
