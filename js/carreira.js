// js/carreira.js
// Sistemas de gestão fora de campo: treinos focados, moral/forma recente,
// categoria de base/olheiro, mercado de transferências dinâmico, contratos/salários,
// metas da diretoria, alertas pré-jogo e virada de temporada.

import { formatarDataBR } from "./financeiro.js";
import { inicializarCompeticoes } from "./competicoes.js";

var FOCOS_TREINO = {
  fisico: {
    id: "fisico",
    nome: "Físico e Recuperação",
    recuperacaoFisica: 12,
    bonusEntrosamento: 1,
    bonusFinalizacao: 0,
    bonusDefesa: 0
  },
  tatico: {
    id: "tatico",
    nome: "Tático e Entrosamento",
    recuperacaoFisica: 6,
    bonusEntrosamento: 4,
    bonusFinalizacao: 0,
    bonusDefesa: 1
  },
  ofensivo: {
    id: "ofensivo",
    nome: "Finalização e Ataque",
    recuperacaoFisica: 5,
    bonusEntrosamento: 1,
    bonusFinalizacao: 2,
    bonusDefesa: 0
  },
  defensivo: {
    id: "defensivo",
    nome: "Postura Defensiva e Bola Parada",
    recuperacaoFisica: 6,
    bonusEntrosamento: 1,
    bonusFinalizacao: 0,
    bonusDefesa: 2
  }
};

export function garantirEstadoCarreira(state) {
  if (!state) return;

  if (!state.temporadaAtual) {
    state.temporadaAtual = 2027;
  }

  if (!state.treinoFoco || !FOCOS_TREINO[state.treinoFoco]) {
    state.treinoFoco = "tatico";
  }

  if (!state.janelaTransferencias) {
    state.janelaTransferencias = {
      aberta: true,
      nome: "Janela de Transferências",
      fechaEm: state.temporadaAtual + "-08-31",
      orcamentoTransferencias: state.financas && typeof state.financas.saldo === "number"
        ? Math.max(2000000, Math.round(state.financas.saldo * 0.35))
        : 8500000
    };
  }

  if (!state.basePromessas || !state.basePromessas.length) {
    state.basePromessas = [
      { id: "base-1", nome: "Cauã Martins", idade: 18, posicao: "MEI", forca: 67, potencial: 82, salarioMensal: 35000 },
      { id: "base-2", nome: "Rafael Nogueira", idade: 19, posicao: "ZAG", forca: 68, potencial: 80, salarioMensal: 32000 },
      { id: "base-3", nome: "Lucas Peixoto", idade: 17, posicao: "ATA", forca: 66, potencial: 84, salarioMensal: 30000 }
    ];
  }

  if (!state.mercadoJogadores || !state.mercadoJogadores.length) {
    state.mercadoJogadores = [
      { id: "merc-1", nome: "Matheus França", idade: 23, posicao: "MEI", forca: 77, clubeAtualId: "fla", clubeAtualNome: "Flamengo", valorPasse: 6200000, salarioMensal: 260000, contratoMeses: 24 },
      { id: "merc-2", nome: "Kaio Jorge", idade: 24, posicao: "ATA", forca: 76, clubeAtualId: "cru", clubeAtualNome: "Cruzeiro", valorPasse: 5400000, salarioMensal: 240000, contratoMeses: 18 },
      { id: "merc-3", nome: "Alan Franco", idade: 28, posicao: "VOL", forca: 75, clubeAtualId: "spfc", clubeAtualNome: "São Paulo", valorPasse: 3800000, salarioMensal: 190000, contratoMeses: 12 },
      { id: "merc-4", nome: "Lucas Piton", idade: 26, posicao: "LAT", forca: 75, clubeAtualId: "vas", clubeAtualNome: "Vasco", valorPasse: 4100000, salarioMensal: 185000, contratoMeses: 20 }
    ];
  }

  if (!state.metasDiretoria || !state.metasDiretoria.length) {
    state.metasDiretoria = [
      { id: "meta-br", descricao: "Terminar o Brasileirão no G-6", tipo: "tabela_posicao", competicao: "Campeonato Brasileiro", alvoPosicao: 6, cumprida: false },
      { id: "meta-cdb", descricao: "Avançar às quartas ou mais na Copa do Brasil", tipo: "copa_fase", competicao: "Copa do Brasil", cumprida: false },
      { id: "meta-fin", descricao: "Manter confiança da diretoria em pelo menos 65%", tipo: "confianca_min", alvoConfianca: 65, cumprida: false }
    ];
  }

  if (state.elenco && Array.isArray(state.elenco)) {
    state.elenco.forEach(function (j) {
      if (typeof j.salarioMensal !== "number") {
        var baseSal = j.forca >= 80 ? 420000 : j.forca >= 75 ? 220000 : 110000;
        j.salarioMensal = baseSal;
      }
      if (typeof j.contratoMeses !== "number") {
        j.contratoMeses = 18;
      }
      if (!j.formaRecente) {
        j.formaRecente = "estavel";
      }
      if (typeof j.jogosSemEntrar !== "number") {
        j.jogosSemEntrar = 0;
      }
    });
  }
}

