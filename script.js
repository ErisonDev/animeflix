/* ============================================================
   AnimeFlix — script.js
   Toda a lógica do site. Os dados do catálogo vêm ao vivo
   da API pública do Kitsu (https://kitsu.io/api/edge).
   Nenhum dado de anime é inventado: se a API falhar, o
   site mostra uma mensagem amigável em pt-BR.

   "Minha lista" fica salva no localStorage do navegador.
   ============================================================ */

'use strict';

var API = 'https://kitsu.io/api/edge';
var CHAVE_LISTA = 'animeflix-minha-lista';
var POR_PAGINA = 20;

/* ---------- Estado ---------- */

// Filtros atuais do catálogo
var filtrosCatalogo = {
  texto: '',
  genero: '',
  ano: '',
  ordenar: 'popularidade',
  offset: 0,
  total: 0
};

var filtroLista = 'todos';       // aba ativa da Minha lista
var animeAberto = null;          // anime exibido no modal
var episodiosAbertos = [];       // episódios já carregados no modal
var episodiosOffset = 0;
var episodiosTotal = 0;
var notaTemporaria = 0;          // nota escolhida no modal (antes de salvar)

/* ---------- Atalhos ---------- */

function el(id) { return document.getElementById(id); }

function aviso(mensagem) {
  var caixa = el('aviso');
  caixa.textContent = mensagem;
  caixa.hidden = !mensagem;
}

/* ---------- Acesso à API do Kitsu ---------- */

async function kitsu(caminho) {
  var resposta = await fetch(API + caminho, {
    headers: { 'Accept': 'application/vnd.api+json' }
  });
  if (!resposta.ok) {
    throw new Error('Kitsu respondeu com HTTP ' + resposta.status);
  }
  return resposta.json();
}

/* ---------- Formatação ---------- */

// "1999-10-20" -> "20/10/1999"
function formatarData(iso) {
  if (!iso) return 'Data não informada';
  var partes = iso.split('-');
  if (partes.length < 3) return iso;
  return partes[2] + '/' + partes[1] + '/' + partes[0];
}

function anoDe(iso) {
  return iso ? iso.slice(0, 4) : '—';
}

function notaDe(anime) {
  var nota = anime.attributes.averageRating;
  return nota ? (Number(nota) / 10).toFixed(1) : '—';
}

function tituloDe(anime) {
  var a = anime.attributes;
  return a.canonicalTitle || (a.titles && (a.titles.en_jp || a.titles.en)) || 'Sem título';
}

function posterDe(anime, tamanho) {
  var poster = anime.attributes.posterImage;
  if (!poster) return '';
  return poster[tamanho || 'medium'] || poster.small || '';
}

function descricaoAnime(anime) {
  var a = anime.attributes;
  var partes = [];
  partes.push(anoDe(a.startDate));
  if (a.episodeCount) partes.push(a.episodeCount + ' episódios');
  if (a.status) partes.push(traduzirStatus(a.status));
  partes.push('Nota ' + notaDe(anime));
  return partes.join(' • ');
}

function traduzirStatus(status) {
  var mapa = {
    current: 'Em exibição',
    finished: 'Concluído',
    upcoming: 'Em breve',
    tba: 'A anunciar',
    unreleased: 'Não lançado'
  };
  return mapa[status] || status;
}

/* ---------- Minha lista (localStorage) ---------- */

function carregarLista() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_LISTA)) || {};
  } catch (e) {
    return {};
  }
}

function salvarLista(lista) {
  localStorage.setItem(CHAVE_LISTA, JSON.stringify(lista));
}

function estaNaLista(id) {
  return Boolean(carregarLista()[id]);
}

function entradaDaLista(anime) {
  var lista = carregarLista();
  return lista[anime.id] || null;
}

