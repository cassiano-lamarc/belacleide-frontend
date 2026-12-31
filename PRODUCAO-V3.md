# Frontend Bela Cleide · 30/12/2026

Build combinado Angular 22 no Cloudflare existente. Nenhuma alteração de DNS, domínio ou deploy. Não configurar secrets no bundle. Usar PUBLIC_API_URL com /api e PUBLIC_GOOGLE_CLIENT_ID. Manter o fallback SPA de wrangler.jsonc. A API correspondente precisa da migration 20261229120000_EmailAccess e de Terms__Url e Terms__Version aprovados. Ver o relatório PRODUCAO-V3.md no diretório backend do outro repositório.

| Entrada | Conteúdo |
| --- | --- |
| / | Escolha pública |
| /customer | Catálogo sem login, agendamento, histórico e perfil |
| /business | Login, onboarding e gestão |
| /admin-bela-cleide-adm | Login exclusivo Google e painel após autorização da API |
| /termos-de-uso | Leitura da versão publicada |
| /customer/reserva | Acesso de visitante pelo fragmento privado |

A credencial da reserva não é uma sessão de conta. Quem tiver o link pode gerenciar aquele atendimento. Não anexar URLs privadas a relatórios, logs ou eventos de calendário. A tela de gestão usa horário de Brasília. O cadastro pendente guarda desafio e prazo em sessionStorage, sem senha ou código.

## Verificações locais

Usar Node 24.15, dependências do lockfile e executar na raiz do frontend.

```powershell
node node_modules/@angular/cli/bin/ng.js build frontend --progress=false --output-path=dist/v3verified
node node_modules/@angular/cli/bin/ng.js test frontend --watch=false
node scripts/check-shell.mjs dist/v3verified/browser
```

Build aprovado. Vitest passou nos 121 testes em 30 arquivos. O script usa Chrome headless local e perfil temporário, com conexões da aplicação bloqueadas. CHROME_BIN pode apontar para o executável. Em 320, 375, 390, 768, 1024 e 1440 px, passaram as verificações de largura em /, /business, /login/cliente, /admin-bela-cleide-adm e /customer. As asserções conferem as entradas e as opções de login. Sem backend real nesse teste. O projeto não possui script lint. Prettier aplicado aos arquivos modificados de src/app.

## Limites da validação

Faltam staging com Google, entrega real pelo Resend, importação física no iOS, Android e Windows, E2E com usuários de dois tenants e revisão de todas as telas autenticadas com zoom e teclado. Verificar as ações de equipe com nomes extensos e tecnologias assistivas. Revisar a política de privacidade quando o documento existir. Não ativar WhatsApp ou verificação telefônica. Não publicar antes da homologação e aprovação humana.

O arquivo público /termos-v1-0.html contém a versão 1.0 com dados em aberto.
Para habilitar o aceite após aprovação, configure Terms__Version=1.0 e Terms__Url
com a URL HTTPS desse arquivo no domínio do frontend. Preserve o arquivo após
o primeiro aceite e publique alterações em uma nova versão.
