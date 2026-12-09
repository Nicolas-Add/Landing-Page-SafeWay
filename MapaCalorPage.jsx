import { useCallback, useState } from "react";
import MapaCalor from "../components/mapa-calor/MapaCalor";
import { consultarMapaCalorSemDadosFicticios } from "../data/mapaCalorData";
import "../styles/mapaCalor.css";

export default function MapaCalorPage() {
  const [exibirBairros, setExibirBairros] = useState(true);
  const [avisoVerTodas, setAvisoVerTodas] = useState("");

  const chamarSemDadosFicticios = useCallback(
    (rota) => consultarMapaCalorSemDadosFicticios(rota, []),
    []
  );

  const handleVerTodas = useCallback(() => {
    setAvisoVerTodas("Navegação solicitada para a listagem completa de ocorrências.");
  }, []);

  return (
    <div className="swp" data-theme="dark">
      <header className="topbar">
        <div className="brand">
          <span className="dot" />
          <span>SafeWay · Página 9 - Mapa de Calor (18 bairros de Canoas + 4 de Porto Alegre)</span>
        </div>

        <div className="mode-switch" role="group" aria-label="Exibição do mapa">
          <button
            type="button"
            className={exibirBairros ? "active" : ""}
            onClick={() => setExibirBairros(true)}
          >
            Bairros (0 ocorrências)
          </button>
          <button
            type="button"
            className={!exibirBairros ? "active" : ""}
            onClick={() => setExibirBairros(false)}
          >
            Mapa liso
          </button>
        </div>
      </header>

      {avisoVerTodas && (
        <div className="toast" role="status">
          <span>{avisoVerTodas}</span>
          <button type="button" onClick={() => setAvisoVerTodas("")} aria-label="Fechar aviso">
            ✕
          </button>
        </div>
      )}

      <main className="page-wrap">
        <MapaCalor
          chamar={chamarSemDadosFicticios}
          onVerTodas={handleVerTodas}
          exibirBairros={exibirBairros}
        />
      </main>
    </div>
  );
}
