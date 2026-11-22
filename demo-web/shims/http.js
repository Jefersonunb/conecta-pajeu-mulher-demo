// node:http: o "servidor" só guarda a função que atende; quem chama é o fetch da página
export function createServer(atender) {
  globalThis.__demoAtender = atender;
  return { listen(_p, cb) { if (cb) setTimeout(cb, 0); return this; }, close() {}, on() { return this; } };
}
export default { createServer };
