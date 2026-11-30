import { useState, useEffect, useCallback } from "react";

const CATS = {
  obras: ["Obras e infraestrutura", "var(--cat-obras)"],
  serv: ["Serviços Urbanos", "var(--cat-serv)"],
  saude: ["Saúde e Assistência", "var(--cat-saude)"],
  defesa: ["Defesa civil e alertas", "var(--cat-defesa)"],
  eventos: ["Eventos e Cultura", "var(--cat-eventos)"],
};
const SIT = {
  aberta: ["Aberta", "var(--s-aberta)"],
  em_analise: ["Em análise", "var(--s-analise)"],
  em_andamento: ["Em andamento", "var(--s-andamento)"],
  resolvida: ["Resolvida", "var(--s-resolvida)"],
};
const SIT_KEYS = Object.keys(SIT);
const PERIODOS = [["7", "Últimos 7 dias"], ["30", "Últimos 30 dias"], ["90", "Últimos 90 dias"], ["tudo", "Todo o período"], ["custom", "Personalizado"]];

const nf = new Intl.NumberFormat("pt-BR");
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dm = (dia) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const fmtDt = (ms) => {
  const d = new Date(ms);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const KEY = "sw-gestor-key";

function Donut({ porSituacao, total }) {
  const R = 52, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <svg viewBox="0 0 140 140" className="donut" role="img" aria-label="Ocorrências por situação">
      <circle cx="70" cy="70" r={R} fill="none" stroke="var(--soft)" strokeWidth="18" />
      {total > 0 && SIT_KEYS.map((k) => {
        const n = porSituacao[k] || 0, len = (n / total) * C, off = -acc;
        acc += len;
        return n ? (
          <circle key={k} cx="70" cy="70" r={R} fill="none" stroke={SIT[k]} strokeWidth="18"
            strokeDasharray={`${len} ${C - len}`} strokeDashoffset={off} transform="rotate(-90 70 70)">
            <title>{`${SIT[k]}: ${n}`}</title>
          </circle>
        ) : null;
      })}
      <text x="70" y="68" textAnchor="middle" className="dnum">{nf.format(total)}</text>
      <text x="70" y="86" textAnchor="middle" className="dlbl">ocorrências</text>
    </svg>
  );
}

