// js/main.js
// Integra todos os módulos do GALO MANAGER, controla a interface, salvamento e fluxo da carreira.

import {
  FORMACOES,
  criarTaticaInicial,
  autoEscalar,
  calcularForcaEEntrosamento,
  processarDiaElenco,
  promoverDaBase,
  gerarNovoTalentoBase
} from "./jogadores.js";

import {
  formatarMoeda,
  formatarDataBR,
  registrarMovimentacao,
  processarViradaMesFinanceiro
} from "./financeiro.js";

import {
  inicializarCompeticoes,
  simularJogosOutrosClubesNaData
} from "./competicoes.js";

import {
  verificarJanelaAberta,
  iniciarNegociacaoCompra,
  gerarPropostasRecebidas,
  responderPropostaRecebida
} from "./mercado.js";

import {
  criarSessaoPartida,
  simularTrechoPartida,
  finalizarEProcessarPosJogo
} from "./partidas.js";

const SAVE_KEY = "GALO_MANAGER_CAREER_SAVE_V1";

let baseData = { atletico: null, jogadores: null, clubes: null };
let state = null;
let sessaoPartidaAtiva = null;

// ============================================================================
// INICIALIZAÇÃO E CARREGAMENTO DOS JSONS
// ============================================================================
async function boot() {
  try {
    const [resAtl, resJog, resClu] = await Promise.all([
      fetch("dados/atletico.json"),
      fetch("dados/jogadores.json"),
      fetch("dados/clubes.json")
    ]);

    if (!resAtl.ok || !resJog.ok || !resClu.ok) {
      throw new Error("Falha HTTP ao carregar os arquivos JSON da pasta dados/.");
    }

    baseData.atletico = await resAtl.json();
    baseData.jogadores = await resJog.json();
    baseData.clubes = await resClu.json();

    verificarSaveExistenteNaTelaInicial();
    bindEventosGlobais();
  } catch (err) {
    console.error(err);
    alert("Erro ao carregar dados do jogo. Certifique-se de executar o projeto via Live Server (HTTP) no VS Code.\nDetalhe: " + err.message);
  }
}

function verificarSaveExistenteNaTelaInicial() {
  const raw = localStorage.getItem(SAVE_KEY);
  const infoBox = document.getElementById("save-slot-info");
  const btnLoad = document.getElementById("btn-carregar-save");
  const btnDel = document.getElementById("btn-apagar-save");

  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      infoBox.innerHTML = `
        <strong style="color: var(--gold-light);">Carreira Encontrada!</strong><br/>
        <span style="font-size: 13px;">Treinador: <strong>${parsed.treinador.nome}</strong></span><br/>
        <span style="font-size: 12px; color: var(--text-secondary);">Data no jogo: ${formatarDataBR(parsed.dataAtual)} • Temporada ${parsed.temporada}</span>
      `;
      btnLoad.disabled = false;
      btnDel.disabled = false;
    } catch {
      infoBox.innerHTML = `<p style="color: var(--danger);">Save corrompido encontrado.</p>`;
    }
  } else {
    infoBox.innerHTML = `<p style="color: var(--text-secondary); font-size: 13px;">Nenhuma carreira salva no navegador.</p>`;
    btnLoad.disabled = true;
    btnDel.disabled = true;
  }
}

function criarNovaCarreira() {
  const nome = document.getElementById("cfg-treinador-nome").value.trim() || "Arthur Mayrink";
  const nac = document.getElementById("cfg-treinador-nac").value.trim() || "Brasil";
  const idade = parseInt(document.getElementById("cfg-treinador-idade").value, 10) || 35;
  const perfil = document.getElementById("cfg-treinador-perfil").value;

  const participacoes = {
    "Campeonato Mineiro": true,
    "Campeonato Brasileiro": true,
    "Copa do Brasil": true,
    "Copa Libertadores": document.getElementById("cfg-comp-liberta").checked,
    "Copa Sul-Americana": document.getElementById("cfg-comp-sula").checked,
    "Recopa": document.getElementById("cfg-comp-recopa").checked,
    "Mundial de Clubes": document.getElementById("cfg-comp-mundial").checked
  };

  const elencoClonado = structuredClone(baseData.jogadores.elencoAtletico);
  const baseClonada = structuredClone(baseData.jogadores.baseSub20);
  const mercadoClonado = structuredClone(baseData.jogadores.mercadoDisponiveis);
  const clubesClonados = structuredClone(baseData.clubes.clubes);
  const finInit = structuredClone(baseData.atletico.financasIniciais);
  const dirInit = structuredClone(baseData.atletico.diretoria);

  if (perfil === "Gestor de Vestiário") {
    elencoClonado.forEach(j => j.moral = Math.min(100, j.moral + 6));
  }

  state = {
    dataAtual: "2026-12-01",
    temporada: 2027,
    treinador: { nome, nacionalidade: nac, idade, perfil },
    participacoes,
    elenco: elencoClonado,
    base: baseClonada,
    mercado: mercadoClonado,
    clubes: clubesClonados,
    tatica: criarTaticaInicial(elencoClonado),
    financas: {
      ...finInit,
      historico: [
        { data: "01/12/2026", descricao: "Saldo Inicial da Gestão — Temporada 2027", categoria: "Abertura", valor: finInit.saldoCaixa }
      ]
    },
    diretoria: dirInit,
    competicoes: inicializarCompeticoes(clubesClonados, participacoes, 2027),
    propostasRecebidas: [],
    negociacoes: [],
    noticias: [
      {
        data: "2026-12-01",
        tag: "APRESENTAÇÃO OFICIAL",
        titulo: `${nome} assume o comando técnico do Clube Atlético Mineiro!`,
        texto: `A diretoria alvinegra oficializou ${nome} como novo treinador para liderar o planejamento da temporada 2027 na Arena MRV.`
      }
    ],
    coletivaPendente: {
      pergunta: `Bem-vindo à Cidade do Galo, ${nome}! Qual será a prioridade máxima do Atlético-MG nesta pré-temporada de 2027?`,
      opcoes: [
        { texto: "Montar um time ofensivo e dominante na Arena MRV.", efeitoMoral: 3, efeitoTorcida: 4 },
        { texto: "Equilibrar as contas e dar espaço aos jovens da base.", efeitoMoral: 1, efeitoTorcida: 2 },
        { texto: "Buscar reforços pontuais para brigar por todos os títulos.", efeitoMoral: 2, efeitoTorcida: 3 }
      ]
    },
    estatisticasClube: {
      jogos: 0,
      vitorias: 0,
      empates: 0,
      derrotas: 0,
      golsPro: 0,
      golsContra: 0,
      sequenciaAtual: 0,
      maiorSequencia: 0,
      titulos: [],
      historicoTemporadas: []
    },
    recordes: structuredClone(baseData.atletico.recordes),
    historicoCampeoes: structuredClone(baseData.atletico.historicoCampeoes)
  };

  salvarCarreira(false);
  entrarNoJogo();
  mostrarToast(`Bem-vindo ao Galo, Professor ${nome}!`);
}

function carregarCarreira() {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return;
  state = JSON.parse(raw);
  entrarNoJogo();
  mostrarToast("Carreira carregada com sucesso!");
}

function salvarCarreira(notificar = true) {
  if (!state) return;
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  const statusEl = document.getElementById("sys-save-status");
  if (statusEl) statusEl.textContent = `Último salvamento: ${new Date().toLocaleTimeString("pt-BR")} (${formatarDataBR(state.dataAtual)})`;
  if (notificar) mostrarToast("Progresso salvo no navegador!");
}

function entrarNoJogo() {
  document.getElementById("start-screen").style.display = "none";
  document.getElementById("app-layout").style.display = "flex";
  navegarPara("dashboard");
  atualizarTudo();
}

// ============================================================================
// NAVEGAÇÃO E AVANÇO DO TEMPO
// ============================================================================
function navegarPara(viewId) {
  document.querySelectorAll(".view-section").forEach(s => s.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));

  const sec = document.getElementById(`view-${viewId}`);
  const btn = document.querySelector(`.nav-btn[data-view="${viewId}"]`);
  if (sec) sec.classList.add("active");
  if (btn) btn.classList.add("active");

  document.getElementById("sidebar").classList.remove("open");
  atualizarTudo();
}

function obterProximoJogoGalo() {
  const todos = [];
  Object.values(state.competicoes).forEach(comp => {
    comp.jogos.forEach(j => {
      if (!j.finalizado && (j.mandanteId === "cam" || j.visitanteId === "cam")) {
        todos.push(j);
      }
    });
  });
  todos.sort((a, b) => a.data.localeCompare(b.data));
  return todos[0] || null;
}

