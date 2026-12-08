// js/partidas.js
// Motor de partidas completo: força, tática, moral, forma, físico, clima, clássicos,
// substituições, cartões amarelos/vermelhos, lesões no jogo, pênaltis e pós-jogo.

import { calcularForcaEEntrosamento } from "./jogadores.js";
import { registrarResultadoJogo, ehClassicoOuJogoGrande, obterPlacarAgregadoConfronto } from "./competicoes.js";
import { registrarBilheteriaJogo } from "./financeiro.js";
import { garantirEstadoCarreira, atualizarMoralEFormaPosJogo, avaliarMetasDiretoria } from "./carreira.js";

var CLIMAS_POSSIVEIS = [
  { nome: "Tempo Limpo", desgasteExtra: 0, precisaoMod: 0, descricao: "Noite agradável e gramado rápido." },
  { nome: "Calor Forte", desgasteExtra: 1, precisaoMod: -0.01, descricao: "Sol forte e calor intenso elevam o desgaste físico." },
  { nome: "Chuva Forte", desgasteExtra: 1, precisaoMod: -0.025, descricao: "Chuva pesada deixa o gramado molhado e dificulta finalizações." }
];

export function criarSessaoPartida(state, jogo) {
  garantirEstadoCarreira(state);

  var isCasa = jogo.mandanteId === "cam";
  var advId = isCasa ? jogo.visitanteId : jogo.mandanteId;
  var adversario = state.clubes.find(function (c) {
    return c.id === advId;
  }) || { id: advId, nome: "Adversário", forca: 76, elencoBase: ["Atacante Rival", "Meia Rival"] };

  var forcaInfo = calcularForcaEEntrosamento(state.tatica, state.elenco);
  var forca = forcaInfo.forca;
  var entrosamento = forcaInfo.entrosamento;

  var titularesGalo = state.tatica.titulares
    .map(function (id) {
      return state.elenco.find(function (j) {
        return j.id === id;
      });
    })
    .filter(function (j) {
      return Boolean(j);
    });

  var clima = CLIMAS_POSSIVEIS[Math.floor(Math.random() * CLIMAS_POSSIVEIS.length)];
  var jogoGrande = ehClassicoOuJogoGrande(jogo);

  return {
    jogo: jogo,
    isCasa: isCasa,
    adversario: adversario,
    clima: clima,
    jogoGrande: jogoGrande,
    minuto: 0,
    status: "pre_jogo",
    golsGalo: 0,
    golsAdv: 0,
    forcaGaloBase: forca,
    entrosamento: entrosamento,
    stats: {
      posseGalo: 50,
      chutesGalo: 0,
      chutesAdv: 0,
      noAlvoGalo: 0,
      noAlvoAdv: 0,
      escanteiosGalo: 0,
      escanteiosAdv: 0,
      faltasGalo: 0,
      faltasAdv: 0,
      impedimentosGalo: 0,
      impedimentosAdv: 0
    },
    emCampo: titularesGalo.map(function (j) {
      return {
        id: j.id,
        nome: j.nome,
        posicao: j.posicao,
        nota: 6.5,
        gols: 0,
        assistencias: 0,
        amarelo: false,
        vermelho: false,
        saiuLesionado: false
      };
    }),
    expulsosGalo: 0,
    substituicoesFeitas: 0,
    maxSubstituicoes: 5,
    eventos: [
      {
        minuto: 0,
        tipo: "info",
        texto: "Tudo pronto em " + jogo.estadio + " (" + clima.nome + ")! Confronto válido por " + jogo.competicao + " (" + jogo.fase + ")."
      }
    ]
  };
}

