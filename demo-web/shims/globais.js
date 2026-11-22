// Globais do Node usados pelo servidor, para rodar no navegador
import { Buffer } from 'buffer';
globalThis.Buffer = globalThis.Buffer || Buffer;
const env = Object.assign({
  DATA_DIR: '/dados', MODO_DEMO: '1', CONTAS_TESTE: '1', ADMIN_SENHA: 'demo-admin',
  BACKUP_ATRASO_MS: '2000000000', LEMBRETES_INTERVALO_MS: '600000'
}, globalThis.__DEMO_ENV || {});
export const process = globalThis.process && globalThis.process.versions && globalThis.process.versions.node ? globalThis.process
  : { env, on() {}, exit() {}, execPath: '', platform: 'browser', versions: {}, cwd: () => '/', nextTick: (f, ...a) => queueMicrotask(() => f(...a)) };
globalThis.process = process;
// timers do Node têm .unref(); no navegador são números
if (!Number.prototype.unref) Object.defineProperty(Number.prototype, 'unref', { value() { return this; }, configurable: true });
if (!Number.prototype.ref) Object.defineProperty(Number.prototype, 'ref', { value() { return this; }, configurable: true });
export { Buffer };
