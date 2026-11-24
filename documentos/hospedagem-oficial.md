# Hospedagem oficial pela Secretaria Municipal de Saúde

O protótipo roda hoje num computador de teste, com endereço provisório. Para uso real, a Secretaria assume o servidor.

## 1. Onde hospedar
- **Servidor:** máquina virtual ou servidor físico da prefeitura (ou nuvem contratada), Linux com Docker, 2 vCPU, 4 GB de memória e 40 GB de disco bastam para os dois municípios. Fica ligado 24 horas, com no-break.
- **Endereço:** subdomínio oficial, por exemplo `mulher.saude.tabira.pe.gov.br`, com certificado HTTPS (Let's Encrypt ou o da prefeitura) num proxy reverso (Nginx ou Caddy) ou num túnel Cloudflare nomeado.
- **Responsável técnico:** nome e contato registrados no RIPD.

## 2. Configuração mínima (arquivo `.env`)
```
CONTAS_TESTE=0          # obrigatório: remove o uso das contas de teste
MODO_DEMO=0             # tira a faixa de demonstração
COOKIE_SEGURO=1
CHAVE_SEGREDOS=<40+ caracteres aleatórios>
CHAVE_BACKUP=<outros 40+ caracteres aleatórios>
BACKUP_EXTERNO=/copia-externa   # pasta montada de outro disco ou da rede
PROXIES_CONFIAVEIS=<IP do proxy reverso>
```
Gere as chaves com `openssl rand -base64 48` e guarde uma cópia em envelope lacrado ou cofre de senhas da Secretaria. Sem elas, as cópias de segurança não abrem.

## 3. Depois de subir
1. Entrar como `admin`, trocar a senha e ativar o segundo fator.
2. Em **Gestão > Integrações**: nome do serviço, endereço público, controlador e encarregado (LGPD), exigir segundo fator da equipe, prazos dos alertas de pressão, agenda (Conecta ou PEC), feriados estaduais e municipais.
3. Cadastrar unidades (CNES/INE) e profissionais (CNS, CBO, CPF).
4. Configurar o PEC de cada município (LEDI) e, depois do credenciamento, a RNDS (ver `roteiro-rnds.md`).
5. **Testar a restauração** de uma cópia de segurança num computador separado e anotar a data no RIPD.

## 4. Rotina
- Semanal: conferir em Integrações a última cópia externa e a fila da RNDS.
- Mensal: revisar usuários ativos (desativar quem saiu) e os acessos (LGPD).
- A cada versão: ler as notas, rodar `npm test` e atualizar com `docker compose up -d --build`.
