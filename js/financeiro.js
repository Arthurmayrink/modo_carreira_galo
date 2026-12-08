// js/financeiro.js
// Responsável pela gestão financeira, receitas, despesas, bilheteria, premiações e extrato.

export function formatarMoeda(valor) {
  const abs = Math.abs(valor);
  const sinal = valor < 0 ? "-" : "";
  if (abs >= 1000000) {
    return `${sinal}R$ ${(abs / 1000000).toFixed(2).replace(".", ",")}M`;
  }
  if (abs >= 1000) {
    return `${sinal}R$ ${(abs / 1000).toFixed(0)} mil`;
  }
  return `${sinal}R$ ${abs.toLocaleString("pt-BR")}`;
}

export function registrarMovimentacao(state, descricao, categoria, valor, tipo = "caixa") {
  // tipo: "caixa" (afeta caixa geral), "transferencia" (afeta ambos)
  state.financas.saldoCaixa += valor;
  if (tipo === "transferencia") {
    state.financas.orcamentoTransferencias = Math.max(0, state.financas.orcamentoTransferencias + valor);
  }
  state.financas.historico.unshift({
    data: formatarDataBR(state.dataAtual),
    descricao,
    categoria,
    valor
  });
  if (state.financas.historico.length > 80) {
    state.financas.historico.pop();
  }
}

export function recalcularFolhaSalarial(state) {
  const total = state.elenco.reduce((acc, j) => acc + (j.salario || 0), 0);
  state.financas.folhaSalarialMensal = total;
  return total;
}

export function processarViradaMesFinanceiro(state) {
  const folha = recalcularFolhaSalarial(state);
  const patrocinio = state.financas.patrocinioMensal;
  const operacional = state.financas.custoOperacionalMensal;

  registrarMovimentacao(state, "Receita Mensal de Patrocínios e TV", "Patrocínio", patrocinio, "caixa");
  registrarMovimentacao(state, "Pagamento da Folha Salarial do Elenco", "Salários", -folha, "caixa");
  registrarMovimentacao(state, "Custos Operacionais (Arena MRV & Cidade do Galo)", "Operacional", -operacional, "caixa");

  // Avaliar saúde financeira na diretoria
  if (state.financas.saldoCaixa < 0) {
    state.diretoria.confianca = Math.max(0, state.diretoria.confianca - 6);
    state.diretoria.pressao = Math.min(100, state.diretoria.pressao + 8);
  }
}

export function registrarBilheteriaJogo(state, competicao, publico) {
  const ticketMedio = competicao === "Copa Libertadores" || competicao === "Mundial de Clubes" ? 95 : 65;
  const rendaBruta = publico * ticketMedio;
  const liquido = Math.round(rendaBruta * 0.72);
  registrarMovimentacao(state, `Bilheteria Arena MRV (${publico.toLocaleString("pt-BR")} pagantes) — ${competicao}`, "Bilheteria", liquido, "caixa");
  return liquido;
}

export function formatarDataBR(isoDate) {
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}