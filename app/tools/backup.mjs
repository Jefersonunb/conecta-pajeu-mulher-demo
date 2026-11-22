// Cópia de segurança sob demanda: gera /dados/backups/manual com o banco (cópia consistente) e os anexos.
// Usada pelo backup.cmd: docker compose exec -T app node tools/backup.mjs
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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
fs.writeFileSync(path.join(destino, 'LEIA-ME.txt'), `Cópia de segurança do Conecta Pajeú Mulher\nGerada em: ${new Date().toISOString()}\nBanco: conecta.db (cópia consistente)\nAnexos: ${n} arquivo(s)\n\nPara restaurar, veja a seção "Cópias de segurança" do README.\n`);
console.log('OK ' + destino);
