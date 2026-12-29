# Mapa de estabelecimentos

## Reservas, calendário e rotas

O botão **Ver no mapa** monta o Leaflet sob demanda com um único estabelecimento. Essa visualização dispensa a posição do cliente. Com falha de tiles, o endereço e o link externo continuam disponíveis. Sem o par de coordenadas válido, o Google Maps e o Waze usam o endereço. Nesse caso, o cliente precisa informar o destino no Uber. Nenhuma corrida é solicitada pelo Bela Cleide.

O menu usa os instantes UTC da reserva. O download autenticado em `GET /api/appointments/{id}/calendar` exige a versão correspondente do backend. Configure `FrontendUrl` com a origem do aplicativo de clientes para que o arquivo aponte para a página protegida `/meus-agendamentos?appointmentId=…`. Os links web usam a origem do aplicativo aberto. O evento contém os dados do serviço, profissional, preço, endereço e link da reserva. Só compartilhe o arquivo com quem deve ter esses dados.

Apple Calendar e o download manual usam o mesmo arquivo. Se necessário, abra o arquivo em Downloads e importe-o no calendário escolhido. Confira o horário local e o lembrete sugerido de duas horas. Google Calendar e Outlook abrem formulários para revisão. O provedor pode aplicar seu próprio lembrete. Cancelamentos e remarcações exigem revisão manual. Importar novamente pode duplicar o compromisso.

### Roteiro de validação manual pendente

Repetir no Safari de iPhone e macOS, Chrome Android e Edge/Chrome Windows. Usar dados fictícios e testar com e sem os aplicativos instalados.

1. Negar acesso à posição, abrir o perfil e expandir o mapa. Conferir nome, marcador, endereço e alternativa externa. Repetir sem coordenadas e bloqueando tiles.
2. Confirmar uma reserva de duração personalizada. Conferir a mesma reserva em Detalhes, na aba do salão e na agenda geral. Verificar que nenhuma janela abre sozinha e que as ações não repetem o POST.
3. Usar Tab, Enter, setas e Escape. Verificar foco e ausência de rolagem horizontal a 320 px e em desktop.
4. Importar o ICS e abrir os dois calendários web. Comparar início e término em fusos diferentes, descrição, endereço e lembrete. Abrir o link após sair da conta e validar o retorno após login.
5. Conferir os três destinos sem concluir uma corrida. Verificar a opção de preenchimento manual. Cancelar ou reagendar e conferir o aviso, o histórico e a indisponibilidade de nova exportação.

O app de Clientes e a aplicação integrada carregam o [Leaflet](https://leafletjs.com/) no navegador, após a renderização. A camada de estabelecimentos usa somente as coordenadas persistidas que a API devolve na página atual ou nas sugestões. A busca textual inclui cadastros sem coordenadas. Os nomes que ocupariam o mesmo espaço formam uma lista rolável. Cada botão abre o perfil pelo ID. Os pontos de interesse desenhados no mapa de fundo não são resultados da plataforma.

## Localização

A tela solicita autorização em HTTPS ou localhost. Em caso de recusa ou erro, enquadra os resultados ou mostra o Brasil. Com permissão, indica a posição em azul e envia as coordenadas à API do app para ordenar a busca por distância. Não grava a localização no armazenamento do navegador. Revisar a retenção de logs de URLs na infraestrutura, pois a API recebe latitude e longitude na consulta. A pesquisa digitada tem prioridade sobre respostas de localização pendentes.

## Tiles e produção

O padrão é https://tile.openstreetmap.org/{z}/{x}/{y}.png. A [política de uso](https://operations.osmfoundation.org/policies/tiles/) exige atribuição visível, Referer válido e respeito ao cache HTTP. Não pré-carregar regiões, oferecer downloads offline ou remover os créditos. O serviço público tem capacidade limitada, sem SLA ou franquia garantida. O acesso pode ser bloqueado. Antes de ampliar o tráfego, medir requisições por sessão, avaliar hospedagem própria ou um provedor com capacidade contratada e verificar termos e custos. Nenhum serviço pago foi contratado.

Para trocar o serviço, definir as metas `map-tiles` (URL HTTPS com {z}, {x}, {y}) e `map-credit` (crédito adicional em texto) no HTML servido. O provedor deve aceitar esse formato de atribuição e tiles raster XYZ de 256 px, até zoom 19. Ajustar a política de imagens do site se necessário. Não inserir credenciais privadas no HTML. O servidor de tiles recebe o IP, o Referer e as áreas visualizadas. A aplicação não envia nomes de clientes ou termos pesquisados ao serviço de tiles.

## Validação

Verificar no navegador a permissão concedida e negada, o botão de recentralizar, a seleção por nome, a navegação por página e a recuperação da busca textual ao bloquear o domínio de tiles. A opção de enquadrar os estabelecimentos permite voltar aos resultados quando a localização está distante.
