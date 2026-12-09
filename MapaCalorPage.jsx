import { useCallback, useMemo, useState } from "react";
import MapaCalor from "./MapaCalor.jsx";
import { consultarMapaCalorSemDadosFicticios } from "./mapaCalorData.js";
import "./mapaCalor.css";

export default function MapaCalorPage({ ocorrencias = [], onVerTodas }) {
  const [exibirBairros, setExibirBairros] = useState(true);

  const registros = useMemo(() => ocorrencias.map((item) => ({
    ...item,
    criada_em: item.criada_em ?? item.ts ?? item.criadaEm,
    descricao: item.descricao ?? item.desc ?? "",
    situacao: item.situacao ?? (item.statusModeracao === "Verificada" ? "em_andamento" : "aberta"),
  })), [ocorrencias]);

  const chamar = useCallback(
    (rota) => consultarMapaCalorSemDadosFicticios(rota, registros),
    [registros],
  );

  return (
    <div className="swp" data-theme="dark">
      <header className="topbar">
        <div className="brand"><span className="dot" /><span>SafeWay · Mapa de calor comunitário</span></div>
        <div className="mode-switch" role="group" aria-label="Visualização das ocorrências">
          <button type="button" className={exibirBairros ? "active" : ""} aria-pressed={exibirBairros} onClick={() => setExibirBairros(true)}>Bairros</button>
          <button type="button" className={!exibirBairros ? "active" : ""} aria-pressed={!exibirBairros} onClick={() => setExibirBairros(false)}>Resumo</button>
        </div>
      </header>
      <main className="page-wrap">
        <MapaCalor chamar={chamar} onVerTodas={onVerTodas} exibirBairros={exibirBairros} />
      </main>
    </div>
  );
}