function adicionarNaLista(anime, status) {
  var lista = carregarLista();
  if (!lista[anime.id]) {
    lista[anime.id] = {
      id: anime.id,
      titulo: tituloDe(anime),
      poster: posterDe(anime, 'medium'),
      totalEpisodios: anime.attributes.episodeCount || 0,
      status: status || 'quero-assistir',
      nota: 0,
      assistidos: [],
      ano: anoDe(anime.attributes.startDate)
    };
  } else if (status) {
    lista[anime.id].status = status;
  }
  salvarLista(lista);
  atualizarContadorLista();
  return lista[anime.id];
}

function removerDaLista(id) {
  var lista = carregarLista();
  delete lista[id];
  salvarLista(lista);
  atualizarContadorLista();
}

function atualizarContadorLista() {
  var total = Object.keys(carregarLista()).length;
  el('contador-lista').textContent = '(' + total + ')';
}

/* ---------- Cartões de anime ---------- */

function criarCartao(anime, opcoes) {
  opcoes = opcoes || {};
  var cartao = document.createElement('article');
  cartao.className = 'cartao';
  cartao.tabIndex = 0;
  cartao.setAttribute('role', 'button');
  cartao.setAttribute('aria-label', tituloDe(anime));

  var img = document.createElement('img');
  img.src = posterDe(anime, 'medium');
  img.alt = 'Pôster de ' + tituloDe(anime);
  img.loading = 'lazy';
  cartao.appendChild(img);

  var corpo = document.createElement('div');
  corpo.className = 'cartao-corpo';

  var titulo = document.createElement('h3');
  titulo.textContent = tituloDe(anime);
  corpo.appendChild(titulo);

  var meta = document.createElement('p');
  meta.className = 'cartao-meta';
  meta.innerHTML = '';
  var nota = document.createElement('span');
  nota.className = 'nota';
  nota.textContent = '★ ' + notaDe(anime);
  meta.appendChild(nota);
  meta.appendChild(document.createTextNode('  •  ' + anoDe(anime.attributes.startDate)));
  corpo.appendChild(meta);

  // Barra de progresso (só na Minha lista)
  if (opcoes.mostrarProgresso) {
    var entrada = entradaDaLista(anime);
    if (entrada && entrada.totalEpisodios > 0) {
      var pct = Math.round((entrada.assistidos.length / entrada.totalEpisodios) * 100);
      var barra = document.createElement('div');
      barra.className = 'progresso-barra';
      var preenchimento = document.createElement('span');
      preenchimento.style.width = pct + '%';
      barra.appendChild(preenchimento);
      corpo.appendChild(barra);
      var textoProgresso = document.createElement('p');
      textoProgresso.className = 'cartao-meta';
      textoProgresso.textContent = entrada.assistidos.length + ' de ' + entrada.totalEpisodios + ' episódios • ' + pct + '%';
      corpo.appendChild(textoProgresso);
    }
    if (entrada && entrada.nota > 0) {
      var textoNota = document.createElement('p');
      textoNota.className = 'cartao-meta';
      textoNota.textContent = 'Sua nota: ' + '★'.repeat(entrada.nota) + '☆'.repeat(5 - entrada.nota);
      corpo.appendChild(textoNota);
    }
  }

  cartao.appendChild(corpo);

  // Botão × para remover da lista direto no cartão (só na Minha lista).
  // O clique pede confirmação dentro do próprio cartão.
  if (opcoes.permitirRemover) {
    var remover = document.createElement('button');
    remover.type = 'button';
    remover.className = 'cartao-remover';
    remover.setAttribute('aria-label', 'Remover ' + tituloDe(anime) + ' da lista');
    remover.textContent = '×';
    remover.addEventListener('click', function (e) {
      e.stopPropagation();
      mostrarConfirmacaoRemover(cartao, anime);
    });
    cartao.appendChild(remover);
  }

  cartao.addEventListener('click', function (e) {
    // Cliques nos botões dentro do cartão (×, confirmação) não abrem os detalhes.
    if (e.target.closest('button')) return;
    abrirDetalhes(anime);
  });
  cartao.addEventListener('keydown', function (e) {
    if (e.target !== cartao) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirDetalhes(anime); }
  });
  return cartao;
}

