import { formatarDataBR } from "./financeiro.js";

const CLUBES_SERIE_A_COMPLETO = [
  { id: "cam", nome: "Atlético-MG", forca: 80, estadio: "Arena MRV" },
  { id: "cru", nome: "Cruzeiro", forca: 79, estadio: "Mineirão" },
  { id: "fla", nome: "Flamengo", forca: 83, estadio: "Maracanã" },
  { id: "pal", nome: "Palmeiras", forca: 83, estadio: "Allianz Parque" },
  { id: "bot", nome: "Botafogo", forca: 82, estadio: "Nilton Santos" },
  { id: "int", nome: "Internacional", forca: 79, estadio: "Beira-Rio" },
  { id: "spfc", nome: "São Paulo", forca: 79, estadio: "Morumbi" },
  { id: "cor", nome: "Corinthians", forca: 78, estadio: "Neo Química Arena" },
  { id: "bah", nome: "Bahia", forca: 78, estadio: "Fonte Nova" },
  { id: "for", nome: "Fortaleza", forca: 78, estadio: "Castelão" },
  { id: "gre", nome: "Grêmio", forca: 77, estadio: "Arena do Grêmio" },
  { id: "flu", nome: "Fluminense", forca: 77, estadio: "Maracanã" },
  { id: "ath", nome: "Athletico-PR", forca: 76, estadio: "Ligga Arena" },
  { id: "vas", nome: "Vasco", forca: 76, estadio: "São Januário" },
  { id: "bra", nome: "RB Bragantino", forca: 75, estadio: "Nabi Abi Chedid" },
  { id: "vit", nome: "Vitória", forca: 74, estadio: "Barradão" },
  { id: "cui", nome: "Cuiabá", forca: 73, estadio: "Arena Pantanal" },
  { id: "cri", nome: "Criciúma", forca: 73, estadio: "Heriberto Hülse" },
  { id: "juvent", nome: "Juventude", forca: 73, estadio: "Alfredo Jaconi" },
  { id: "ame", nome: "América-MG", forca: 74, estadio: "Independência" }
];

var CLASSICOS_MINEIROS = ["cru", "ame"];
var RIVAIS_PESADOS = ["cru", "fla", "pal", "bot", "spfc", "cor", "int", "gre"];

function criarTabelaInicial(clubes) {
  return clubes.map(function (c) {
    return {
      id: c.id,
      nome: c.nome,
      pts: 0,
      j: 0,
      v: 0,
      e: 0,
      d: 0,
      gp: 0,
      gc: 0,
      sg: 0
    };
  });
}

function adicionarDiasISO(dataBaseISO, dias) {
  var dt = new Date(dataBaseISO + "T12:00:00");
  dt.setDate(dt.getDate() + dias);
  return dt.toISOString().split("T")[0];
}

function gerarJogosPontosCorridos(clubes, nomeCompeticao, prefixoId, dataInicioISO, intervaloDias, turnoEReturno) {
  if (turnoEReturno === undefined) {
    turnoEReturno = true;
  }

  var times = clubes.slice();
  if (times.length % 2 !== 0) {
    times.push({ id: "bye", nome: "Folga", forca: 0, estadio: "" });
  }

  var n = times.length;
  var rodadasTurno = n - 1;
  var jogosPorRodada = n / 2;
  var jogos = [];

  var rotativos = times.slice(1);
  var fixo = times[0];

  for (var r = 0; r < rodadasTurno; r++) {
    var dataTurno = adicionarDiasISO(dataInicioISO, r * intervaloDias);
    var pares = [[fixo, rotativos[0]]];
    for (var i = 1; i < jogosPorRodada; i++) {
      pares.push([rotativos[i], rotativos[rotativos.length - i]]);
    }

    pares.forEach(function (par, idx) {
      var a = par[0];
      var b = par[1];
      if (a.id === "bye" || b.id === "bye") return;
      var mandante = (r + idx) % 2 === 0 ? a : b;
      var visitante = mandante.id === a.id ? b : a;
      jogos.push({
        id: prefixoId + "-t" + (r + 1) + "-" + (idx + 1),
        data: dataTurno,
        competicao: nomeCompeticao,
        fase: (r + 1) + "ª Rodada",
        mandanteId: mandante.id,
        mandanteNome: mandante.nome,
        visitanteId: visitante.id,
        visitanteNome: visitante.nome,
        estadio: mandante.estadio || "Estádio Local",
        golsMandante: null,
        golsVisitante: null,
        finalizado: false
      });
    });

    if (turnoEReturno) {
      var rodadaReturno = r + 1 + rodadasTurno;
      var dataReturno = adicionarDiasISO(dataInicioISO, (r + rodadasTurno) * intervaloDias + 14);
      pares.forEach(function (par, idx) {
        var a = par[0];
        var b = par[1];
        if (a.id === "bye" || b.id === "bye") return;
        var mandante = (r + idx) % 2 === 0 ? b : a;
        var visitante = mandante.id === b.id ? a : b;
        jogos.push({
          id: prefixoId + "-r" + (r + 1) + "-" + (idx + 1),
          data: dataReturno,
          competicao: nomeCompeticao,
          fase: rodadaReturno + "ª Rodada",
          mandanteId: mandante.id,
          mandanteNome: mandante.nome,
          visitanteId: visitante.id,
          visitanteNome: visitante.nome,
          estadio: mandante.estadio || "Estádio Local",
          golsMandante: null,
          golsVisitante: null,
          finalizado: false
        });
      });
    }

    rotativos = [rotativos[rotativos.length - 1]].concat(rotativos.slice(0, rotativos.length - 1));
  }

  jogos.sort(function (a, b) {
    return a.data.localeCompare(b.data);
  });
  return jogos;
}

