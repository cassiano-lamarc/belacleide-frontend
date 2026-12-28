# Frontend Bela Cleide

Workspace Angular 22.3.0 com duas aplicações independentes e componentes Angular Material compartilhados. Esta pasta pode ser a raiz de um repositório próprio, sem depender de arquivos externos ou da solução .NET.

## Requisitos e execução

Node.js 24.15 ou superior na linha 24 e npm. Na raiz do frontend:

```powershell
npm ci
npm start
```

Abra **http://localhost:4200**. O servidor inicia sem a API; consultas de dados e autenticação precisam de uma API acessível.

## Aplicações por perfil

- `npm run start:cliente`: cliente em http://localhost:4200, login em `/login/cliente`, busca e agendamentos pessoais.
- `npm run start:estabelecimento`: gestão em http://localhost:4201, login em `/login/estabelecimento`, seleção, agenda, dados, catálogo e equipe.
- `npm start`: entrada local integrada em http://localhost:4200, com ambos os logins da revisão.
- `npm run build:apps`: gera `dist/cliente/browser` e `dist/estabelecimento/browser`. Cada aplicação possui entrada e rotas próprias; publique cada saída com fallback para seu `index.html`.

Cadastre as duas origens no Google e configure `FrontendUrl` (cliente) e `BusinessFrontendUrl` (gestão) na API. A mesma identidade Google habilita os perfis separadamente. Os links públicos apontam para o cliente; convites, para a gestão.

## Configuração

Para `npm start`, edite `src/environments/environment.development.ts`. Para produção, consulte [Publicação no Cloudflare Workers](DEPLOY-CLOUDFLARE.md). Os scripts de build leem `PUBLIC_API_URL` e `PUBLIC_GOOGLE_CLIENT_ID` do ambiente. Por padrão, o build de produção aponta para `https://belacleide-api.onrender.com/api`; `PUBLIC_API_URL` permite substituir esse endereço. Sem `PUBLIC_GOOGLE_CLIENT_ID`, o login Google fica desativado.

- `apiUrl`: endereço da API, incluindo `/api` e sem barra final. Em desenvolvimento, o padrão continua sendo `http://localhost:5080/api`.
- `googleClientId`: Client ID OAuth público do Google, igual ao configurado na API. Cadastre a origem do frontend nas origens JavaScript autorizadas da credencial Google.

No backend, configure `FrontendUrl` com a origem do frontend para permitir CORS e gerar links de convite. A API pode estar em outra máquina ou repositório. Em produção, use HTTPS.

Esses parâmetros são públicos e incorporados ao build. Não inclua segredos de JWT, SMTP ou banco no frontend.

No backend local, preencha `Google:ClientId` em `backend/src/BelaCleide.Api/appsettings.Development.json` com o mesmo `googleClientId` do frontend. O campo `Google:ClientSecret` fica somente no backend; o fluxo atual recebe e valida um ID token e não utiliza esse segredo. Se precisar armazená-lo, prefira User Secrets ou `Google__ClientSecret` no ambiente, sem versionar o valor. Não crie um campo Client Secret no frontend.

### Google Cloud Console para desenvolvimento

Use uma credencial OAuth do tipo **Aplicativo da Web**. Em **Authorized JavaScript origins**, cadastre `http://localhost:4200` (sem caminho ou barra final); a documentação Google também recomenda cadastrar `http://localhost` no desenvolvimento local. Em **Authorized redirect URIs**, não é necessário cadastrar nada para este fluxo: o botão usa popup e entrega o ID token a um callback JavaScript, que o envia para `POST /api/auth/google`. Esse endpoint da API não é um redirect do Google.

Abra o frontend em `http://localhost:4200` e mantenha `FrontendUrl` da API com essa mesma origem. Se a tela de consentimento estiver em modo de teste e restringir usuários, inclua as contas que vão testar. Em produção, cadastre a origem HTTPS real do frontend e ajuste `FrontendUrl`, `apiUrl` e o Client ID correspondente.

## Verificação e publicação

```powershell
npm test -- --watch=false
npm run build
```

Publique `dist/frontend/browser` em uma hospedagem estática. Configure o servidor para encaminhar rotas da SPA ao `index.html`, permitindo abrir links internos diretamente.

## Link público de agendamento

O menu da equipe oferece **Gerar link para cliente** para membros autenticados do estabelecimento selecionado. A URL vem da API, persiste entre cliques e sessões e pode ser copiada por **Copiar link** ou pelo campo selecionável. Trocar o estabelecimento oculta a URL anterior.

`/agendar/{token}` é uma rota pública da jornada do cliente, inclusive para contas da equipe. Abre diretamente a ficha, sem busca; após escolher serviço e profissional, mostra hoje e os seis dias seguintes conforme o relógio/fuso informado pela API. A navegação semanal mantém a URL. O Google só é solicitado para confirmar, com rascunho em `sessionStorage`, retorno à mesma rota e nova consulta de disponibilidade.

