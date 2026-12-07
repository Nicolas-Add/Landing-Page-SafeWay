import React, { useState } from "react";
import ConfirmacaoResolucaoModal from "./ConfirmacaoResolucaoModal";

export default function ValidacaoCardActions({
  post,
  api,
  onAtualizarPost,
}) {
  const [modoModal, setModoModal] = useState(null);

  if (!post || post.situacao !== "resolvida") return null;

  async function handleSubmitValidacao({ ocorrenciaId, decisao, motivo, cidadao }) {
    if (api) {
      const resp = await fetch(`${api}/ocorrencias/${ocorrenciaId}/validacao-cidadao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decisao, motivo, cidadao }),
      });
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({}));
        throw new Error(data.erro || "Não foi possível registrar sua validação.");
      }
    }

    if (typeof onAtualizarPost === "function") {
      onAtualizarPost(ocorrenciaId, {
        situacao: decisao === "confirmar" ? "resolvida" : "em_analise",
        validacao_status: decisao === "confirmar" ? "confirmada" : "contestada",
        contestacao_motivo: decisao === "contestar" ? motivo : "",
        contestacao_autor: decisao === "contestar" ? cidadao : "",
        validacaoCidadao: {
          decisao,
          motivo,
          cidadao,
          em: Date.now(),
        },
      });
    }
  }

  const statusAtual = post.validacao_status || post.validacaoCidadao?.decisao || "";
  const motivoAtual = post.contestacao_motivo || post.validacaoCidadao?.motivo || "";
  const autorAtual = post.contestacao_autor || post.validacaoCidadao?.cidadao || "cidadão";

  return (
    <div
      style={{
        marginTop: "0.65rem",
        padding: "0.65rem 0.75rem",
        borderRadius: 12,
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.12)",
      }}
    >
      <div style={{ fontSize: "0.78rem", color: "#cbd5e1", marginBottom: "0.45rem" }}>
        {statusAtual === "confirmada" || statusAtual === "confirmar" ? (
          <span style={{ color: "#34d399", fontWeight: 600 }}>
            ✓ Resolução confirmada por {autorAtual}
          </span>
        ) : statusAtual === "contestada" || statusAtual === "contestar" ? (
          <span style={{ color: "#fbbf24", fontWeight: 600 }}>
            ⚠ Contestada: {motivoAtual}
          </span>
        ) : (
          <span>Esta ocorrência foi marcada como resolvida. Você concorda?</span>
        )}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
        <button
          type="button"
          onClick={() => setModoModal("confirmar")}
          style={{
            padding: "0.35rem 0.7rem",
            borderRadius: 999,
            border: "1px solid rgba(52, 211, 153, 0.45)",
            background: "rgba(52, 211, 153, 0.14)",
            color: "#6ee7b7",
            fontSize: "0.78rem",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Confirmar
        </button>

        <button
          type="button"
          onClick={() => setModoModal("contestar")}
          style={{
            padding: "0.35rem 0.7rem",
            borderRadius: 999,
            border: "1px solid rgba(251, 191, 36, 0.45)",
            background: "rgba(251, 191, 36, 0.14)",
            color: "#fcd34d",
            fontSize: "0.78rem",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Contestar
        </button>
      </div>

      {modoModal && (
        <ConfirmacaoResolucaoModal
          ocorrencia={post}
          modoInicial={modoModal}
          onClose={() => setModoModal(null)}
          onSubmitValidacao={handleSubmitValidacao}
        />
      )}
    </div>
  );
}