export function ehClassicoOuJogoGrande(jogo) {
  if (!jogo) return false;
  var envolvidos = [jogo.mandanteId, jogo.visitanteId];
  var temGalo = envolvidos.indexOf("cam") !== -1;
  var outro = jogo.mandanteId === "cam" ? jogo.visitanteId : jogo.mandanteId;
  if (temGalo && (CLASSICOS_MINEIROS.indexOf(outro) !== -1 || RIVAIS_PESADOS.indexOf(outro) !== -1)) {
    return true;
  }
  return envolvidos.indexOf("cam") !== -1 && jogo.competicao !== "Campeonato Mineiro" && (jogo.fase || "").toLowerCase().indexOf("final") !== -1;
}

export function obterPlacarAgregadoConfronto(comp, jogo) {
  if (!comp || !comp.jogos || !jogo) return null;
  var outroId = jogo.mandanteId === "cam" ? jogo.visitanteId : jogo.mandanteId;
  var jogosConfronto = comp.jogos.filter(function (j) {
    if (j.competicao !== jogo.competicao) return false;
    var times = [j.mandanteId, j.visitanteId];
    return times.indexOf("cam") !== -1 && times.indexOf(outroId) !== -1;
  });

  if (jogosConfronto.length < 2) return null;

  var golsGalo = 0;
  var golsAdv = 0;
  var todosFinalizados = true;

  jogosConfronto.forEach(function (j) {
    if (!j.finalizado) {
      todosFinalizados = false;
      return;
    }
    if (j.mandanteId === "cam") {
      golsGalo += Number(j.golsMandante || 0);
      golsAdv += Number(j.golsVisitante || 0);
    } else {
      golsGalo += Number(j.golsVisitante || 0);
      golsAdv += Number(j.golsMandante || 0);
    }
  });

  return {
    golsGalo: golsGalo,
    golsAdv: golsAdv,
    todosFinalizados: todosFinalizados
  };
}