export function substituirJogadorEmPartida(state, sessao, idSai, idEntra) {
  if (!sessao || sessao.status === "encerrado") {
    return { ok: false, motivo: "A partida já foi encerrada." };
  }
  if (sessao.substituicoesFeitas >= (sessao.maxSubstituicoes || 5)) {
    return { ok: false, motivo: "Limite de substituições atingido." };
  }

  var idxCampo = sessao.emCampo.findIndex(function (ec) {
    return ec.id === idSai;
  });
  if (idxCampo === -1) {
    return { ok: false, motivo: "Jogador que sai não está em campo." };
  }
  if (sessao.emCampo[idxCampo].vermelho) {
    return { ok: false, motivo: "Jogador expulso não pode ser substituído." };
  }

  var jaEmCampo = sessao.emCampo.some(function (ec) {
    return ec.id === idEntra;
  });
  if (jaEmCampo) {
    return { ok: false, motivo: "Jogador que entra já está em campo." };
  }

  var jogadorEntra = state.elenco.find(function (j) {
    return j.id === idEntra;
  });
  if (!jogadorEntra) {
    return { ok: false, motivo: "Jogador reserva não encontrado." };
  }
  if (jogadorEntra.status && jogadorEntra.status !== "disponivel") {
    return { ok: false, motivo: jogadorEntra.nome + " não está disponível no momento." };
  }

  var jogadorSai = sessao.emCampo[idxCampo];
  sessao.emCampo.splice(idxCampo, 1, {
    id: jogadorEntra.id,
    nome: jogadorEntra.nome,
    posicao: jogadorEntra.posicao,
    nota: 6.5,
    gols: 0,
    assistencias: 0,
    amarelo: false,
    vermelho: false,
    saiuLesionado: false
  });

  sessao.substituicoesFeitas += 1;
  sessao.eventos.push({
    minuto: sessao.minuto,
    tipo: "info",
    texto: "Substituição no Galo (" + sessao.minuto + "'): entra " + jogadorEntra.nome + ", sai " + jogadorSai.nome + "."
  });

  return { ok: true, motivo: "Substituição realizada." };
}

function calcularFisicoMedioEmCampo(state, sessao) {
  if (!sessao.emCampo || !sessao.emCampo.length) return 80;
  var soma = 0;
  var qtd = 0;
  sessao.emCampo.forEach(function (ec) {
    if (ec.vermelho) return;
    var real = state.elenco.find(function (j) {
      return j.id === ec.id;
    });
    if (real && typeof real.fisico === "number") {
      soma += real.fisico;
      qtd += 1;
    }
  });
  return qtd > 0 ? soma / qtd : 80;
}

function calcularBonusFormaEmCampo(state, sessao) {
  if (!sessao.emCampo || !sessao.emCampo.length) return 0;
  var mod = 0;
  sessao.emCampo.forEach(function (ec) {
    if (ec.vermelho) return;
    var real = state.elenco.find(function (j) {
      return j.id === ec.id;
    });
    if (!real) return;
    if (real.formaRecente === "em_alta") mod += 0.15;
    if (real.formaRecente === "em_baixa") mod -= 0.15;
  });
  return mod;
}