/* Confirmação de remoção dentro do próprio cartão da Minha lista. */
function mostrarConfirmacaoRemover(cartao, anime) {
  if (cartao.querySelector('.cartao-confirmar')) return;
  var caixa = document.createElement('div');
  caixa.className = 'cartao-confirmar';

  var texto = document.createElement('p');
  texto.textContent = 'Remover da sua lista?';
  caixa.appendChild(texto);

  var sim = document.createElement('button');
  sim.type = 'button';
  sim.className = 'botao botao-perigo';
  sim.textContent = 'Sim, remover';
  sim.addEventListener('click', function (e) {
    e.stopPropagation();
    removerDaLista(anime.id);
    carregarMinhaLista();
  });
  caixa.appendChild(sim);

  var nao = document.createElement('button');
  nao.type = 'button';
  nao.className = 'botao';
  nao.textContent = 'Cancelar';
  nao.addEventListener('click', function (e) {
    e.stopPropagation();
    caixa.remove();
  });
  caixa.appendChild(nao);

  cartao.appendChild(caixa);
}

function preencherGrade(idGrade, animes, opcoes) {
  var grade = el(idGrade);
  grade.innerHTML = '';
  if (!animes.length) {
    grade.innerHTML = '<p class="vazio">Nenhum anime encontrado.</p>';
    return;
  }
  animes.forEach(function (anime) {
    grade.appendChild(criarCartao(anime, opcoes));
  });
}

/* ---------- Tela inicial ---------- */

async function carregarInicio() {
  try {
    aviso('');

    // Em alta: os 10 mais populares em tendência
    var alta = await kitsu('/trending/anime?page[limit]=10');
    preencherGrade('grade-em-alta', alta.data);

    // Destaque: o nº 1 em alta
    if (alta.data.length) {
      var top = alta.data[0];
      el('destaque-titulo').textContent = tituloDe(top);
      el('destaque-meta').textContent = descricaoAnime(top);
      el('destaque-sinopse').textContent = top.attributes.synopsis || 'Sem sinopse disponível.';
      var capa = top.attributes.coverImage && top.attributes.coverImage.large;
      if (capa) {
        el('destaque-capa').src = capa;
        el('destaque-capa').alt = 'Capa de ' + tituloDe(top);
        el('destaque-capa').hidden = false;
      }
      el('destaque-detalhes').onclick = function () { abrirDetalhes(top); };
      el('destaque-lista').onclick = function () {
        adicionarNaLista(top, 'quero-assistir');
        el('destaque-lista').textContent = '✓ Na sua lista';
      };
    }

    // Estreias recentes: em exibição, ordenados pela estreia mais nova
    var recentes = await kitsu('/anime?filter[status]=current&sort=-startDate&page[limit]=10');
    preencherGrade('grade-estreias', recentes.data);

    // Em breve: próximos lançamentos, em ordem de estreia
    var hoje = new Date().toISOString().slice(0, 10);
    var breve = await kitsu('/anime?filter[status]=upcoming&sort=startDate&page[limit]=10');
    var futuros = breve.data.filter(function (a) {
      return !a.attributes.startDate || a.attributes.startDate >= hoje;
    });
    preencherGrade('grade-em-breve', futuros.length ? futuros : breve.data);
  } catch (e) {
    aviso('Não consegui carregar os animes agora. Verifique sua conexão com a internet e recarregue a página.');
    console.error(e);
  }
}

/* ---------- Gêneros ---------- */

