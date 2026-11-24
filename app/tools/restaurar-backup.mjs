// Decifra uma cópia de segurança (.db.cpm) do Conecta Pajeú Mulher.
// Uso: CHAVE_BACKUP='...' node tools/restaurar-backup.mjs conecta-2026-11-24.db.cpm conecta.db
//  ou: CHAVE_BACKUP='...' node tools/restaurar-backup.mjs backups/manual pasta-restaurada
// Depois, pare o sistema, substitua o conecta.db do volume de dados pelo arquivo gerado e suba de novo.
import fs from 'node:fs';
import path from 'node:path';
import { decifrarArquivo } from '../lib/seguranca.js';
const [orig, dest] = process.argv.slice(2);
if (!orig || !dest) { console.error('Uso: node tools/restaurar-backup.mjs <arquivo.db.cpm> <destino.db>'); process.exit(2); }
if (!process.env.CHAVE_BACKUP) { console.error('Defina a variável CHAVE_BACKUP com a mesma chave usada no servidor.'); process.exit(2); }
if (fs.existsSync(dest)) { console.error('O destino já existe. Escolha outro nome para não sobrescrever.'); process.exit(2); }
const chave = process.env.CHAVE_BACKUP;
if (fs.statSync(orig).isDirectory()) {
  // Pasta de cópia manual: decifra conecta.db.cpm e anexos/*.cpm para a pasta de destino
  fs.mkdirSync(path.join(dest, 'anexos'), { recursive: true });
  let n = 0;
  const um = (de, para) => { fs.writeFileSync(para, decifrarArquivo(fs.readFileSync(de), chave), { mode: 0o600 }); n++; };
  if (fs.existsSync(path.join(orig, 'conecta.db.cpm'))) um(path.join(orig, 'conecta.db.cpm'), path.join(dest, 'conecta.db'));
  const pa = path.join(orig, 'anexos'); if (fs.existsSync(pa)) for (const f of fs.readdirSync(pa)) if (f.endsWith('.cpm')) um(path.join(pa, f), path.join(dest, 'anexos', f.slice(0, -4)));
  console.log(n + ' arquivo(s) decifrado(s) em ' + dest);
} else {
  fs.writeFileSync(dest, decifrarArquivo(fs.readFileSync(orig), chave), { mode: 0o600 });
  console.log('Cópia decifrada em ' + dest);
}
