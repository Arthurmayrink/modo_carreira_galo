// js/jogadores.js
// Responsável pelo elenco profissional, categorias de base, escalação tática, evolução, lesões e suspensões.

export const FORMACOES = {
  "4-2-3-1": ["GOL", "LD", "ZAG", "ZAG", "LE", "VOL", "VOL", "PD", "MEI", "PE", "ATA"],
  "4-3-3":   ["GOL", "LD", "ZAG", "ZAG", "LE", "VOL", "MC", "MC", "PD", "ATA", "PE"],
  "4-4-2":   ["GOL", "LD", "ZAG", "ZAG", "LE", "MD", "MC", "MC", "ME", "ATA", "ATA"],
  "3-5-2":   ["GOL", "ZAG", "ZAG", "ZAG", "LD", "VOL", "MC", "MEI", "LE", "ATA", "ATA"],
  "3-4-3":   ["GOL", "ZAG", "ZAG", "ZAG", "LD", "MC", "MC", "LE", "PD", "ATA", "PE"],
  "4-1-4-1": ["GOL", "LD", "ZAG", "ZAG", "LE", "VOL", "MD", "MC", "MC", "ME", "ATA"]
};

export function criarTaticaInicial(elenco) {
  const disponiveis = elenco.filter(j => j.status === "disponivel").sort((a, b) => b.overall - a.overall);
  const tatica = {
    formacao: "4-2-3-1",
    mentalidade: "Equilibrada",
    estilo: "Posse de Bola",
    pressao: "Média",
    linha: "Normal",
    titulares: [],
    reservas: [],
    capitaoId: null,
    penaltiId: null,
    faltaId: null,
    escanteioId: null
  };
  autoEscalar(tatica, disponiveis);
  return tatica;
}

export function autoEscalar(tatica, elenco) {
  const slots = FORMACOES[tatica.formacao] || FORMACOES["4-2-3-1"];
  const disponiveis = elenco.filter(j => j.status === "disponivel" && j.fisico >= 60);
  const escolhidos = new Set();
  const novosTitulares = [];

  slots.forEach(posAlvo => {
    // 1. Posição principal exata
    let candidato = disponiveis
      .filter(j => !escolhidos.has(j.id) && j.posicao === posAlvo)
      .sort((a, b) => (b.overall * (b.fisico / 100)) - (a.overall * (a.fisico / 100)))[0];

    // 2. Posição secundária ou setor compatível
    if (!candidato) {
      candidato = disponiveis
        .filter(j => !escolhidos.has(j.id) && (j.posicoesSecundarias?.includes(posAlvo) || mesmoSetor(j.posicao, posAlvo)))
        .sort((a, b) => b.overall - a.overall)[0];
    }

    // 3. Qualquer disponível (exceto GOL na linha)
    if (!candidato) {
      candidato = disponiveis
        .filter(j => !escolhidos.has(j.id) && (posAlvo === "GOL" ? j.posicao === "GOL" : j.posicao !== "GOL"))
        .sort((a, b) => b.overall - a.overall)[0];
    }

    if (candidato) {
      escolhidos.add(candidato.id);
      novosTitulares.push(candidato.id);
    }
  });

  tatica.titulares = novosTitulares;
  tatica.reservas = disponiveis
    .filter(j => !escolhidos.has(j.id))
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 7)
    .map(j => j.id);

  // Definir capitão e batedores se vazios ou fora dos titulares
  const titObjs = tatica.titulares.map(id => elenco.find(j => j.id === id)).filter(Boolean);
  if (!tatica.capitaoId || !tatica.titulares.includes(tatica.capitaoId)) {
    const cap = [...titObjs].sort((a, b) => (b.idade + b.overall) - (a.idade + a.overall))[0];
    tatica.capitaoId = cap ? cap.id : null;
  }
  if (!tatica.penaltiId || !tatica.titulares.includes(tatica.penaltiId)) {
    const pen = [...titObjs].sort((a, b) => (b.atributos.finalizacao || 50) - (a.atributos.finalizacao || 50))[0];
    tatica.penaltiId = pen ? pen.id : null;
  }
  if (!tatica.faltaId || !tatica.titulares.includes(tatica.faltaId)) {
    const fal = [...titObjs].sort((a, b) => (b.atributos.passe || 50) - (a.atributos.passe || 50))[0];
    tatica.faltaId = fal ? fal.id : null;
  }
  if (!tatica.escanteioId || !tatica.titulares.includes(tatica.escanteioId)) {
    tatica.escanteioId = tatica.faltaId;
  }
}