export function inicializarCompeticoes(clubesDoJson, participacoes, temporada) {
  if (!clubesDoJson) clubesDoJson = [];
  if (!participacoes) participacoes = {};
  if (!temporada) temporada = 2027;

  var mapaJson = new Map(
    clubesDoJson.map(function (c) {
      return [c.id, c];
    })
  );

  var clubesCompletos = CLUBES_SERIE_A_COMPLETO.map(function (c) {
    var extra = mapaJson.get(c.id) || {};
    return Object.assign({}, c, extra);
  });

  var mineiroClubes = clubesCompletos.filter(function (c) {
    return ["cam", "cru", "ame", "bra", "ath", "for", "bah", "gre"].indexOf(c.id) !== -1;
  });

  var galo = clubesCompletos.find(function (c) {
    return c.id === "cam";
  }) || { id: "cam", nome: "Atlético-MG", estadio: "Arena MRV" };

  var mineiroJogos = gerarJogosPontosCorridos(
    mineiroClubes,
    "Campeonato Mineiro",
    "min-" + temporada,
    temporada + "-01-18",
    4,
    false
  );

  var brasileiroJogos = gerarJogosPontosCorridos(
    clubesCompletos,
    "Campeonato Brasileiro",
    "bra-" + temporada,
    temporada + "-04-04",
    4,
    true
  );

  var cdbJogos = [
    { id: "cdb-" + temporada + "-1", data: temporada + "-03-10", competicao: "Copa do Brasil", fase: "3ª Fase (Ida)", mandanteId: "bah", mandanteNome: "Bahia", visitanteId: "cam", visitanteNome: "Atlético-MG", estadio: "Fonte Nova", golsMandante: null, golsVisitante: null, finalizado: false },
    { id: "cdb-" + temporada + "-2", data: temporada + "-03-24", competicao: "Copa do Brasil", fase: "3ª Fase (Volta)", mandanteId: "cam", mandanteNome: "Atlético-MG", visitanteId: "bah", visitanteNome: "Bahia", estadio: "Arena MRV", golsMandante: null, golsVisitante: null, finalizado: false },
    { id: "cdb-" + temporada + "-3", data: temporada + "-05-12", competicao: "Copa do Brasil", fase: "Oitavas (Ida)", mandanteId: "cam", mandanteNome: "Atlético-MG", visitanteId: "gre", visitanteNome: "Grêmio", estadio: "Arena MRV", golsMandante: null, golsVisitante: null, finalizado: false },
    { id: "cdb-" + temporada + "-4", data: temporada + "-05-26", competicao: "Copa do Brasil", fase: "Oitavas (Volta)", mandanteId: "gre", mandanteNome: "Grêmio", visitanteId: "cam", visitanteNome: "Atlético-MG", estadio: "Arena do Grêmio", golsMandante: null, golsVisitante: null, finalizado: false }
  ];

  var competicoes = {
    "Campeonato Mineiro": {
      nome: "Campeonato Mineiro",
      tipo: "pontos_corridos",
      faseAtual: "Fase Classificatória",
      regulamento: "Vitória vale 3 pontos, empate 1 e derrota 0. Saldo de gols é critério de desempate.",
      tabela: criarTabelaInicial(mineiroClubes),
      jogos: mineiroJogos
    },
    "Campeonato Brasileiro": {
      nome: "Campeonato Brasileiro",
      tipo: "pontos_corridos",
      faseAtual: "Série A (38 Rodadas)",
      regulamento: "Turno e returno em pontos corridos com 20 clubes. Vaga direta à Libertadores via G-4.",
      tabela: criarTabelaInicial(clubesCompletos),
      jogos: brasileiroJogos
    },
    "Copa do Brasil": {
      nome: "Copa do Brasil",
      tipo: "mata_mata",
      faseAtual: "Mata-Mata",
      regulamento: "Confrontos eliminatórios com partidas de ida e volta. Em caso de empate no agregado, decisão por pênaltis.",
      tabela: [],
      jogos: cdbJogos
    }
  };

  if (participacoes["Copa Libertadores"]) {
    competicoes["Copa Libertadores"] = {
      nome: "Copa Libertadores",
      tipo: "mata_mata",
      faseAtual: "Fase de Grupos / Mata-Mata",
      regulamento: "Disputa continental sul-americana entre os melhores clubes do continente.",
      tabela: [],
      jogos: [
        { id: "lib-" + temporada + "-1", data: temporada + "-04-08", competicao: "Copa Libertadores", fase: "Grupo - 1ª Rodada", mandanteId: "cam", mandanteNome: "Atlético-MG", visitanteId: "flu", visitanteNome: "Fluminense", estadio: galo.estadio, golsMandante: null, golsVisitante: null, finalizado: false },
        { id: "lib-" + temporada + "-2", data: temporada + "-04-22", competicao: "Copa Libertadores", fase: "Grupo - 2ª Rodada", mandanteId: "bot", mandanteNome: "Botafogo", visitanteId: "cam", visitanteNome: "Atlético-MG", estadio: "Nilton Santos", golsMandante: null, golsVisitante: null, finalizado: false },
        { id: "lib-" + temporada + "-3", data: temporada + "-05-06", competicao: "Copa Libertadores", fase: "Grupo - 3ª Rodada", mandanteId: "cam", mandanteNome: "Atlético-MG", visitanteId: "spfc", visitanteNome: "São Paulo", estadio: galo.estadio, golsMandante: null, golsVisitante: null, finalizado: false }
      ]
    };
  }

  if (participacoes["Copa Sul-Americana"]) {
    competicoes["Copa Sul-Americana"] = {
      nome: "Copa Sul-Americana",
      tipo: "mata_mata",
      faseAtual: "Fase de Grupos",
      regulamento: "Torneio continental da CONMEBOL.",
      tabela: [],
      jogos: [
        { id: "sul-" + temporada + "-1", data: temporada + "-04-15", competicao: "Copa Sul-Americana", fase: "Grupo - 1ª Rodada", mandanteId: "cam", mandanteNome: "Atlético-MG", visitanteId: "for", visitanteNome: "Fortaleza", estadio: galo.estadio, golsMandante: null, golsVisitante: null, finalizado: false },
        { id: "sul-" + temporada + "-2", data: temporada + "-04-29", competicao: "Copa Sul-Americana", fase: "Grupo - 2ª Rodada", mandanteId: "vas", mandanteNome: "Vasco", visitanteId: "cam", visitanteNome: "Atlético-MG", estadio: "São Januário", golsMandante: null, golsVisitante: null, finalizado: false }
      ]
    };
  }

  if (participacoes["Recopa"]) {
    competicoes["Recopa"] = {
      nome: "Recopa",
      tipo: "mata_mata",
      faseAtual: "Final",
      regulamento: "Decisão continental em jogo único.",
      tabela: [],
      jogos: [
        { id: "rec-" + temporada + "-1", data: temporada + "-02-27", competicao: "Recopa", fase: "Final", mandanteId: "cam", mandanteNome: "Atlético-MG", visitanteId: "bot", visitanteNome: "Botafogo", estadio: galo.estadio, golsMandante: null, golsVisitante: null, finalizado: false }
      ]
    };
  }

  if (participacoes["Mundial de Clubes"]) {
    competicoes["Mundial de Clubes"] = {
      nome: "Mundial de Clubes",
      tipo: "mata_mata",
      faseAtual: "Quartas de Final",
      regulamento: "Competição internacional de clubes.",
      tabela: [],
      jogos: [
        { id: "mun-" + temporada + "-1", data: temporada + "-06-15", competicao: "Mundial de Clubes", fase: "Quartas de Final", mandanteId: "cam", mandanteNome: "Atlético-MG", visitanteId: "gre", visitanteNome: "Grêmio", estadio: galo.estadio, golsMandante: null, golsVisitante: null, finalizado: false }
      ]
    };
  }

  return competicoes;
}