async function carregarGeneros() {
  try {
    var resposta = await kitsu('/genres?page[limit]=20&sort=-totalMediaCount');
    var select = el('filtro-genero');
    var chips = el('chips-generos');

    resposta.data.forEach(function (g) {
      var nome = g.attributes.name;
      var slug = g.attributes.slug;

      var opcao = document.createElement('option');
      opcao.value = slug;
      opcao.textContent = nome;
      select.appendChild(opcao);

      var chip = document.createElement('button');
      chip.type = 'button';
      chip.textContent = nome;
      chip.addEventListener('click', function () {
        filtrosCatalogo.genero = slug;
        select.value = slug;
        mostrarTela('catalogo');
        carregarCatalogo(true);
      });
      chips.appendChild(chip);
    });
  } catch (e) {
    console.error('Falha ao carregar gêneros:', e);
  }
}

/* ---------- Catálogo ---------- */

function montarQueryCatalogo() {
  var params = new URLSearchParams();
  params.set('page[limit]', String(POR_PAGINA));
  params.set('page[offset]', String(filtrosCatalogo.offset));
  if (filtrosCatalogo.texto) params.set('filter[text]', filtrosCatalogo.texto);
  if (filtrosCatalogo.genero) params.set('filter[genres]', filtrosCatalogo.genero);
  if (filtrosCatalogo.ano) params.set('filter[seasonYear]', filtrosCatalogo.ano);
  if (filtrosCatalogo.ordenar === 'popularidade') params.set('sort', '-popularityRank');
  if (filtrosCatalogo.ordenar === 'nota') params.set('sort', '-averageRating');
  if (filtrosCatalogo.ordenar === 'recentes') params.set('sort', '-startDate');
  return params.toString();
}

async function carregarCatalogo(reiniciar) {
  try {
    aviso('');
    if (reiniciar) {
      filtrosCatalogo.offset = 0;
      el('grade-catalogo').innerHTML = '';
    }
    var resposta = await kitsu('/anime?' + montarQueryCatalogo());
    filtrosCatalogo.total = resposta.meta ? resposta.meta.count : resposta.data.length;

    resposta.data.forEach(function (anime) {
      el('grade-catalogo').appendChild(criarCartao(anime));
    });

    filtrosCatalogo.offset += resposta.data.length;
    el('contagem-resultados').textContent =
      filtrosCatalogo.offset + ' de ' + filtrosCatalogo.total + ' animes encontrados';
    el('carregar-mais').hidden = filtrosCatalogo.offset >= filtrosCatalogo.total;
  } catch (e) {
    aviso('Não consegui carregar o catálogo agora. Verifique sua conexão e tente novamente.');
    console.error(e);
  }
}

/* ---------- Minha lista ---------- */

async function carregarMinhaLista() {
  var lista = carregarLista();
  var entradas = Object.values(lista);

  if (filtroLista !== 'todos') {
    entradas = entradas.filter(function (e) { return e.status === filtroLista; });
  }
  entradas.sort(function (a, b) { return a.titulo.localeCompare(b.titulo, 'pt-BR'); });

  var grade = el('grade-minha-lista');
  grade.innerHTML = '';
  el('lista-vazia').hidden = entradas.length > 0;
  if (!entradas.length) return;

  // Busca os dados atualizados de cada anime salvo
  for (var i = 0; i < entradas.length; i++) {
    var entrada = entradas[i];
    try {
      var resposta = await kitsu('/anime/' + entrada.id);
      grade.appendChild(criarCartao(resposta.data, { mostrarProgresso: true, permitirRemover: true }));
    } catch (e) {
      // Se a API falhar para um item, mostra o cartão com os dados salvos
      grade.appendChild(criarCartao({
        id: entrada.id,
        attributes: {
          canonicalTitle: entrada.titulo,
          startDate: entrada.ano + '-01-01',
          episodeCount: entrada.totalEpisodios,
          averageRating: null,
          posterImage: { medium: entrada.poster }
        }
      }, { mostrarProgresso: true, permitirRemover: true }));
    }
  }
}

/* ---------- Detalhes do anime (modal) ---------- */