function avancarUmDia() {
  if (sessaoPartidaAtiva && sessaoPartidaAtiva.status !== "encerrado") {
    mostrarToast("Conclua a partida em andamento antes de avançar o calendário!");
    navegarPara("partida");
    return false;
  }

  const jogoHoje = obterProximoJogoGalo();
  if (jogoHoje && jogoHoje.data === state.dataAtual) {
    mostrarToast(`Hoje é dia de jogo! ${jogoHoje.mandanteNome} x ${jogoHoje.visitanteNome}`);
    prepararTelaPartida(jogoHoje);
    navegarPara("partida");
    return false;
  }

  const d = new Date(`${state.dataAtual}T12:00:00`);
  const mesAnterior = d.getMonth();
  const anoAnterior = d.getFullYear();

  d.setDate(d.getDate() + 1);
  state.dataAtual = d.toISOString().split("T")[0];

  if (d.getMonth() !== mesAnterior && state.dataAtual >= "2027-01-01") {
    processarViradaMesFinanceiro(state);
    mostrarToast("Virada de mês: patrocínios recebidos e folha salarial paga.");
  }

  if (d.getFullYear() !== anoAnterior && anoAnterior >= 2027) {
    encerrarEIniciarNovaTemporada(d.getFullYear());
  }

  simularJogosOutrosClubesNaData(state, state.dataAtual);

  const alertasElenco = processarDiaElenco(state);
  alertasElenco.forEach(msg => mostrarToast(msg));
  gerarPropostasRecebidas(state);

  const proximo = obterProximoJogoGalo();
  if (proximo && proximo.data === state.dataAtual) {
    salvarCarreira(false);
    atualizarTudo();
    mostrarToast(`DIA DE JOGO: ${proximo.mandanteNome} x ${proximo.visitanteNome}!`);
    prepararTelaPartida(proximo);
    navegarPara("partida");
    return false;
  }

  salvarCarreira(false);
  atualizarTudo();
  return true;
}

function avancarAteProximoJogo() {
  let passos = 0;
  while (passos < 60) {
    const seguiu = avancarUmDia();
    if (!seguiu) break;
    passos++;
  }
}

function encerrarEIniciarNovaTemporada(novoAno) {
  const st = state.estatisticasClube;
  const artilheiro = [...state.elenco].sort((a, b) => b.stats.gols - a.stats.gols)[0];
  st.historicoTemporadas.push({
    ano: state.temporada,
    jogos: st.jogos,
    vitorias: st.vitorias,
    empates: st.empates,
    derrotas: st.derrotas,
    artilheiro: artilheiro ? `${artilheiro.nome} (${artilheiro.stats.gols} gols)` : "-"
  });

  state.temporada = novoAno;
  state.elenco.forEach(j => {
    j.idade += 1;
    j.contratoAnos = Math.max(1, j.contratoAnos - 1);
    j.stats = { jogos: 0, gols: 0, assistencias: 0, amarelos: 0, vermelhos: 0, notaMedia: 0 };
  });
  st.jogos = 0; st.vitorias = 0; st.empates = 0; st.derrotas = 0; st.golsPro = 0; st.golsContra = 0;
  state.competicoes = inicializarCompeticoes(state.clubes, state.participacoes, novoAno);
  registrarMovimentacao(state, `Cota de Pré-Temporada ${novoAno}`, "Receita Anual", 25000000, "transferencia");
  mostrarToast(`Nova Temporada ${novoAno} iniciada! Calendário e competições renovados.`);
}

// ============================================================================
// RENDERIZAÇÃO DE TODAS AS TELAS
// ============================================================================
function atualizarTudo() {
  if (!state) return;
  atualizarTopbarESidebar();
  renderDashboard();
  renderCalendario();
  renderNoticiasEColetiva();
  renderElenco();
  renderTatica();
  renderBase();
  renderComissaoEComparador();
  renderMercado();
  renderCompeticoes();
  renderFinanceiro();
  renderDiretoria();
  renderEstatisticas();
  renderSistema();
}

function atualizarTopbarESidebar() {
  document.getElementById("top-data").textContent = formatarDataBR(state.dataAtual);
  document.getElementById("top-temporada").textContent = state.dataAtual.startsWith("2026") ? "2027 (Pré)" : state.temporada;
  document.getElementById("top-caixa").textContent = formatarMoeda(state.financas.saldoCaixa);
  document.getElementById("top-orcamento").textContent = formatarMoeda(state.financas.orcamentoTransferencias);

  document.getElementById("sidebar-coach-info").textContent = `Treinador: ${state.treinador.nome}`;
  document.getElementById("sidebar-confianca").textContent = `Confiança Diretoria: ${state.diretoria.confianca}% | Torcida: ${state.diretoria.aprovacaoTorcida}%`;

  const badgeProp = document.getElementById("badge-propostas");
  if (state.propostasRecebidas.length > 0) {
    badgeProp.style.display = "inline-block";
    badgeProp.textContent = state.propostasRecebidas.length;
  } else {
    badgeProp.style.display = "none";
  }

  const badgeNot = document.getElementById("badge-noticias");
  badgeNot.style.display = state.coletivaPendente ? "inline-block" : "none";
}

