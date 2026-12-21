# Mapa de estabelecimentos

O app de Clientes e a aplicação integrada carregam o [Leaflet](https://leafletjs.com/) no navegador, após a renderização. A camada de estabelecimentos usa somente as coordenadas persistidas que a API devolve na página atual ou nas sugestões. A busca textual inclui cadastros sem coordenadas. Os nomes que ocupariam o mesmo espaço formam uma lista rolável. Cada botão abre o perfil pelo ID. Os pontos de interesse desenhados no mapa de fundo não são resultados da plataforma.

## Localização

A tela solicita autorização em HTTPS ou localhost. Em caso de recusa ou erro, enquadra os resultados ou mostra o Brasil. Com permissão, indica a posição em azul e envia as coordenadas à API do app para ordenar a busca por distância. Não grava a localização no armazenamento do navegador. Revisar a retenção de logs de URLs na infraestrutura, pois a API recebe latitude e longitude na consulta. A pesquisa digitada tem prioridade sobre respostas de localização pendentes.

## Tiles e produção

O padrão é https://tile.openstreetmap.org/{z}/{x}/{y}.png. A [política de uso](https://operations.osmfoundation.org/policies/tiles/) exige atribuição visível, Referer válido e respeito ao cache HTTP. Não pré-carregar regiões, oferecer downloads offline ou remover os créditos. O serviço público tem capacidade limitada, sem SLA ou franquia garantida. O acesso pode ser bloqueado. Antes de ampliar o tráfego, medir requisições por sessão, avaliar hospedagem própria ou um provedor com capacidade contratada e verificar termos e custos. Nenhum serviço pago foi contratado.

Para trocar o serviço, definir as metas `map-tiles` (URL HTTPS com {z}, {x}, {y}) e `map-credit` (crédito adicional em texto) no HTML servido. O provedor deve aceitar esse formato de atribuição e tiles raster XYZ de 256 px, até zoom 19. Ajustar a política de imagens do site se necessário. Não inserir credenciais privadas no HTML. O servidor de tiles recebe o IP, o Referer e as áreas visualizadas. A aplicação não envia nomes de clientes ou termos pesquisados ao serviço de tiles.

## Validação

Verificar no navegador a permissão concedida e negada, o botão de recentralizar, a seleção por nome, a navegação por página e a recuperação da busca textual ao bloquear o domínio de tiles. A opção de enquadrar os estabelecimentos permite voltar aos resultados quando a localização está distante.