async function abrirDetalhes(anime) {
  animeAberto = anime;
  episodiosAbertos = [];
  episodiosOffset = 0;
  episodiosTotal = 0;
  notaTemporaria = 0;

  var a = anime.attributes;
  el('modal-titulo').textContent = tituloDe(anime);
  el('modal-meta').textContent = descricaoAnime(anime) +
    (a.startDate ? '  •  Estreia: ' + formatarData(a.startDate) : '');
  el('modal-sinopse').textContent = a.synopsis || 'Sem sinopse disponível.';

  var banner = a.coverImage && a.coverImage.large;
  el('modal-banner').src = banner || posterDe(anime, 'large');
  el('modal-banner').hidden = false;

  // Trailer (YouTube), quando o Kitsu tem o vídeo cadastrado
  var trailer = el('modal-trailer');
  if (a.youtubeVideoId) {
    el('modal-trailer-video').src = 'https://www.youtube.com/embed/' + a.youtubeVideoId;
    trailer.hidden = false;
  } else {
    el('modal-trailer-video').src = '';
    trailer.hidden = true;
  }

  // Estado da Minha lista
  var entrada = entradaDaLista(anime);
  el('modal-status').value = entrada ? entrada.status : 'quero-assistir';
  el('modal-remover-lista').hidden = !entrada;
  pintarEstrelas(entrada ? entrada.nota : 0);
  notaTemporaria = entrada ? entrada.nota : 0;

  el('modal-fundo').hidden = false;
  document.body.style.overflow = 'hidden';

  // Episódios e Onde assistir carregam em paralelo
  carregarEpisodios(true);
  carregarOndeAssistir(anime.id);
}

function fecharDetalhes() {
  el('modal-fundo').hidden = true;
  el('modal-trailer-video').src = '';
  document.body.style.overflow = '';
  animeAberto = null;
  if (!el('tela-minha-lista').hidden) carregarMinhaLista();
  atualizarContadorLista();
}

async function carregarOndeAssistir(animeId) {
  var secao = el('modal-onde-assistir');
  var lista = el('modal-links-assistir');
  lista.innerHTML = '';
  secao.hidden = true;
  try {
    var resposta = await kitsu('/anime/' + animeId + '/streaming-links?include=streamer');
    var streamers = {};
    (resposta.included || []).forEach(function (inc) {
      streamers[inc.id] = inc.attributes.siteName || inc.attributes.name || 'Serviço';
    });
    resposta.data.forEach(function (link) {
      var nome = streamers[link.relationships.streamer.data.id] || 'Assistir';
      var item = document.createElement('li');
      var a = document.createElement('a');
      a.href = link.attributes.url;
      a.target = '_blank';
      a.rel = 'noopener';
      var dubs = (link.attributes.dubs || []).join(', ');
      var subs = (link.attributes.subs || []).join(', ');
      a.textContent = nome + (subs ? ' (legendas: ' + subs + ')' : '') + (dubs ? ' (dublado: ' + dubs + ')' : '');
      item.appendChild(a);
      lista.appendChild(item);
    });
    secao.hidden = resposta.data.length === 0;
  } catch (e) {
    console.error('Falha ao carregar links de streaming:', e);
  }
}

async function carregarEpisodios(reiniciar) {
  if (!animeAberto) return;
  if (reiniciar) {
    episodiosAbertos = [];
    episodiosOffset = 0;
    el('modal-episodios').innerHTML = '';
  }
  try {
    var resposta = await kitsu(
      '/anime/' + animeAberto.id + '/episodes?sort=number&page[limit]=20&page[offset]=' + episodiosOffset
    );
    episodiosTotal = resposta.meta ? resposta.meta.count : resposta.data.length;
    episodiosAbertos = episodiosAbertos.concat(resposta.data);
    episodiosOffset += resposta.data.length;
    renderizarEpisodios();
    el('modal-mais-episodios').hidden = episodiosOffset >= episodiosTotal;
    el('modal-total-episodios').textContent = '(' + episodiosTotal + ')';
  } catch (e) {
    el('modal-episodios').innerHTML =
      '<li class="vazio">Não consegui carregar os episódios agora. Tente novamente mais tarde.</li>';
    console.error(e);
  }
}