Após login, **Meus agendamentos** nessa página consulta somente as reservas da conta naquele local. **Reagendar** pede motivo, cancela a reserva anterior e só então abre uma nova escolha no mesmo estabelecimento. Falha de cancelamento mantém o formulário e não inicia outra reserva. O histórico cancelado é preservado pela API.

Configure `FrontendUrl` no backend com a origem pública do Angular e publique o fallback para `index.html`, incluindo `/agendar/*`, para abrir links em abas anônimas ou após recarregar. Não é preciso autenticar para consultar a ficha ou disponibilidade; a geração no painel e as reservas pessoais exigem sessão.

## Sessão renovável

O access token permanece somente em memória; o refresh fica em cookie HttpOnly da API. A inicialização tenta restaurar a sessão antes das rotas, e chamadas autenticadas com 401 compartilham uma renovação e uma repetição. Configure `apiUrl` e `googleClientId`; no backend, `FrontendUrl` deve corresponder à origem do Angular. Mesmo site usa SameSite=Lax; sites distintos exigem `Auth__CookieSameSite=None` e HTTPS. Veja o README do backend para as configurações privadas e a migration.

## Revisão do MVP — 14/12/2026

### Painel de gestão — revisão de 15/12/2026

`/painel` abre a agenda do estabelecimento ativo, com navegação lateral no desktop e menu recolhível no celular. O cabeçalho identifica o estabelecimento e oferece troca quando há mais de um vínculo. Agenda, Serviços, Equipe e Dados e horários aparecem conforme as permissões.

A agenda abre em hoje no fuso informado pela API. O calendário Material permite navegar por dia, voltar a Hoje e filtrar por cliente e profissional. No desktop, a grade distingue reservas, horários livres, bloqueios e períodos fora do expediente; no celular, apresenta uma lista cronológica. O próximo atendimento é sempre o de hoje entre os dados permitidos, mesmo ao consultar outra data. A agenda consulta novamente a cada 30 segundos e após alterações.

Admin e Recepcionista podem usar **Agendar**, em diálogo no desktop e tela inteira no celular. O próprio fluxo permite buscar ou cadastrar cliente sem perder os campos. Serviço preenche valor e duração do catálogo; ajustes valem somente para a reserva. O campo Hora abre autocomplete Material com inícios elegíveis, filtra por digitação e rejeita texto que não corresponde a uma opção disponível. Alterações de data, profissional, serviço ou duração recalculam os horários; um conflito mantém os outros campos preenchidos. Os detalhes oferecem reagendamento atômico e cancelamento autorizado. Prestadores consultam somente sua agenda; mantêm a regra de cancelar apenas reservas em que são o próprio cliente.

No link público, duração e preço são de leitura; a API ignora tentativas de ajuste nessa jornada. Antes de executar esta versão, aplique a migration `ManagementPanel` na API e preencha os preços reais do catálogo (os dados anteriores recebem zero). Para o cliente consultar uma reserva feita pela equipe, informe o e-mail de sua conta Google no cadastro operacional.

A busca usa um único campo para nome, cidade, bairro ou rua, com sugestões de localidades e estabelecimentos ativos. Selecionar um estabelecimento abre sua ficha; selecionar uma localidade, a lupa ou Enter consulta a lista. A paginação Material aparece somente após uma consulta com resultados; a tela inicial e buscas vazias não mostram mensagem de ausência nem contador. A geolocalização é acionada pelo ícone e chama `GET /api/location`; sem provedor configurado, em caso de falha ou recusa, o mesmo campo continua disponível.

A agenda oferece inícios a cada 20 minutos contados da abertura de cada período. As durações são exatamente 20, 40, 60, 80, 100, 120, 140, 160, 180 e 200 minutos. Cada serviço deve caber por inteiro na disponibilidade; conflitos atualizam os horários. O formulário de dados usa Brasília, oculta o fuso e aceita CNPJ vazio ou válido. Repetir funcionamento copia todos os períodos do dia.

O membro possui um único e-mail opcional no cadastro e edição. Informá-lo envia um convite vinculado ao próprio cadastro; editar sem trocar o e-mail não reenvia convites pendentes. O aceite exige a conta Google destinatária e preserva cargo, serviços e agenda. Falhas de SMTP preservam o cadastro e permitem tentar novamente pela edição.

## Endereços de estabelecimentos

O cadastro consulta o [Photon](https://github.com/komoot/photon) pelo navegador. O servidor de demonstração aceita apenas buscas muito ocasionais, sem garantia de disponibilidade. Para uso regular, configure uma instância própria com dados do Brasil e CORS para o domínio do frontend. Defina a URL base sem barra final no head de src/index.html, por exemplo:

    <meta name="photon-url" content="https://photon.example.org" />

A instância deve expor /api e /reverse. As consultas enviam o texto digitado e, ao usar Minha localização, as coordenadas à instância configurada. Use HTTPS ou localhost. A cobertura varia conforme os dados locais do [OpenStreetMap](https://www.openstreetmap.org/copyright). Mantenha a atribuição e observe a ODbL ao redistribuir dados.

Aplique a migração 20261220120000_AddressDetails antes de publicar a API atualizada.
