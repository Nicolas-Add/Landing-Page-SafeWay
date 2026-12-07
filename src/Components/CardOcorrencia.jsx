import { useEffect, useRef, useState } from "react";
import "./Mural.css";
import { useIdioma } from "./i18n.js";

/* Card compartilhado entre o Mural e o Perfil.
   Precisa estar dentro de um elemento com a classe "sw" (estilos do Mural.css). */

export const CATS = {
  obras: ["Obras e infraestrutura", "#f0643c"],
  serv: ["Serviços Urbanos", "#cfcfcf"],
  saude: ["Saúde e Assistência", "#34d399"],
  defesa: ["Defesa civil e alertas", "#3b82f6"],
  eventos: ["Eventos e Cultura", "#e5e5e5"],
};

const MOTIVOS_CONTESTACAO = [
  "O problema continua no local",
  "O serviço foi feito apenas parcialmente",
  "O problema voltou a acontecer pouco depois",
  "A intervenção gerou novo transtorno",
];

const pad = (n) => String(n).padStart(2, "0");

export const fmt = (ts, idioma = "pt") => {
  const d = new Date(ts);
  const dia = pad(d.getDate());
  const mes = pad(d.getMonth() + 1);
  const ano = String(d.getFullYear()).slice(2);
  const h = pad(d.getHours());
  const m = pad(d.getMinutes());
  if (idioma === "en") return `${mes}/${dia}/${ano}  ${h}:${m}`;
  if (idioma === "es") return `${dia}/${mes}/${ano}  ${h}:${m}`;
  return `${dia}/${mes}/${ano}  ${h}H${m}`;
};

