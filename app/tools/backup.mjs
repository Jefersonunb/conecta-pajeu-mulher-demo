// Cópia de segurança sob demanda: gera /dados/backups/manual com o banco (cópia consistente) e os anexos.
// Usada pelo backup.cmd: docker compose exec -T app node tools/backup.mjs
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { cifrarArquivo } from '../lib/seguranca.js';
const CHAVE = process.env.CHAVE_BACKUP && process.env.CHAVE_BACKUP.length >= 16 ? process.env.CHAVE_BACKUP : null;
const DATA_DIR = process.env.DATA_DIR || '/dados';
const destino = path.join(DATA_DIR, 'backups', 'manual');
fs.rmSync(destino, { recursive: true, force: true });
fs.mkdirSync(destino, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, 'conecta.db'));
db.exec(`VACUUM INTO '${path.join(destino, 'conecta.db').replace(/'/g, "''")}'`);
db.close();
const anexos = path.join(DATA_DIR, 'anexos');
if (fs.existsSync(anexos)) fs.cpSync(anexos, path.join(destino, 'anexos'), { recursive: true });
const n = fs.existsSync(anexos) ? fs.readdirSync(anexos).length : 0;
// Com CHAVE_BACKUP, banco e anexos saem cifrados (.cpm); para restaurar: node tools/restaurar-backup.mjs <pasta> <destino>
if (CHAVE) {
  const cifrar = arq => { fs.writeFileSync(arq + '.cpm', cifrarArquivo(fs.readFileSync(arq), CHAVE), { mode: 0o600 }); fs.unlinkSync(arq); };
  cifrar(path.join(destino, 'conecta.db'));
  const pa = path.join(destino, 'anexos'); if (fs.existsSync(pa)) for (const f of fs.readdirSync(pa)) cifrar(path.join(pa, f));
}
fs.writeFileSync(path.join(destino, 'LEIA-ME.txt'), `Cópia de segurança do Conecta Pajeú Mulher\nGerada em: ${new Date().toISOString()}\nBanco: conecta.db${CHAVE ? '.cpm (cifrado com CHAVE_BACKUP)' : ' (cópia consistente, SEM cifra: guarde em local protegido)'}\nAnexos: ${n} arquivo(s)\n\nPara restaurar, veja a seção "Cópias de segurança" do README.\n`);
console.log('OK ' + destino);
