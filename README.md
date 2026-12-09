# AnimeFlix

Site pessoal de catálogo de animes, em português, estilo streaming. Descubra animes em alta, estreias recentes e próximos lançamentos, explore o catálogo com busca e filtros, veja detalhes de cada anime (sinopse, nota, data de estreia e lista de episódios) e monte a sua lista com progresso de episódios e nota de 1 a 5 estrelas.

## Atualização — 09/12/2026

- **Busca sempre visível:** a busca já ficava no topo do site e leva ao Catálogo com o termo pesquisado; no celular ela ocupa a linha inteira, sempre visível.
- **Gêneros no celular:** na Início, a linha de gêneros rola na horizontal numa linha só, com fade e seta indicando a rolagem. No Catálogo, o filtro de Gênero fica numa linha própria e Ano/Ordenar numa linha separada abaixo, sem colisão nem corte sob o topo fixo.
- **Alvos de toque de 44px:** estrelas da nota, botões, botões do menu e botão de fechar do modal com área mínima de 44x44 px. (A versão standalone não tem os pontinhos do destaque/carrossel da versão hospedada, então não havia pontos para ampliar.)
- **Contraste:** esta versão é só de tema escuro; o dourado das notas (#ffc107) já tem contraste alto sobre o fundo escuro e o menor texto do site é 13px, acima do mínimo de 12px. O dourado #8a5a00 da versão hospedada vale para o modo claro e não se aplica aqui.
- **Remover no cartão:** na Minha lista, cada cartão tem um botão × que pede confirmação dentro do próprio cartão antes de remover.
- **Desmarcar episódio:** cada episódio é marcado/desmarcado individualmente no detalhe; desmarcar um não afeta os outros e o progresso volta ao episódio anterior.

## O que o site faz

- **Início:** anime nº 1 em alta em destaque, seção "Em alta agora", "Estreias recentes", "Em breve" e atalhos por gênero.
- **Catálogo:** busca por nome, filtro por gênero e por ano de lançamento (de 1960 até o ano atual), ordenação por popularidade, nota ou mais recentes, com carregamento paginado ("Carregar mais").
- **Detalhes do anime:** sinopse, nota da comunidade, quantidade de episódios, data de estreia, trailer do YouTube (quando disponível) e lista completa de episódios com número, título, data de exibição e duração.
- **Onde assistir:** links para os serviços oficiais de streaming daquele título (Netflix, Crunchyroll etc.), com legendas e dublagens disponíveis.
- **Minha lista:** salve animes como "Quero assistir", "Assistindo" ou "Concluído", marque episódios como assistidos (o progresso atualiza sozinho) e dê sua nota de 1 a 5 estrelas. A lista fica salva no navegador (localStorage).

## Como rodar

### Opção 1 — abrir direto (mais simples)

1. Baixe ou clone este repositório.
2. Dê dois cliques no arquivo `index.html`.

Pronto, o site abre no navegador. Ele precisa de internet, porque os dados dos animes vêm da API do Kitsu em tempo real.

### Opção 2 — servidor local (recomendado)

Se o navegador bloquear alguma requisição ao abrir o arquivo direto, rode um servidor estático simples na pasta do projeto:

```bash
# com Python (já vem instalado na maioria dos sistemas)
python3 -m http.server 8000

# ou com Node.js
npx serve .
```

Depois abra http://localhost:8000 no navegador.

## Estrutura dos arquivos

| Arquivo | O que faz |
| --- | --- |
| `index.html` | Estrutura da página: topo com logo e busca, destaque, seções "Em alta agora", "Estreias recentes" e "Em breve", catálogo com filtros, "Minha lista" e o modal de detalhes do anime. |
| `style.css` | Todo o visual: tema escuro estilo streaming, grade de cartões responsiva (várias colunas no PC, 2 no celular), modal, botões e barras de progresso. |
| `script.js` | Toda a lógica em JavaScript: busca os dados na API pública do Kitsu (`https://kitsu.io/api/edge`), monta as seções, filtros, detalhes, episódios, "Onde assistir" e gerencia a "Minha lista" no localStorage. |
| `README.md` | Este arquivo: o que é o projeto e como rodar. |

## Sobre os vídeos

O AnimeFlix **não hospeda vídeos** e não exibe episódios completos. Os episódios completos são assistidos nos serviços oficiais, através dos links da seção "Onde assistir" de cada anime. O catálogo, as sinopses, as notas e as datas vêm da API pública do [Kitsu](https://kitsu.io).

## Tecnologias

- HTML, CSS e JavaScript puros (sem frameworks, sem build).
- API pública do Kitsu para os dados dos animes.
- localStorage do navegador para salvar a "Minha lista".
