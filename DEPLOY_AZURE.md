# Infinity Sports – Guia de Implantação na Azure

## Objetivo

Preparar a implantação do Infinity Sports em uma VM Ubuntu 24.04 LTS na Azure, usando Docker e Docker Compose, com base no commit `c1030fc` da correção de integridade do webhook e na runtime Bun 1.4.5.

## Pré-requisitos

- VM Azure Ubuntu 24.04 LTS com:
  - Docker Engine (Docker.io) instalado e em execução.
  - Docker Compose v2 instalado (`docker compose` comando).
  - `bun` 1.4.5 disponível localmente (para eventuais testes fora do container).
  - `git`, `curl`, `wget` instalados.
- Grupos de segurança de rede (NSG) da Azure configurados para permitir tráfego interno na porta 3000 (Docker overlay network) e, opcionalmente, portas externas para o Caddy (a ser configurado em sprint separado).
- O hostname ou IP público da VM (caso seja necessário para acesso externo via Caddy).

## Segredos e configuração

### Arquivo de ambiente externo

Crie o diretório e o arquivo de segredas:

```bash
mkdir -p /home/wmilhomem/infinity-sports-secrets
chmod 600 /home/wmilhomem/infinity-sports-secrets/.env.production
```

Edite `/home/wmilhomem/infinity-sports-secrets/.env.production` com as seguintes variáveis (não inclua aspas no arquivo, apenas os valores):

```
ADMIN_API_TOKEN=<seu-token-de-admin>
GEMINI_API_KEY=<sua-chave-da-gemini>
API_FOOTBALL_KEY=<sua-chave-da-api-football>
WEBHOOK_SECRET_API_FOOTBALL=<seu-segredo-api-football>
WEBHOOK_SECRET_SPORTMONKS=<seu-segredo-sportmonks>
WEBHOOK_SECRET_SPORTRADAR=<seu-segredo-sportradar>
WEBHOOK_SECRET_SANDBOX_FIXTURE=<seu-segredo-sandbox-fixture, caso necessário>
APP_URL=https://<seu-dominio-ou-ip-publico>
```

**Importante:** Nunca commitar esses arquivos no repositório. As credenciais nunca devem aparecer no Dockerfile, build args ou frontend.

## Build e execução com Docker Compose

A partir do diretório raiz do projeto:

```bash
docker compose build
docker compose up -d
```

### Variáveis de ambiente

O `docker-compose.yml` define:

- `NODE_ENV=production`
- `PORT=3000`
- `env_file: /home/wmilhomem/infinity-sports-secrets/.env.production` – lê as variáveis de ambiente do arquivo externo (não há `environment` inline no YAML, evitando credenciais no YAML).

## Healthcheck verification

Após `docker compose up -d`, verifique:

```bash
# Endpoint de healthcheck
curl -s http://localhost:3000/api/health
# Expected: {"status":"ok","platform":"Infinity Sports","simulationMode":true}

# Endpoint raiz (SPA inicial)
curl -s http://localhost:3000/
# Expected: HTML do aplicativo (Vite SPA) ou resposta conforme rota.

# Teste de autenticação admin anônimo
curl -s -X POST http://localhost:3000/api/intelligence/step
# Expected: 401 UNAUTHORIZED

# Teste de autenticação admin com token
curl -s -X POST http://localhost:3000/api/intelligence/step \
  -H "Authorization: Bearer <ADMIN_API_TOKEN>"
# Expected: 200 (acesso autorizado) ou resposta apropriada.

# Teste de webhook sem segredo (fail-closed)
curl -s -X POST http://localhost:3000/api/integrations/webhook/sandbox-fixture \
  -H "Content-Type: text/plain" \
  -d '{"matchExternalId":"test","events":[]}'
# Expected: 400 RAW_BODY_MISSING (o parser JSON ignora o corpo sem configuração correta).
```

## Integração com Caddy (próximo sprint)

- A rede Docker `reflexsus_default` configurada no `docker-compose.yml` permite que o Caddy existente (fora do container) acesse `infinity-sports:3000` pela rede interna.
- **Nenhuma porta é publicada no host** (`ports:` não definido no compose), de modo que o Caddy deve estar na mesma rede Docker ou alcançável por hostname/DNS interno.
- A configuração de domínio/hostname será realizada em sprint separado, após confirmação do hostname.

## Checklist de validação ( antes de declarar produção )

- `docker compose config` – YAML válido, `env_file` aponta para o caminho correto.
- `docker compose build` – build bem-sucedido.
- Container inicia e o healthcheck passa (GET `/api/health` retorna 200).
- POST admin anônimo → **401**.
- POST admin autenticado → **200** (acesso autorizado).
- Webhook sem segredo → **fail-closed** (400 RAW_BODY_MISSING ou equivalente).
- Nenhum segredo presente na imagem construída (`docker image inspect ... | grep -E “ADMIN_API_TOKEN|GEMINI_API_KEY|API_FOOTBALL_KEY|WEBHOOK_SECRET”`).
- Bundle frontend (dist/) não contém segredos.

## Riscos residuais

- Segredos gerenciados externamente; se vazados, rota admin pode ser comprometida.
- Porta 3000 exposta internamente; Caddy precisa de configuração de rede para acesso externo.
- Runtime Bun 1.4.5 pode ter diferenças sutis versus Node (ex.: módulos nativos, fs.promises).

## Próximos passos

- Definir domínio/hostname para o Caddy (sprint separada).
- Testar rotas adicionais (integração de provedores, broadcast, TTS, Gemini).
- Monitorar logs do container via `docker compose logs -f infinity-sports`.
- Caso necessário, ajustar permissões de arquivo ou diretórios no container.

## Histórico

- Commit `c1030fc` – Correção final de integridade do webhook.
- Sprint de Dockerização e preparação para Azure – arquivos Dockerfile, docker-compose.yml, DEPLOY_AZURE.md.
