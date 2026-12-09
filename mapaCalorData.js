export const CATS = {
  obras: ["Obras e infraestrutura", "#f57c2c"],
  serv: ["Serviços Urbanos", "#00b86b"],
  saude: ["Saúde e Assistência", "#34d399"],
  defesa: ["Defesa civil e alertas", "#f59e0b"],
  eventos: ["Eventos e Cultura", "#e8539c"],
};

export const STATUS = {
  aberta: "Em aberto",
  em_analise: "Análise pendente",
  em_andamento: "Em andamento",
  resolvida: "Resolvida",
};

export const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
export const PERIODOS = [["180", "Últimos 6 meses"], ["30", "Últimos 30 dias"], ["90", "Últimos 90 dias"], ["tudo", "Todo o período"]];
export const CIDADES = ["Canoas", "Porto Alegre"];

export const BAIRROS_POR_CIDADE = {
  Canoas: ["Brigadeira", "Centro", "Estância Velha", "Fátima", "Guajuviras", "Harmonia", "Igara", "Ilha das Garças", "Industrial", "Marechal Rondon", "Mathias Velho", "Mato Grande", "Niterói", "Nossa Senhora das Graças", "Olaria", "Rio Branco", "São José", "São Luís"],
  "Porto Alegre": ["Centro Histórico", "Cidade Baixa", "Moinhos de Vento", "Sarandi"],
};

export const nf = new Intl.NumberFormat("pt-BR");
const pad = (value) => String(value).padStart(2, "0");
const toDate = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};
const monthKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;

export const fmtDt = (value) => {
  const date = toDate(value);
  return date ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(date) : "Data indisponível";
};
export const plural = (number, singular, pluralForm) => `${nf.format(number)} ${number === 1 ? singular : pluralForm}`;

export function escala(maximo) {
  if (!Number.isFinite(maximo) || maximo <= 0) return { passo: 0, niveis: 0 };
  const passo = Math.ceil(maximo / 4);
  return { passo, niveis: Math.ceil(maximo / passo) };
}

export const cor = (index, levels) => (levels <= 1 ? 4 : Math.round(1 + ((index - 1) * 3) / (levels - 1)));
export const nivel = (count, step, levels) => count <= 0 || !step ? 0 : cor(Math.min(levels, Math.ceil(count / step)), levels);

export function faixa(index, step, maximo, levels) {
  if (index < 1 || !step || !levels) return { de: 0, ate: 0, rotulo: "0" };
  const de = (index - 1) * step + 1;
  const ate = index === levels ? maximo : index * step;
  return { de, ate, rotulo: de >= ate ? `${ate}` : `${de}–${ate}` };
}

export function passoBonito(value) {
  if (!Number.isFinite(value) || value <= 1) return 1;
  const bases = [1, 2, 5, 10];
  let magnitude = 1;
  while (value > bases[bases.length - 1] * magnitude) magnitude *= 10;
  return bases.find((base) => base * magnitude >= value) * magnitude;
}

/** Agrega ocorrências reais às listas de bairros conhecidas; não cria dados fictícios. */
export async function consultarMapaCalorSemDadosFicticios(rota, registrosReais = []) {
  const url = new URL(rota, "http://localhost");
  const de = url.searchParams.get("de");
  const ate = url.searchParams.get("ate");
  const tipo = url.searchParams.get("tipo");
  const cidadeFiltro = url.searchParams.get("cidade");
  const foco = url.searchParams.get("foco");
  const inicio = de ? new Date(`${de}T00:00:00`).getTime() : null;
  const fim = ate ? new Date(`${ate}T23:59:59.999`).getTime() : null;

  const filtradas = (Array.isArray(registrosReais) ? registrosReais : []).filter((item) => {
    const date = toDate(item.criada_em ?? item.ts ?? item.criadaEm);
    if (!date) return false;
    const timestamp = date.getTime();
    if (inicio !== null && timestamp < inicio) return false;
    if (fim !== null && timestamp > fim) return false;
    if (tipo && item.tipo !== tipo) return false;
    if (cidadeFiltro && item.cidade !== cidadeFiltro) return false;
    return true;
  });

  const cidadesAtivas = cidadeFiltro ? [cidadeFiltro] : CIDADES;
  const bairrosConhecidos = new Set(cidadesAtivas.flatMap((city) => (BAIRROS_POR_CIDADE[city] || []).map((neighborhood) => `${city}|${neighborhood}`)));
  const contagens = new Map();
  filtradas.forEach((item) => {
    const key = `${item.cidade}|${item.bairro}`;
    contagens.set(key, (contagens.get(key) || 0) + 1);
  });

  let max = 0;
  const celulas = cidadesAtivas.flatMap((city) => (BAIRROS_POR_CIDADE[city] || []).map((bairro) => {
    const total = contagens.get(`${city}|${bairro}`) || 0;
    max = Math.max(max, total);
    return { cidade: city, bairro, total };
  }));
  const foraDaLista = filtradas.filter((item) => !bairrosConhecidos.has(`${item.cidade}|${item.bairro}`)).length;

  let focoCidade = null;
  let focoBairro = null;
  if (foco?.includes("|")) [focoCidade, focoBairro] = foco.split("|");
  const ocorrenciasFoco = filtradas.filter((item) => (!focoCidade || item.cidade === focoCidade) && (!focoBairro || item.bairro === focoBairro));

  const hoje = new Date();
  const meses = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(hoje.getFullYear(), hoje.getMonth() - offset, 1);
    const key = monthKey(date);
    const total = ocorrenciasFoco.reduce((count, item) => {
      const itemDate = toDate(item.criada_em ?? item.ts ?? item.criadaEm);
      return count + (itemDate && monthKey(itemDate) === key ? 1 : 0);
    }, 0);
    meses.push({ mes: key, total });
  }

  const ultimas = [...ocorrenciasFoco]
    .sort((a, b) => (toDate(b.criada_em ?? b.ts ?? b.criadaEm)?.getTime() ?? 0) - (toDate(a.criada_em ?? a.ts ?? a.criadaEm)?.getTime() ?? 0))
    .slice(0, 5);

  return { total: filtradas.length, max, foraDaLista, celulas, meses, ultimas };
}
