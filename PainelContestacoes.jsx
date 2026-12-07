import React from "react";

export default function PainelContestacoes({ itens, onMudarSituacao }) {
  const contestadas = (itens || []).filter(
    (o) => o.validacao_status === "contestada" && o.situacao !== "resolvida"
  );

  if (!contestadas.length) return null;

  return (
    <section
      style={{
        marginBottom: "1.25rem",
        padding: "1rem 1.1rem",
        borderRadius: 16,
        background: "rgba(251, 191, 36, 0.08)",
        border: "1px solid rgba(251, 191, 36, 0.45)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.75rem",
          marginBottom: "0.75rem",
        }}
      >
        <h3 style={{ margin: 0, fontSize: "1rem", color: "#fcd34d" }}>
          ⚠ Contestações cidadãs pendentes ({contestadas.length})
        </h3>
        <span style={{ fontSize: "0.78rem", color: "#fde68a" }}>
          Prioridade de reatendimento
        </span>
      </div>

      <div style={{ display: "grid", gap: "0.65rem" }}>
        {contestadas.map((o) => (
          <div
            key={o.id}
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "0.75rem",
              padding: "0.75rem 0.85rem",
              borderRadius: 12,
              background: "rgba(10, 10, 18, 0.75)",
              border: "1px solid rgba(251, 191, 36, 0.25)",
            }}
          >
            <div style={{ flex: "1 1 280px" }}>
              <div style={{ fontSize: "0.78rem", color: "#a3a3b8" }}>
                #{o.id} · {o.bairro} ({o.cidade})
              </div>
              <div style={{ fontWeight: 600, fontSize: "0.92rem", margin: "0.2rem 0" }}>
                {o.descricao}
              </div>
              <div style={{ fontSize: "0.84rem", color: "#fcd34d" }}>
                <b>Motivo da contestação:</b> {o.contestacao_motivo || "Não informado"}{" "}
                <span style={{ color: "#a3a3b8" }}>
                  (por {o.contestacao_autor || "Cidadão"})
                </span>
              </div>
            </div>

            <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => onMudarSituacao(o.id, "em_andamento")}
                style={{
                  padding: "0.4rem 0.8rem",
                  borderRadius: 999,
                  border: "1px solid rgba(96, 165, 250, 0.45)",
                  background: "rgba(96, 165, 250, 0.16)",
                  color: "#93c5fd",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Assumir reatendimento
              </button>

              <button
                type="button"
                onClick={() => onMudarSituacao(o.id, "resolvida")}
                style={{
                  padding: "0.4rem 0.8rem",
                  borderRadius: 999,
                  border: "1px solid rgba(52, 211, 153, 0.45)",
                  background: "rgba(52, 211, 153, 0.16)",
                  color: "#6ee7b7",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Marcar como resolvida novamente
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
