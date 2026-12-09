import { useEffect, useRef, useState } from "react";
import "./Formulario.css";
import { useIdioma } from "./i18n.js";

const CATS = {
  obras: ["Obras e infraestrutura", "#f0643c"],
  serv: ["Serviços Urbanos", "#cfcfcf"],
  saude: ["Saúde e Assistência", "#34d399"],
  defesa: ["Defesa civil e alertas", "#3b82f6"],
  eventos: ["Eventos e Cultura", "#e5e5e5"],
};

const BAIRROS = {
  Canoas: ["Mathias Velho", "Niterói", "Igara", "Estância Velha", "Centro"],
  "Porto Alegre": ["Centro Histórico", "Cidade Baixa"],
};

const extrairLocal = (a = {}) => ({
  bairro: a.suburb || a.neighbourhood || a.quarter || a.city_district || "",
  cidade: a.city || a.town || a.municipality || a.village || "",
});

const norm = (t) =>
  String(t || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

function Formulario({
  isOpen,
  onClose,
  setMarcadorTemporario,
  onSalvarOcorrencia,
  marcadorTemporario,
}) {
  const { t } = useIdioma();
  const [nome, setNome] = useState("");
  const [titulo, setTitulo] = useState("");
  const [oculto, setOculto] = useState(false);
  const [local, setLocal] = useState("");
  const [data, setData] = useState("");
  const [tipo, setTipo] = useState("");
  const [desc, setDesc] = useState("");
  const [fonte, setFonte] = useState("");
  const [imagem, setImagem] = useState("");
  const [enderecoLocalizado, setEnderecoLocalizado] = useState("");

  // Evita uma nova busca quando o endereço veio do arraste do mapa
  const ignorarProximaBusca = useRef(false);

  // Busca automaticamente o endereço digitado
  useEffect(() => {
    const endereco = local.trim();

    if (!isOpen || endereco.length < 5) {
      return;
    }

    // O endereço foi atualizado pela busca reversa do mapa
    if (ignorarProximaBusca.current) {
      ignorarProximaBusca.current = false;
      return;
    }

    const controller = new AbortController();

    const temporizador = setTimeout(async () => {
      try {
        const query = encodeURIComponent(
          `${endereco}, Canoas, RS, Brasil`
        );

        const resposta = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${query}&limit=1&countrycodes=br&addressdetails=1`,
          { signal: controller.signal }
        );

        if (!resposta.ok) {
          throw new Error("Falha ao buscar endereço.");
        }

        const dados = await resposta.json();

        if (dados.length > 0) {
          const coords = {
            lat: Number(dados[0].lat),
            lng: Number(dados[0].lon),
            endereco: dados[0].display_name,
            ...extrairLocal(dados[0].address),
            local: endereco,
            origem: "busca",
          };

          if (
            Number.isFinite(coords.lat) &&
            Number.isFinite(coords.lng)
          ) {
            setMarcadorTemporario?.(coords);
            setEnderecoLocalizado(endereco);
          } else {
            setEnderecoLocalizado("");
          }
        } else {
          setEnderecoLocalizado("");
        }
      } catch (erro) {
        if (erro.name !== "AbortError") {
          console.error("Erro ao buscar endereço:", erro);
          setEnderecoLocalizado("");
        }
      }
    }, 1000);

    return () => {
      clearTimeout(temporizador);
      controller.abort();
    };
  }, [local, isOpen, setMarcadorTemporario]);

  // Atualiza o campo Local quando o marcador é arrastado
  useEffect(() => {
    if (
      marcadorTemporario?.origem === "arraste" &&
      marcadorTemporario.local
    ) {
      const novoLocal = marcadorTemporario.local;

      ignorarProximaBusca.current = true;

      setLocal(novoLocal);
      setEnderecoLocalizado(novoLocal);
    }
  }, [marcadorTemporario]);

  function alterarLocal(valor) {
    setLocal(valor);
    setEnderecoLocalizado("");

    // Se o campo foi apagado, remove o marcador antigo
    if (valor.trim().length < 5) {
      setMarcadorTemporario?.(null);
    }
  }

  async function enviarFormulario(event) {
    event.preventDefault();

    if (!titulo.trim()) {
      alert(t("f.errTitle"));
      return;
    }

    if (!tipo) {
      alert(t("f.errType"));
      return;
    }

    if (!desc.trim()) {
      alert(t("f.errDesc"));
      return;
    }

    if (
      !marcadorTemporario ||
      !Number.isFinite(Number(marcadorTemporario.lat)) ||
      !Number.isFinite(Number(marcadorTemporario.lng)) ||
      norm(enderecoLocalizado) !== norm(local)
    ) {
      alert(
        t("f.errLoc")
      );
      return;
    }

    const loc = local.trim();

    // Usa o bairro/cidade vindos da localização (busca ou arraste no mapa)
    const bairro =
      marcadorTemporario.bairro ||
      Object.values(BAIRROS)
        .flat()
        .find((b) => norm(loc).includes(norm(b))) ||
      "Centro";

    const cidade =
      marcadorTemporario.cidade ||
      Object.keys(BAIRROS).find((c) =>
        BAIRROS[c].includes(bairro)
      ) ||
      "Canoas";

    const novaOcorrencia = {
      id: Date.now(),
      nome: nome.trim() || "Usuário",
      oculto,
      titulo: titulo.trim(),
      local: loc,
      lat: Number(marcadorTemporario.lat),
      lng: Number(marcadorTemporario.lng),
      endereco: marcadorTemporario.endereco || loc,
      tipo,
      cidade,
      bairro,
      ts: data ? new Date(data).getTime() : Date.now(),
      desc: desc.trim(),
      fonte: fonte.trim(),
      imagem,
      statusModeracao: "Em análise",
      mine: true,
      comments: [],
    };

    // O App devolve false se o servidor recusar; nesse caso mantemos o formulário preenchido.
    const salvou = await onSalvarOcorrencia(novaOcorrencia);
    if (salvou === false) return;

    limparCampos();
    onClose();
  }

  function limparCampos() {
    setNome("");
    setTitulo("");
    setOculto(false);
    setLocal("");
    setData("");
    setTipo("");
    setDesc("");
    setFonte("");
    setImagem("");
    const campoImagem = document.getElementById("imagem");
    if (campoImagem) campoImagem.value = "";
    setEnderecoLocalizado("");
    ignorarProximaBusca.current = false;
    setMarcadorTemporario?.(null);
  }

  return (
    <>
      {isOpen && (
        <div className="drawer-overlay" />
      )}

      <aside className={`drawer-container ${isOpen ? "open" : ""}`}>
        <button
          type="button"
          className="back-btn"
          onClick={onClose}
        >
          {t("f.back")}
        </button>

        <form
          className="form-ocorrencia"
          onSubmit={enviarFormulario}
        >
          <h2>{t("f.title")}</h2>

          <label htmlFor="nome">{t("f.name")}</label>

          <input
            id="nome"
            className="f"
            type="text"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder={t("f.yourName")}
          />

          <div className="hide">
            <span>{t("f.hideName")}</span>

            <button
              type="button"
              className={"tgl" + (oculto ? " on" : "")}
              onClick={() => setOculto(!oculto)}
              aria-label={t("f.hideNameAria")}
            />
          </div>

          <label htmlFor="titulo">{t("f.titleField")}</label>

          <input
            id="titulo"
            className="f"
            type="text"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder={t("f.titlePh")}
            maxLength={80}
            required
          />

          <label htmlFor="local">{t("f.place")}</label>

          <input
            id="local"
            className="f"
            type="text"
            value={local}
            onChange={(e) => alterarLocal(e.target.value)}
            placeholder={t("f.placePh")}
            required
          />

          <small className="ajuda-local">
            {t("f.placeHelp")}
          </small>

          {local.trim().length >= 5 && (
            <div className="local-encontrado">
              {norm(enderecoLocalizado) === norm(local) &&
              marcadorTemporario ? (
                <span>{t("f.located")}</span>
              ) : (
                <span>{t("f.locating")}</span>
              )}
            </div>
          )}

          <label htmlFor="data">{t("f.date")}</label>

          <input
            id="data"
            className="f"
            type="datetime-local"
            value={data}
            onChange={(e) => setData(e.target.value)}
          />

          <div className="lbl">
            {t("f.pickType")}
          </div>

          <div className="types">
            {Object.entries(CATS).map(([k, [n, c]]) => (
              <button
                key={k}
                type="button"
                className={"chip" + (tipo === k ? " sel" : "")}
                style={{ color: c, borderColor: c }}
                onClick={() => setTipo(k)}
              >
                {t("cat." + k)}
              </button>
            ))}
          </div>

          <label htmlFor="descricao">{t("f.desc")}</label>

          <textarea
            id="descricao"
            className="f"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder={t("f.descPh")}
            required
          />

          <label htmlFor="imagem">
            {t("f.image")}
          </label>

          <input
            id="imagem"
            className="f"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(evento) => {
              const arquivo = evento.target.files?.[0];
              if (!arquivo) { setImagem(""); return; }
              if (!arquivo.type.startsWith("image/")) {
                alert("Selecione um arquivo de imagem válido.");
                evento.target.value = "";
                return;
              }
              if (arquivo.size > 1024 * 1024) {
                alert("A imagem deve ter no máximo 1 MB.");
                evento.target.value = "";
                setImagem("");
                return;
              }
              const leitor = new FileReader();
              leitor.onload = () => setImagem(String(leitor.result || ""));
              leitor.onerror = () => alert("Não foi possível carregar a imagem.");
              leitor.readAsDataURL(arquivo);
            }}
          />
          {imagem && (
            <div className="form-imagem-preview">
              <img src={imagem} alt="Pré-visualização da ocorrência" />
              <button type="button" onClick={() => {
                setImagem("");
                const campo = document.getElementById("imagem");
                if (campo) campo.value = "";
              }}>Remover imagem</button>
            </div>
          )}

          <label htmlFor="fonte">{t("f.source")}</label>

          <input
            id="fonte"
            className="f"
            type="text"
            value={fonte}
            onChange={(e) => setFonte(e.target.value)}
            placeholder={t("f.sourcePh")}
          />

          <div className="note">
            {t("f.note")}
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={limparCampos}
            >
              {t("f.delete")}
            </button>

            <button
              type="submit"
              className="btn-primary"
            >
              {t("f.submit")}
            </button>
          </div>
        </form>
      </aside>
    </>
  );
}

export default Formulario;