function renderizarEpisodios() {
  var listaEl = el('modal-episodios');
  listaEl.innerHTML = '';
  var entrada = animeAberto ? entradaDaLista(animeAberto) : null;
  var assistidos = entrada ? entrada.assistidos : [];

  episodiosAbertos.forEach(function (ep) {
    var at = ep.attributes;
    var numero = at.number;
    var li = document.createElement('li');

    if (at.thumbnail && at.thumbnail.original) {
      var img = document.createElement('img');
      img.src = at.thumbnail.original;
      img.alt = '';
      img.loading = 'lazy';
      li.appendChild(img);
    }

    var info = document.createElement('div');
    info.className = 'episodio-info';
    var titulo = document.createElement('strong');
    titulo.textContent = 'Episódio ' + numero + (at.canonicalTitle ? ' — ' + at.canonicalTitle : '');
    info.appendChild(titulo);
    var meta = document.createElement('span');
    var partes = [];
    if (at.airdate) partes.push('Exibido em ' + formatarData(at.airdate));
    if (at.length) partes.push(at.length + ' min');
    if (at.synopsis) partes.push(at.synopsis);
    meta.textContent = partes.join(' • ');
    info.appendChild(meta);
    li.appendChild(info);

    var botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'episodio-assistido' + (assistidos.indexOf(numero) !== -1 ? ' marcado' : '');
    botao.textContent = assistidos.indexOf(numero) !== -1 ? '✓ Assistido' : 'Marcar como assistido';
    botao.addEventListener('click', function () {
      alternarEpisodioAssistido(numero);
    });
    li.appendChild(botao);

    listaEl.appendChild(li);
  });

  atualizarProgressoModal();
}

function atualizarProgressoModal() {
  if (!animeAberto) return;
  var entrada = entradaDaLista(animeAberto);
  var texto = el('modal-progresso');
  if (!entrada || !entrada.totalEpisodios) {
    texto.hidden = true;
    return;
  }
  texto.hidden = false;
  texto.textContent = 'Progresso: ' + entrada.assistidos.length + ' de ' +
    entrada.totalEpisodios + ' episódios assistidos.';
}

function alternarEpisodioAssistido(numero) {
  if (!animeAberto) return;
  // Cada episódio é marcado/desmarcado individualmente: a lista
  // "assistidos" guarda os números, então desmarcar um episódio
  // não afeta os outros e o progresso volta ao episódio anterior.
  // Marcar episódio exige estar na lista; se ainda não estiver, entra como "assistindo"
  var entrada = adicionarNaLista(animeAberto, 'assistindo');
  var i = entrada.assistidos.indexOf(numero);
  if (i === -1) entrada.assistidos.push(numero);
  else entrada.assistidos.splice(i, 1);

  // Concluiu todos os episódios? Marca como concluído automaticamente
  if (entrada.totalEpisodios > 0 && entrada.assistidos.length >= entrada.totalEpisodios) {
    entrada.status = 'concluido';
  } else if (entrada.status === 'concluido' && entrada.assistidos.length < entrada.totalEpisodios) {
    entrada.status = 'assistindo';
  }

  var lista = carregarLista();
  lista[animeAberto.id] = entrada;
  salvarLista(lista);
  el('modal-status').value = entrada.status;
  el('modal-remover-lista').hidden = false;
  renderizarEpisodios();
}

/* ---------- Estrelas (nota de 1 a 5) ---------- */

function pintarEstrelas(nota) {
  var botoes = el('modal-estrelas').querySelectorAll('button');
  botoes.forEach(function (b) {
    b.classList.toggle('selecionada', Number(b.dataset.nota) <= nota);
  });
}

/* ---------- Navegação entre telas ---------- */