export function simularTrechoPartida(state, sessao, minutosAvancar) {
  if (minutosAvancar === undefined) minutosAvancar = 15;
  if (sessao.status === "encerrado") return;

  if (sessao.status === "pre_jogo") {
    sessao.status = "1_tempo";
    sessao.eventos.push({ minuto: 1, tipo: "info", texto: "Apita o árbitro! Começa o primeiro tempo!" });
  } else if (sessao.status === "intervalo") {
    sessao.status = "2_tempo";
    sessao.eventos.push({ minuto: 46, tipo: "info", texto: "Bola rolando para o segundo tempo!" });
  }

  var limite = sessao.status === "1_tempo" ? 45 : 90;
  var destino = Math.min(limite, sessao.minuto + minutosAvancar);

  var bonusAtaqueGalo = 0;
  var bonusDefesaGalo = 0;
  if (state.tatica.mentalidade === "Ofensiva") {
    bonusAtaqueGalo += 3;
    bonusDefesaGalo -= 3;
  }
  if (state.tatica.mentalidade === "Defensiva") {
    bonusAtaqueGalo -= 3;
    bonusDefesaGalo += 3;
  }

  if (state.treinoFoco === "ofensivo") bonusAtaqueGalo += 1.5;
  if (state.treinoFoco === "defensivo") bonusDefesaGalo += 1.5;

  if (state.tatica.estilo === "Posse de Bola") {
    sessao.stats.posseGalo = Math.min(
      68,
      Math.max(35, 51 + Math.round((sessao.forcaGaloBase - sessao.adversario.forca) * 1.1))
    );
  } else {
    sessao.stats.posseGalo = Math.min(
      65,
      Math.max(33, 48 + Math.round((sessao.forcaGaloBase - sessao.adversario.forca) * 1.0))
    );
  }

  if (state.treinador && state.treinador.perfil === "Tático e Ofensivo") {
    bonusAtaqueGalo += 1.5;
  }

  for (var m = sessao.minuto + 1; m <= destino; m++) {
    if (m % 10 === 0) {
      var baseGasto = state.tatica.pressao === "Alta" ? 3 : state.tatica.pressao === "Baixa" ? 1 : 2;
      var gasto = baseGasto + (sessao.clima ? sessao.clima.desgasteExtra : 0);
      sessao.emCampo.forEach(function (ec) {
        if (ec.vermelho) return;
        var real = state.elenco.find(function (j) {
          return j.id === ec.id;
        });
        if (real) {
          real.fisico = Math.max(40, real.fisico - gasto);
        }
      });
    }

    var fisicoMedio = calcularFisicoMedioEmCampo(state, sessao);
    var penalidadeFisica = fisicoMedio < 75 ? (75 - fisicoMedio) * 0.14 : 0;
    var penalidadeExpulsao = (sessao.expulsosGalo || 0) * 4.0;
    var bonusForma = calcularBonusFormaEmCampo(state, sessao);

    var fatorCasaGalo = sessao.isCasa ? 2.0 : -2.0;
    var fatorCasaAdv = sessao.isCasa ? -1.0 : 1.5;

    var poderGalo = Math.max(
      45,
      sessao.forcaGaloBase +
        (sessao.entrosamento - 75) * 0.12 +
        fatorCasaGalo +
        bonusAtaqueGalo +
        bonusForma -
        penalidadeFisica -
        penalidadeExpulsao
    );

    var poderAdv = Math.max(
      45,
      (sessao.adversario.forca || 76) +
        fatorCasaAdv -
        bonusDefesaGalo * 0.35
    );

    var roll = Math.random();
    if (roll < 0.21) {
      var probGalo = poderGalo / (poderGalo + poderAdv);
      var ataqueDoGalo = Math.random() < probGalo;

      if (ataqueDoGalo) {
        gerarLanceGalo(state, sessao, m, poderGalo, poderAdv);
      } else {
        gerarLanceAdversario(state, sessao, m, poderAdv, poderGalo);
      }
    }
  }

  sessao.minuto = destino;

  if (sessao.minuto === 45 && sessao.status === "1_tempo") {
    sessao.status = "intervalo";
    var placarM1 = sessao.isCasa ? sessao.golsGalo : sessao.golsAdv;
    var placarV1 = sessao.isCasa ? sessao.golsAdv : sessao.golsGalo;
    sessao.eventos.push({
      minuto: 45,
      tipo: "info",
      texto: "Fim do primeiro tempo! Placar parcial: " + sessao.jogo.mandanteNome + " " + placarM1 + " x " + placarV1 + " " + sessao.jogo.visitanteNome + "."
    });
  } else if (sessao.minuto >= 90 && sessao.status === "2_tempo") {
    var compAtual = state.competicoes ? state.competicoes[sessao.jogo.competicao] : null;
    if (compAtual && compAtual.tipo === "mata_mata") {
      var agregado = obterPlacarAgregadoConfronto(compAtual, sessao.jogo);
      var golsGaloAgregado = agregado ? agregado.golsGalo + sessao.golsGalo : sessao.golsGalo;
      var golsAdvAgregado = agregado ? agregado.golsAdv + sessao.golsAdv : sessao.golsAdv;

      var faseLower = (sessao.jogo.fase || "").toLowerCase();
      var ehJogoUnicoOuVolta = faseLower.indexOf("(ida)") === -1;

      if (ehJogoUnicoOuVolta && golsGaloAgregado === golsAdvAgregado) {
        var venceuPenaltis = Math.random() < 0.50;
        if (venceuPenaltis) {
          sessao.golsGalo += 1;
          sessao.eventos.push({
            minuto: 90,
            tipo: "gol",
            texto: "DISPUTA DE PÊNALTIS! O Galo leva a melhor nas cobranças e avança!"
          });
        } else {
          sessao.golsAdv += 1;
          sessao.eventos.push({
            minuto: 90,
            tipo: "cartao",
            texto: "DISPUTA DE PÊNALTIS! O adversário converte a última cobrança e elimina o Galo."
          });
        }
      }
    }
    sessao.status = "encerrado";
    sessao.eventos.push({ minuto: 90, tipo: "info", texto: "Apito final! Fim de jogo." });
  }
}

