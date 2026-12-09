import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import BarrasMensais from "./BarrasMensais.jsx";
import {
  CATS,
  STATUS,
  PERIODOS,
  CIDADES,
  nf,
  plural,
  escala,
  cor,
  nivel,
  faixa,
  fmtDt,
} from "./mapaCalorData.js";

const iso = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function MapaCalor({ chamar, onVerTodas, exibirBairros }) {
  const [periodo, setPeriodo] = useState("180");
  const [tipo, setTipo] = useState("");
  const [cidade, setCidade] = useState("");
  const [foco, setFoco] = useState(null);
  const [d, setD] = useState(null);
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const requestId = useRef(0);

  const carregar = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setErro("");
    try {
      const qs = new URLSearchParams();
      if (periodo !== "tudo") {
        const hoje = new Date();
        const inicio = new Date(hoje);
        inicio.setDate(hoje.getDate() - (Number(periodo) - 1));
        qs.set("de", iso(inicio));
        qs.set("ate", iso(hoje));
      }
      if (tipo) qs.set("tipo", tipo);
      if (cidade) qs.set("cidade", cidade);
      if (foco) qs.set("foco", `${foco.cidade}|${foco.bairro}`);
      const resposta = await chamar(`/mapa-calor?${qs.toString()}`);
      if (id === requestId.current) setD(resposta);
    } catch (e) {
      if (id === requestId.current) {
        setErro(e?.message || "Não foi possível carregar os dados do mapa de calor.");
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [chamar, periodo, tipo, cidade, foco]);

  useEffect(() => {
    carregar();
    return () => {
      requestId.current += 1;
    };
  }, [carregar]);

  const limparFiltros = () => {
    setPeriodo("180");
    setTipo("");
    setCidade("");
    setFoco(null);
    setErro("");
  };

  const temFiltroAtivo = periodo !== "180" || Boolean(tipo) || Boolean(cidade) || Boolean(foco);
  const { passo, niveis } = escala(d?.max ?? 0);

  const grupos = useMemo(() => {
    if (!d) return [];
    const mapa = new Map();
    d.celulas.forEach((celula) => {
      if (!mapa.has(celula.cidade)) mapa.set(celula.cidade, []);
      mapa.get(celula.cidade).push(celula);
    });
    return [...mapa.entries()].map(([nome, celulas]) => ({
      cidade: nome,
      soma: celulas.reduce((total, celula) => total + celula.total, 0),
      cs: [...celulas].sort((a, b) => b.total - a.total || a.bairro.localeCompare(b.bairro, "pt-BR")),
    }));
  }, [d]);

  const mesesExibidos = d?.meses ?? [];
  const ultimasExibidas = d?.ultimas ?? [];

  return (
    <div className="swm">
      <div className="mhead">
        <div className="mhead-left">
          <button
            type="button"
            className={`filter-toggle${filtrosAbertos || temFiltroAtivo ? " active" : ""}`}
            onClick={() => setFiltrosAbertos((abertos) => !abertos)}
            aria-expanded={filtrosAbertos}
            aria-controls="heatmap-filters"
          >
            {filtrosAbertos ? "Ocultar filtros" : "Filtros"}{temFiltroAtivo ? " •" : ""}
          </button>
        </div>

        <h1 className="mtitle">MAPA DE CALOR</h1>

        <button
          type="button"
          className="mup"
          aria-label="Voltar ao topo"
          title="Voltar ao topo"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="m5 15 7-7 7 7" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {filtrosAbertos && (
        <div className="mfilters" id="heatmap-filters">
          <label>Período
            <select value={periodo} onChange={(event) => setPeriodo(event.target.value)}>
              {PERIODOS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Categoria
            <select value={tipo} onChange={(event) => setTipo(event.target.value)}>
              <option value="">Todas</option>
              {Object.entries(CATS).map(([key, [name]]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
          <label>Cidade
            <select value={cidade} onChange={(event) => { setCidade(event.target.value); setFoco(null); }}>
              <option value="">Todas</option>
              {CIDADES.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <button type="button" className="pill" onClick={limparFiltros}>Limpar</button>
          <button type="button" className="pill primary" onClick={carregar} disabled={loading}>
            {loading ? "Atualizando…" : "Atualizar ↻"}
          </button>
        </div>
      )}

      {erro && <div className="merr" role="alert"><strong>Erro:</strong> {erro}</div>}
      {loading && !d && <div className="mempty" role="status">Carregando ocorrências…</div>}

      <div className="mgrid" aria-busy={loading}>
        <section className="mmap" aria-label="Resumo de ocorrências por bairro">
          <div className="mmapin">
            {exibirBairros && d && grupos.length > 0 ? (
              <>
                {grupos.map((grupo) => (
                  <div key={grupo.cidade}>
                    <div className="mcity">
                      <span>{grupo.cidade} · {plural(grupo.cs.length, "bairro", "bairros")}</span>
                      <span>{plural(grupo.soma, "ocorrência", "ocorrências")}</span>
                    </div>
                    <div className="tiles">
                      {grupo.cs.map((celula) => {
                        const selecionada = foco?.cidade === celula.cidade && foco?.bairro === celula.bairro;
                        const rotulo = `${celula.bairro}, ${celula.cidade}: ${plural(celula.total, "ocorrência", "ocorrências")}`;
                        return (
                          <button
                            type="button"
                            key={`${celula.cidade}-${celula.bairro}`}
                            className={`tile n${nivel(celula.total, passo, niveis)}${selecionada ? " sel" : ""}`}
                            aria-pressed={selecionada}
                            aria-label={rotulo}
                            title={rotulo}
                            onClick={() => setFoco(selecionada ? null : { cidade: celula.cidade, bairro: celula.bairro })}
                          >
                            <span className="tn">{celula.bairro}</span>
                            <b>{nf.format(celula.total)}</b>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </>
            ) : d ? (
              <div className="map-summary">
                <span className="summary-label">Ocorrências no período</span>
                <strong>{nf.format(d.total)}</strong>
                <span>{exibirBairros ? "Não há bairros para exibir com esses filtros." : "Visualização resumida selecionada."}</span>
              </div>
            ) : null}

            <div className="mleg" aria-label="Legenda do mapa de calor">
              <b>Legenda:</b>
              {d && <>
                <div className="lrow"><i className="n0" />Sem ocorrências</div>
                {Array.from({ length: niveis }, (_, index) => index + 1).map((nivelLegenda) => {
                  const intervalo = faixa(nivelLegenda, passo, d.max, niveis);
                  const singular = intervalo.de === 1 && intervalo.ate === 1;
                  return <div className="lrow" key={nivelLegenda}>
                    <i className={`n${cor(nivelLegenda, niveis)}`} />
                    {intervalo.rotulo} {singular ? "ocorrência" : "ocorrências"}
                  </div>;
                })}
              </>}
              {d?.foraDaLista > 0 && <small>{plural(d.foraDaLista, "ocorrência fora da lista de bairros", "ocorrências fora da lista de bairros")}</small>}
            </div>
          </div>
        </section>

        <aside className="mside">
          <section className="mcard">
            <h2>OCORRÊNCIAS POR MÊS</h2>
            <div className="mlegend"><i />Ocorrências registradas</div>
            {mesesExibidos.length > 0 && <BarrasMensais meses={mesesExibidos} />}
          </section>

          <section className="mcard">
            <div className="uhead">
              <h2><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z" fill="var(--mc-purple)" /></svg>Últimas ocorrências</h2>
              <button type="button" className="mlink" onClick={onVerTodas}>Ver todas →</button>
            </div>
            {foco && <div className="mchip">{foco.bairro} ({foco.cidade})<button type="button" aria-label="Tirar o filtro de bairro" onClick={() => setFoco(null)}>✕</button></div>}
            {ultimasExibidas.length ? (
              <ul className="ulist">
                {ultimasExibidas.map((item) => (
                  <li key={item.id}>
                    <i style={{ background: CATS[item.tipo]?.[1] ?? "#737373" }} />
                    <div className="ut">
                      <span className="ud" title={item.descricao}>{item.descricao || "Sem descrição"}</span>
                      <small>{CATS[item.tipo]?.[0] ?? item.tipo ?? "Outra"} · {item.bairro} · {fmtDt(item.criada_em)}</small>
                    </div>
                    <b className="us">{STATUS[item.situacao] ?? item.situacao ?? "Em aberto"}</b>
                  </li>
                ))}
              </ul>
            ) : <div className="mempty small">Nenhuma ocorrência registrada no período selecionado.</div>}
          </section>
        </aside>
      </div>
    </div>
  );
}
