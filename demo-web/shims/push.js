// Avisos no celular (Web Push) não existem na demonstração: não há servidor para enviar.
export function gerarChavesVapid() { return { publica: '', privada: '' }; }
export function cifrar() { throw new Error('Push indisponível na demonstração.'); }
export async function enviarPush() { return { ok: false, status: 0 }; }