export function definirFocoTreino(state, focoId) {
  garantirEstadoCarreira(state);
  if (!FOCOS_TREINO[focoId]) {
    return { ok: false, motivo: "Foco de treino inválido." };
  }
  state.treinoFoco = focoId;
  return { ok: true, foco: FOCOS_TREINO[focoId] };
}

export function aplicarTreinoDiario(state) {
  garantirEstadoCarreira(state);
  var foco = FOCOS_TREINO[state.treinoFoco] || FOCOS_TREINO.tatico;

  if (state.tatica) {
    state.tatica.entrosamento = Math.min(100, (state.tatica.entrosamento || 75) + foco.bonusEntrosamento);
  }

  if (state.elenco && Array.isArray(state.elenco)) {
    state.elenco.forEach(function (j) {
      if (typeof j.fisico === "number") {
        var ganho = j.status === "lesionado" ? Math.round(foco.recuperacaoFisica * 0.5) : foco.recuperacaoFisica;
        j.fisico = Math.min(100, j.fisico + ganho);
      }
    });
  }

  return foco;
}

export function atualizarMoralEFormaPosJogo(state, sessao) {
  garantirEstadoCarreira(state);
  if (!state.elenco || !sessao) return;

  var idsEmCampo = (sessao.emCampo || []).map(function (ec) {
    return ec.id;
  });

  state.elenco.forEach(function (j) {
    var participou = idsEmCampo.indexOf(j.id) !== -1;
    var registroCampo = (sessao.emCampo || []).find(function (ec) {
      return ec.id === j.id;
    });

    if (participou && registroCampo) {
      j.jogosSemEntrar = 0;
      if (registroCampo.gols > 0 || registroCampo.assistencias > 0 || registroCampo.nota >= 7.5) {
        j.formaRecente = "em_alta";
        j.moral = Math.min(100, (j.moral || 75) + 3);
      } else if (registroCampo.nota < 5.8 || registroCampo.vermelho) {
        j.formaRecente = "em_baixa";
        j.moral = Math.max(40, (j.moral || 75) - 3);
      } else {
        j.formaRecente = "estavel";
      }
    } else if (!j.status || j.status === "disponivel") {
      j.jogosSemEntrar = (j.jogosSemEntrar || 0) + 1;
      if (j.jogosSemEntrar >= 4) {
        j.moral = Math.max(45, (j.moral || 75) - 2);
      }
    }
  });
}

export function promoverJogadorDaBase(state, promessaId) {
  garantirEstadoCarreira(state);
  var idx = state.basePromessas.findIndex(function (p) {
    return p.id === promessaId;
  });
  if (idx === -1) {
    return { ok: false, motivo: "Atleta da base não encontrado." };
  }

  var promessa = state.basePromessas[idx];
  state.basePromessas.splice(idx, 1);

  var novoJogador = {
    id: "prom-" + Date.now(),
    nome: promessa.nome,
    idade: promessa.idade,
    posicao: promessa.posicao,
    forca: promessa.forca,
    potencial: promessa.potencial,
    fisico: 92,
    moral: 82,
    status: "disponivel",
    cartoesAmarelos: 0,
    jogosSuspenso: 0,
    diasLesao: 0,
    salarioMensal: promessa.salarioMensal || 35000,
    contratoMeses: 36,
    formaRecente: "estavel",
    jogosSemEntrar: 0,
    stats: { jogos: 0, gols: 0, assistencias: 0, amarelos: 0, notaMedia: 6.5 }
  };

  state.elenco.push(novoJogador);
  state.noticias.unshift({
    data: state.dataAtual,
    tag: "CATEGORIAS DE BASE",
    titulo: promessa.nome + " é promovido ao elenco profissional do Galo",
    texto: "O jovem de " + promessa.idade + " anos (" + promessa.posicao + ") passa a integrar o grupo principal."
  });

  return { ok: true, jogador: novoJogador };
}