function aplicarCartaoOuLesaoEmCampo(state, sessao, minuto, jogadorCampo, tipo) {
  if (!jogadorCampo) return;
  var real = state.elenco.find(function (j) {
    return j.id === jogadorCampo.id;
  });

  if (tipo === "amarelo") {
    if (jogadorCampo.amarelo) {
      jogadorCampo.vermelho = true;
      sessao.expulsosGalo = (sessao.expulsosGalo || 0) + 1;
      if (real) {
        real.status = "suspenso";
        real.jogosSuspenso = Math.max(real.jogosSuspenso || 0, 1);
      }
      sessao.eventos.push({
        minuto: minuto,
        tipo: "cartao",
        texto: "SEGUNDO AMARELO E VERMELHO! " + jogadorCampo.nome + " é expulso e deixa o Galo com um a menos."
      });
    } else {
      jogadorCampo.amarelo = true;
      if (real) {
        real.stats.amarelos += 1;
        real.cartoesAmarelos = (real.cartoesAmarelos || 0) + 1;
        if (real.cartoesAmarelos >= 3) {
          real.cartoesAmarelos = 0;
          real.status = "suspenso";
          real.jogosSuspenso = 1;
        }
      }
      sessao.eventos.push({
        minuto: minuto,
        tipo: "cartao",
        texto: "Cartão amarelo para " + jogadorCampo.nome + "."
      });
    }
  } else if (tipo === "vermelho") {
    jogadorCampo.vermelho = true;
    sessao.expulsosGalo = (sessao.expulsosGalo || 0) + 1;
    if (real) {
      real.status = "suspenso";
      real.jogosSuspenso = Math.max(real.jogosSuspenso || 0, 2);
    }
    sessao.eventos.push({
      minuto: minuto,
      tipo: "cartao",
      texto: "CARTÃO VERMELHO DIRETO! " + jogadorCampo.nome + " é expulso em lance grave."
    });
  } else if (tipo === "lesao") {
    jogadorCampo.saiuLesionado = true;
    var diasLesao = 7 + Math.floor(Math.random() * 14);
    if (real) {
      real.status = "lesionado";
      real.diasLesao = diasLesao;
    }
    sessao.eventos.push({
      minuto: minuto,
      tipo: "cartao",
      texto: "LESÃO EM CAMPO! " + jogadorCampo.nome + " sente problema físico e precisa de atendimento médico (" + diasLesao + " dias fora)."
    });
  }
}

