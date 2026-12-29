# Interface compartilhada do Bela Cleide

Os projetos frontend, cliente e estabelecimento usam Angular 22 e carregam src/styles.scss. O arquivo concentra espaçamentos, escala tipográfica em rem, raios, sombras, cores e tema Material. A grade de 8 px admite 4 px para detalhes, além de bordas, ícones, dimensões nativas, mapas, proporções de fotos e medidas funcionais do calendário.

## Arquivos e decisões

- src/app/app.scss e src/app/features/auth/login.{html,scss,ts,spec.ts} usam a mesma marca e ocultam a navegação e o rodapé durante o login. O padrão care-pattern.svg mantém a repetição e a escala originais. src/index.html habilita viewport-fit para as áreas seguras.
- A partir de 1024 px em paisagem, o grupo fica à direita. Em retrato, permanece embaixo. O SDK do Google recebe a largura disponível até 360 px. A área reservada tem no mínimo 48 px. A altura clicável e o nome localizado pertencem ao botão oficial large.
- src/app/shared/ui contém os ajustes em workspace-nav.scss, loading.ts e photos.ts. O painel de carregamento usa vidro com fundo sólido de reserva. A galeria usa contain e descarta da exibição fotos principais com falha de carregamento.
- Em src/app/features foram revistos booking.html e os estilos de booking, discovery-map, business, establishment, catalog, staff, invitation, calendar, management-calendar e booking-dialog.

## Verificação local

- Node 24.15.0. Builds de produção com npm run build e npm run build:apps por meio de scripts/build.mjs. Testes com ng test para cada projeto em modo sem watch. Os três projetos compartilham a suíte de 114 testes. Não há alvo de lint.
- Chrome headless com respostas simuladas. Login e busca sem overflow horizontal em 320, 360, 375, 390, 430, 768, 1024, 1366, 1440 e 1920 px. Conferidos alinhamento do login, margem inferior e rolagem em 321 × 140 px.
- Contraste calculado sobre branco de 6,32 para 1 no texto secundário e 8,91 para 1 na cor primária.
- O ambiente não forneceu PUBLIC_GOOGLE_CLIENT_ID. O teste de layout simulou o SDK. Faltam validação com conta real, cancelamento do popup, teclado no iframe do Google, fotos reais, revisão visual das telas protegidas e testes em Safari iOS e Chrome Android.