export function contratarJogadorMercado(state, jogadorMercadoId) {
  garantirEstadoCarreira(state);
  if (!state.janelaTransferencias || !state.janelaTransferencias.aberta) {
    return { ok: false, motivo: "A janela de transferências está fechada." };
  }

  var idx = state.mercadoJogadores.findIndex(function (m) {
    return m.id === jogadorMercadoId;
  });
  if (idx === -1) {
    return { ok: false, motivo: "Jogador não disponível no mercado." };
  }

  var alvo = state.mercadoJogadores[idx];
  var saldoAtual = state.financas && typeof state.financas.saldo === "number" ? state.financas.saldo : 0;

  if (alvo.valorPasse > state.janelaTransferencias.orcamentoTransferencias || alvo.valorPasse > saldoAtual) {
    return { ok: false, motivo: "Orçamento ou saldo insuficiente para contratar " + alvo.nome + "." };
  }

  state.janelaTransferencias.orcamentoTransferencias -= alvo.valorPasse;
  if (state.financas && typeof state.financas.saldo === "number") {
    state.financas.saldo -= alvo.valorPasse;
  }
  state.mercadoJogadores.splice(idx, 1);

  var contratado = {
    id: "ref-" + Date.now(),
    nome: alvo.nome,
    idade: alvo.idade,
    posicao: alvo.posicao,
    forca: alvo.forca,
    fisico: 90,
    moral: 80,
    status: "disponivel",
    cartoesAmarelos: 0,
    jogosSuspenso: 0,
    diasLesao: 0,
    salarioMensal: alvo.salarioMensal || 200000,
    contratoMeses: alvo.contratoMeses || 24,
    formaRecente: "estavel",
    jogosSemEntrar: 0,
    stats: { jogos: 0, gols: 0, assistencias: 0, amarelos: 0, notaMedia: 6.5 }
  };

  state.elenco.push(contratado);
  state.noticias.unshift({
    data: state.dataAtual,
    tag: "MERCADO DA BOLA",
    titulo: "Reforço confirmado: " + contratado.nome + " é do Atlético-MG",
    texto: "O atleta chega do " + alvo.clubeAtualNome + " para reforçar o setor de " + contratado.posicao + "."
  });

  return { ok: true, jogador: contratado };
}

export function renovarContratoJogador(state, jogadorId, mesesAdicionais, aumentoPercentual) {
  garantirEstadoCarreira(state);
  if (mesesAdicionais === undefined) mesesAdicionais = 12;
  if (aumentoPercentual === undefined) aumentoPercentual = 0.12;

  var jogador = (state.elenco || []).find(function (j) {
    return j.id === jogadorId;
  });
  if (!jogador) {
    return { ok: false, motivo: "Jogador não encontrado no elenco." };
  }

  jogador.contratoMeses = (jogador.contratoMeses || 12) + mesesAdicionais;
  jogador.salarioMensal = Math.round((jogador.salarioMensal || 150000) * (1 + aumentoPercentual));
  jogador.moral = Math.min(100, (jogador.moral || 75) + 5);

  return { ok: true, jogador: jogador };
}

export function processarFolhaEContratosMensais(state) {
  garantirEstadoCarreira(state);
  var folhaTotal = 0;

  (state.elenco || []).forEach(function (j) {
    folhaTotal += Number(j.salarioMensal || 0);
    if (typeof j.contratoMeses === "number") {
      j.contratoMeses = Math.max(0, j.contratoMeses - 1);
      if (j.contratoMeses === 2) {
        state.noticias.unshift({
          data: state.dataAtual,
          tag: "CONTRATOS",
          titulo: "Contrato de " + j.nome + " vence em 2 meses",
          texto: "Avalie a renovação para evitar saída sem compensação financeira."
        });
      }
    }
  });

  if (state.financas && typeof state.financas.saldo === "number") {
    state.financas.saldo -= folhaTotal;
  }

  if (state.janelaTransferencias && state.janelaTransferencias.aberta && state.dataAtual > state.janelaTransferencias.fechaEm) {
    state.janelaTransferencias.aberta = false;
    state.noticias.unshift({
      data: state.dataAtual,
      tag: "MERCADO",
      titulo: "Janela de transferências encerrada",
      texto: "Novas contratações só poderão ser registradas na próxima janela."
    });
  }

  return folhaTotal;
}

