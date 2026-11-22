// Conversão do documento FHIR (estilo RAC) em transação para um servidor FHIR R4.
// Paciente, profissionais e estabelecimento usam criação condicional pelo identificador,
// para não duplicar cadastros a cada atendimento.

const CONDICIONAIS = new Set(['Patient', 'Practitioner', 'Organization']);

export function paraTransacao(documento) {
  if (!documento || documento.resourceType !== 'Bundle' || !Array.isArray(documento.entry)) {
    throw Object.assign(new Error('Documento FHIR inválido.'), { status: 400 });
  }
  return {
    resourceType: 'Bundle',
    type: 'transaction',
    entry: documento.entry.map(e => {
      const r = e.resource;
      const req = { method: 'POST', url: r.resourceType };
      const ident = CONDICIONAIS.has(r.resourceType) && Array.isArray(r.identifier) && r.identifier[0];
      if (ident && ident.system && ident.value) req.ifNoneExist = 'identifier=' + encodeURIComponent(ident.system + '|' + ident.value);
      return { fullUrl: e.fullUrl, resource: r, request: req };
    })
  };
}

// Resume a resposta de uma transação: lista "Tipo/id" criados ou reaproveitados.
export function resumoResposta(resp) {
  if (!resp || !Array.isArray(resp.entry)) return [];
  return resp.entry.map(e => {
    const loc = e.response && e.response.location || '';
    const m = loc.match(/([A-Za-z]+\/[^/]+)(\/_history\/\d+)?$/);
    return { recurso: m ? m[1] : loc, status: e.response && e.response.status || '' };
  });
}
