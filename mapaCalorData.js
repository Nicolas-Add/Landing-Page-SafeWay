export const CATS = {
  obras: ["Obras e infraestrutura", "#f57c2c"],
  serv: ["Serviços Urbanos", "#00b86b"],
  saude: ["Saúde e Assistência", "#00b86b"],
  defesa: ["Defesa civil e alertas", "#f59e0b"],
  eventos: ["Eventos e Cultura", "#e8539c"],
};

export const STATUS = {
  aberta: "Em aberto",
  em_analise: "Análise Pendente",
  em_andamento: "Em andamento",
  resolvida: "Resolvida",
};

export const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export const PERIODOS = [
  ["180", "Últimos 6 meses"],
  ["30", "Últimos 30 dias"],
  ["90", "Últimos 90 dias"],
  ["tudo", "Todo o período"],
];

export const CIDADES = ["Canoas", "Porto Alegre"];

// Lista oficial completa de bairros de Canoas e os bairros selecionados de Porto Alegre
export const BAIRROS_POR_CIDADE = {
  Canoas: [
    "Brigadeira",
    "Centro",
    "Estância Velha",
    "Fátima",
    "Guajuviras",
    "Harmonia",
    "Igara",
    "Ilha das Garças",
    "Industrial",
    "Marechal Rondon",
    "Mathias Velho",
    "Mato Grande",
    "Niterói",
    "Nossa Senhora das Graças",
    "Olaria",
    "Rio Branco",
    "São José",
    "São Luís",
  ],
  "Porto Alegre": [
    "Centro Histórico",
    "Cidade Baixa",
    "Moinhos de Vento",
    "Sarandi",
  ],
};

export const nf = new Intl.NumberFormat("pt-BR");
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fmtDt = (ms) => {
  const d = new Date(ms);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;
};
export const plural = (n, um, varios) => `${nf.format(n)} ${n === 1 ? um : varios}`;

export function escala(max) {
  if (max <= 0) return { passo: 0, niveis: 0 };
  const passo = Math.ceil(max / 4);
  return { passo, niveis: Math.ceil(max / passo) };
}

export const cor = (k, niveis) => (niveis <= 1 ? 4 : Math.round(1 + ((k - 1) * 3) / (niveis - 1)));
export const nivel = (c, passo, niveis) =>
  c <= 0 || !passo ? 0 : cor(Math.min(niveis, Math.ceil(c / passo)), niveis);

export function faixa(k, passo, max, niveis) {
  const de = (k - 1) * passo + 1;
  const ate = k === niveis ? max : k * passo;
  return { de, ate, rotulo: de >= ate ? `${ate}` : `${de}–${ate}` };
}

export function passoBonito(x) {
  const base = [1, 2, 5, 10];
  let mag = 1;
  while (x > base[base.length - 1] * mag) mag *= 10;
  return base.find((b) => b * mag >= x) * mag;
}

/**
 * Monta a estrutura vazia (0 ocorrências) para todos os bairros configurados,
 * sem inventar registros fictícios quando não há dados vindos do back-end.
 */
export async function consultarMapaCalorSemDadosFicticios(rota, registrosReais = []) {
  await new Promise((resolve) => setTimeout(resolve, 80));

  const url = new URL(rota, "http://localhost");
  const de = url.searchParams.get("de");
  const ate = url.searchParams.get("ate");
  const tipo = url.searchParams.get("tipo");
  const cidadeFiltro = url.searchParams.get("cidade");
  const foco = url.searchParams.get("foco");

  const deMs = de ? new Date(`${de}T00:00:00`).getTime() : null;
  const ateMs = ate ? new Date(`${ate}T23:59:59`).getTime() : null;

  const filtradas = registrosReais.filter((o) => {
    if (deMs && o.criada_em < deMs) return false;
    if (ateMs && o.criada_em > ateMs) return false;
    if (tipo && o.tipo !== tipo) return false;
    if (cidadeFiltro && o.cidade !== cidadeFiltro) return false;
    return true;
  });

  const cidadesAtivas = cidadeFiltro ? [cidadeFiltro] : CIDADES;
  const celulas = [];
  let max = 0;

  cidadesAtivas.forEach((cid) => {
    (BAIRROS_POR_CIDADE[cid] || []).forEach((bairro) => {
      const total = filtradas.filter((o) => o.cidade === cid && o.bairro === bairro).length;
      if (total > max) max = total;
      celulas.push({ cidade: cid, bairro, total });
    });
  });

  let focoCidade = null;
  let focoBairro = null;
  if (foco && foco.includes("|")) {
    [focoCidade, focoBairro] = foco.split("|");
  }

  const ocorrenciasFoco = filtradas.filter((o) => {
    if (focoCidade && o.cidade !== focoCidade) return false;
    if (focoBairro && o.bairro !== focoBairro) return false;
    return true;
  });

  const hoje = new Date();
  const meses = [];
  for (let i = 5; i >= 0; i -= 1) {
    const dt = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    const chave = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}`;
    const total = ocorrenciasFoco.filter((o) => {
      const od = new Date(o.criada_em);
      return `${od.getFullYear()}-${pad(od.getMonth() + 1)}` === chave;
    }).length;
    meses.push({ mes: chave, total });
  }

  return {
    total: filtradas.length,
    max,
    foraDaLista: 0,
    celulas,
    meses,
    ultimas: ocorrenciasFoco.slice(0, 5),
  };
}