export function mesmoSetor(pos1, pos2) {
  const setores = {
    GOL: ["GOL"],
    DEF: ["ZAG", "LD", "LE", "ALA"],
    MEI: ["VOL", "MC", "MEI", "MD", "ME"],
    ATA: ["PE", "PD", "ATA", "SA"]
  };
  for (const s of Object.values(setores)) {
    if (s.includes(pos1) && s.includes(pos2)) return true;
  }
  return false;
}

export function calcularForcaEEntrosamento(tatica, elenco) {
  const slots = FORMACOES[tatica.formacao] || FORMACOES["4-2-3-1"];
  let somaOvr = 0;
  let entrosamento = 60;
  let validos = 0;

  tatica.titulares.forEach((id, idx) => {
    const j = elenco.find(p => p.id === id);
    if (!j || j.status !== "disponivel") return;
    validos++;
    const slotPos = slots[idx] || j.posicao;
    let penPos = 1.0;

    if (j.posicao === slotPos) {
      entrosamento += 3.5;
    } else if (j.posicoesSecundarias?.includes(slotPos)) {
      entrosamento += 1.8;
      penPos = 0.96;
    } else if (mesmoSetor(j.posicao, slotPos)) {
      entrosamento += 0.5;
      penPos = 0.90;
    } else {
      entrosamento -= 3;
      penPos = 0.78;
    }

    const fatorFisico = 0.75 + (j.fisico / 100) * 0.25;
    const fatorMoral = 0.90 + (j.moral / 100) * 0.15;
    somaOvr += j.overall * penPos * fatorFisico * fatorMoral;
  });

  const forcaMedia = validos > 0 ? Math.round(somaOvr / 11) : 65;
  entrosamento = Math.max(40, Math.min(100, Math.round(entrosamento)));
  return { forca: forcaMedia, entrosamento };
}

export function processarDiaElenco(state) {
  const eventos = [];
  const bonusBase = state.treinador.perfil === "Formador de Base" ? 1.5 : 1.0;

  // Elenco profissional
  state.elenco.forEach(j => {
    // Recuperação física diária
    if (j.status === "disponivel" && j.fisico < 100) {
      const rec = j.idade > 33 ? 4 : 6;
      j.fisico = Math.min(100, j.fisico + rec);
    }

    // Evolução de lesão
    if (j.status === "lesionado") {
      j.diasLesao = Math.max(0, (j.diasLesao || 1) - 1);
      if (j.diasLesao === 0) {
        j.status = "disponivel";
        j.fisico = 78;
        eventos.push(`🏥 Departamento Médico: ${j.nome} está recuperado de lesão e liberado para treinar.`);
      }
    }

    // Evolução de atributos para jovens (< 24 anos)
    if (j.idade <= 23 && j.overall < j.potencial && Math.random() < 0.035 * bonusBase) {
      j.overall += 1;
      const keys = Object.keys(j.atributos);
      const attr = keys[Math.floor(Math.random() * keys.length)];
      j.atributos[attr] = Math.min(99, j.atributos[attr] + 1);
      j.valor = Math.round(j.valor * 1.12);
      eventos.push(`📈 Evolução: ${j.nome} (${j.idade} anos) subiu para Overall ${j.overall}!`);
    }

    // Declínio natural acima de 34 anos
    if (j.idade >= 35 && Math.random() < 0.008) {
      j.overall = Math.max(68, j.overall - 1);
    }

    // Insatisfação por falta de jogos
    if (j.status === "disponivel" && j.overall >= 76 && j.stats.jogos === 0 && Math.random() < 0.015) {
      j.moral = Math.max(40, j.moral - 2);
    }
  });

  // Base Sub-20
  state.base.forEach(b => {
    if (b.overall < b.potencial && Math.random() < 0.045 * bonusBase) {
      b.overall += 1;
      const keys = Object.keys(b.atributos);
      const attr = keys[Math.floor(Math.random() * keys.length)];
      b.atributos[attr] = Math.min(95, b.atributos[attr] + 1);
    }
  });

  return eventos;
}

