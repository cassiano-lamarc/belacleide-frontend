# Bela Cleide no Cloudflare Workers

O repositório `cassiano-lamarc/belacleide-frontend` publica a aplicação integrada Angular 22.3.0 em [belacleide-frontend.cacassiano2011.workers.dev](https://belacleide-frontend.cacassiano2011.workers.dev). Na cópia local, entre em `C:\Repo\agendamentofacil\frontend`. Essa pasta contém o próprio `.git`, `package.json`, `angular.json` e `wrangler.jsonc`.

O projeto `frontend` usa renderização no navegador (CSR), com entrada em `src/main.ts`. O Worker serve somente `dist/frontend/browser`. A base é `/` e a [configuração de SPA](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/) entrega `index.html` nas navegações diretas. Não há SSR, SSG, processo Node em produção ou proxy de API. As entradas separadas `cliente` e `estabelecimento` continuam disponíveis via `npm run build:apps`.

## Integração GitHub

Em **Workers & Pages → belacleide-frontend → Settings → Builds**, confirme o repositório conectado, a permissão de leitura do GitHub e os seguintes campos de [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/).

| Campo | Valor |
| --- | --- |
| Worker | `belacleide-frontend` |
| Root directory | `/` (raiz do repositório) |
| Production branch | `main` |
| Build command | `npm ci --include=dev && npm run build` |
| Deploy command | `npm run deploy:cloudflare` |
| Builds automáticos da branch de produção | Ativados |
| Build variable `NODE_VERSION` | `24.15.0` |
| Build variable `SKIP_DEPENDENCY_INSTALL` | `1` |

A [imagem de build](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/) aceita a versão do Node e a opção de pular a instalação automática. O comando acima instala pelo lockfile, incluindo CLI e Wrangler. A etapa de deploy chama apenas `wrangler deploy`. Mantenha a integração nativa e use a autorização de publicação gerenciada pelo painel. Não envie tokens ao GitHub.

Depois de salvar as configurações, uma atualização autorizada de `main` dispara a publicação. Confira o commit e os logs em **Builds**, depois a versão ativa em **Deployments**. Abra a raiz, `/login/cliente`, `/login/estabelecimento` e `/area-estabelecimento` em nova aba e recarregue cada endereço. Verifique no painel de rede se JS, CSS, `/favicon.svg` e `/care-pattern.svg` carregam sem erros.

## Configuração pública

A API de produção está configurada por padrão em `https://belacleide-api.onrender.com/api`. A variável `PUBLIC_API_URL` permite substituir esse endereço sem alterar o código. Configure o Client ID público do Google para habilitar o login.

| Variável de build | Valor |
| --- | --- |
| `PUBLIC_API_URL` | `https://belacleide-api.onrender.com/api` (padrão; opcional substituir por URL HTTPS pública terminada em `/api`) |
| `PUBLIC_GOOGLE_CLIENT_ID` | Client ID do tipo Aplicativo da Web terminado em `.apps.googleusercontent.com` |

Configure em **Builds**, pois as variáveis de execução do Worker não alteram arquivos estáticos. Publique uma nova versão após cada mudança. O script `scripts/build.mjs` injeta apenas esses dois valores públicos no Angular. Nunca coloque Client Secret, JWT, tokens, senhas ou chaves privadas nesses campos. O arquivo `.env.example` indica os nomes. O build lê o ambiente do processo. Para carregar um arquivo local ignorado pelo Git, execute `node --env-file=.env scripts/build.mjs`.

Quando o backend estiver publicado, configure nele `FrontendUrl` e `BusinessFrontendUrl` com `https://belacleide-frontend.cacassiano2011.workers.dev`. Autorize essa origem exata no CORS, com credenciais e os cabeçalhos usados pela API, incluindo `Authorization`, `Content-Type`, `X-Session-Request` e `Idempotency-Key`. Valide os cookies de renovação em HTTPS, especialmente `Secure`, `HttpOnly` e `SameSite` adequado entre sites. Verifique bloqueios de cookies de terceiros. Cadastre a mesma origem JavaScript no Google e configure o mesmo Client ID no backend. Teste login, renovação, convite, pesquisa e reserva com a API publicada.

## Validação e operação local

Use Node 24.15.0, npm e o Wrangler 4.176.2 fixado no projeto. No diretório do frontend, rode os comandos separadamente.

```sh
npm ci --include=dev
npm start
```

O servidor de desenvolvimento usa `src/environments/environment.development.ts` em `http://localhost:4200`. Encerre com Ctrl+C para validar produção.

```sh
npm test -- --watch=false
npm run build
npm run check:cloudflare
npm run preview:cloudflare
```

Confira `dist/frontend/browser/index.html`. O comando de verificação usa `wrangler deploy --dry-run`. O preview serve o último build em `http://127.0.0.1:8787`. Para verificar o fallback com uma ferramenta HTTP, envie o cabeçalho `Sec-Fetch-Mode: navigate`. Requisições de recursos inexistentes podem retornar 404. Encerre o preview com Ctrl+C.

### Publicação manual

Somente com autorização de publicação, autentique a conta local via `npx wrangler login`. Após validar o build acima, rode `npm run deploy:cloudflare` uma vez. Se o código ou a configuração mudou, gere e valide um novo build antes.

### Reversão

Em **Deployments**, selecione uma versão estável anterior e confirme **Rollback**. Valide as rotas novamente. Corrija ou reverta a mudança em `main` antes do próximo build automático. A [reversão do Worker](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/) não altera a branch nem as configurações externas do backend.

## Diagnóstico

| Sintoma | Ação |
| --- | --- |
| `package.json` ausente | Confira se a raiz é `/` no repositório do frontend. |
| Versão do Node rejeitada | Use a versão em `.node-version`. A versão 24.14.0 é insuficiente para esta CLI. |
| CLI ou Wrangler ausente | Instale as dependências de desenvolvimento com `npm ci --include=dev`. |
| Diretório de assets ausente | Execute `npm run build` e confirme o caminho com `browser`. |
| Erro 404 ao atualizar uma rota | Confira a versão publicada, o nome do Worker e `assets.not_found_handling` em `wrangler.jsonc`. |
| Tela sem dados ou login indisponível | Verifique as variáveis de build, a resposta da API, CORS e a origem OAuth. Gere um novo build após ajustes. |
| Falha do mapa | Consulte [mapa-clientes.md](mapa-clientes.md) e a política de uso do provedor. |
