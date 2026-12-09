import { useState, useEffect, useCallback, useMemo } from "react";
import BarrasMensais from "./BarrasMensais";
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
} from "../../data/mapaCalorData";

export default function MapaCalor({ chamar, onVerTodas, exibirBairros }) {
  const [periodo, setPeriodo] = useState("180");
  const [tipo, setTipo] = useState("");
  const [cidade, setCidade] = useState("");
  const [foco, setFoco] = useState(null);
  const [d, setD] = useState(null);
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);

  const carregar = useCallback(async () => {
    setLoading(true);
    setErro("");
    try {
      const qs = new URLSearchParams();
      if (periodo !== "tudo") {
        const hoje = new Date();
        const ini = new Date();
        ini.setDate(hoje.getDate() - (Number(periodo) - 1));
        qs.set("de", iso(ini));
        qs.set("ate", iso(hoje));
      }
      if (tipo) qs.set("tipo", tipo);
      if (cidade) qs.set("cidade", cidade);
      if (foco) qs.set("foco", `${foco.cidade}|${foco.bairro}`);
      const resposta = await chamar(`/mapa-calor?${qs.toString()}`);
      setD(resposta);
    } catch (e) {
      setErro(e?.message || "Não foi possível carregar os dados do mapa de calor.");
    } finally {
      setLoading(false);
    }
  }, [chamar, periodo, tipo, cidade, foco]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const limparFiltros = () => {
    setPeriodo("180");
    setTipo("");
    setCidade("");
    setFoco(null);
    setErro("");
  };

  const temFiltroAtivo = periodo !== "180" || Boolean(tipo) || Boolean(cidade) || Boolean(foco);
  const { passo, niveis } = escala(d ? d.max : 0);

  const grupos = useMemo(() => {
    if (!d) return [];
    const mapa = new Map();
    d.celulas.forEach((c) => {
      if (!mapa.has(c.cidade)) mapa.set(c.cidade, []);
      mapa.get(c.cidade).push(c);
    });
    return [...mapa.entries()].map(([nome, cs]) => ({
      cidade: nome,
      soma: cs.reduce((a, c) => a + c.total, 0),
      cs: [...cs].sort((a, b) => b.total - a.total || a.bairro.localeCompare(b.bairro, "pt-BR")),
    }));
  }, [d]);

  const mesesExibidos = d ? d.meses : [];
  const ultimasExibidas = d ? d.ultimas : [];

  return (
    <div className="swm">
      <div className="mhead">
        <div className="mhead-left">
          <button
            type="button"
            className={`filter-toggle${filtrosAbertos || temFiltroAtivo ? " active" : ""}`}
            onClick={() => setFiltrosAbertos((v) => !v)}
            aria-expanded={filtrosAbertos}
          >
            {filtrosAbertos ? "Ocultar filtros" : "Filtros"}
            {temFiltroAtivo ? " •" : ""}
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
            <path
              d="m5 15 7-7 7 7"
              fill="none"
              stroke="#fff"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      {filtrosAbertos && (
        <div className="mfilters">
          <label>
            Período
            <select value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
              {PERIODOS.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label>
            Categoria
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="">Todas</option>
              {Object.entries(CATS).map(([k, [n]]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
          </label>

          <label>
            Cidade
            <select
              value={cidade}
              onChange={(e) => {
                setCidade(e.target.value);
                setFoco(null);
              }}
            >
              <option value="">Todas</option>
              {CIDADES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <button type="button" className="pill" onClick={limparFiltros}>
            Limpar
          </button>

          <button type="button" className="pill primary" onClick={carregar} disabled={loading}>
            {loading ? "Atualizando…" : "Atualizar ↻"}
          </button>
        </div>
      )}

      {erro && (
        <div className="merr" role="alert">
          <strong>Erro:</strong> {erro}
        </div>
      )}

      <div className="mgrid">
        <section className="mmap" aria-label="Mapa de calor por bairro">
          <div className="mmapin">
            {exibirBairros && d && (
              <>
                {grupos.map((g) => (
                  <div key={g.cidade}>
                    <div className="mcity">
                      <span>
                        {g.cidade} · {plural(g.cs.length, "bairro", "bairros")}
                      </span>
                      <span>{plural(g.soma, "ocorrência", "ocorrências")}</span>
                    </div>
                    <div className="tiles">
                      {g.cs.map((c) => {
                        const sel = !!foco && foco.cidade === c.cidade && foco.bairro === c.bairro;
                        const rotulo = `${c.bairro}, ${c.cidade}: ${plural(c.total, "ocorrência", "ocorrências")}`;
                        return (
                          <button
                            type="button"
                            key={`${c.cidade}-${c.bairro}`}
                            className={`tile n${nivel(c.total, passo, niveis)}${sel ? " sel" : ""}`}
                            aria-pressed={sel}
                            aria-label={rotulo}
                            title={rotulo}
                            onClick={() => setFoco(sel ? null : { cidade: c.cidade, bairro: c.bairro })}
                          >
                            <span className="tn">{c.bairro}</span>
                            <b>{nf.format(c.total)}</b>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <div className="mspace" />
              </>
            )}

            <div className="mleg" aria-label="Legenda do mapa">
              <b>Legenda:</b>
              {d && (
                <>
                  <div className="lrow">
                    <i className="n0" />
                    Sem ocorrências
                  </div>
                  {Array.from({ length: niveis }, (_, i) => i + 1).map((k) => {
                    const f = faixa(k, passo, d.max, niveis);
                    const singular = f.de === 1 && f.ate === 1;
                    return (
                      <div className="lrow" key={k}>
                        <i className={`n${cor(k, niveis)}`} />
                        {f.rotulo} {singular ? "ocorrência" : "ocorrências"}
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </section>

        <aside className="mside">
          <section className="mcard">
            <h2>
              PERCENTUAL DE
              <br />
              OCORRÊNCIAS
            </h2>
            <div className="mlegend">
              <i style={{ background: "var(--mc-purple)" }} />
              Ocorrências Registradas
            </div>
            {mesesExibidos.length > 0 && <BarrasMensais meses={mesesExibidos} />}
          </section>

          <section className="mcard">
            <div className="uhead">
              <h2>
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                  <path d="M13 2 4 14h6l-1 8 9-12h-6z" fill="var(--mc-purple)" />
                </svg>
                Ultimas Ocorrências:
              </h2>
              <button type="button" className="mlink" onClick={onVerTodas}>
                → Ver todas:
              </button>
            </div>

            {foco && (
              <div className="mchip">
                {foco.bairro} ({foco.cidade})
                <button
                  type="button"
                  aria-label="Tirar o filtro de bairro"
                  onClick={() => setFoco(null)}
                >
                  ✕
                </button>
              </div>
            )}

            {ultimasExibidas.length ? (
              <ul className="ulist">
                {ultimasExibidas.map((u) => (
                  <li key={u.id}>
                    <i style={{ background: CATS[u.tipo] ? CATS[u.tipo][1] : "#737373" }} />
                    <div className="ut">
                      <span className="ud" title={u.descricao}>
                        {u.descricao}
                      </span>
                      <small>
                        {CATS[u.tipo] ? CATS[u.tipo][0] : u.tipo} · {u.bairro} · {fmtDt(u.criada_em)}
                      </small>
                    </div>
                    <b className="us">{STATUS[u.situacao] || u.situacao}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mempty small">Nenhuma ocorrência registrada até o momento.</div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