export default function CardOcorrencia({
  p,
  onComment,
  podeApagar = false,
  onApagar,
  usuarioEmail,
  usuarioNome,
  onMarcarResolvida,
  onValidarResolucao,
}) {
  const { t, idioma } = useIdioma();
  const [open, setOpen] = useState(false);
  const [txt, setTxt] = useState("");
  const [modalValidacao, setModalValidacao] = useState(false);
  const [decisao, setDecisao] = useState("confirmar");
  const [motivo, setMotivo] = useState(MOTIVOS_CONTESTACAO[0]);
  const [detalhes, setDetalhes] = useState("");
  const [erroValidacao, setErroValidacao] = useState("");
  const listaRef = useRef(null);

  const cor = (CATS[p.tipo] || [null, "#fff"])[1];
  const nomeCategoria = CATS[p.tipo] ? t("cat." + p.tipo) : t("cat.other");
  const cs = p.comments || [];
  const validacoes = p.validacoesCidadao || [];
  const minhaValidacao = validacoes.find((v) => v.cidadaoEmail === usuarioEmail);
  const resolvida = p.situacao === "resolvida";

  useEffect(() => {
    if (open && listaRef.current) {
      listaRef.current.scrollTop = listaRef.current.scrollHeight;
    }
  }, [open, cs.length]);

  const send = () => {
    const texto = txt.trim();
    if (!texto) return;
    onComment?.(p.id, texto);
    setTxt("");
  };

  const enviarValidacao = (event) => {
    event.preventDefault();
    const motivoFinal = decisao === "contestar"
      ? [motivo, detalhes.trim()].filter(Boolean).join(" — ")
      : "";
    if (decisao === "contestar" && !motivoFinal.trim()) {
      setErroValidacao("Informe o motivo da contestação.");
      return;
    }
    onValidarResolucao?.(p.id, {
      decisao,
      motivo: motivoFinal,
      cidadaoEmail: usuarioEmail,
      cidadao: usuarioNome || "Cidadão",
    });
    setErroValidacao("");
    setDetalhes("");
    setModalValidacao(false);
  };

  return (
    <article className="card">
      <div className="who">
        <i />
        {p.oculto ? t("c.anonymous") : p.nome || t("c.user")}
      </div>
      <div className="meta">
        <span>{fmt(p.ts || Date.now(), idioma)}</span>
        <span className="tag" style={{ color: cor, borderColor: cor }}>
          {nomeCategoria}
        </span>
      </div>
      <p>{p.desc || p.descricao || p.titulo}</p>
      <div className="meta">
        <div className="chips">
          <span>{p.cidade || "Canoas"}</span>
          <span>{p.bairro || "Centro"}</span>
        </div>
        {p.fonte ? <span className="vf">✔ {p.fonte}</span> : <span className="unv">{t("c.unverified")}</span>}
      </div>
      <div className="status-moderacao-card">
        <span className={p.statusModeracao === "Verificada" ? "verificada" : p.statusModeracao === "Falsa" ? "falsa" : "analise"}>
          {p.statusModeracao || "Em análise"}
        </span>
        {resolvida && <span className="verificada" style={{ marginLeft: 8 }}>Resolução informada</span>}
      </div>

      {podeApagar && !resolvida && (
        <button
          type="button"
          className="cbtn"
          style={{ margin: "0.35rem 0" }}
          onClick={() => onMarcarResolvida?.(p.id)}
        >
          Marcar como resolvida
        </button>
      )}

      {resolvida && (
        <section
          aria-label="Validação cidadã da resolução"
          style={{ margin: "0.5rem 0", padding: "0.65rem", border: "1px solid rgba(255,255,255,.16)", borderRadius: 12 }}
        >
          <div style={{ fontSize: ".82rem", marginBottom: ".4rem" }}>
            {p.validacaoStatus === "contestada"
              ? <span style={{ color: "#fbbf24" }}>⚠ Resolução contestada: {p.contestacaoMotivo || "motivo não informado"}</span>
              : p.validacaoStatus === "confirmada"
                ? <span style={{ color: "#34d399" }}>✓ Resolução confirmada por moradores</span>
                : <span>A ocorrência foi marcada como resolvida. Isso aconteceu mesmo?</span>}
            <span style={{ display: "block", color: "#a3a3b8", marginTop: 3 }}>
              {validacoes.length} {validacoes.length === 1 ? "validação cidadã" : "validações cidadãs"}
              {minhaValidacao ? ` · Sua resposta: ${minhaValidacao.decisao === "confirmar" ? "confirmada" : "contestada"}` : ""}
            </span>
          </div>
          <button type="button" className="cbtn" onClick={() => { setDecisao("confirmar"); setModalValidacao(true); }}>
            Confirmar resolução
          </button>{" "}
          <button type="button" className="cbtn" onClick={() => { setDecisao("contestar"); setModalValidacao(true); }}>
            Contestar
          </button>
          {podeApagar && (
            <button type="button" className="cbtn" style={{ marginLeft: 6 }} onClick={() => onMarcarResolvida?.(p.id, false)}>
              Reabrir ocorrência
            </button>
          )}
        </section>
      )}

      <div className="card-acoes">
        <button type="button" className="cbtn" onClick={() => setOpen(!open)}>
          💬 {t("c.comment")}{cs.length ? ` (${cs.length})` : ""}
        </button>
        {podeApagar && (
          <button type="button" className="mural-apagar" title={t("c.deleteOcc")} aria-label={t("c.deleteOcc")} onClick={() => onApagar?.(p.id)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m-10 0 1 14h10l1-14M10 10v6m4-6v6" /></svg>
          </button>
        )}
      </div>

      {modalValidacao && (
        <div role="presentation" onClick={() => setModalValidacao(false)} style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(0,0,0,.72)", display: "grid", placeItems: "center", padding: 16 }}>
          <form onSubmit={enviarValidacao} onClick={(event) => event.stopPropagation()} style={{ width: "min(480px, 100%)", background: "#171722", color: "#fff", border: "1px solid rgba(255,255,255,.2)", borderRadius: 16, padding: 20, display: "grid", gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Validação cidadã da resolução</h2>
            <p style={{ margin: 0, color: "#cbd5e1", fontSize: ".9rem" }}>{p.bairro || ""} · {p.cidade || ""}<br />{p.desc || p.descricao || p.titulo}</p>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="cbtn" aria-pressed={decisao === "confirmar"} onClick={() => setDecisao("confirmar")}>Confirmar</button>
              <button type="button" className="cbtn" aria-pressed={decisao === "contestar"} onClick={() => setDecisao("contestar")}>Contestar</button>
            </div>
            {decisao === "contestar" && <>
              <label htmlFor={`motivo-${p.id}`}>Motivo da contestação</label>
              <select id={`motivo-${p.id}`} value={motivo} onChange={(event) => setMotivo(event.target.value)} style={{ padding: 10, borderRadius: 8 }}>
                {MOTIVOS_CONTESTACAO.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
              <label htmlFor={`detalhes-${p.id}`}>Detalhes adicionais (opcional)</label>
              <textarea id={`detalhes-${p.id}`} rows={3} value={detalhes} onChange={(event) => setDetalhes(event.target.value)} placeholder="Conte o que ainda precisa de atenção" style={{ padding: 10, borderRadius: 8 }} />
            </>}
            {erroValidacao && <p role="alert" style={{ color: "#f87171", margin: 0 }}>{erroValidacao}</p>}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="cbtn" onClick={() => setModalValidacao(false)}>Cancelar</button>
              <button type="submit" className="cbtn">Enviar resposta</button>
            </div>
          </form>
        </div>
      )}

      {open && (
        <div className="cm">
          {cs.length > 0 && <div className="cm-lista" ref={listaRef}>
            {cs.map((c, i) => <div className="c" key={i}><small>{c.nome} · {fmt(c.ts, idioma)}</small><br />{c.texto}</div>)}
          </div>}
          <div className="add">
            <input value={txt} placeholder={t("c.writeComment")} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} />
            <button type="button" className="pill white" onClick={send}>{t("c.send")}</button>
          </div>
        </div>
      )}
    </article>
  );
}
