import React, { useState, useEffect } from "react";

const MOTIVOS_PADRAO = [
  "O problema continua no local",
  "O serviço foi feito apenas parcialmente",
  "O problema voltou a acontecer pouco depois",
  "A intervenção gerou novo transtorno",
];

export default function ConfirmacaoResolucaoModal({
  ocorrencia,
  modoInicial = "confirmar",
  onClose,
  onSubmitValidacao,
}) {
  const [modo, setModo] = useState(modoInicial);
  const [motivoRapido, setMotivoRapido] = useState(MOTIVOS_PADRAO[0]);
  const [detalhes, setDetalhes] = useState("");
  const [cidadao, setCidadao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    setModo(modoInicial);
    setErro("");
    setDetalhes("");
  }, [ocorrencia, modoInicial]);

  if (!ocorrencia) return null;

  async function handleConfirm(e) {
    e.preventDefault();
    setErro("");

    const motivoFinal =
      modo === "contestar"
        ? [motivoRapido, detalhes.trim()].filter(Boolean).join(" — ")
        : "";

    if (modo === "contestar" && !motivoFinal) {
      setErro("Descreva o motivo para contestar a resolução.");
      return;
    }

    try {
      setEnviando(true);
      await onSubmitValidacao({
        ocorrenciaId: ocorrencia.id,
        decisao: modo,
        motivo: motivoFinal,
        cidadao: cidadao.trim() || "Cidadão",
      });
      onClose();
    } catch (err) {
      setErro(err?.message || "Não foi possível registrar sua resposta.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-validacao-cidadao"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        background: "rgba(0, 0, 0, 0.72)",
        backdropFilter: "blur(6px)",
        display: "grid",
        placeItems: "center",
        padding: "1rem",
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 480,
          background: "#12121b",
          color: "#fff",
          border: "1px solid rgba(255,255,255,0.16)",
          borderRadius: 18,
          padding: "1.25rem",
          boxShadow: "0 20px 50px rgba(0,0,0,0.55)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: "0.75rem" }}>
          <div>
            <span
              style={{
                display: "inline-block",
                fontSize: "0.72rem",
                padding: "0.2rem 0.6rem",
                borderRadius: 999,
                background: "rgba(52, 211, 153, 0.14)",
                color: "#34d399",
                border: "1px solid rgba(52, 211, 153, 0.35)",
                marginBottom: "0.45rem",
              }}
            >
              Marcada como resolvida
            </span>
            <h3 id="titulo-validacao-cidadao" style={{ margin: 0, fontSize: "1.08rem" }}>
              Validação cidadã da resolução
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            style={{
              background: "transparent",
              color: "#a3a3b8",
              border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: 999,
              width: 32,
              height: 32,
              cursor: "pointer",
            }}
          >
            ✕
          </button>
        </div>

        <div
          style={{
            marginTop: "0.85rem",
            padding: "0.75rem",
            borderRadius: 12,
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
            fontSize: "0.86rem",
          }}
        >
          <div style={{ color: "#c59dff", fontWeight: 600, marginBottom: "0.25rem" }}>
            {ocorrencia.bairro} · {ocorrencia.cidade}
          </div>
          <div style={{ color: "#e4e4ef", lineHeight: 1.45 }}>{ocorrencia.desc || ocorrencia.descricao}</div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem", marginTop: "1rem" }}>
          <button
            type="button"
            onClick={() => setModo("confirmar")}
            style={{
              padding: "0.6rem 0.75rem",
              borderRadius: 12,
              cursor: "pointer",
              fontWeight: 600,
              fontSize: "0.86rem",
              border: modo === "confirmar" ? "1px solid #34d399" : "1px solid rgba(255,255,255,0.14)",
              background: modo === "confirmar" ? "rgba(52, 211, 153, 0.18)" : "#191926",
              color: modo === "confirmar" ? "#6ee7b7" : "#cbd5e1",
            }}
          >
            ✓ Confirmar resolução
          </button>

          <button
            type="button"
            onClick={() => setModo("contestar")}
            style={{
              padding: "0.6rem 0.75rem",
              borderRadius: 12,
              cursor: "pointer",
              fontWeight: 600,
              fontSize: "0.86rem",
              border: modo === "contestar" ? "1px solid #fbbf24" : "1px solid rgba(255,255,255,0.14)",
              background: modo === "contestar" ? "rgba(251, 191, 36, 0.18)" : "#191926",
              color: modo === "contestar" ? "#fcd34d" : "#cbd5e1",
            }}
          >
            ⚠ Contestar resolução
          </button>
        </div>

        <form onSubmit={handleConfirm} style={{ marginTop: "1rem", display: "grid", gap: "0.75rem" }}>
          {modo === "confirmar" ? (
            <p style={{ margin: 0, fontSize: "0.86rem", color: "#cbd5e1", lineHeight: 1.5 }}>
              Você confirma que o problema foi devidamente resolvido no local? Sua confirmação ajuda a validar o encerramento da ocorrência.
            </p>
          ) : (
            <>
              <div>
                <label style={{ display: "block", fontSize: "0.78rem", color: "#a3a3b8", marginBottom: "0.3rem" }}>
                  Motivo principal da contestação
                </label>
                <select
                  value={motivoRapido}
                  onChange={(e) => setMotivoRapido(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "0.55rem 0.7rem",
                    borderRadius: 10,
                    background: "#0b0b12",
                    color: "#fff",
                    border: "1px solid rgba(255,255,255,0.16)",
                    fontSize: "0.86rem",
                  }}
                >
                  {MOTIVOS_PADRAO.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.78rem", color: "#a3a3b8", marginBottom: "0.3rem" }}>
                  Observações adicionais (opcional)
                </label>
                <textarea
                  value={detalhes}
                  onChange={(e) => setDetalhes(e.target.value)}
                  placeholder="Explique o que ainda precisa de atenção..."
                  rows={3}
                  style={{
                    width: "100%",
                    padding: "0.55rem 0.7rem",
                    borderRadius: 10,
                    background: "#0b0b12",
                    color: "#fff",
                    border: "1px solid rgba(255,255,255,0.16)",
                    fontSize: "0.86rem",
                    resize: "vertical",
                  }}
                />
              </div>
            </>
          )}

          <div>
            <label style={{ display: "block", fontSize: "0.78rem", color: "#a3a3b8", marginBottom: "0.3rem" }}>
              Seu nome (opcional)
            </label>
            <input
              type="text"
              value={cidadao}
              onChange={(e) => setCidadao(e.target.value)}
              placeholder="Ex.: Morador do bairro (ou deixe em branco)"
              style={{
                width: "100%",
                padding: "0.55rem 0.7rem",
                borderRadius: 10,
                background: "#0b0b12",
                color: "#fff",
                border: "1px solid rgba(255,255,255,0.16)",
                fontSize: "0.86rem",
              }}
            />
          </div>

          {erro && <div style={{ color: "#f87171", fontSize: "0.82rem" }}>{erro}</div>}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "0.25rem" }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: "0.5rem 0.9rem",
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,0.16)",
                background: "transparent",
                color: "#cbd5e1",
                fontSize: "0.84rem",
                cursor: "pointer",
              }}
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={enviando}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: 999,
                border: 0,
                fontWeight: 600,
                fontSize: "0.84rem",
                cursor: enviando ? "not-allowed" : "pointer",
                background:
                  modo === "confirmar"
                    ? "linear-gradient(90deg, #059669, #34d399)"
                    : "linear-gradient(90deg, #d97706, #fbbf24)",
                color: "#09090f",
              }}
            >
              {enviando
                ? "Enviando..."
                : modo === "confirmar"
                ? "Enviar confirmação"
                : "Enviar contestação"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
