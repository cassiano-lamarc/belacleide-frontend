# Bela Cleide — publicação no Cloudflare Workers

## Estrutura de produção

Um Worker, `belacleide-frontend`, publica os dois apps Angular no mesmo deploy:

- `/agenda-beleza/` redireciona para `/agenda-beleza/cliente/`.
- `/agenda-beleza/cliente/`: cliente (incluindo `agendar/:token`).
- `/agenda-beleza/estabelecimento/`: gestão.
- `/agenda-beleza/api/*`: retorna HTTP 503 JSON enquanto a API não estiver publicada.

Cada SPA tem seus próprios bundles, base href e fallback de navegação; arquivos inexistentes retornam 404. O site principal é outro Worker, `lamarc-tech-site`, no repositório `cassiano-lamarc/me`. A rota específica do Bela Cleide tem prioridade sobre o domínio personalizado do site principal. Não copie o Angular para o repositório me.

## 1. Testes locais

Requisitos: Node.js 24.24.0 (linha 24, mínimo 24.15), npm.

```bash
npm ci
npm run test:cloudflare
npm test -- --watch=false
npm run build:cloudflare
npm run preview:cloudflare
```

Abra `http://localhost:8787/agenda-beleza/cliente/` e `http://localhost:8787/agenda-beleza/estabelecimento/`.
Teste também `/agenda-beleza/cliente/login/cliente` e `/agenda-beleza/estabelecimento/login/estabelecimento` diretamente e recarregue.
O comando `npm run deploy:cloudflare -- --dry-run` verifica o pacote sem publicar.
O build gera `dist/cloudflare/agenda-beleza/{cliente,estabelecimento}/`. Não versione dist.
Os comandos locais originais `ng s cliente`, `ng s estabelecimento`, `npm start` e `npm run build:apps` permanecem.

## 2. Conectar o Worker existente ao GitHub

Em Workers & Pages, abra belacleide-frontend (o Worker já criado), Settings > Build. Confirme o repositório cassiano-lamarc/belacleide-frontend e configure:

| Campo | Valor |
| --- | --- |
| Production branch | main |
| Root directory | / (raiz do repositório) |
| Build command | npm run build:cloudflare |
| Deploy command | npm run deploy:cloudflare |
| Build variable NODE_VERSION | 24.24.0 |

Workers Builds instala as dependências; se tiver desabilitado a instalação automática, use `npm ci && npm run build:cloudflare`.
A pasta de assets já está definida em wrangler.jsonc. Não use Pages nem configure um segundo Worker para o cliente.

Faça merge da alteração e dispare o build. Valide as duas URLs no endereço workers.dev atribuído ao Worker antes de associar o domínio definitivo. Se o nome do Worker existente for diferente, ajuste os dois arquivos Wrangler para corresponder ao nome real.

## 3. Associar o caminho de produção

Depois de testar o site principal no workers.dev e de conectar cassianolamarc.com.br à zona Cloudflare ativa (DNS proxy), mude **apenas** o Deploy command do Bela Cleide para:

```bash
npm run deploy:cloudflare -- --config wrangler.production.jsonc
```

Dispare um novo deploy. O segundo arquivo declara a rota `cassianolamarc.com.br/agenda-beleza*` e mantém a URL workers.dev para diagnóstico. Verifique Settings > Domains & Routes. O padrão cobre a entrada com ou sem barra e os dois apps. Não configure o domínio inteiro neste Worker. O site principal é responsável pelo Custom Domain cassianolamarc.com.br; acompanhe o README de deploy do repositório me.

Mantenha o comando de produção com --config nos próximos deploys para evitar divergência de configuração. A rota também pode ser removida explicitamente pelo painel em um rollback.

## 4. API e login numa segunda etapa

O frontend de produção usa uma URL relativa `/agenda-beleza/api` e não tenta acessar localhost. A publicação atual não implementa autenticação, dados ou agendamento real. A API futura deve usar HTTPS; depois edite `src/environments/environment.ts` para seu endereço real, incluindo /api. Se optar pela mesma URL relativa, substitua a resposta 503 no Worker por um proxy corretamente configurado.

Configure o Client ID OAuth público do Google no frontend e a origem JavaScript autorizada `https://cassianolamarc.com.br` (sem caminho). Na API configure URLs completas de geração de links: cliente `https://cassianolamarc.com.br/agenda-beleza/cliente/` e gestão `https://cassianolamarc.com.br/agenda-beleza/estabelecimento/`. Para CORS use a origem sem caminho e revise cookies e autorização de perfis. Não coloque secrets no frontend.