function mostrarTela(nome) {
  el('tela-inicio').hidden = nome !== 'inicio';
  el('tela-catalogo').hidden = nome !== 'catalogo';
  el('tela-minha-lista').hidden = nome !== 'minha-lista';

  document.querySelectorAll('.menu button').forEach(function (b) {
    b.classList.toggle('ativo', b.dataset.rota === nome);
  });

  if (nome === 'catalogo') carregarCatalogo(true);
  if (nome === 'minha-lista') carregarMinhaLista();
  window.scrollTo(0, 0);
}

/* ---------- Inicialização ---------- */

function preencherAnos() {
  var select = el('filtro-ano');
  var anoAtual = new Date().getFullYear();
  for (var ano = anoAtual; ano >= 1960; ano--) {
    var opcao = document.createElement('option');
    opcao.value = String(ano);
    opcao.textContent = String(ano);
    select.appendChild(opcao);
  }
}

function ligarEventos() {
  // Menu
  document.querySelectorAll('.menu button').forEach(function (b) {
    b.addEventListener('click', function () { mostrarTela(b.dataset.rota); });
  });
  el('logo').addEventListener('click', function (e) {
    e.preventDefault();
    mostrarTela('inicio');
  });

  // Busca
  el('form-busca').addEventListener('submit', function (e) {
    e.preventDefault();
    filtrosCatalogo.texto = el('campo-busca').value.trim();
    mostrarTela('catalogo');
  });

  // Filtros do catálogo
  el('filtro-genero').addEventListener('change', function (e) {
    filtrosCatalogo.genero = e.target.value;
    carregarCatalogo(true);
  });
  el('filtro-ano').addEventListener('change', function (e) {
    filtrosCatalogo.ano = e.target.value;
    carregarCatalogo(true);
  });
  el('ordenar').addEventListener('change', function (e) {
    filtrosCatalogo.ordenar = e.target.value;
    carregarCatalogo(true);
  });
  el('carregar-mais').addEventListener('click', function () { carregarCatalogo(false); });

  // Abas da Minha lista
  document.querySelectorAll('.abas-lista button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.abas-lista button').forEach(function (x) {
        x.classList.remove('ativo');
      });
      b.classList.add('ativo');
      filtroLista = b.dataset.status;
      carregarMinhaLista();
    });
  });

  // Modal
  el('modal-fechar').addEventListener('click', fecharDetalhes);
  el('modal-fundo').addEventListener('click', function (e) {
    if (e.target === el('modal-fundo')) fecharDetalhes();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !el('modal-fundo').hidden) fecharDetalhes();
  });
  el('modal-mais-episodios').addEventListener('click', function () {
    carregarEpisodios(false);
  });

  // Salvar / remover da lista no modal
  el('modal-salvar-lista').addEventListener('click', function () {
    if (!animeAberto) return;
    var entrada = adicionarNaLista(animeAberto, el('modal-status').value);
    entrada.nota = notaTemporaria;
    var lista = carregarLista();
    lista[animeAberto.id] = entrada;
    salvarLista(lista);
    el('modal-remover-lista').hidden = false;
    el('modal-salvar-lista').textContent = '✓ Salvo na minha lista';
    setTimeout(function () {
      el('modal-salvar-lista').textContent = 'Salvar na minha lista';
    }, 2000);
  });
  el('modal-remover-lista').addEventListener('click', function () {
    if (!animeAberto) return;
    removerDaLista(animeAberto.id);
    el('modal-remover-lista').hidden = true;
    notaTemporaria = 0;
    pintarEstrelas(0);
    renderizarEpisodios();
  });

  // Estrelas
  el('modal-estrelas').querySelectorAll('button').forEach(function (b) {
    b.addEventListener('click', function () {
      notaTemporaria = Number(b.dataset.nota);
      pintarEstrelas(notaTemporaria);
    });
  });
}

preencherAnos();
ligarEventos();
atualizarContadorLista();
carregarGeneros();
carregarInicio();
