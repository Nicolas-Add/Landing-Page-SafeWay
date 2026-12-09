import { useState } from "react";
import { MapContainer, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "./Login.css";
import HomeInicialPrefeitura from "./Home_Inicial_Prefeitura.jsx";
import logo from "../assets/Logo SafeWay.png";

/**
 * Tela de acesso do SafeWay, em duas telas separadas (conforme os protótipos):
 *   - "Fazer Login": Nome (ou email) + Senha. Só entra quem já tem cadastro.
 *   - "Cadastre-se": Nome, Email, Data de Nascimento, Senha e Confirmar Senha.
 *
 * As contas ficam em localStorage ("sw-contas"), com a senha guardada como hash.
 * É uma solução de demonstração: para produção, mover para uma API/backend.
 *
 * <SafeWayLogin onLogin={(user) => ...} />
 * user = { nome, email, nasc, receberEmail, provider: "email" | "guest" }
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const today = () => new Date().toISOString().slice(0, 10);
const norm = (t) =>
  String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

function lerContas() {
  try {
    const lista = JSON.parse(localStorage.getItem("sw-contas") || "[]");
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function salvarContas(contas) {
  try { localStorage.setItem("sw-contas", JSON.stringify(contas)); } catch { /* sem armazenamento */ }
}

async function hashSenha(email, senha) {
  const texto = `${String(email).trim().toLowerCase()}:${senha}`;
  if (globalThis.crypto?.subtle) {
    const bytes = new TextEncoder().encode(texto);
    const resumo = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(resumo)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  return "b64:" + btoa(unescape(encodeURIComponent(texto)));
}

function validarCadastro(f, contas) {
  const e = {};
  if (f.nome.trim().length < 2) e.nome = "Digite seu nome.";
  if (!EMAIL_RE.test(f.email.trim())) e.email = "Digite um email válido, como nome@email.com.";
  else if (contas.some((c) => c.email.toLowerCase() === f.email.trim().toLowerCase()))
    e.email = "Este email já está cadastrado. Faça login.";
  if (!f.nasc) e.nasc = "Informe sua data de nascimento.";
  else if (f.nasc > today() || f.nasc < "1900-01-01") e.nasc = "Use uma data de nascimento válida.";
  if (f.senha.length < 6) e.senha = "A senha deve ter pelo menos 6 caracteres.";
  if (f.confirmar !== f.senha) e.confirmar = "As senhas não são iguais.";
  return e;
}

function Mapa() {
  return (
    <div className="swl-mapa" aria-hidden="true">
      <MapContainer
        center={[-29.9177, -51.1832]}
        zoom={14}
        zoomControl={false}
        dragging={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        touchZoom={false}
        keyboard={false}
        attributionControl={false}
        className="swl-mapa-leaflet"
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      </MapContainer>
      <div className="swl-mapa-vidro" />
      <small className="swl-mapa-credito">© OpenStreetMap</small>
    </div>
  );
}

export default function SafeWayLogin({ onLogin }) {
  const [modo, setModo] = useState("login"); // "login" | "cadastro" | "prefeitura"
  const [erroPrefeitura, setErroPrefeitura] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Login
  const [lg, setLg] = useState({ id: "", senha: "" });
  const [erroLogin, setErroLogin] = useState("");

  // Cadastro
  const [f, setF] = useState({ nome: "", email: "", nasc: "", senha: "", confirmar: "", receberEmail: true });
  const [err, setErr] = useState({});
  const [touched, setTouched] = useState({});
  const [aviso, setAviso] = useState("");

  const trocarModo = (novo) => {
    setModo(novo);
    setErroLogin("");
    setErr({});
    setTouched({});
    setAviso("");
  };

  const concluir = (u) => {
    try { localStorage.setItem("sw-user", JSON.stringify(u)); } catch { /* sem armazenamento */ }
    onLogin?.(u);
  };

  /* ---------- Login ---------- */
  const entrar = async (ev) => {
    ev.preventDefault();
    setAviso("");
    const id = lg.id.trim();
    if (!id || !lg.senha) {
      setErroLogin("Preencha o nome e a senha.");
      return;
    }
    setEnviando(true);
    const contas = lerContas();
    const candidatas = contas.filter(
      (c) => norm(c.nome) === norm(id) || c.email.toLowerCase() === id.toLowerCase()
    );
    if (!candidatas.length) {
      setEnviando(false);
      setErroLogin("Não encontramos essa conta. Cadastre-se para entrar.");
      return;
    }
    let conta = null;
    for (const c of candidatas) {
      if ((await hashSenha(c.email, lg.senha)) === c.senhaHash) { conta = c; break; }
    }
    setEnviando(false);
    if (!conta) {
      setErroLogin("Nome ou senha incorretos.");
      return;
    }
    setErroLogin("");
    concluir({
      nome: conta.nome,
      email: conta.email,
      nasc: conta.nasc,
      receberEmail: conta.receberEmail,
      provider: "email",
      role: conta.role || "user",
      prefeitura: conta.prefeitura || null,
    });
  };

  /* ---------- Cadastro ---------- */
  const set = (k) => (e) => {
    const next = { ...f, [k]: e.target.value };
    setF(next);
    if (touched[k]) setErr(validarCadastro(next, lerContas()));
  };
  const blur = (k) => () => {
    setTouched({ ...touched, [k]: true });
    setErr(validarCadastro(f, lerContas()));
  };
  const campo = (k) => ({
    value: f[k],
    onChange: set(k),
    onBlur: blur(k),
    "aria-invalid": !!(touched[k] && err[k]),
    "aria-describedby": touched[k] && err[k] ? `err-${k}` : undefined,
  });
  const Erro = ({ k }) =>
    touched[k] && err[k] ? <div className="err" id={`err-${k}`} role="alert">{err[k]}</div> : null;

  const cadastrar = async (ev) => {
    ev.preventDefault();
    const contas = lerContas();
    const e = validarCadastro(f, contas);
    setErr(e);
    setTouched({ nome: true, email: true, nasc: true, senha: true, confirmar: true });
    if (Object.keys(e).length) return;
    setEnviando(true);
    const email = f.email.trim();
    const conta = {
      nome: f.nome.trim(),
      email,
      nasc: f.nasc,
      receberEmail: f.receberEmail,
      senhaHash: await hashSenha(email, f.senha),
    };
    salvarContas([...contas, conta]);
    setEnviando(false);
    concluir({
      nome: conta.nome,
      email: conta.email,
      nasc: conta.nasc,
      receberEmail: conta.receberEmail,
      provider: "email",
    });
  };

  /* ---------- Cadastro de prefeitura ---------- */
  const cadastrarPrefeitura = async (dados) => {
    const contas = lerContas();
    const email = dados.email.trim().toLowerCase();

    if (!dados.nome.trim() || !dados.cidade.trim() || !dados.cnpj.trim() || !dados.telefone.trim()) {
      setErroPrefeitura("Preencha todos os dados da prefeitura.");
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setErroPrefeitura("Informe um e-mail válido.");
      return;
    }
    if (dados.senha.length < 6) {
      setErroPrefeitura("A senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (dados.senha !== dados.confirmarSenha) {
      setErroPrefeitura("As senhas não coincidem.");
      return;
    }
    if (contas.some((c) => String(c.email).toLowerCase() === email)) {
      setErroPrefeitura("Este e-mail já possui cadastro.");
      return;
    }

    setEnviando(true);
    const conta = {
      nome: dados.nome.trim(),
      email,
      nasc: "",
      receberEmail: false,
      senhaHash: await hashSenha(email, dados.senha),
      role: "prefeitura",
      prefeitura: {
        nome: dados.nome.trim(),
        cidade: dados.cidade.trim(),
        cnpj: dados.cnpj.trim(),
        telefone: dados.telefone.trim(),
      },
    };
    salvarContas([...contas, conta]);
    setEnviando(false);
    setErroPrefeitura("");
    concluir({
      nome: conta.nome,
      email: conta.email,
      provider: "email",
      role: "prefeitura",
      prefeitura: conta.prefeitura,
    });
  };

  /* ---------- Extras ---------- */
  const visitante = () => onLogin?.({ guest: true, nome: "Visitante", provider: "guest" });
  // O acesso com Google exige a integração real de OAuth; até lá, não libera ninguém.
  const google = () => {
    setErroLogin("");
    setAviso("O acesso com Google ainda não está disponível. Use o login com nome e senha.");
  };

  const botoesExtras = (
    <>
      <button type="button" className="swl-link" onClick={visitante}>Navegar sem Login</button>
      <button type="button" className="swl-pill swl-google" onClick={google}>
        Continuar com Google <b>G</b>
      </button>
      {aviso && <p className="swl-aviso" role="status">{aviso}</p>}
    </>
  );

  return (
    <div className="swl">
      <Mapa />

      <main className={`swl-painel ${modo === "prefeitura" ? "swl-painel-prefeitura" : ""}`}>
        <div className="swl-marca">
          <img src={logo} alt="" className="swl-logo" />
          <b>Safe<span>Way</span></b>
        </div>

        {modo === "prefeitura" ? (
          <div className="swl-prefeitura-fluxo">
            <HomeInicialPrefeitura
              onVoltar={() => { setErroPrefeitura(""); trocarModo("login"); }}
              onCadastrar={cadastrarPrefeitura}
              erro={erroPrefeitura}
              enviando={enviando}
            />
          </div>
        ) : modo === "login" ? (
          <form className="swl-form swl-form-login" onSubmit={entrar} noValidate>
            <h1>Fazer Login</h1>

            <input
              className="swl-campo"
              type="text"
              placeholder="Nome:"
              aria-label="Nome ou email"
              autoComplete="username"
              value={lg.id}
              onChange={(e) => setLg({ ...lg, id: e.target.value })}
            />
            <input
              className="swl-campo"
              type="password"
              placeholder="Senha:"
              aria-label="Senha"
              autoComplete="current-password"
              value={lg.senha}
              onChange={(e) => setLg({ ...lg, senha: e.target.value })}
            />
            {erroLogin && <div className="err" role="alert">{erroLogin}</div>}

            <button type="submit" className="swl-pill swl-enviar" disabled={enviando}>
              {enviando ? "Entrando..." : "Entrar"}
            </button>

            <div className="swl-ou" />
            {botoesExtras}

            <p className="swl-troca">
              Ainda não tem conta?{" "}
              <button type="button" onClick={() => trocarModo("cadastro")}>Cadastre-se</button>
            </p>
            <button type="button" className="swl-prefeitura-link" onClick={() => trocarModo("prefeitura")}>
              Cadastrar uma prefeitura
            </button>
          </form>
        ) : (
          <form className="swl-form swl-form-cadastro" onSubmit={cadastrar} noValidate>
            <h1>Cadastre-se</h1>

            <div className="swl-grade">
              <div className="swl-fld">
                <input className="swl-campo" type="text" placeholder="Nome:" aria-label="Nome" autoComplete="name" {...campo("nome")} />
                <Erro k="nome" />
              </div>
              <div className="swl-fld">
                <input className="swl-campo" type="email" placeholder="Email:" aria-label="Email" autoComplete="email" {...campo("email")} />
                <Erro k="email" />
              </div>
              <div className="swl-fld swl-fld-data">
                <label className="swl-campo swl-data">
                  <span>Data de Nascimento:</span>
                  <input type="date" max={today()} autoComplete="bday" {...campo("nasc")} />
                </label>
                <Erro k="nasc" />
              </div>
            </div>

            <div className="swl-ou swl-ou-largo" />

            <div className="swl-grade">
              <div className="swl-fld">
                <input className="swl-campo" type="password" placeholder="Senha:" aria-label="Senha" autoComplete="new-password" {...campo("senha")} />
                <Erro k="senha" />
              </div>
              <div className="swl-fld">
                <input className="swl-campo" type="password" placeholder="Confirmar Senha:" aria-label="Confirmar senha" autoComplete="new-password" {...campo("confirmar")} />
                <Erro k="confirmar" />
              </div>
            </div>

            <div className="swl-email">
              <span id="swl-mail-lbl">Receber email para ocorrências perto de onde eu moro:</span>
              <button
                type="button"
                className={"swl-tgl" + (f.receberEmail ? " on" : "")}
                role="switch"
                aria-checked={f.receberEmail}
                aria-labelledby="swl-mail-lbl"
                onClick={() => setF({ ...f, receberEmail: !f.receberEmail })}
              />
            </div>

            <button type="submit" className="swl-pill swl-enviar" disabled={enviando}>
              {enviando ? "Cadastrando..." : "Cadastrar"}
            </button>

            {botoesExtras}

            <p className="swl-troca">
              Já tem conta?{" "}
              <button type="button" onClick={() => trocarModo("login")}>Fazer Login</button>
            </p>
          </form>
        )}
      </main>
    </div>
  );
}