function LineChart({ serie }) {
  const [hover, setHover] = useState(null);
  const W = 640, H = 240, L = 38, Rr = 14, T = 14, B = 30, n = serie.length;
  if (!n) return <div className="empty">Sem dados no período.</div>;

  const max = Math.max(1, ...serie.map((s) => s.total));
  const step = max <= 4 ? 1 : Math.ceil(max / 4);
  const top = Math.ceil(max / step) * step;
  const x = (i) => L + (n === 1 ? (W - L - Rr) / 2 : (i * (W - L - Rr)) / (n - 1));
  const y = (v) => T + (1 - v / top) * (H - T - B);
  const path = (k) => serie.map((s, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(s[k]).toFixed(1)}`).join(" ");
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const lab = [...new Set([0, Math.floor((n - 1) / 2), n - 1])];

  const onMove = (e) => {
    if (n <= 1) { setHover(0); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - Rr)) * (n - 1)))));
  };
  const h = hover !== null ? serie[hover] : null;

  return (
    <div>
      <div className="tip" aria-live="polite">
        {h ? `${dm(h.dia)}: ${h.total} registrada${h.total === 1 ? "" : "s"}, ${h.resolvidas} resolvida${h.resolvidas === 1 ? "" : "s"}` : "Toque ou passe o mouse sobre o gráfico para ver o dia."}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="line" role="img" aria-label="Evolução diária" onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        {ticks.map((v) => (
          <g key={v}><line x1={L} x2={W - Rr} y1={y(v)} y2={y(v)} stroke="var(--soft)" /><text x={L - 6} y={y(v) + 4} textAnchor="end" className="ax">{v}</text></g>
        ))}
        {lab.map((i) => <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} className="ax">{dm(serie[i].dia)}</text>)}
        <path d={path("total")} fill="none" stroke="var(--p2)" strokeWidth="2.5" strokeLinejoin="round" />
        <path d={path("resolvidas")} fill="none" stroke="var(--s-resolvida)" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
        {h && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="var(--line)" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(h.total)} r="4.5" fill="var(--p2)" />
            <circle cx={x(hover)} cy={y(h.resolvidas)} r="4" fill="var(--s-resolvida)" />
          </g>
        )}
      </svg>
      <div className="legend"><span><i style={{ background: "var(--p2)" }} />Registradas</span><span><i style={{ background: "var(--s-resolvida)" }} />Resolvidas</span></div>
    </div>
  );
}

function BarList({ items, emptyMsg, showLegend }) {
  if (!items.length) return <div className="empty">{emptyMsg}</div>;
  const max = Math.max(1, ...items.map((i) => i.total));
  return (
    <div className="cbars">
      {items.map((item) => (
        <div key={item.key} className="crow">
          <div className="clab">{item.label}<b>{nf.format(item.total)}</b></div>
          <div className="ctrack">
            {item.total > 0 && (
              <div className="cfill" style={{ width: `${(item.total / max) * 100}%` }}>
                {item.segments.map((seg, idx) => <span key={idx} style={{ flex: seg.val, background: seg.color }} title={seg.title} />)}
              </div>
            )}
          </div>
        </div>
      ))}
      {showLegend && <div className="legend">{SIT_KEYS.map((k) => <span key={k}><i style={{ background: SIT[k] }} />{SIT[k]}</span>)}</div>}
    </div>
  );
}

export function Indicadores({ d, extra }) {
  const { total: t, porSituacao: s } = d;
  const kpis = [
    ["Total registrado", t, "var(--p2)", "no período e na região"],
    ...SIT_KEYS.map((k) => [SIT[k], s[k] || 0, SIT[k], `${pct(s[k] || 0, t)}% do total`]),
  ];

  const catItems = d.porCategoria.map((c) => ({
    key: c.tipo,
    total: c.total,
    label: <><span style={{ color: CATS[c.tipo]?. || "var(--mut)" }}>● </span>{c.nome}</>,
    segments: SIT_KEYS.filter((k) => c.situacoes[k]).map((k) => ({ val: c.situacoes[k], color: SIT[k], title: `${SIT[k]}: ${c.situacoes[k]}` })),
  }));

  const bairroItems = d.porBairro.map((b) => ({
    key: b.cidade + b.bairro,
    total: b.total,
    label: <>{b.bairro} <small>({b.cidade})</small></>,
    segments: [{ val: 1, color: "var(--p2)" }],
  }));

  return (
    <>
      <section className="kpis" aria-label="Indicadores gerais">
        {kpis.map(([l, v, c, sub]) => (
          <div className="kpi" key={l}><span className="kl" style={{ color: c }}>{l}</span><b>{nf.format(v)}</b><small>{sub}</small></div>
        ))}
      </section>
      {t === 0 && <div className="empty big">Nenhuma ocorrência no período e na região escolhidos.</div>}
      <div className="gridp">
        <section className="panel wide"><h3>Evolução das ocorrências</h3><LineChart serie={d.evolucao} /></section>
        <section className="panel"><h3>Por categoria e situação</h3><BarList items={catItems} emptyMsg="Sem categorias." showLegend /></section>
        <section className="panel"><h3>Por situação</h3>
          <div className="dwrap">
            <Donut porSituacao={s} total={t} />
            <ul className="dlist">{SIT_KEYS.map((k) => <li key={k}><i style={{ background: SIT[k] }} />{SIT[k]}<b>{nf.format(s[k] || 0)}</b><small>{pct(s[k] || 0, t)}%</small></li>)}</ul>
          </div>
        </section>
        <section className="panel wide"><h3>Bairros com mais ocorrências</h3><BarList items={bairroItems} emptyMsg="Nenhum bairro com ocorrências." /></section>
        {extra}
      </div>
    </>
  );
}

function Recentes({ rec, sitFiltro, setSitFiltro, onMudar, salvando, erro }) {
  return (
    <section className="panel wide">
      <div className="phead">
        <h3>Ocorrências recentes</h3>
        <label className="inl">Situação
          <select value={sitFiltro} onChange={(e) => setSitFiltro(e.target.value)}>
            <option value="">Todas</option>{SIT_KEYS.map((k) => <option key={k} value={k}>{SIT[k]}</option>)}
          </select>
        </label>
      </div>
      {erro && <div className="err box" role="alert">{erro}</div>}
      {rec.itens.length ? (
        <ul className="rlist">
          {rec.itens.map((o) => {
            const [catNome, cor] = CATS[o.tipo] || [o.tipo, "var(--mut)"];
            return (
              <li key={o.id} className="rrow">
                <div className="rinfo">
                  <div className="rtop">
                    <span className="tag" style={{ color: cor, borderColor: cor }}>{catNome}</span>
                    <span>{o.bairro} · {o.cidade}</span><span className="rdt">{fmtDt(o.criada_em)}</span>
                  </div>
                  <div className="rdesc">{o.descricao}</div>
                </div>
                <select aria-label={`Situação da ocorrência ${o.id}`} value={o.situacao} disabled={salvando === o.id}
                  style={{ borderColor: SIT[o.situacao]?. || "var(--line)" }} onChange={(e) => onMudar(o.id, e.target.value)}>
                  {SIT_KEYS.map((k) => <option key={k} value={k}>{SIT[k]}</option>)}
                </select>
              </li>
            );
          })}
        </ul>
      ) : <div className="empty">Nenhuma ocorrência para mostrar.</div>}
      <small className="rmore">Mostrando {rec.itens.length} de {nf.format(rec.total)}. Mude a situação aqui e os indicadores se atualizam.</small>
    </section>
  );
}

export default function SafeWayPainel({ api = (typeof window !== "undefined" && window.SAFEWAY_API) || "http://localhost:3001/api" }) {
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem("sw-theme") === '"light"' ? "light" : "dark"; } catch { return "dark"; } });
  
const [key, setKey] = useState(() => { try { return sessionStorage.getItem(KEY) || ""; } catch { return ""; } });
const [draftKey, setDraftKey] = useState("");
const [filtros, setFiltros] = useState({ periodo: "30", de: "", ate: "", cidade: "", bairro: "", tipo: "", sit: "" });
const [dados, setDados] = useState(null);
const [recentes, setRecentes] = useState({ itens: [], total: 0 });
const [salvando, setSalvando] = useState(null);
const [erroSit, setErroSit] = useState("");
const [loading, setLoading] = useState(false);
const [erro, setErro] = useState("");
const [quando, setQuando] = useState(null);
const upFiltro = (patch) => setFiltros((prev) => ({ ...prev, ...patch }));
const { periodo, de, ate, cidade, bairro, tipo, sit } = filtros;
const faixa = () => {
if (periodo === "tudo") return {};
if (periodo === "custom") return { de, ate };
const hoje = new Date(), ini = new Date();
ini.setDate(hoje.getDate() - (Number(periodo) - 1));
return { de: iso(ini), ate: iso(hoje) };
};
const f = faixa();
const periodoInvalido = periodo === "custom" && Boolean(de && ate && de > ate);
const chamar = useCallback(async (rota, opts = {}) => {
let r;
try {
r = await fetch(api + rota, { ...opts, headers: { ...(opts.body ? { "Content-Type": "application/json" } : {}), "x-gestor-key": key } });
} catch {
throw new Error(Não foi possível conectar ao servidor em ${api}.);
}
const j = await r.json().catch(() => ({}));
if (r.status === 401) { try { sessionStorage.removeItem(KEY); } catch {} setKey(""); throw new Error(j.erro || "Chave inválida."); }
if (!r.ok) throw new Error(j.erro || Erro ${r.status} do servidor.);
return j;
}, [api, key]);
const carregar = useCallback(async () => {
if (!key || periodoInvalido) return;
setLoading(true); setErro("");
try {
const qs = new URLSearchParams();
if (f.de) qs.set("de", f.de); if (f.ate) qs.set("ate", f.ate);
if (cidade) qs.set("cidade", cidade); if (bairro) qs.set("bairro", bairro); if (tipo) qs.set("tipo", tipo);
const qr = new URLSearchParams(qs); qr.set("limite", "15"); if (sit) qr.set("situacao", sit);
const [ind, rec] = await Promise.all([chamar(/indicadores?${qs}), chamar(/ocorrencias/recentes?${qr})]);
setDados(ind); setRecentes(rec); setQuando(new Date());
} catch (e) { setErro(e.message); }
finally { setLoading(false); }
}, [chamar, key, periodoInvalido, f.de, f.ate, cidade, bairro, tipo, sit]);
useEffect(() => { carregar(); }, [carregar]);
const mudarSituacao = async (id, situacao) => {
setSalvando(id); setErroSit("");
try { await chamar(/ocorrencias/${id}/situacao, { method: "PATCH", body: JSON.stringify({ situacao }) }); await carregar(); }
catch (e) { setErroSit(e.message); }
finally { setSalvando(null); }
};
const entrar = () => {
const k = draftKey.trim();
if (!k) return;
try { sessionStorage.setItem(KEY, k); } catch {}
setKey(k); setDraftKey(""); setErro("");
};
const sair = () => { try { sessionStorage.removeItem(KEY); } catch {} setKey(""); setDados(null); setErro(""); };
const toggleTheme = () => { const t = theme === "dark" ? "light" : "dark"; setTheme(t); try { localStorage.setItem("sw-theme", JSON.stringify(t)); } catch {} };
const regioes = dados?.regioes || [];
const cidades = [...new Set(regioes.map((r) => r.cidade))];
const bairros = cidade ? regioes.filter((r) => r.cidade === cidade).map((r) => r.bairro) : [];
return (

{CSS}
SafeWayPainel do Gestor
{key && {loading ? "Atualizando…" : "Atualizar ↻"}}
{key && Sair ⇥}
{theme === "dark" ? "☾" : "☀"}
{!key ? (

Acesso do gestor
Informe a chave de acesso para ver os indicadores da cidade.
<input type="password" placeholder="Chave de acesso" aria-label="Chave de acesso" value={draftKey} autoFocus
onChange={(e) => setDraftKey(e.target.value)} onKeyDown={(e) => e.key === "Enter" && entrar()} />
{erro && {erro}}
Entrar

) : (

Período
{periodo === "custom" && <>
De <input type="date" value={de} max={ate || iso(new Date())} onChange={(e) => upFiltro({ de: e.target.value })} />
Até <input type="date" value={ate} min={de} max={iso(new Date())} onChange={(e) => upFiltro({ ate: e.target.value })} />
</>}
Categoria
Cidade
Bairro
<button className="pill" onClick={() => setFiltros({ periodo: "30", de: "", ate: "", cidade: "", bairro: "", tipo: "", sit: "" })}>Limpar
{quando && Atualizado às {pad(quando.getHours())}:{pad(quando.getMinutes())}}
{periodoInvalido && A data inicial não pode ser depois da data final.}
{erro && {erro}}
{loading && !dados && Carregando indicadores…}
{dados && (
<div className={loading ? "busy" : ""}>
<Indicadores d={dados} extra={<Recentes rec={recentes} sitFiltro={sit} setSitFiltro={(v) => upFiltro({ sit: v })} onMudar={mudarSituacao} salvando={salvando} erro={erroSit} />} />

)}

)}

);
}
const CSS = .swp{--cat-obras:#f0643c;--cat-serv:#cfcfcf;--cat-saude:#34d399;--cat-defesa:#3b82f6;--cat-eventos:#e5e5e5;--s-aberta:#fbbf24;--s-analise:#3b82f6;--s-andamento:#c59dff;--s-resolvida:#34d399;--bg:#000;--panel:#0b0b0f;--fg:#fff;--mut:#a3a3a3;--line:rgba(255,255,255,.75);--soft:rgba(255,255,255,.14);--p1:#5424bb;--p2:#c59dff;--err:#f87171; --glow:radial-gradient(ellipse 90% 220% at 100% 100%,#c59dff 0,#5424bb 17%,#000 45%);--edge:linear-gradient(90deg,#000,#5424bb 50%,#c59dff); min-height:100vh;background:var(--bg);color:var(--fg);font-family:"Space Grotesk",system-ui,-apple-system,"Segoe UI",sans-serif} .swp[data-theme="light"]{--cat-obras:#d9461a;--cat-serv:#6b7280;--cat-saude:#059669;--cat-defesa:#2563eb;--cat-eventos:#374151;--s-aberta:#b45309;--s-analise:#2563eb;--s-andamento:#7c3aed;--s-resolvida:#059669;--p2:#7c3aed;--bg:#f5f3fa;--panel:#fff;--fg:#14101f;--mut:#605a70;--line:rgba(20,16,31,.6);--soft:rgba(20,16,31,.12);--err:#dc2626; --glow:radial-gradient(ellipse 90% 220% at 100% 100%,#c59dff 0,#b79cf2 17%,#fff 45%);--edge:linear-gradient(90deg,#fff,#b79cf2 50%,#c59dff)} .swp *{box-sizing:border-box} .swp button,.swp input,.swp select{font:inherit;color:inherit} .swp button{cursor:pointer}.swp button:disabled{opacity:.6;cursor:default} .swp :focus-visible{outline:2px solid var(--p2);outline-offset:2px} .swp header{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:.6rem;padding:.8rem 1rem;background:var(--bg)} .swp header b span{color:var(--p2)}.swp header .sp{flex:1} .swp .tit{color:var(--mut);font-size:.85rem;border-left:1px solid var(--soft);padding-left:.7rem;margin-left:.2rem} .swp .logo{width:28px;height:28px;border-radius:50%;background:conic-gradient(from 20deg,#67e8f9,#a78bfa,#c026d3,#67e8f9)} .swp .ico{width:38px;height:38px;border-radius:50%;border:1px solid var(--line);background:transparent;display:grid;place-items:center} .swp .pill{border:1px solid var(--line);border-radius:999px;background:transparent;padding:.5rem 1rem;font-size:.8rem;white-space:nowrap} .swp .gradbtn{border:1px solid transparent;background:var(--glow) padding-box,var(--edge) border-box} .swp main{max-width:1100px;margin:0 auto;padding:.5rem 1rem 4rem} .swp .filters{display:flex;flex-wrap:wrap;gap:.7rem 1rem;align-items:flex-end;background:var(--panel);border:1px solid var(--soft);border-radius:14px;padding:.8rem 1rem;font-size:.75rem;color:var(--mut)} .swp .filters label{display:flex;flex-direction:column;gap:.3rem} .swp .filters select,.swp .filters input{background:transparent;border:1px solid var(--line);border-radius:999px;padding:.35rem .8rem;font-size:.8rem;color:var(--fg);color-scheme:dark} .swp[data-theme="light"] .filters select,.swp[data-theme="light"] .filters input{color-scheme:light} .swp .filters option{color:#000}.swp .filters .pill{padding:.38rem .9rem} .swp .upd{margin-left:auto;font-size:.72rem} .swp .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:.8rem;margin:1rem 0} .swp .kpi{position:relative;overflow:hidden;border:1px solid transparent;border-radius:16px;padding:.9rem 1rem;display:flex;flex-direction:column;gap:.15rem; background:linear-gradient(var(--panel),var(--panel)) padding-box,var(--edge) border-box} .swp .kpi::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(circle at 100% 100%,#c59dff 0,#5424bb 12%,transparent 38%);opacity:.8} .swp .kpi>*{position:relative;z-index:1} .swp .kl{font-size:.75rem}.swp .kpi b{font-size:2rem;font-weight:500;line-height:1.1}.swp .kpi small{color:var(--mut);font-size:.7rem} .swp .gridp{display:grid;grid-template-columns:1fr 1fr;gap:1rem} .swp .panel{background:var(--panel);border:1px solid var(--soft);border-radius:16px;padding:1rem 1.1rem;min-width:0} .swp .panel.wide{grid-column:1/-1}.swp .panel h3{margin:0 0 .8rem;font-weight:500;font-size:1rem} .swp .line{width:100%;height:auto;display:block;touch-action:pan-y} .swp .ax{fill:var(--mut);font-size:10px} .swp .tip{font-size:.78rem;color:var(--mut);min-height:1.2rem;margin-bottom:.3rem} .swp .legend{display:flex;flex-wrap:wrap;gap:.4rem 1rem;font-size:.72rem;color:var(--mut);margin-top:.6rem} .swp .legend i,.swp .dlist i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:.4rem} .swp .cbars{display:flex;flex-direction:column;gap:.7rem} .swp .clab{display:flex;gap:.3rem;align-items:baseline;font-size:.8rem;margin-bottom:.25rem}.swp .clab b{margin-left:auto;font-weight:500}.swp .clab small{color:var(--mut)} .swp .ctrack{height:12px;border-radius:999px;background:var(--soft);overflow:hidden} .swp .cfill{height:100%;display:flex;border-radius:999px;overflow:hidden;min-width:4px}.swp .cfill span{min-width:2px} .swp .dwrap{display:flex;align-items:center;gap:1.2rem;flex-wrap:wrap} .swp .donut{width:160px;height:160px;flex:none}.swp .dnum{fill:var(--fg);font-size:22px}.swp .dlbl{fill:var(--mut);font-size:9px} .swp .dlist{list-style:none;margin:0;padding:0;flex:1;min-width:160px;display:flex;flex-direction:column;gap:.5rem;font-size:.82rem} .swp .dlist li{display:flex;align-items:center}.swp .dlist b{margin-left:auto;font-weight:500}.swp .dlist small{color:var(--mut);width:42px;text-align:right} .swp .empty{color:var(--mut);text-align:center;padding:1.5rem}.swp .empty.big{margin-top:2rem;border:1px dashed var(--soft);border-radius:16px} .swp .err{color:var(--err);font-size:.8rem}.swp .err.box{margin:1rem 0;border:1px solid var(--err);border-radius:12px;padding:.6rem .9rem} .swp .busy{opacity:.55;transition:opacity .15s} .swp .gate{max-width:360px;margin:12vh auto 0;text-align:center;border:1px solid transparent;border-radius:22px;padding:1.6rem;display:flex;flex-direction:column;gap:.8rem; background:linear-gradient(var(--panel),var(--panel)) padding-box,var(--edge) border-box} .swp .gate h1{margin:0;font-weight:500;font-size:1.5rem}.swp .gate p{margin:0;color:var(--mut);font-size:.85rem} .swp .gate input{border:1px solid var(--line);border-radius:999px;background:transparent;padding:.6rem 1rem;font-size:.85rem;outline:0;text-align:center} .swp .phead{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.6rem;margin-bottom:.4rem}.swp .phead h3{margin:0} .swp .inl{display:flex;align-items:center;gap:.5rem;font-size:.75rem;color:var(--mut)} .swp .inl select,.swp .rrow select{background:transparent;border:1px solid var(--line);border-radius:999px;padding:.3rem .7rem;font-size:.78rem;color:var(--fg)} .swp .inl option,.swp .rrow option{color:#000} .swp .rlist{list-style:none;margin:.6rem 0 0;padding:0;display:flex;flex-direction:column} .swp .rrow{display:flex;align-items:center;gap:1rem;padding:.7rem 0;border-top:1px solid var(--soft)} .swp .rinfo{flex:1;min-width:0} .swp .rtop{display:flex;flex-wrap:wrap;align-items:center;gap:.3rem .7rem;font-size:.72rem;color:var(--mut)} .swp .tag{border:1px solid;border-radius:999px;padding:.1rem .6rem;font-size:.68rem;white-space:nowrap} .swp .rdt{margin-left:auto} .swp .rdesc{font-size:.88rem;margin-top:.25rem;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical} .swp .rmore{display:block;margin-top:.7rem;color:var(--mut);font-size:.72rem} @media(max-width:760px){.swp .ax{font-size:19px}.swp .rrow{flex-direction:column;align-items:stretch}.swp .rdt{margin-left:0}.swp .gridp{grid-template-columns:1fr}.swp .tit{display:none}};
