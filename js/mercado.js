import { formatarMoeda, registrarMovimentacao } from "./financeiro.js";

export function verificarJanelaAberta(dataISO) {
  if (!dataISO) return true;
  const mes = parseInt(dataISO.split("-")[1], 10);
  return [12, 1, 2, 7, 8].includes(mes);
}

export function iniciarNegociacaoCompra(state, jogadorId, valorOferta, salarioOfertado, anosContrato) {
  if (!verificarJanelaAberta(state.dataAtual)) {
    return { ok: false, msg: "A janela de transferências está fechada nesta data." };
  }

  const idx = state.mercado.findIndex(m => m.id === jogadorId);
  if (idx === -1) return { ok: false, msg: "Jogador não encontrado no mercado." };

  const jogador = state.mercado[idx];
  const isLivre = jogador.clubeAtual === "Livre" || jogador.valor === 0;
  const custoTransferencia = isLivre ? 0 : Math.max(0, Number(valorOferta) || 0);
  const salario = Math.max(50000, Number(salarioOfertado) || jogador.salario);
  const anos = Math.max(1, Number(anosContrato) || 3);

  if (!isLivre && custoTransferencia > state.financas.orcamentoTransferencias) {
    return { ok: false, msg: "Orçamento de transferências insuficiente para essa oferta!" };
  }

  const precoBase = isLivre ? 0 : jogador.valor;
  const ratioPreco = isLivre ? 1 : (precoBase > 0 ? custoTransferencia / precoBase : 1);
  const ratioSal = jogador.salario > 0 ? salario / jogador.salario : 1;
  const chance = Math.min(0.95, Math.max(0.15, ((jogador.interesseBase || 50) / 100) * 0.6 + ratioPreco * 0.25 + ratioSal * 0.2));

  const aceita = Math.random() < chance;

  if (!aceita) {
    state.negociacoes.unshift({
      data: state.dataAtual,
      tipo: "COMPRA",
      status: "RECUSADA",
      jogador: jogador.nome,
      detalhe: `Oferta de ${formatarMoeda(custoTransferencia)} e salário de ${formatarMoeda(salario)} recusada.`
    });
    return { ok: false, msg: `${jogador.nome} / ${jogador.clubeAtual} recusou a proposta.` };
  }

  if (custoTransferencia > 0) {
    registrarMovimentacao(
      state,
      `Contratação de ${jogador.nome} (${jogador.clubeAtual})`,
      "Transferências",
      -custoTransferencia,
      "transferencia"
    );
  }

  state.mercado.splice(idx, 1);

  const novoAtleta = {
    id: jogador.id,
    nome: jogador.nome,
    idade: jogador.idade,
    nacionalidade: jogador.nacionalidade || "Brasil",
    posicao: jogador.posicao,
    posicoesSecundarias: jogador.posicoesSecundarias || [],
    overall: jogador.overall,
    potencial: jogador.potencial || jogador.overall,
    valor: jogador.valor || jogador.overall * 200000,
    salario,
    contratoAnos: anos,
    pe: jogador.pe || "Direito",
    altura: jogador.altura || 1.80,
    fisico: 96,
    moral: 85,
    forma: 7.2,
    status: "disponivel",
    diasLesao: 0,
    jogosSuspenso: 0,
    cartoesAmarelos: 0,
    atributos: jogador.atributos || { passe: jogador.overall, velocidade: jogador.overall, finalizacao: jogador.overall },
    stats: { jogos: 0, gols: 0, assistencias: 0, amarelos: 0, vermelhos: 0, notaMedia: 0 }
  };

  state.elenco.push(novoAtleta);
  if (!state.tatica.reservas.includes(novoAtleta.id) && !state.tatica.titulares.includes(novoAtleta.id)) {
    state.tatica.reservas.unshift(novoAtleta.id);
  }

  if (custoTransferencia > 0 && String(state.recordes.maiorContratacao).indexOf(jogador.nome) === -1) {
    state.recordes.maiorContratacao = `${jogador.nome} (${formatarMoeda(custoTransferencia)})`;
  }

  state.negociacoes.unshift({
    data: state.dataAtual,
    tipo: "COMPRA",
    status: "CONCLUÍDA",
    jogador: jogador.nome,
    detalhe: `Contratado por ${formatarMoeda(custoTransferencia)} • Salário ${formatarMoeda(salario)} (${anos} anos).`
  });

  state.noticias.unshift({
    data: state.dataAtual,
    tag: "MERCADO DO GALO",
    titulo: `É do Galo! ${jogador.nome} assina com o Atlético-MG`,
    texto: `O atleta ${jogador.nome} (${jogador.posicao}) reforça o elenco alvinegro para a temporada.`
  });

  return { ok: true, msg: `${jogador.nome} acertou com o Atlético-MG!` };
}