function gerarLanceGalo(state, sessao, minuto, poderGalo, poderAdv) {
  var ativos = sessao.emCampo.filter(function (j) {
    return !j.vermelho;
  });
  if (!ativos.length) return;

  var atacantes = ativos.filter(function (j) {
    return j.posicao !== "GOL";
  });
  var poolFinal = atacantes.length > 0 ? atacantes : ativos;
  var finalizador = poolFinal[Math.floor(Math.random() * poolFinal.length)];
  var opcoesGarcom = poolFinal.filter(function (j) {
    return j.id !== finalizador.id;
  });
  var garcom = opcoesGarcom.length > 0 ? opcoesGarcom[Math.floor(Math.random() * opcoesGarcom.length)] : null;

  var tipoEvento = Math.random();
  if (tipoEvento < 0.08) {
    sessao.stats.impedimentosGalo++;
    sessao.eventos.push({
      minuto: minuto,
      tipo: "normal",
      texto: "Impedimento marcado! " + finalizador.nome + " arrancou antes do passe."
    });
    return;
  }
  if (tipoEvento < 0.18) {
    sessao.stats.faltasAdv++;
    sessao.eventos.push({
      minuto: minuto,
      tipo: "cartao",
      texto: "Falta dura sobre " + finalizador.nome + " na intermediária!"
    });
    return;
  }

  var ehPenalti = tipoEvento >= 0.18 && tipoEvento < 0.21;
  sessao.stats.chutesGalo++;

  var modClima = sessao.clima ? sessao.clima.precisaoMod : 0;
  var chanceGol = ehPenalti
    ? 0.76
    : Math.max(0.06, Math.min(0.30, 0.14 + (poderGalo - poderAdv) * 0.010 + modClima));

  if (Math.random() < chanceGol) {
    sessao.stats.noAlvoGalo++;
    sessao.golsGalo++;
    finalizador.gols++;
    finalizador.nota = Math.min(10, Number((finalizador.nota + 1.1).toFixed(1)));
    if (garcom && !ehPenalti) {
      garcom.assistencias++;
      garcom.nota = Math.min(10, Number((garcom.nota + 0.6).toFixed(1)));
    }
    var textoGol = ehPenalti
      ? "GOOOOOOL DE PÊNALTI! " + finalizador.nome + " bate com categoria e abre o placar para o Galo!"
      : "GOOOOOOL DO GALO! " + finalizador.nome + " completa grande jogada" + (garcom ? " com assistência de " + garcom.nome : "") + " e estufa as redes!";
    sessao.eventos.push({
      minuto: minuto,
      tipo: "gol",
      texto: textoGol
    });
  } else if (Math.random() < 0.52) {
    sessao.stats.noAlvoGalo++;
    sessao.stats.escanteiosGalo++;
    var naTrave = Math.random() < 0.25;
    sessao.eventos.push({
      minuto: minuto,
      tipo: "perigo",
      texto: naTrave
        ? "NA TRAVE! " + finalizador.nome + " carimba o poste do " + sessao.adversario.nome + " e a bola sai pela linha de fundo!"
        : "QUASE! " + finalizador.nome + " finaliza com perigo e obriga o goleiro do " + sessao.adversario.nome + " a fazer grande defesa! Escanteio para o Atlético."
    });
  } else {
    sessao.eventos.push({
      minuto: minuto,
      tipo: "normal",
      texto: "Ataque do Atlético-MG: " + finalizador.nome + " arrisca de fora da área, mas a bola sai sem direção."
    });
  }
}