function renderDashboard() {
  const { forca, entrosamento } = calcularForcaEEntrosamento(state.tatica, state.elenco);
  const prox = obterProximoJogoGalo();
  const janelaAberta = verificarJanelaAberta(state.dataAtual);

  const badgeJanela = document.getElementById("dash-janela-status");
  badgeJanela.textContent = janelaAberta ? "Janela de Transferências Aberta" : "Janela de Transferências Fechada";
  badgeJanela.className = `badge ${janelaAberta ? "pos-GOL" : "pos-ATA"}`;

  document.getElementById("dash-kpis").innerHTML = `
    <div class="card">
      <div class="stat-sub">Força Titular / Entrosamento</div>
      <div class="stat-big">${forca} <span style="font-size:16px; color:var(--gold);">(${entrosamento}%)</span></div>
      <div class="stat-sub">${state.elenco.length} jogadores no elenco</div>
    </div>
    <div class="card">
      <div class="stat-sub">Saldo em Caixa</div>
      <div class="stat-big" style="color:${state.financas.saldoCaixa >= 0 ? "var(--success)" : "var(--danger)"};">${formatarMoeda(state.financas.saldoCaixa)}</div>
      <div class="stat-sub">Folha: ${formatarMoeda(state.financas.folhaSalarialMensal)}/mês</div>
    </div>
    <div class="card">
      <div class="stat-sub">Desempenho na Temporada</div>
      <div class="stat-big">${state.estatisticasClube.vitorias}V ${state.estatisticasClube.empates}E ${state.estatisticasClube.derrotas}D</div>
      <div class="stat-sub">${state.estatisticasClube.golsPro} GP • ${state.estatisticasClube.golsContra} GC</div>
    </div>
    <div class="card">
      <div class="stat-sub">Confiança da Diretoria</div>
      <div class="stat-big" style="color:var(--gold-light);">${state.diretoria.confianca}%</div>
      <div class="stat-sub">Aprovação Torcida: ${state.diretoria.aprovacaoTorcida}%</div>
    </div>
  `;

  const proxBox = document.getElementById("dash-proximo-jogo");
  if (prox) {
    proxBox.innerHTML = `
      <div class="card-title"><span>Próximo Compromisso Oficial</span><span>${formatarDataBR(prox.data)}</span></div>
      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;">
        <div>
          <span class="badge pos-GOL">${prox.competicao} — ${prox.fase}</span>
          <h3 style="font-size:22px; margin-top:8px;">${prox.mandanteNome} <span style="color:var(--gold);">vs</span> ${prox.visitanteNome}</h3>
          <p style="font-size:13px; color:var(--text-secondary);">Estádio: ${prox.estadio}</p>
        </div>
        <button class="btn btn-gold" onclick="window._irParaJogo('${prox.id}')">Ir para Dia de Jogo ⚽</button>
      </div>
    `;
  } else {
    proxBox.innerHTML = `<div class="card-title">Próximo Compromisso</div><p>Todos os jogos da temporada atual foram concluídos. Avance o calendário para a próxima temporada.</p>`;
  }

  const compRef = state.competicoes["Campeonato Brasileiro"]?.tabela?.some(r => r.j > 0)
    ? state.competicoes["Campeonato Brasileiro"]
    : state.competicoes["Campeonato Mineiro"] || Object.values(state.competicoes)[0];

  if (compRef && compRef.tabela?.length) {
    const top6 = compRef.tabela.slice(0, 6);
    document.getElementById("dash-classificacao-resumo").innerHTML = `
      <div class="card-title"><span>Classificação — ${compRef.nome}</span></div>
      <div class="table-responsive">
        <table>
          <thead><tr><th>#</th><th>Clube</th><th>P</th><th>J</th><th>V</th><th>SG</th></tr></thead>
          <tbody>
            ${top6.map((r, i) => `
              <tr class="${r.id === "cam" ? "highlight-galo" : ""}">
                <td>${i + 1}º</td><td>${r.nome}</td><td><strong>${r.pts}</strong></td><td>${r.j}</td><td>${r.v}</td><td>${r.sg}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  document.getElementById("dash-objetivos-resumo").innerHTML = `
    <div class="card-title">Objetivos da Diretoria</div>
    ${state.diretoria.objetivos.slice(0, 4).map(o => `
      <div style="margin-bottom:10px; font-size:13px;">
        <div style="display:flex; justify-content:space-between;">
          <span>${o.titulo}</span>
          <span class="badge pos-GOL">${o.prioridade}</span>
        </div>
      </div>
    `).join("")}
  `;

  document.getElementById("dash-noticias-resumo").innerHTML = `
    <div class="card-title">Últimas Notícias da Cidade do Galo</div>
    ${state.noticias.slice(0, 3).map(n => `
      <div class="news-item">
        <div class="news-tag">${n.tag} • ${formatarDataBR(n.data)}</div>
        <div style="font-weight:600; font-size:13.5px;">${n.titulo}</div>
      </div>
    `).join("")}
  `;
}

function renderCalendario() {
  const todosJogos = [];
  Object.values(state.competicoes).forEach(comp => {
    comp.jogos.forEach(j => {
      if (j.mandanteId === "cam" || j.visitanteId === "cam") todosJogos.push(j);
    });
  });
  todosJogos.sort((a, b) => a.data.localeCompare(b.data));

  const realizados = todosJogos.filter(j => j.finalizado).length;
  const pendentes = todosJogos.length - realizados;

  document.getElementById("cal-resumo-mes").innerHTML = `
    <div class="card"><div class="stat-sub">Data Atual</div><div class="stat-big">${formatarDataBR(state.dataAtual)}</div></div>
    <div class="card"><div class="stat-sub">Jogos Disputados</div><div class="stat-big">${realizados}</div></div>
    <div class="card"><div class="stat-sub">Compromissos Restantes</div><div class="stat-big">${pendentes}</div></div>
  `;

  document.getElementById("tbody-calendario").innerHTML = todosJogos.slice(0, 45).map(j => `
    <tr class="${j.data === state.dataAtual ? "highlight-galo" : ""}">
      <td>${formatarDataBR(j.data)}</td>
      <td>${j.competicao} (${j.fase})</td>
      <td>${j.mandanteNome}</td>
      <td><strong>${j.finalizado ? `${j.golsMandante} x ${j.golsVisitante}` : "vs"}</strong></td>
      <td>${j.visitanteNome}</td>
      <td>${j.estadio}</td>
      <td>${j.finalizado ? '<span class="status-disponivel">Encerrado</span>' : '<span style="color:var(--gold);">Agendado</span>'}</td>
    </tr>
  `).join("");
}

function renderNoticiasEColetiva() {
  document.getElementById("lista-noticias-completa").innerHTML = state.noticias.slice(0, 20).map(n => `
    <div class="news-item">
      <div class="news-tag">${n.tag} • ${formatarDataBR(n.data)}</div>
      <h4 style="font-size:15px; margin:3px 0; color:#fff;">${n.titulo}</h4>
      <p style="font-size:13px; color:var(--text-secondary);">${n.texto}</p>
    </div>
  `).join("");

  const colBox = document.getElementById("painel-coletiva");
  if (state.coletivaPendente) {
    colBox.innerHTML = `
      <p style="font-size:13.5px; margin-bottom:14px; color:#fff;"><strong>Repórter:</strong> "${state.coletivaPendente.pergunta}"</p>
      <div style="display:flex; flex-direction:column; gap:8px;">
        ${state.coletivaPendente.opcoes.map((op, i) => `
          <button class="btn btn-dark" style="text-align:left; justify-content:flex-start;" onclick="window._responderColetiva(${i})">
            💬 ${op.texto}
          </button>
        `).join("")}
      </div>
    `;
  } else {
    colBox.innerHTML = `<p style="color:var(--text-secondary); font-size:13px;">Nenhuma coletiva de imprensa pendente no momento. Novas perguntas surgem após jogos e contratações.</p>`;
  }
}

function renderElenco() {
  const posFiltro = document.getElementById("filtro-elenco-pos").value;
  const stFiltro = document.getElementById("filtro-elenco-status").value;
  const ord = document.getElementById("ordenar-elenco").value;
  const busca = document.getElementById("busca-elenco-nome").value.toLowerCase();

  let lista = [...state.elenco];

  if (posFiltro === "GOL") lista = lista.filter(j => j.posicao === "GOL");
  else if (posFiltro === "DEF") lista = lista.filter(j => ["ZAG", "LD", "LE"].includes(j.posicao));
  else if (posFiltro === "MEI") lista = lista.filter(j => ["VOL", "MC", "MEI"].includes(j.posicao));
  else if (posFiltro === "ATA") lista = lista.filter(j => ["PE", "PD", "ATA"].includes(j.posicao));

  if (stFiltro === "insatisfeitos") lista = lista.filter(j => j.moral < 70);
  else if (stFiltro !== "TODOS") lista = lista.filter(j => j.status === stFiltro);

  if (busca) lista = lista.filter(j => j.nome.toLowerCase().includes(busca));

  lista.sort((a, b) => {
    if (ord === "overall-desc") return b.overall - a.overall;
    if (ord === "idade-asc") return a.idade - b.idade;
    if (ord === "idade-desc") return b.idade - a.idade;
    if (ord === "valor-desc") return b.valor - a.valor;
    if (ord === "fisico-asc") return a.fisico - b.fisico;
    return 0;
  });

  document.getElementById("tbody-elenco").innerHTML = lista.map(j => `
    <tr>
      <td>
        <strong>${j.nome}</strong>
        ${state.tatica.titulares.includes(j.id) ? '<span class="badge pos-GOL" style="margin-left:5px;">TIT</span>' : ""}
        ${j.moral < 70 ? '<span class="badge pos-ATA" style="margin-left:4px;">Insatisfeito</span>' : ""}
      </td>
      <td><span class="badge pos-${j.posicao}">${j.posicao}</span></td>
      <td>${j.idade}</td>
      <td><span class="ovr-pill ${j.overall >= 80 ? "ovr-high" : "ovr-mid"}">${j.overall}</span> / ${j.potencial}</td>
      <td>${j.fisico}%</td>
      <td>${j.moral}%</td>
      <td class="status-${j.status}">${j.status === "lesionado" ? `Lesionado (${j.diasLesao}d)` : j.status}</td>
      <td>${formatarMoeda(j.salario)}</td>
      <td>${formatarMoeda(j.valor)}</td>
      <td>
        <button class="btn btn-dark btn-sm" onclick="window._verPerfilJogador(${j.id})">Perfil</button>
        <button class="btn btn-danger btn-sm" onclick="window._removerJogador(${j.id})">Disp.</button>
      </td>
    </tr>
  `).join("");
}

function renderTatica() {
  const tac = state.tatica;
  document.getElementById("tac-formacao").value = tac.formacao;
  document.getElementById("tac-mentalidade").value = tac.mentalidade;
  document.getElementById("tac-estilo").value = tac.estilo;
  document.getElementById("tac-pressao").value = tac.pressao;
  document.getElementById("tac-linha").value = tac.linha;

  const { forca, entrosamento } = calcularForcaEEntrosamento(tac, state.elenco);
  document.getElementById("tatica-forca-entrosamento").textContent = `Força Titular: ${forca} | Entrosamento: ${entrosamento}%`;

  const slots = FORMACOES[tac.formacao] || FORMACOES["4-2-3-1"];
  const grupos = {
    ATA: [],
    MEI: [],
    DEF: [],
    GOL: []
  };

  slots.forEach((pos, idx) => {
    const jog = state.elenco.find(j => j.id === tac.titulares[idx]);
    const item = { slotIdx: idx, pos, jog };
    if (pos === "GOL") grupos.GOL.push(item);
    else if (["ZAG", "LD", "LE"].includes(pos)) grupos.DEF.push(item);
    else if (["VOL", "MC", "MEI", "MD", "ME"].includes(pos)) grupos.MEI.push(item);
    else grupos.ATA.push(item);
  });

  const renderLinha = arr => `
    <div class="pitch-row">
      ${arr.map(item => `
        <div class="pitch-player" onclick="window._trocarTitularModal(${item.slotIdx}, '${item.pos}')">
          <div class="p-pos">${item.pos} ${item.jog && item.jog.id === tac.capitaoId ? "©" : ""}</div>
          <div class="p-name">${item.jog ? item.jog.nome : "Vazio"}</div>
          <div class="p-meta">${item.jog ? `OVR ${item.jog.overall} • ${item.jog.fisico}%` : "Selecionar"}</div>
        </div>
      `).join("")}
    </div>
  `;

  document.getElementById("campo-tatico").innerHTML = `
    <div class="pitch-line-mid"></div>
    <div class="pitch-circle"></div>
    ${renderLinha(grupos.ATA)}
    ${renderLinha(grupos.MEI)}
    ${renderLinha(grupos.DEF)}
    ${renderLinha(grupos.GOL)}
  `;

  const resObjs = tac.reservas.map(id => state.elenco.find(j => j.id === id)).filter(Boolean);
  document.getElementById("lista-reservas").innerHTML = `
    <table>
      <thead><tr><th>Reserva</th><th>Pos</th><th>OVR</th><th>Físico</th><th>Status</th></tr></thead>
      <tbody>
        ${resObjs.map(j => `
          <tr>
            <td>${j.nome}</td>
            <td><span class="badge pos-${j.posicao}">${j.posicao}</span></td>
            <td>${j.overall}</td>
            <td>${j.fisico}%</td>
            <td class="status-${j.status}">${j.status}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;

  const titObjs = tac.titulares.map(id => state.elenco.find(j => j.id === id)).filter(Boolean);
  const optsHtml = titObjs.map(j => `<option value="${j.id}">${j.nome} (${j.posicao} - OVR ${j.overall})</option>`).join("");
  ["tac-capitao", "tac-penalti", "tac-falta", "tac-escanteio"].forEach(selId => {
    const el = document.getElementById(selId);
    el.innerHTML = optsHtml;
  });
  if (tac.capitaoId) document.getElementById("tac-capitao").value = tac.capitaoId;
  if (tac.penaltiId) document.getElementById("tac-penalti").value = tac.penaltiId;
  if (tac.faltaId) document.getElementById("tac-falta").value = tac.faltaId;
  if (tac.escanteioId) document.getElementById("tac-escanteio").value = tac.escanteioId;
}

function prepararTelaPartida(jogo) {
  sessaoPartidaAtiva = criarSessaoPartida(state, jogo);
  renderPartida();
}

function renderPartida() {
  const semJogo = document.getElementById("painel-sem-jogo");
  const engine = document.getElementById("painel-match-engine");

  if (!sessaoPartidaAtiva) {
    const prox = obterProximoJogoGalo();
    if (prox && prox.data === state.dataAtual) {
      sessaoPartidaAtiva = criarSessaoPartida(state, prox);
    } else {
      semJogo.style.display = "block";
      engine.style.display = "none";
      document.getElementById("partida-competicao-label").textContent = "Sem jogo hoje";
      return;
    }
  }

  semJogo.style.display = "none";
  engine.style.display = "block";

  const s = sessaoPartidaAtiva;
  document.getElementById("partida-competicao-label").textContent = `${s.jogo.competicao} • ${s.jogo.fase}`;
  document.getElementById("me-home-name").textContent = s.jogo.mandanteNome;
  document.getElementById("me-away-name").textContent = s.jogo.visitanteNome;
  document.getElementById("me-home-info").textContent = s.isCasa ? `Força ${s.forcaGaloBase} • Casa` : `Força ${s.adversario.forca}`;
  document.getElementById("me-away-info").textContent = !s.isCasa ? `Força ${s.forcaGaloBase} • Visitante` : `Força ${s.adversario.forca}`;

  const gM = s.isCasa ? s.golsGalo : s.golsAdv;
  const gV = s.isCasa ? s.golsAdv : s.golsGalo;
  document.getElementById("me-score").textContent = `${gM} x ${gV}`;

  const clockMap = {
    pre_jogo: "PRÉ-JOGO",
    "1_tempo": `${s.minuto}' (1ºT)`,
    intervalo: "INTERVALO",
    "2_tempo": `${s.minuto}' (2ºT)`,
    encerrado: "FIM DE JOGO"
  };
  document.getElementById("me-clock").textContent = clockMap[s.status];

  document.getElementById("btn-me-iniciar").style.display = s.status === "pre_jogo" ? "inline-flex" : "none";
  document.getElementById("btn-me-2tempo").style.display = s.status === "intervalo" ? "inline-flex" : "none";
  document.getElementById("btn-me-encerrar").style.display = s.status === "encerrado" ? "inline-flex" : "none";

  const jogando = s.status === "1_tempo" || s.status === "2_tempo";
  document.getElementById("btn-me-avancar-15").disabled = !jogando;
  document.getElementById("btn-me-finalizar").disabled = s.status === "encerrado";
  document.getElementById("btn-me-tatica-rapida").disabled = s.status === "encerrado";

  const feed = document.getElementById("me-commentary");
  feed.innerHTML = s.eventos.map(ev => `
    <div class="comm-item comm-${ev.tipo}">
      <span class="comm-min">${ev.minuto}'</span> ${ev.texto}
    </div>
  `).join("");
  feed.scrollTop = feed.scrollHeight;

  const posseAdv = 100 - s.stats.posseGalo;
  document.getElementById("me-stats").innerHTML = `
    <div style="font-size:13px; display:flex; flex-direction:column; gap:8px;">
      <div style="display:flex; justify-content:space-between;"><span>${s.isCasa ? s.stats.posseGalo : posseAdv}%</span><strong>Posse de Bola</strong><span>${s.isCasa ? posseAdv : s.stats.posseGalo}%</span></div>
      <div style="display:flex; justify-content:space-between;"><span>${s.isCasa ? s.stats.chutesGalo : s.stats.chutesAdv}</span><strong>Finalizações</strong><span>${s.isCasa ? s.stats.chutesAdv : s.stats.chutesGalo}</span></div>
      <div style="display:flex; justify-content:space-between;"><span>${s.isCasa ? s.stats.noAlvoGalo : s.stats.noAlvoAdv}</span><strong>No Alvo</strong><span>${s.isCasa ? s.stats.noAlvoAdv : s.stats.noAlvoGalo}</span></div>
      <div style="display:flex; justify-content:space-between;"><span>${s.isCasa ? s.stats.escanteiosGalo : s.stats.escanteiosAdv}</span><strong>Escanteios</strong><span>${s.isCasa ? s.stats.escanteiosAdv : s.stats.escanteiosGalo}</span></div>
      <div style="display:flex; justify-content:space-between;"><span>${s.isCasa ? s.stats.faltasGalo : s.stats.faltasAdv}</span><strong>Faltas</strong><span>${s.isCasa ? s.stats.faltasAdv : s.stats.faltasGalo}</span></div>
    </div>
  `;

  document.getElementById("me-lineups").innerHTML = `
    <strong style="color:var(--gold);">Atlético-MG (Em Campo):</strong><br/>
    ${s.emCampo.map(j => `${j.posicao} ${j.nome} (${j.nota}) ${j.gols > 0 ? `⚽x${j.gols}` : ""} ${j.amarelo ? "🟨" : ""}`).join(" • ")}
    <hr style="border-color:var(--border-color); margin:8px 0;"/>
    <strong style="color:var(--text-secondary);">${s.adversario.nome}:</strong><br/>
    ${(s.adversario.elencoBase || []).join(" • ")}
  `;
}

function renderBase() {
  document.getElementById("tbody-base").innerHTML = state.base.map(b => `
    <tr>
      <td><strong>${b.nome}</strong></td>
      <td>${b.idade} anos</td>
      <td><span class="badge pos-${b.posicao}">${b.posicao}</span></td>
      <td><span class="ovr-pill ovr-mid">${b.overall}</span></td>
      <td><span class="ovr-pill ovr-high">${b.potencial}</span></td>
      <td style="white-space:normal; max-width:300px; font-size:12px; color:var(--text-secondary);">${b.relatorio}</td>
      <td>
        <button class="btn btn-gold btn-sm" onclick="window._promoverBase(${b.id})">Promover ao Profissional</button>
      </td>
    </tr>
  `).join("");
}

function renderComissaoEComparador() {
  const melhores = [...state.elenco].sort((a, b) => b.overall - a.overall).slice(0, 3);
  const maFase = [...state.elenco].filter(j => j.moral < 72 || j.fisico < 75);
  const contagemPos = {};
  state.elenco.forEach(j => contagemPos[j.posicao] = (contagemPos[j.posicao] || 0) + 1);
  const carentes = ["GOL", "ZAG", "LD", "LE", "VOL", "MC", "MEI", "PE", "PD", "ATA"].filter(p => (contagemPos[p] || 0) < 2);

  document.getElementById("comissao-analise-elenco").innerHTML = `
    <div class="card-title">Relatório Técnico do Elenco</div>
    <p style="font-size:13px; margin-bottom:8px;"><strong style="color:var(--gold);">Principais Referências:</strong> ${melhores.map(j => `${j.nome} (${j.overall})`).join(", ")}</p>
    <p style="font-size:13px; margin-bottom:8px;"><strong style="color:var(--warning);">Posições Carentes (&lt; 2 opções):</strong> ${carentes.length ? carentes.join(", ") : "Elenco equilibrado em todos os setores"}</p>
    <p style="font-size:13px;"><strong style="color:var(--danger);">Atenção Física / Moral:</strong> ${maFase.length ? maFase.map(j => `${j.nome} (Fís: ${j.fisico}%, Mor: ${j.moral}%)`).join(", ") : "Nenhum atleta em alerta crítico."}</p>
  `;

  const sugestoes = state.mercado.filter(m => carentes.includes(m.posicao) || m.overall >= 80).slice(0, 3);
  document.getElementById("comissao-sugestoes").innerHTML = `
    <div class="card-title">Sugestões de Reforços do Scout</div>
    ${sugestoes.map(s => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; border-bottom:1px solid rgba(255,255,255,0.05); font-size:13px;">
        <span><strong>${s.nome}</strong> (${s.posicao}, ${s.idade}a) — OVR ${s.overall}</span>
        <span style="color:var(--gold);">${s.valor === 0 ? "Livre" : formatarMoeda(s.valor)}</span>
      </div>
    `).join("")}
  `;

  const todos = [...state.elenco, ...state.mercado];
  const opts = todos.map(j => `<option value="${j.id}">${j.nome} (${j.posicao} - OVR ${j.overall})</option>`).join("");
  const selA = document.getElementById("comp-jogador-a");
  const selB = document.getElementById("comp-jogador-b");
  const prevA = selA.value;
  const prevB = selB.value;
  selA.innerHTML = opts;
  selB.innerHTML = opts;
  if (prevA) selA.value = prevA;
  if (prevB) selB.value = prevB;
  else if (todos.length > 1) selB.selectedIndex = 1;

  atualizarResultadoComparador();
}

function atualizarResultadoComparador() {
  const todos = [...state.elenco, ...state.mercado];
  const jA = todos.find(j => j.id == document.getElementById("comp-jogador-a").value);
  const jB = todos.find(j => j.id == document.getElementById("comp-jogador-b").value);
  if (!jA || !jB) return;

  const chaves = Array.from(new Set([...Object.keys(jA.atributos), ...Object.keys(jB.atributos)]));
  document.getElementById("resultado-comparacao").innerHTML = `
    <table>
      <thead><tr><th>Critério</th><th>${jA.nome}</th><th>${jB.nome}</th></tr></thead>
      <tbody>
        <tr><td>Posição / Idade</td><td>${jA.posicao} • ${jA.idade} anos</td><td>${jB.posicao} • ${jB.idade} anos</td></tr>
        <tr><td>Overall / Potencial</td><td><strong>${jA.overall}</strong> / ${jA.potencial}</td><td><strong>${jB.overall}</strong> / ${jB.potencial}</td></tr>
        <tr><td>Valor de Mercado</td><td>${formatarMoeda(jA.valor)}</td><td>${formatarMoeda(jB.valor)}</td></tr>
        ${chaves.map(k => {
          const vA = jA.atributos[k] ?? "-";
          const vB = jB.atributos[k] ?? "-";
          return `<tr><td style="text-transform:capitalize;">${k}</td><td style="color:${vA > vB ? "var(--success)" : ""};">${vA}</td><td style="color:${vB > vA ? "var(--success)" : ""};">${vB}</td></tr>`;
        }).join("")}
      </tbody>
    </table>
  `;
}

function renderMercado() {
  const aberta = verificarJanelaAberta(state.dataAtual);
  const badge = document.getElementById("mercado-janela-badge");
  badge.textContent = aberta ? "Janela Aberta" : "Janela Fechada";
  badge.className = `badge ${aberta ? "pos-GOL" : "pos-ATA"}`;

  const fPos = document.getElementById("mkt-filtro-pos").value;
  const fOvr = parseInt(document.getElementById("mkt-filtro-ovr").value, 10) || 60;
  const fPreco = (parseFloat(document.getElementById("mkt-filtro-preco").value) || 200) * 1000000;
  const fIdade = parseInt(document.getElementById("mkt-filtro-idade").value, 10) || 45;

  const filtrados = state.mercado.filter(j =>
    j.clubeAtual !== "Livre" &&
    (fPos === "TODOS" || j.posicao === fPos) &&
    j.overall >= fOvr &&
    j.valor <= fPreco &&
    j.idade <= fIdade
  );

  document.getElementById("tbody-mercado").innerHTML = filtrados.map(j => `
    <tr>
      <td><strong>${j.nome}</strong></td>
      <td>${j.clubeAtual}</td>
      <td><span class="badge pos-${j.posicao}">${j.posicao}</span></td>
      <td>${j.idade}</td>
      <td><span class="ovr-pill ${j.overall >= 80 ? "ovr-high" : "ovr-mid"}">${j.overall}</span></td>
      <td>${j.interesseBase}%</td>
      <td>${formatarMoeda(j.valor)}</td>
      <td>${formatarMoeda(j.salario)}</td>
      <td><button class="btn btn-gold btn-sm" ${!aberta ? "disabled" : ""} onclick="window._abrirNegociacaoModal(${j.id})">Negociar</button></td>
    </tr>
  `).join("");

  const livres = state.mercado.filter(j => j.clubeAtual === "Livre");
  document.getElementById("tbody-livres").innerHTML = livres.map(j => `
    <tr>
      <td><strong>${j.nome}</strong></td>
      <td><span class="badge pos-${j.posicao}">${j.posicao}</span></td>
      <td>${j.idade}</td>
      <td><span class="ovr-pill ovr-mid">${j.overall}</span></td>
      <td>${formatarMoeda(j.salario)}</td>
      <td><button class="btn btn-gold btn-sm" ${!aberta ? "disabled" : ""} onclick="window._abrirNegociacaoModal(${j.id})">Assinar Contrato</button></td>
    </tr>
  `).join("");

  document.getElementById("tab-prop-count").textContent = `(${state.propostasRecebidas.length})`;
  document.getElementById("lista-propostas-recebidas").innerHTML = state.propostasRecebidas.length
    ? state.propostasRecebidas.map(p => `
      <div class="card" style="margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <div>
          <strong>${p.clubeInteressado}</strong> quer contratar <strong>${p.jogadorNome}</strong> (OVR ${p.jogadorOvr})<br/>
          <span style="font-size:12.5px; color:var(--gold-light);">${p.tipo} • Oferta: ${formatarMoeda(p.valorOferta)}</span>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-success btn-sm" onclick="window._acaoProposta(${p.id}, 'aceitar')">Aceitar</button>
          <button class="btn btn-dark btn-sm" onclick="window._acaoProposta(${p.id}, 'contra')">Contraproposta (+15%)</button>
          <button class="btn btn-danger btn-sm" onclick="window._acaoProposta(${p.id}, 'recusar')">Recusar</button>
        </div>
      </div>
    `).join("")
    : `<p style="color:var(--text-secondary); font-size:13px;">Nenhuma proposta oficial recebida no momento.</p>`;

  document.getElementById("lista-negociacoes-andamento").innerHTML = state.negociacoes.length
    ? state.negociacoes.map(n => `
      <div class="news-item">
        <div class="news-tag">${n.tipo} • ${n.status} • ${formatarDataBR(n.data)}</div>
        <strong>${n.jogador}</strong> — <span style="font-size:13px; color:var(--text-secondary);">${n.detalhe}</span>
      </div>
    `).join("")
    : `<p style="color:var(--text-secondary); font-size:13px;">Nenhuma negociação registrada ainda.</p>`;
}

function renderCompeticoes() {
  const sel = document.getElementById("select-competicao-ativa");
  const nomes = Object.keys(state.competicoes);
  const atual = sel.value && nomes.includes(sel.value) ? sel.value : nomes[0];
  sel.innerHTML = nomes.map(n => `<option value="${n}">${n}</option>`).join("");
  sel.value = atual;

  const comp = state.competicoes[atual];
  if (!comp) return;

  const artilheiros = [...state.elenco].filter(j => j.stats.gols > 0).sort((a, b) => b.stats.gols - a.stats.gols).slice(0, 5);
  const assistentes = [...state.elenco].filter(j => j.stats.assistencias > 0).sort((a, b) => b.stats.assistencias - a.stats.assistencias).slice(0, 5);
  const historico = state.historicoCampeoes[comp.nome] || [];

  document.getElementById("conteudo-competicao").innerHTML = `
    <div class="card" style="margin-bottom:16px;">
      <div class="card-title"><span>${comp.nome} — ${comp.faseAtual}</span></div>
      <p style="font-size:13px; color:var(--text-secondary);">${comp.regulamento}</p>
    </div>

    ${comp.tabela?.length ? `
      <div class="card" style="margin-bottom:16px;">
        <div class="card-title">Tabela de Classificação</div>
        <div class="table-responsive">
          <table>
            <thead><tr><th>Pos</th><th>Clube</th><th>PTS</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th></tr></thead>
            <tbody>
              ${comp.tabela.map((r, i) => `
                <tr class="${r.id === "cam" ? "highlight-galo" : ""}">
                  <td>${i + 1}º</td><td>${r.nome}</td><td><strong>${r.pts}</strong></td><td>${r.j}</td><td>${r.v}</td><td>${r.e}</td><td>${r.d}</td><td>${r.gp}</td><td>${r.gc}</td><td>${r.sg}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    ` : ""}

    <div class="grid-2">
      <div class="card">
        <div class="card-title">Jogos & Resultados (${comp.nome})</div>
        <div class="table-responsive" style="max-height:300px;">
          <table>
            <thead><tr><th>Data</th><th>Fase</th><th>Confronto</th><th>Placar</th></tr></thead>
            <tbody>
              ${comp.jogos.filter(j => j.mandanteId === "cam" || j.visitanteId === "cam" || comp.tipo === "mata_mata").slice(0, 30).map(j => `
                <tr class="${j.mandanteId === "cam" || j.visitanteId === "cam" ? "highlight-galo" : ""}">
                  <td>${formatarDataBR(j.data)}</td>
                  <td>${j.fase}</td>
                  <td>${j.mandanteNome} x ${j.visitanteNome}</td>
                  <td><strong>${j.finalizado ? `${j.golsMandante} - ${j.golsVisitante}` : "-"}</strong></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-title">Destaques do Galo & Histórico de Campeões</div>
        <p style="font-size:13px; margin-bottom:8px;"><strong style="color:var(--gold);">Artilharia do Galo:</strong> ${artilheiros.length ? artilheiros.map(j => `${j.nome} (${j.stats.gols})`).join(", ") : "Sem gols marcados ainda"}</p>
        <p style="font-size:13px; margin-bottom:14px;"><strong style="color:var(--gold);">Assistências do Galo:</strong> ${assistentes.length ? assistentes.map(j => `${j.nome} (${j.stats.assistencias})`).join(", ") : "Sem assistências registradas"}</p>
        <div style="border-top:1px solid var(--border-color); padding-top:10px;">
          <strong style="font-size:12px; color:var(--text-secondary);">Últimos Campeões:</strong>
          ${historico.map(h => `<div style="font-size:13px; margin-top:4px;">🏆 ${h.ano}: <strong>${h.campeao}</strong></div>`).join("")}
        </div>
      </div>
    </div>
  `;
}

function renderFinanceiro() {
  const f = state.financas;
  const balancoMensal = f.patrocinioMensal - f.folhaSalarialMensal - f.custoOperacionalMensal;

  document.getElementById("fin-kpis").innerHTML = `
    <div class="card"><div class="stat-sub">Saldo Geral em Caixa</div><div class="stat-big" style="color:${f.saldoCaixa >= 0 ? "var(--success)" : "var(--danger)"};">${formatarMoeda(f.saldoCaixa)}</div></div>
    <div class="card"><div class="stat-sub">Orçamento de Transferências</div><div class="stat-big" style="color:var(--gold-light);">${formatarMoeda(f.orcamentoTransferencias)}</div></div>
    <div class="card"><div class="stat-sub">Folha Salarial Mensal</div><div class="stat-big">${formatarMoeda(f.folhaSalarialMensal)}</div></div>
    <div class="card"><div class="stat-sub">Resultado Mensal Fixo</div><div class="stat-big" style="color:${balancoMensal >= 0 ? "var(--success)" : "var(--warning)"};">${formatarMoeda(balancoMensal)}</div></div>
  `;

  document.getElementById("fin-balanco-mensal").innerHTML = `
    <div class="card-title">Projeção Fixa Mensal</div>
    <table>
      <tbody>
        <tr><td>(+) Patrocínios & Cotas Fixas</td><td style="color:var(--success); text-align:right;">+${formatarMoeda(f.patrocinioMensal)}</td></tr>
        <tr><td>(-) Folha Salarial do Elenco</td><td style="color:var(--danger); text-align:right;">-${formatarMoeda(f.folhaSalarialMensal)}</td></tr>
        <tr><td>(-) Custos Operacionais (Arena & CT)</td><td style="color:var(--danger); text-align:right;">-${formatarMoeda(f.custoOperacionalMensal)}</td></tr>
        <tr><td><strong>Saldo Fixo (sem bilheteria/vendas)</strong></td><td style="text-align:right;"><strong>${formatarMoeda(balancoMensal)}</strong></td></tr>
      </tbody>
    </table>
  `;

  document.getElementById("tbody-financas-historico").innerHTML = f.historico.map(h => `
    <tr>
      <td>${h.data}</td>
      <td>${h.descricao}</td>
      <td>${h.categoria}</td>
      <td style="color:${h.valor >= 0 ? "var(--success)" : "var(--danger)"}; font-weight:600;">${h.valor >= 0 ? "+" : ""}${formatarMoeda(h.valor)}</td>
    </tr>
  `).join("");
}

function renderDiretoria() {
  const d = state.diretoria;
  document.getElementById("dir-kpis").innerHTML = `
    <div class="card"><div class="stat-sub">Confiança da Diretoria</div><div class="stat-big" style="color:var(--gold-light);">${d.confianca}%</div><div class="progress-bar"><div class="progress-fill" style="width:${d.confianca}%;"></div></div></div>
    <div class="card"><div class="stat-sub">Aprovação da Massa Atleticana</div><div class="stat-big" style="color:var(--success);">${d.aprovacaoTorcida}%</div><div class="progress-bar"><div class="progress-fill" style="width:${d.aprovacaoTorcida}%; background:var(--success);"></div></div></div>
    <div class="card"><div class="stat-sub">Pressão no Cargo</div><div class="stat-big" style="color:${d.pressao > 70 ? "var(--danger)" : "var(--warning)"};">${d.pressao}%</div><div class="progress-bar"><div class="progress-fill" style="width:${d.pressao}%; background:var(--danger);"></div></div></div>
  `;

  document.getElementById("dir-lista-objetivos").innerHTML = d.objetivos.map(o => `
    <div style="padding:12px; border-bottom:1px solid rgba(255,255,255,0.06); display:flex; justify-content:space-between; align-items:center;">
      <div>
        <strong>${o.titulo}</strong><br/>
        <span style="font-size:12px; color:var(--text-secondary);">Área: ${o.competicao} • Prioridade: ${o.prioridade}</span>
      </div>
      <span class="badge pos-GOL">${o.status}</span>
    </div>
  `).join("");
}

function renderEstatisticas() {
  const st = state.estatisticasClube;
  const aprov = st.jogos > 0 ? Math.round(((st.vitorias * 3 + st.empates) / (st.jogos * 3)) * 100) : 0;

  document.getElementById("stats-gerais-clube").innerHTML = `
    <div class="card"><div class="stat-sub">Jogos / Aproveitamento</div><div class="stat-big">${st.jogos} <span style="font-size:16px; color:var(--gold);">(${aprov}%)</span></div></div>
    <div class="card"><div class="stat-sub">V / E / D</div><div class="stat-big">${st.vitorias} / ${st.empates} / ${st.derrotas}</div></div>
    <div class="card"><div class="stat-sub">Gols Pró / Contra</div><div class="stat-big">${st.golsPro} / ${st.golsContra}</div></div>
    <div class="card"><div class="stat-sub">Títulos na Carreira</div><div class="stat-big" style="color:var(--gold-light);">${st.titulos.length}</div></div>
  `;

  const topGols = [...state.elenco].sort((a, b) => b.stats.gols - a.stats.gols).slice(0, 5);
  const topAss = [...state.elenco].sort((a, b) => b.stats.assistencias - a.stats.assistencias).slice(0, 5);

  document.getElementById("stats-artilharia-clube").innerHTML = `
    <div class="card-title">Líderes da Temporada</div>
    <p style="font-size:13px; margin-bottom:10px;"><strong style="color:var(--gold);">Artilheiros:</strong><br/>${topGols.map(j => `${j.nome}: ${j.stats.gols} gols (${j.stats.jogos} jogos)`).join("<br/>")}</p>
    <p style="font-size:13px;"><strong style="color:var(--gold);">Assistências:</strong><br/>${topAss.map(j => `${j.nome}: ${j.stats.assistencias} assistências`).join("<br/>")}</p>
  `;

  const rec = state.recordes;
  document.getElementById("stats-recordes-clube").innerHTML = `
    <div class="card-title">Recordes Históricos do Clube</div>
    <div style="font-size:13px; display:flex; flex-direction:column; gap:8px;">
      <div>⚽ <strong>Maior Goleada:</strong> ${rec.maiorGoleada}</div>
      <div>🔥 <strong>Maior Sequência de Vitórias:</strong> ${rec.maiorSequenciaVitorias} jogos</div>
      <div>👑 <strong>Maior Artilheiro:</strong> ${rec.maiorArtilheiro}</div>
      <div>💸 <strong>Maior Contratação:</strong> ${rec.maiorContratacao}</div>
      <div>💰 <strong>Maior Venda:</strong> ${rec.maiorVenda}</div>
    </div>
  `;

  document.getElementById("stats-historico-temporadas").innerHTML = st.historicoTemporadas.length
    ? `<table><thead><tr><th>Ano</th><th>Jogos</th><th>V</th><th>E</th><th>D</th><th>Artilheiro</th></tr></thead><tbody>
        ${st.historicoTemporadas.map(h => `<tr><td>${h.ano}</td><td>${h.jogos}</td><td>${h.vitorias}</td><td>${h.empates}</td><td>${h.derrotas}</td><td>${h.artilheiro}</td></tr>`).join("")}
      </tbody></table>`
    : `<p style="color:var(--text-secondary); font-size:13px;">O histórico será preenchido ao encerrar sua primeira temporada.</p>`;
}

function renderSistema() {
  const box = document.getElementById("sys-edit-competicoes");
  const opcionais = ["Copa Libertadores", "Copa Sul-Americana", "Recopa", "Mundial de Clubes"];
  box.innerHTML = opcionais.map(nome => `
    <div class="checkbox-row">
      <input type="checkbox" ${state.participacoes[nome] ? "checked" : ""} onchange="window._toggleParticipacao('${nome}', this.checked)" />
      <span>${nome}</span>
    </div>
  `).join("");
}

// ============================================================================
// AÇÕES INTERATIVAS EXPOSTAS PARA A UI
// ============================================================================
window._irParaJogo = (jogoId) => {
  const jogo = Object.values(state.competicoes).flatMap(c => c.jogos).find(j => j.id === jogoId);
  if (!jogo) return;
  if (jogo.data !== state.dataAtual) {
    while (state.dataAtual < jogo.data) {
      const ok = avancarUmDia();
      if (!ok) break;
    }
  } else {
    prepararTelaPartida(jogo);
    navegarPara("partida");
  }
};

window._responderColetiva = (idx) => {
  const op = state.coletivaPendente?.opcoes[idx];
  if (!op) return;
  state.elenco.forEach(j => j.moral = Math.max(40, Math.min(100, j.moral + op.efeitoMoral)));
  state.diretoria.aprovacaoTorcida = Math.max(0, Math.min(100, state.diretoria.aprovacaoTorcida + op.efeitoTorcida));
  state.coletivaPendente = null;
  salvarCarreira(false);
  atualizarTudo();
  mostrarToast("Coletiva respondida! Moral e torcida atualizadas.");
};

window._verPerfilJogador = (id) => {
  const j = state.elenco.find(p => p.id === id);
  if (!j) return;
  const attrsHtml = Object.entries(j.atributos).map(([k, v]) => `
    <div style="display:flex; justify-content:space-between; padding:6px; background:var(--bg-input); border-radius:4px;">
      <span style="text-transform:capitalize;">${k}</span><strong>${v}</strong>
    </div>
  `).join("");

  abrirModal(`${j.nome} (${j.posicao})`, `
    <div class="grid-2" style="margin-bottom:14px; font-size:13.5px;">
      <div><strong>Idade:</strong> ${j.idade} anos (${j.nacionalidade})</div>
      <div><strong>Overall / Potencial:</strong> ${j.overall} / ${j.potencial}</div>
      <div><strong>Pé / Altura:</strong> ${j.pe} • ${j.altura}m</div>
      <div><strong>Contrato:</strong> ${j.contratoAnos} ano(s) • ${formatarMoeda(j.salario)}/mês</div>
      <div><strong>Condição Física:</strong> ${j.fisico}%</div>
      <div><strong>Moral:</strong> ${j.moral}%</div>
    </div>
    <h4 style="color:var(--gold); margin-bottom:8px;">Atributos Técnicos & Físicos</h4>
    <div class="grid-2" style="margin-bottom:14px;">${attrsHtml}</div>
    <h4 style="color:var(--gold); margin-bottom:6px;">Estatísticas na Temporada</h4>
    <p style="font-size:13px;">Jogos: ${j.stats.jogos} • Gols: ${j.stats.gols} • Assistências: ${j.stats.assistencias} • Nota Média: ${j.stats.notaMedia || "-"}</p>
  `);
};

window._removerJogador = (id) => {
  const j = state.elenco.find(p => p.id === id);
  if (!j) return;
  if (!confirm(`Deseja rescindir/dispensar ${j.nome} do elenco?`)) return;
  state.elenco = state.elenco.filter(p => p.id !== id);
  state.tatica.titulares = state.tatica.titulares.filter(tid => tid !== id);
  state.tatica.reservas = state.tatica.reservas.filter(rid => rid !== id);
  salvarCarreira(false);
  atualizarTudo();
  mostrarToast(`${j.nome} foi dispensado do elenco.`);
};

window._trocarTitularModal = (slotIdx, posAlvo) => {
  const opcoes = state.elenco
    .filter(j => j.status === "disponivel" && !state.tatica.titulares.includes(j.id))
    .sort((a, b) => b.overall - a.overall);

  abrirModal(`Escolher Titular para ${posAlvo}`, `
    <div style="display:flex; flex-direction:column; gap:8px;">
      ${opcoes.map(j => `
        <button class="btn btn-dark" style="justify-content:space-between;" onclick="window._confirmarTrocaTitular(${slotIdx}, ${j.id})">
          <span><strong>${j.nome}</strong> (${j.posicao})</span>
          <span>OVR ${j.overall} • Físico ${j.fisico}%</span>
        </button>
      `).join("")}
    </div>
  `);
};

window._confirmarTrocaTitular = (slotIdx, novoId) => {
  state.tatica.titulares[slotIdx] = novoId;
  fecharModal();
  salvarCarreira(false);
  renderTatica();
};

window._promoverBase = (id) => {
  const res = promoverDaBase(state, id);
  mostrarToast(res.msg);
  salvarCarreira(false);
  atualizarTudo();
};

window._abrirNegociacaoModal = (id) => {
  const j = state.mercado.find(m => m.id === id);
  if (!j) return;
  const isLivre = j.clubeAtual === "Livre" || j.valor === 0;

  abrirModal(`Negociar com ${j.nome}`, `
    <p style="font-size:13px; color:var(--text-secondary); margin-bottom:14px;">
      Clube: <strong>${j.clubeAtual}</strong> • OVR: <strong>${j.overall}</strong> • Valor Estimado: <strong>${formatarMoeda(j.valor)}</strong> • Salário Atual: <strong>${formatarMoeda(j.salario)}</strong>
    </p>
    <div class="form-group">
      <label>Proposta de Transferência (R$)</label>
      <input type="number" id="neg-valor" value="${j.valor}" ${isLivre ? "disabled" : ""} />
    </div>
    <div class="form-group">
      <label>Salário Mensal Ofertado (R$)</label>
      <input type="number" id="neg-salario" value="${Math.round(j.salario * 1.1)}" />
    </div>
    <div class="form-group">
      <label>Duração do Contrato (Anos)</label>
      <select id="neg-anos">
        <option value="1">1 Ano</option>
        <option value="2">2 Anos</option>
        <option value="3" selected>3 Anos</option>
        <option value="4">4 Anos</option>
      </select>
    </div>
    <button class="btn btn-gold" style="width:100%;" onclick="window._enviarPropostaCompra(${j.id})">Enviar Proposta Oficial</button>
  `);
};

window._enviarPropostaCompra = (id) => {
  const val = parseInt(document.getElementById("neg-valor").value, 10) || 0;
  const sal = parseInt(document.getElementById("neg-salario").value, 10) || 100000;
  const anos = parseInt(document.getElementById("neg-anos").value, 10) || 3;

  const res = iniciarNegociacaoCompra(state, id, val, sal, anos);
  mostrarToast(res.msg);
  if (res.ok) fecharModal();
  salvarCarreira(false);
  atualizarTudo();
};

window._acaoProposta = (id, acao) => {
  const prop = state.propostasRecebidas.find(p => p.id === id);
  const contra = prop ? Math.round(prop.valorOferta * 1.15) : 0;
  const res = responderPropostaRecebida(state, id, acao, contra);
  mostrarToast(res.msg);
  salvarCarreira(false);
  atualizarTudo();
};

window._toggleParticipacao = (nome, ativo) => {
  state.participacoes[nome] = ativo;
  state.competicoes = inicializarCompeticoes(state.clubes, state.participacoes, state.temporada);
  salvarCarreira(false);
  atualizarTudo();
  mostrarToast(`Participação em ${nome} ${ativo ? "ativada" : "desativada"}.`);
};

// ============================================================================
// EVENTOS DE BOTÕES E FORMULÁRIOS
// ============================================================================
function bindEventosGlobais() {
  document.getElementById("btn-iniciar-nova").addEventListener("click", criarNovaCarreira);
  document.getElementById("btn-carregar-save").addEventListener("click", carregarCarreira);
  document.getElementById("btn-apagar-save").addEventListener("click", () => {
    if (confirm("Tem certeza que deseja apagar o salvamento atual?")) {
      localStorage.removeItem(SAVE_KEY);
      verificarSaveExistenteNaTelaInicial();
      mostrarToast("Salvamento removido.");
    }
  });

  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => navegarPara(btn.dataset.view));
  });

  document.getElementById("btn-mobile-menu").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
  });

  document.getElementById("btn-avancar-dia").addEventListener("click", avancarUmDia);
  document.getElementById("btn-avancar-proximo").addEventListener("click", avancarAteProximoJogo);
  document.getElementById("cal-avancar-1").addEventListener("click", avancarUmDia);
  document.getElementById("cal-avancar-7").addEventListener("click", () => {
    for (let i = 0; i < 7; i++) if (!avancarUmDia()) break;
  });
  document.getElementById("cal-avancar-jogo").addEventListener("click", avancarAteProximoJogo);
  document.getElementById("btn-ir-proximo-jogo-view").addEventListener("click", avancarAteProximoJogo);

  ["filtro-elenco-pos", "filtro-elenco-status", "ordenar-elenco", "busca-elenco-nome"].forEach(id => {
    document.getElementById(id).addEventListener("input", renderElenco);
  });

  document.getElementById("btn-auto-escalar").addEventListener("click", () => {
    autoEscalar(state.tatica, state.elenco);
    salvarCarreira(false);
    renderTatica();
    mostrarToast("Escalação automática aplicada!");
  });

  ["tac-formacao", "tac-mentalidade", "tac-estilo", "tac-pressao", "tac-linha"].forEach(id => {
    document.getElementById(id).addEventListener("change", (e) => {
      const prop = id.replace("tac-", "");
      state.tatica[prop] = e.target.value;
      if (prop === "formacao") autoEscalar(state.tatica, state.elenco);
      salvarCarreira(false);
      renderTatica();
    });
  });

  ["tac-capitao", "tac-penalti", "tac-falta", "tac-escanteio"].forEach(id => {
    document.getElementById(id).addEventListener("change", (e) => {
      const map = { "tac-capitao": "capitaoId", "tac-penalti": "penaltiId", "tac-falta": "faltaId", "tac-escanteio": "escanteioId" };
      state.tatica[map[id]] = parseInt(e.target.value, 10);
      salvarCarreira(false);
      renderTatica();
    });
  });

  document.getElementById("btn-me-iniciar").addEventListener("click", () => {
    simularTrechoPartida(state, sessaoPartidaAtiva, 15);
    renderPartida();
  });
  document.getElementById("btn-me-avancar-15").addEventListener("click", () => {
    simularTrechoPartida(state, sessaoPartidaAtiva, 15);
    renderPartida();
  });
  document.getElementById("btn-me-2tempo").addEventListener("click", () => {
    sessaoPartidaAtiva.status = "2_tempo";
    sessaoPartidaAtiva.eventos.push({ minuto: 46, tipo: "info", texto: "Começa o segundo tempo!" });
    simularTrechoPartida(state, sessaoPartidaAtiva, 15);
    renderPartida();
  });
  document.getElementById("btn-me-finalizar").addEventListener("click", () => {
    if (sessaoPartidaAtiva.status === "pre_jogo" || sessaoPartidaAtiva.status === "1_tempo") {
      simularTrechoPartida(state, sessaoPartidaAtiva, 45);
    }
    if (sessaoPartidaAtiva.status === "intervalo") {
      sessaoPartidaAtiva.status = "2_tempo";
    }
    simularTrechoPartida(state, sessaoPartidaAtiva, 45);
    renderPartida();
  });
  document.getElementById("btn-me-encerrar").addEventListener("click", () => {
    finalizarEProcessarPosJogo(state, sessaoPartidaAtiva);
    sessaoPartidaAtiva = null;
    salvarCarreira(false);
    navegarPara("dashboard");
    mostrarToast("Partida encerrada e estatísticas computadas!");
  });

  document.getElementById("btn-me-tatica-rapida").addEventListener("click", () => {
    if (!sessaoPartidaAtiva) return;
    if (sessaoPartidaAtiva.substituicoesFeitas >= 5) {
      mostrarToast("Limite de 5 substituições atingido!");
      return;
    }
    const bancos = state.tatica.reservas
      .map(id => state.elenco.find(j => j.id === id))
      .filter(j => j && !sessaoPartidaAtiva.emCampo.some(ec => ec.id === j.id));

    abrirModal("Substituição em Partida", `
      <div class="form-group">
        <label>Quem sai de campo:</label>
        <select id="sub-sai">
          ${sessaoPartidaAtiva.emCampo.map(ec => `<option value="${ec.id}">${ec.posicao} ${ec.nome} (Nota ${ec.nota})</option>`).join("")}
        </select>
      </div>
      <div class="form-group">
        <label>Quem entra:</label>
        <select id="sub-entra">
          ${bancos.map(b => `<option value="${b.id}">${b.posicao} ${b.nome} (OVR ${b.overall} • Fís ${b.fisico}%)</option>`).join("")}
        </select>
      </div>
      <button class="btn btn-gold" style="width:100%;" id="btn-confirmar-sub">Confirmar Substituição</button>
    `);

    document.getElementById("btn-confirmar-sub").addEventListener("click", () => {
      const saiId = parseInt(document.getElementById("sub-sai").value, 10);
      const entraId = parseInt(document.getElementById("sub-entra").value, 10);
      const idxSai = sessaoPartidaAtiva.emCampo.findIndex(ec => ec.id === saiId);
      const entraObj = state.elenco.find(j => j.id === entraId);
      if (idxSai !== -1 && entraObj) {
        const saiuNome = sessaoPartidaAtiva.emCampo[idxSai].nome;
        sessaoPartidaAtiva.emCampo[idxSai] = {
          id: entraObj.id,
          nome: entraObj.nome,
          posicao: entraObj.posicao,
          nota: 6.5,
          gols: 0,
          assistencias: 0,
          amarelo: false,
          vermelho: false
        };
        sessaoPartidaAtiva.substituicoesFeitas++;
        sessaoPartidaAtiva.eventos.push({
          minuto: sessaoPartidaAtiva.minuto,
          tipo: "info",
          texto: `Substituição no Galo: Sai ${saiuNome}, entra ${entraObj.nome}.`
        });
        fecharModal();
        renderPartida();
      }
    });
  });

  document.getElementById("btn-observar-base").addEventListener("click", () => {
    if (state.financas.saldoCaixa < 500000) {
      mostrarToast("Saldo insuficiente para captação.");
      return;
    }
    registrarMovimentacao(state, "Captação de Talento Sub-20", "Categorias de Base", -500000, "caixa");
    const novo = gerarNovoTalentoBase(state);
    salvarCarreira(false);
    atualizarTudo();
    mostrarToast(`Novo talento captado: ${novo.nome} (${novo.posicao}, POT ${novo.potencial})!`);
  });

  document.getElementById("comp-jogador-a").addEventListener("change", atualizarResultadoComparador);
  document.getElementById("comp-jogador-b").addEventListener("change", atualizarResultadoComparador);

  document.querySelectorAll("[data-mkt-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-mkt-tab]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      ["buscar", "livres", "propostas", "andamento"].forEach(t => {
        document.getElementById(`mkt-tab-${t}`).style.display = t === btn.dataset.mktTab ? "block" : "none";
      });
    });
  });

  ["mkt-filtro-pos", "mkt-filtro-ovr", "mkt-filtro-preco", "mkt-filtro-idade"].forEach(id => {
    document.getElementById(id).addEventListener("input", renderMercado);
  });

  document.getElementById("select-competicao-ativa").addEventListener("change", renderCompeticoes);

  document.getElementById("btn-ajustar-orcamento").addEventListener("click", () => {
    if (state.financas.saldoCaixa < 5000000) {
      mostrarToast("Saldo em caixa insuficiente para transferir R$ 5M.");
      return;
    }
    state.financas.orcamentoTransferencias += 5000000;
    salvarCarreira(false);
    atualizarTudo();
    mostrarToast("R$ 5,0M alocados para o orçamento de transferências!");
  });

  document.getElementById("btn-reuniao-diretoria").addEventListener("click", () => {
    abrirModal("Reunião com a Diretoria do Atlético-MG", `
      <p style="font-size:13.5px; margin-bottom:14px;">
        A cúpula alvinegra avalia seu trabalho com <strong>${state.diretoria.confianca}% de confiança</strong>.
      </p>
      <button class="btn btn-gold" style="width:100%; margin-bottom:8px;" id="btn-pedir-verba">Solicitar Aumento de Verba de Transferências (+R$ 4M)</button>
    `);
    document.getElementById("btn-pedir-verba").addEventListener("click", () => {
      if (state.diretoria.confianca >= 75 && state.financas.saldoCaixa > 15000000) {
        state.financas.orcamentoTransferencias += 4000000;
        state.diretoria.confianca -= 3;
        fecharModal();
        atualizarTudo();
        mostrarToast("Pedido aprovado! +R$ 4,0M no orçamento de transferências.");
      } else {
        mostrarToast("A diretoria negou o pedido devido ao momento financeiro/esportivo.");
      }
    });
  });

  document.getElementById("btn-abrir-add-jogador").addEventListener("click", () => {
    abrirModal("Adicionar Jogador Editável ao Elenco", `
      <div class="form-group"><label>Nome</label><input type="text" id="add-j-nome" placeholder="Ex: Savinho" /></div>
      <div class="grid-2">
        <div class="form-group"><label>Posição</label>
          <select id="add-j-pos"><option>GOL</option><option>ZAG</option><option>LD</option><option>LE</option><option>VOL</option><option>MC</option><option>MEI</option><option>PE</option><option>PD</option><option>ATA</option></select>
        </div>
        <div class="form-group"><label>Idade</label><input type="number" id="add-j-idade" value="23" /></div>
      </div>
      <div class="grid-2">
        <div class="form-group"><label>Overall</label><input type="number" id="add-j-ovr" value="79" min="55" max="95" /></div>
        <div class="form-group"><label>Potencial</label><input type="number" id="add-j-pot" value="85" min="55" max="98" /></div>
      </div>
      <button class="btn btn-gold" style="width:100%;" id="btn-salvar-novo-j">Adicionar ao Elenco</button>
    `);
    document.getElementById("btn-salvar-novo-j").addEventListener("click", () => {
      const nome = document.getElementById("add-j-nome").value.trim() || "Novo Atleta";
      const pos = document.getElementById("add-j-pos").value;
      const idade = parseInt(document.getElementById("add-j-idade").value, 10) || 23;
      const ovr = parseInt(document.getElementById("add-j-ovr").value, 10) || 78;
      const pot = parseInt(document.getElementById("add-j-pot").value, 10) || 84;
      state.elenco.push({
        id: Date.now(), nome, idade, nacionalidade: "Brasil", posicao: pos, posicoesSecundarias: [],
        overall: ovr, potencial: pot, valor: ovr * 250000, salario: ovr * 5000, contratoAnos: 3,
        pe: "Direito", altura: 1.80, fisico: 98, moral: 85, forma: 7.2, status: "disponivel",
        diasLesao: 0, jogosSuspenso: 0, cartoesAmarelos: 0,
        atributos: { finalizacao: ovr, passe: ovr, velocidade: ovr, marcacao: ovr, forca: ovr, posicionamento: ovr },
        stats: { jogos: 0, gols: 0, assistencias: 0, amarelos: 0, vermelhos: 0, notaMedia: 0 }
      });
      fecharModal();
      salvarCarreira(false);
      atualizarTudo();
      mostrarToast(`${nome} adicionado ao elenco!`);
    });
  });
}

boot();