export function gerarPropostasRecebidas(state) {
  if (!verificarJanelaAberta(state.dataAtual)) return;
  if (state.propostasRecebidas.length >= 3) return;
  if (Math.random() > 0.14) return;

  const candidatos = state.elenco.filter(j => j.overall >= 74 && j.overall <= 82);
  if (!candidatos.length) return;

  const alvo = candidatos[Math.floor(Math.random() * candidatos.length)];
  const clubesRivais = ["Flamengo", "Palmeiras", "Botafogo", "São Paulo", "Al-Hilal", "Porto"];
  const clubeInteressado = clubesRivais[Math.floor(Math.random() * clubesRivais.length)];
  const valorOferta = Math.round((alvo.valor || 10000000) * (0.9 + Math.random() * 0.25));

  state.propostasRecebidas.push({
    id: Date.now() + Math.floor(Math.random() * 1000),
    jogadorId: alvo.id,
    jogadorNome: alvo.nome,
    jogadorOvr: alvo.overall,
    clubeInteressado,
    tipo: "Compra em definitivo",
    valorOferta
  });
}

export function responderPropostaRecebida(state, propostaId, acao, valorContra = 0) {
  const idx = state.propostasRecebidas.findIndex(p => p.id === propostaId);
  if (idx === -1) return { ok: false, msg: "Proposta não encontrada." };

  const prop = state.propostasRecebidas[idx];

  if (acao === "recusar") {
    state.propostasRecebidas.splice(idx, 1);
    return { ok: true, msg: `Proposta do ${prop.clubeInteressado} por ${prop.jogadorNome} recusada.` };
  }

  let valorFinal = prop.valorOferta;
  if (acao === "contra") {
    valorFinal = valorContra || Math.round(prop.valorOferta * 1.15);
    if (Math.random() > 0.55) {
      state.propostasRecebidas.splice(idx, 1);
      return { ok: false, msg: `${prop.clubeInteressado} não aceitou a contraproposta de ${formatarMoeda(valorFinal)}.` };
    }
  }

  state.propostasRecebidas.splice(idx, 1);
  state.elenco = state.elenco.filter(j => j.id !== prop.jogadorId);
  state.tatica.titulares = state.tatica.titulares.filter(id => id !== prop.jogadorId);
  state.tatica.reservas = state.tatica.reservas.filter(id => id !== prop.jogadorId);

  registrarMovimentacao(
    state,
    `Venda de ${prop.jogadorNome} ao ${prop.clubeInteressado}`,
    "Transferências",
    valorFinal,
    "transferencia"
  );
  state.financas.saldoCaixa += valorFinal;
  state.recordes.maiorVenda = `${prop.jogadorNome} (${formatarMoeda(valorFinal)})`;

  state.noticias.unshift({
    data: state.dataAtual,
    tag: "TRANSFERÊNCIA",
    titulo: `${prop.jogadorNome} deixa o Atlético-MG rumo ao ${prop.clubeInteressado}`,
    texto: `Negócio fechado em ${formatarMoeda(valorFinal)}.`
  });

  return { ok: true, msg: `${prop.jogadorNome} vendido ao ${prop.clubeInteressado} por ${formatarMoeda(valorFinal)}!` };
}