function gerarLanceAdversario(state, sessao, minuto, poderAdv, poderGalo) {
  var nomesAdv = sessao.adversario.elencoBase || ["Atacante Rival"];
  var rival = nomesAdv[Math.floor(Math.random() * nomesAdv.length)];
  var ativos = sessao.emCampo.filter(function (j) {
    return !j.vermelho;
  });
  var goleiroGalo = ativos.find(function (j) {
    return j.posicao === "GOL";
  }) || ativos[0];

  var rEvento = Math.random();
  if (rEvento < 0.08) {
    sessao.stats.impedimentosAdv++;
    sessao.eventos.push({
      minuto: minuto,
      tipo: "normal",
      texto: "Bandeira levantada! Ataque do " + sessao.adversario.nome + " parado por impedimento."
    });
    return;
  }

  if (rEvento < 0.21) {
    sessao.stats.faltasGalo++;
    var linhaAtiva = ativos.filter(function (j) {
      return j.posicao !== "GOL";
    });
    var alvo = linhaAtiva[Math.floor(Math.random() * linhaAtiva.length)];
    if (alvo) {
      var chanceCartao = Math.random();
      if (chanceCartao < 0.06) {
        aplicarCartaoOuLesaoEmCampo(state, sessao, minuto, alvo, "vermelho");
      } else if (chanceCartao < 0.34) {
        aplicarCartaoOuLesaoEmCampo(state, sessao, minuto, alvo, "amarelo");
      } else if (chanceCartao < 0.42) {
        aplicarCartaoOuLesaoEmCampo(state, sessao, minuto, alvo, "lesao");
      } else {
        sessao.eventos.push({
          minuto: minuto,
          tipo: "normal",
          texto: "Falta marcada a favor do " + sessao.adversario.nome + " no meio-campo."
        });
      }
    }
    return;
  }

  var penaltiAdv = rEvento >= 0.21 && rEvento < 0.235;
  sessao.stats.chutesAdv++;
  var modClima = sessao.clima ? sessao.clima.precisaoMod : 0;
  var chanceGolAdv = penaltiAdv
    ? 0.74
    : Math.max(0.06, Math.min(0.30, 0.14 + (poderAdv - poderGalo) * 0.010 + modClima));

  if (Math.random() < chanceGolAdv) {
    sessao.stats.noAlvoAdv++;
    sessao.golsAdv++;
    if (goleiroGalo) {
      goleiroGalo.nota = Math.max(4.5, Number((goleiroGalo.nota - 0.5).toFixed(1)));
    }
    sessao.eventos.push({
      minuto: minuto,
      tipo: "cartao",
      texto: (penaltiAdv ? "GOL DE PÊNALTI DO " : "GOL DO ") + sessao.adversario.nome.toUpperCase() + ". " + rival + " marca."
    });
  } else {
    sessao.stats.noAlvoAdv++;
    if (goleiroGalo) {
      goleiroGalo.nota = Math.min(10, Number((goleiroGalo.nota + 0.3).toFixed(1)));
    }
    var nomeGol = (goleiroGalo && goleiroGalo.nome) ? goleiroGalo.nome.toUpperCase() : "O GOLEIRO";
    sessao.eventos.push({
      minuto: minuto,
      tipo: "perigo",
      texto: "DEFENDEU " + nomeGol + "! " + rival + " finaliza cara a cara, mas o paredão do Galo salva!"
    });
  }
}