export function gerarAlertasPreJogo(state, proximoJogo) {
  garantirEstadoCarreira(state);
  var alertas = [];
  var elenco = state.elenco || [];

  var pendurados = elenco.filter(function (j) {
    return (j.cartoesAmarelos || 0) === 2;
  });
  if (pendurados.length > 0) {
    alertas.push("Pendurados (2 amarelos): " + pendurados.map(function (j) { return j.nome; }).join(", ") + ".");
  }

  var cansados = elenco.filter(function (j) {
    return j.status === "disponivel" && typeof j.fisico === "number" && j.fisico < 65;
  });
  if (cansados.length > 0) {
    alertas.push("Físico baixo (<65%): " + cansados.map(function (j) { return j.nome; }).join(", ") + ".");
  }

  var voltando = elenco.filter(function (j) {
    return j.status === "lesionado" && typeof j.diasLesao === "number" && j.diasLesao <= 3;
  });
  if (voltando.length > 0) {
    alertas.push("Retorno médico em breve: " + voltando.map(function (j) { return j.nome; }).join(", ") + ".");
  }

  if (state.janelaTransferencias && state.janelaTransferencias.aberta) {
    alertas.push("Janela aberta até " + formatarDataBR(state.janelaTransferencias.fechaEm) + ".");
  }

  if (proximoJogo) {
    alertas.push("Próximo jogo: " + proximoJogo.mandanteNome + " x " + proximoJogo.visitanteNome + " (" + proximoJogo.competicao + ").");
  }

  return alertas;
}

export function avaliarMetasDiretoria(state) {
  garantirEstadoCarreira(state);
  var compBra = state.competicoes ? state.competicoes["Campeonato Brasileiro"] : null;
  var compCdb = state.competicoes ? state.competicoes["Copa do Brasil"] : null;

  (state.metasDiretoria || []).forEach(function (meta) {
    if (meta.tipo === "tabela_posicao" && compBra && compBra.tabela) {
      var pos = compBra.tabela.findIndex(function (r) {
        return r.id === "cam";
      });
      meta.cumprida = pos !== -1 && pos + 1 <= (meta.alvoPosicao || 6);
    } else if (meta.tipo === "copa_fase" && compCdb && compCdb.jogos) {
      var jogosGaloCdb = compCdb.jogos.filter(function (j) {
        return j.finalizado && (j.mandanteId === "cam" || j.visitanteId === "cam");
      });
      meta.cumprida = jogosGaloCdb.length >= 4;
    } else if (meta.tipo === "confianca_min" && state.diretoria) {
      meta.cumprida = (state.diretoria.confianca || 0) >= (meta.alvoConfianca || 65);
    }
  });

  return state.metasDiretoria;
}

export function virarTemporada(state) {
  garantirEstadoCarreira(state);
  avaliarMetasDiretoria(state);

  var metasCumpridas = (state.metasDiretoria || []).filter(function (m) {
    return m.cumprida;
  }).length;
  var totalMetas = (state.metasDiretoria || []).length || 1;

  if (metasCumpridas >= Math.ceil(totalMetas / 2)) {
    state.diretoria.confianca = Math.min(100, (state.diretoria.confianca || 70) + 8);
  } else {
    state.diretoria.confianca = Math.max(0, (state.diretoria.confianca || 70) - 10);
  }

  var novaTemporada = Number(state.temporadaAtual || 2027) + 1;
  state.temporadaAtual = novaTemporada;
  state.dataAtual = novaTemporada + "-01-15";

  (state.elenco || []).forEach(function (j) {
    j.idade = (j.idade || 24) + 1;
    j.fisico = 100;
    j.cartoesAmarelos = 0;
    j.jogosSuspenso = 0;
    j.diasLesao = 0;
    j.status = "disponivel";
    if (j.potencial && j.idade <= 23 && j.forca < j.potencial) {
      j.forca = Math.min(j.potencial, j.forca + 2);
    }
    j.stats = { jogos: 0, gols: 0, assistencias: 0, amarelos: 0, notaMedia: 6.5 };
  });

  state.competicoes = inicializarCompeticoes(state.clubes || [], state.participacoes || {}, novaTemporada);
  state.janelaTransferencias = {
    aberta: true,
    nome: "Janela de Início de Temporada",
    fechaEm: novaTemporada + "-03-31",
    orcamentoTransferencias: state.financas && typeof state.financas.saldo === "number"
      ? Math.max(3000000, Math.round(state.financas.saldo * 0.40))
      : 9000000
  };

  state.noticias.unshift({
    data: state.dataAtual,
    tag: "NOVA TEMPORADA",
    titulo: "Temporada " + novaTemporada + " iniciada no Atlético-MG!",
    texto: "Metas avaliadas (" + metasCumpridas + "/" + totalMetas + " cumpridas). Elenco recondicionado e calendário gerado."
  });

  return state;
}