export function promoverDaBase(state, jogadorId) {
  const idx = state.base.findIndex(b => b.id === jogadorId);
  if (idx === -1) return { ok: false, msg: "Jogador da base não encontrado." };
  const jovem = state.base.splice(idx, 1)[0];
  jovem.promovidoEm2027 = true;
  jovem.moral = 90;
  state.elenco.push(jovem);
  state.financas.folhaSalarialMensal += jovem.salario;
  return { ok: true, msg: `${jovem.nome} (${jovem.posicao}, OVR ${jovem.overall}) foi promovido ao elenco principal!` };
}

export function gerarNovoTalentoBase(state) {
  const nomes = ["Arthur", "Gabriel", "Matheus", "Lucas", "Kauã", "Enzo", "Davi", "Breno", "Iago", "Thales", "João Vitor", "Caíque"];
  const sobrenomes = ["Silva", "Oliveira", "Santos", "Alves", "Pereira", "Costa", "Souza", "Ferreira", "Lima", "Gomes"];
  const posicoes = ["GOL", "ZAG", "LD", "LE", "VOL", "MC", "MEI", "PE", "PD", "ATA"];
  const pos = posicoes[Math.floor(Math.random() * posicoes.length)];
  const ovr = 61 + Math.floor(Math.random() * 8);
  const pot = 79 + Math.floor(Math.random() * 10);
  const nome = `${nomes[Math.floor(Math.random() * nomes.length)]} ${sobrenomes[Math.floor(Math.random() * sobrenomes.length)]}`;

  let atributos = {};
  if (pos === "GOL") atributos = { reflexos: ovr + 2, posicionamento: ovr, saidaGol: ovr - 1, jogoPes: ovr };
  else if (["ZAG", "LD", "LE"].includes(pos)) atributos = { marcacao: ovr + 1, desarme: ovr + 1, forca: ovr, velocidade: ovr, jogoAereo: ovr - 1, posicionamento: ovr };
  else if (["VOL", "MC", "MEI"].includes(pos)) atributos = { passe: ovr + 2, visao: ovr + 1, controle: ovr + 1, marcacao: ovr - 3, resistencia: ovr + 2, finalizacao: ovr - 2 };
  else atributos = { finalizacao: ovr + 2, velocidade: ovr + 3, drible: ovr + 1, posicionamento: ovr, passe: ovr - 2, forca: ovr - 1 };

  const novo = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    nome,
    idade: 16 + Math.floor(Math.random() * 3),
    nacionalidade: "Brasil",
    posicao: pos,
    posicoesSecundarias: [],
    overall: ovr,
    potencial: pot,
    valor: 2000000 + (pot - 78) * 500000,
    salario: 20000,
    contratoAnos: 3,
    pe: Math.random() > 0.3 ? "Direito" : "Esquerdo",
    altura: Number((1.70 + Math.random() * 0.22).toFixed(2)),
    fisico: 99,
    moral: 85,
    forma: 7.0,
    status: "disponivel",
    diasLesao: 0,
    jogosSuspenso: 0,
    cartoesAmarelos: 0,
    atributos,
    relatorio: `Observado pela captação da Cidade do Galo. Potencial estimado de ${pot}.`,
    stats: { jogos: 0, gols: 0, assistencias: 0, amarelos: 0, vermelhos: 0, notaMedia: 0 }
  };

  state.base.push(novo);
  return novo;
}