export function finalizarEProcessarPosJogo(state, sessao) {
  garantirEstadoCarreira(state);

  var gM = sessao.isCasa ? sessao.golsGalo : sessao.golsAdv;
  var gV = sessao.isCasa ? sessao.golsAdv : sessao.golsGalo;

  registrarResultadoJogo(state, sessao.jogo, gM, gV);

  sessao.emCampo.forEach(function (ec) {
    var j = state.elenco.find(function (p) {
      return p.id === ec.id;
    });
    if (!j) return;
    j.stats.jogos += 1;
    j.stats.gols += ec.gols;
    j.stats.assistencias += ec.assistencias;
    var prevTotal = j.stats.notaMedia * (j.stats.jogos - 1);
    j.stats.notaMedia = Number(((prevTotal + ec.nota) / j.stats.jogos).toFixed(2));
  });

  state.elenco.forEach(function (j) {
    if (j.status === "suspenso" && !sessao.emCampo.some(function (ec) { return ec.id === j.id; })) {
      j.jogosSuspenso = Math.max(0, (j.jogosSuspenso || 1) - 1);
      if (j.jogosSuspenso === 0) j.status = "disponivel";
    }
  });

  sessao.emCampo.forEach(function (ec) {
    if (ec.saiuLesionado) return;
    var j = state.elenco.find(function (p) {
      return p.id === ec.id;
    });
    if (j && j.fisico < 62 && Math.random() < 0.14) {
      var dias = 7 + Math.floor(Math.random() * 14);
      j.status = "lesionado";
      j.diasLesao = dias;
      state.noticias.unshift({
        data: state.dataAtual,
        tag: "DEPARTAMENTO MÉDICO",
        titulo: "Lesão confirmada: " + j.nome + " desfalca o Galo por " + dias + " dias",
        texto: "O atleta sentiu desgaste muscular após a partida contra o " + sessao.adversario.nome + "."
      });
    }
  });

  if (sessao.isCasa) {
    var basePublico = sessao.jogoGrande ? 34000 : 26000;
    var publico = basePublico + Math.floor(Math.random() * 14000);
    registrarBilheteriaJogo(state, sessao.jogo.competicao, publico);
  }

  var st = state.estatisticasClube;
  st.jogos += 1;
  st.golsPro += sessao.golsGalo;
  st.golsContra += sessao.golsAdv;

  var pesoEmocional = sessao.jogoGrande ? 2 : 1;

  if (sessao.golsGalo > sessao.golsAdv) {
    st.vitorias += 1;
    st.sequenciaAtual += 1;
    if (st.sequenciaAtual > st.maiorSequencia) st.maiorSequencia = st.sequenciaAtual;
    state.diretoria.confianca = Math.min(100, state.diretoria.confianca + 2 * pesoEmocional);
    state.diretoria.aprovacaoTorcida = Math.min(100, state.diretoria.aprovacaoTorcida + 3 * pesoEmocional);
    state.diretoria.pressao = Math.max(0, state.diretoria.pressao - 3 * pesoEmocional);
    state.elenco.forEach(function (j) {
      j.moral = Math.min(100, j.moral + 2 * pesoEmocional);
    });
  } else if (sessao.golsGalo === sessao.golsAdv) {
    st.empates += 1;
    st.sequenciaAtual = 0;
  } else {
    st.derrotas += 1;
    st.sequenciaAtual = 0;
    state.diretoria.confianca = Math.max(0, state.diretoria.confianca - 3 * pesoEmocional);
    state.diretoria.aprovacaoTorcida = Math.max(0, state.diretoria.aprovacaoTorcida - 4 * pesoEmocional);
    state.diretoria.pressao = Math.min(100, state.diretoria.pressao + 4 * pesoEmocional);
    state.elenco.forEach(function (j) {
      j.moral = Math.max(40, j.moral - 2 * pesoEmocional);
    });
  }

  atualizarMoralEFormaPosJogo(state, sessao);
  avaliarMetasDiretoria(state);

  var mvp = sessao.emCampo.slice().sort(function (a, b) {
    return b.nota - a.nota;
  })[0];

  var pendurados = state.elenco.filter(function (j) {
    return (j.cartoesAmarelos || 0) === 2;
  });

  state.noticias.unshift({
    data: state.dataAtual,
    tag: sessao.jogoGrande ? "CLÁSSICO / PÓS-JOGO" : "PÓS-JOGO",
    titulo: sessao.jogo.mandanteNome + " " + gM + " x " + gV + " " + sessao.jogo.visitanteNome + " — " + sessao.jogo.competicao,
    texto:
      "Melhor em campo: " +
      (mvp && mvp.nome ? mvp.nome : "Everson") +
      " (Nota " +
      (mvp && mvp.nota ? mvp.nota : 7.5) +
      ")." +
      (pendurados.length ? " Pendurados (2 amarelos): " + pendurados.map(function (p) { return p.nome; }).join(", ") + "." : "")
  });

  state.coletivaPendente = {
    pergunta: sessao.golsGalo > sessao.golsAdv
      ? (sessao.jogoGrande ? "Vitória grande em jogo pesado contra o " : "Grande vitória sobre o ") + sessao.adversario.nome + "! Qual o balanço da partida?"
      : sessao.golsGalo === sessao.golsAdv
        ? "Empate contra o " + sessao.adversario.nome + " em " + (sessao.clima ? sessao.clima.nome.toLowerCase() : "campo difícil") + ". O que faltou para vencer?"
        : "O resultado contra o " + sessao.adversario.nome + " frustrou parte da torcida. O que precisa melhorar?",
    opcoes: [
      { texto: "Elogiar a entrega do elenco e manter os pés no chão.", efeitoMoral: 3, efeitoTorcida: 2 },
      { texto: "Cobrar mais intensidade e concentração nas próximas partidas.", efeitoMoral: -1, efeitoTorcida: 3 },
      { texto: "Destacar que o projeto é longo e pedir apoio da Massa.", efeitoMoral: 2, efeitoTorcida: 1 }
    ]
  };
}