export function registrarResultadoNaTabela(comp, jogo) {
  if (!comp || !comp.tabela || !comp.tabela.length) return;
  var mand = comp.tabela.find(function (r) {
    return r.id === jogo.mandanteId;
  });
  var vis = comp.tabela.find(function (r) {
    return r.id === jogo.visitanteId;
  });
  if (!mand || !vis) return;

  mand.j += 1;
  vis.j += 1;
  mand.gp += jogo.golsMandante;
  mand.gc += jogo.golsVisitante;
  vis.gp += jogo.golsVisitante;
  vis.gc += jogo.golsMandante;

  if (jogo.golsMandante > jogo.golsVisitante) {
    mand.v += 1;
    mand.pts += 3;
    vis.d += 1;
  } else if (jogo.golsVisitante > jogo.golsMandante) {
    vis.v += 1;
    vis.pts += 3;
    mand.d += 1;
  } else {
    mand.e += 1;
    vis.e += 1;
    mand.pts += 1;
    vis.pts += 1;
  }

  mand.sg = mand.gp - mand.gc;
  vis.sg = vis.gp - vis.gc;

  comp.tabela.sort(function (a, b) {
    return b.pts - a.pts || b.v - a.v || b.sg - a.sg || b.gp - a.gp;
  });
}

export function registrarResultadoJogo(state, jogo, golsMandante, golsVisitante) {
  if (!jogo) return;
  jogo.golsMandante = golsMandante;
  jogo.golsVisitante = golsVisitante;
  jogo.finalizado = true;

  var comp = state && state.competicoes ? state.competicoes[jogo.competicao] : null;
  if (comp) {
    registrarResultadoNaTabela(comp, jogo);
  }
}

export function simularJogosOutrosClubesNaData(state, dataISO) {
  Object.values(state.competicoes).forEach(function (comp) {
    comp.jogos.forEach(function (jogo) {
      if (
        !jogo.finalizado &&
        jogo.data === dataISO &&
        jogo.mandanteId !== "cam" &&
        jogo.visitanteId !== "cam"
      ) {
        var cM = (comp.tabela && comp.tabela.find(function (c) {
          return c.id === jogo.mandanteId;
        })) || { forca: 76 };
        var cV = (comp.tabela && comp.tabela.find(function (c) {
          return c.id === jogo.visitanteId;
        })) || { forca: 76 };
        var forcaM = cM.forca || 76;
        var forcaV = cV.forca || 76;
        var diff = (forcaM + 1.5 - forcaV) / 16;
        jogo.golsMandante = Math.max(0, Math.round(Math.random() * 1.9 + diff));
        jogo.golsVisitante = Math.max(0, Math.round(Math.random() * 1.8 - diff * 0.5));
        jogo.finalizado = true;
        registrarResultadoNaTabela(comp, jogo);

        if (state.noticias.length < 50) {
          state.noticias.unshift({
            data: dataISO,
            tag: comp.nome.toUpperCase(),
            titulo: jogo.mandanteNome + " " + jogo.golsMandante + " x " + jogo.golsVisitante + " " + jogo.visitanteNome,
            texto: "Resultado registrado na " + jogo.fase + " (" + formatarDataBR(dataISO) + ")."
          });
        }
      }
    });
  });
}