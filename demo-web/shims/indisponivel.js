// node:zlib, node:https e node:tls na demonstração: a compressão nunca é pedida (o navegador
// fala com o servidor sem Accept-Encoding) e a RNDS não é configurada.
const nao = n => () => { throw new Error(n + ' não está disponível na versão de demonstração.'); };
export const gzipSync = nao('gzipSync'), gunzipSync = nao('gunzipSync'), request = nao('https.request'), createSecureContext = nao('tls.createSecureContext');
export default { gzipSync, gunzipSync, request, createSecureContext };
