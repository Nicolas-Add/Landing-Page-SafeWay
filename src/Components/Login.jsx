import { useState } from "react";
import { MapContainer, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "./Login.css";
import logo from "../assets/Logo SafeWay.png";
import { api, salvarToken } from "../api.js";
import HomeInicialPrefeitura from "./Home_Inicial_Prefeitura.jsx";

/**
 * Tela de acesso do SafeWay, em telas separadas (conforme os protótipos):
 *   - "Fazer Login": Nome (ou email) + Senha. Só entra quem já tem cadastro.
 *   - "Cadastre-se": Nome, Email, Data de Nascimento, Senha e Confirmar Senha.
 *   - "Cadastrar Prefeitura": Nome, CNPJ, Telefone, Cidade, Email e Senha.
 *
 * As contas ficam no PostgreSQL (API Java em /api) e a senha é guardada com hash
 * no servidor. O navegador só guarda o token de sessão.
 *
 * <SafeWayLogin onLogin={(usuario) => ...} />
 * usuario = objeto devolvido pela API (id, nome, email, role, prefeitura...) ou { guest: true }
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const today = () => new Date().toISOString().slice(0, 10);
const soDigitos = (v) => String(v || "").replace(/\D/g, "");

function cnpjValido(valor) {
  const d = soDigitos(valor);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const digito = (pesos) => {
    const soma = pesos.reduce((s, p, i) => s + Number(d[i]) * p, 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return digito([5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === Number(d[12]) &&
    digito([6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === Number(d[13]);
}

const mascaraCnpj = (v) => {
  const d = soDigitos(v).slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
};

const mascaraTelefone = (v) => {
  const d = soDigitos(v).slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

// A checagem de email/CNPJ já cadastrados é feita pelo servidor (erro 409).
function validarCadastro(f, modo) {
  const e = {};
  if (modo === "prefeitura") {
    if (f.nome.trim().length < 3) e.nome = "Digite o nome da prefeitura.";
    if (!cnpjValido(f.cnpj)) e.cnpj = "Digite um CNPJ válido.";
    const tel = soDigitos(f.telefone);
    if (tel.length < 10 || tel.length > 11) e.telefone = "Informe o telefone com DDD.";
    if (f.cidade.trim().length < 2) e.cidade = "Informe a cidade.";
  } else {
    if (f.nome.trim().length < 2) e.nome = "Digite seu nome.";
    if (!f.nasc) e.nasc = "Informe sua data de nascimento.";
    else if (f.nasc > today() || f.nasc < "1900-01-01") e.nasc = "Use uma data de nascimento válida.";
  }
  if (!EMAIL_RE.test(f.email.trim())) e.email = "Digite um email válido, como nome@email.com.";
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
  const [mostrarHomePrefeitura, setMostrarHomePrefeitura] = useState(false);
  const [enviando, setEnviando] = useState(false);

  // Login
  const [lg, setLg] = useState({ id: "", senha: "" });
  const [erroLogin, setErroLogin] = useState("");

  // Cadastro
  const FORM_VAZIO = { nome: "", email: "", nasc: "", senha: "", confirmar: "", receberEmail: true, cnpj: "", telefone: "", cidade: "" };
  const [f, setF] = useState(FORM_VAZIO);
  const [err, setErr] = useState({});
  const [touched, setTouched] = useState({});
  const [aviso, setAviso] = useState("");
  const [erroForm, setErroForm] = useState("");

  const trocarModo = (novo) => {
    setModo(novo);
    setErroLogin("");
    setErroForm("");
    setF(FORM_VAZIO);
    setErr({});
    setTouched({});
    setAviso("");
  };

  // Guarda o token de sessão e entrega o usuário (vindo do banco) ao App.
  const concluir = (resposta) => {
    salvarToken(resposta.token);
    onLogin?.(resposta.usuario);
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
    try {
      const resposta = await api.login(id, lg.senha);
      setErroLogin("");
      concluir(resposta);
    } catch (erro) {
      setErroLogin(erro.message);
    } finally {
      setEnviando(false);
    }
  };

  /* ---------- Cadastro ---------- */
  const MASCARAS = { cnpj: mascaraCnpj, telefone: mascaraTelefone };
  const set = (k) => (e) => {
    const valor = MASCARAS[k] ? MASCARAS[k](e.target.value) : e.target.value;
    const next = { ...f, [k]: valor };
    setF(next);
    setErroForm("");
    if (touched[k]) setErr(validarCadastro(next, modo));
  };
  const blur = (k) => () => {
    setTouched({ ...touched, [k]: true });
    setErr(validarCadastro(f, modo));
  };
  const campo = (k) => ({
    value: f[k],
    onChange: set(k),
    onBlur: blur(k),
    "aria-invalid": !!(touched[k] && err[k]),
    "aria-describedby": touched[k] && err[k] ? `err-${k}` : undefined,
  });
  const mostrarErro = (k) =>
    touched[k] && err[k] ? <div className="err" id={`err-${k}`} role="alert">{err[k]}</div> : null;

  const cadastrar = async (ev) => {
    ev.preventDefault();
    const e = validarCadastro(f, modo);
    setErr(e);
    setTouched({ nome: true, email: true, nasc: true, senha: true, confirmar: true, cnpj: true, telefone: true, cidade: true });
    if (Object.keys(e).length) return;
    setEnviando(true);
    setErroForm("");
    try {
      const resposta = modo === "prefeitura"
        ? await api.registrarPrefeitura({
            nome: f.nome.trim(),
            cnpj: soDigitos(f.cnpj),
            telefone: soDigitos(f.telefone),
            cidade: f.cidade.trim(),
            email: f.email.trim(),
            senha: f.senha,
          })
        : await api.registrar({
            nome: f.nome.trim(),
            email: f.email.trim(),
            nasc: f.nasc,
            senha: f.senha,
            receberEmail: f.receberEmail,
          });
      concluir(resposta);
    } catch (erro) {
      setErroForm(erro.message);
    } finally {
      setEnviando(false);
    }
  };

  /* ---------- Extras ---------- */
  const visitante = () => onLogin?.({ guest: true, nome: "Visitante", provider: "guest" });
  // O acesso com Google exige a integração real de OAuth; até lá, não libera ninguém.
  const google = () => {
    setErroLogin("");
    setAviso("O acesso com Google ainda não está disponível. Use o login com nome e senha.");
  };

  if (mostrarHomePrefeitura) {
    return (
      <HomeInicialPrefeitura
        onVoltar={() => setMostrarHomePrefeitura(false)}
        onCadastrar={(dados) => {
          setF({
            ...FORM_VAZIO,
            nome: dados.nome,
            cidade: dados.cidade,
            cnpj: mascaraCnpj(dados.cnpj),
            telefone: mascaraTelefone(dados.telefone),
            email: dados.email,
            senha: dados.senha,
            confirmar: dados.confirmarSenha,
          });
          setModo("prefeitura");
          setErr({});
          setTouched({});
          setErroForm("");
          setMostrarHomePrefeitura(false);
        }}
      />
    );
  }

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

      <main className="swl-painel">
        <div className="swl-marca">
          <img src={logo} alt="" className="swl-logo" />
          <b>Safe<span>Way</span></b>
        </div>

        {modo === "login" ? (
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
          </form>
        ) : modo === "prefeitura" ? (
          <form className="swl-form swl-form-cadastro swl-form-prefeitura" onSubmit={cadastrar} noValidate>
            <h1>Cadastrar Prefeitura</h1>

            <div className="swl-grade">
              <div className="swl-fld">
                <input className="swl-campo" type="text" placeholder="Nome da Prefeitura:" aria-label="Nome da prefeitura" autoComplete="organization" {...campo("nome")} />
                {mostrarErro("nome")}
              </div>
              <div className="swl-fld">
                <input className="swl-campo" type="text" inputMode="numeric" placeholder="CNPJ:" aria-label="CNPJ" autoComplete="off" {...campo("cnpj")} />
                {mostrarErro("cnpj")}
              </div>
              <div className="swl-fld">
                <input className="swl-campo" type="tel" placeholder="Telefone:" aria-label="Telefone" autoComplete="tel" {...campo("telefone")} />
                {mostrarErro("telefone")}
              </div>
              <div className="swl-fld">
                <input className="swl-campo" type="text" list="swl-cidades" placeholder="Cidade:" aria-label="Cidade" autoComplete="off" {...campo("cidade")} />
                <datalist id="swl-cidades">
                  <option value="Canoas" />
                  <option value="Porto Alegre" />
                </datalist>
                {mostrarErro("cidade")}
              </div>
              <div className="swl-fld" style={{ gridColumn: "1 / -1" }}>
                <input className="swl-campo" type="email" placeholder="Email de acesso:" aria-label="Email de acesso" autoComplete="email" {...campo("email")} />
                {mostrarErro("email")}
              </div>
            </div>

            <div className="swl-ou swl-ou-largo" />

            <div className="swl-grade">
              <div className="swl-fld">
                <input className="swl-campo" type="password" placeholder="Senha:" aria-label="Senha" autoComplete="new-password" {...campo("senha")} />
                {mostrarErro("senha")}
              </div>
              <div className="swl-fld">
                <input className="swl-campo" type="password" placeholder="Confirmar Senha:" aria-label="Confirmar senha" autoComplete="new-password" {...campo("confirmar")} />
                {mostrarErro("confirmar")}
              </div>
            </div>

            {erroForm && <div className="err" role="alert">{erroForm}</div>}

            <button type="submit" className="swl-pill swl-enviar" disabled={enviando}>
              {enviando ? "Cadastrando..." : "Cadastrar Prefeitura"}
            </button>

            <button type="button" className="swl-link" onClick={() => trocarModo("cadastro")}>
              Voltar ao cadastro de cidadão
            </button>

            <p className="swl-troca">
              Já tem conta?{" "}
              <button type="button" onClick={() => trocarModo("login")}>Fazer Login</button>
            </p>
          </form>
        ) : (
          <form className="swl-form swl-form-cadastro" onSubmit={cadastrar} noValidate>
            <h1>Cadastre-se</h1>

            <div className="swl-grade">
              <div className="swl-fld">
                <input className="swl-campo" type="text" placeholder="Nome:" aria-label="Nome" autoComplete="name" {...campo("nome")} />
                {mostrarErro("nome")}
              </div>
              <div className="swl-fld">
                <input className="swl-campo" type="email" placeholder="Email:" aria-label="Email" autoComplete="email" {...campo("email")} />
                {mostrarErro("email")}
              </div>
              <div className="swl-fld swl-fld-data">
                <label className="swl-campo swl-data">
                  <span>Data de Nascimento:</span>
                  <input type="date" max={today()} autoComplete="bday" {...campo("nasc")} />
                </label>
                {mostrarErro("nasc")}
              </div>
            </div>

            <div className="swl-ou swl-ou-largo" />

            <div className="swl-grade">
              <div className="swl-fld">
                <input className="swl-campo" type="password" placeholder="Senha:" aria-label="Senha" autoComplete="new-password" {...campo("senha")} />
                {mostrarErro("senha")}
              </div>
              <div className="swl-fld">
                <input className="swl-campo" type="password" placeholder="Confirmar Senha:" aria-label="Confirmar senha" autoComplete="new-password" {...campo("confirmar")} />
                {mostrarErro("confirmar")}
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

            {erroForm && <div className="err" role="alert">{erroForm}</div>}

            <button type="button" className="swl-link" onClick={() => setMostrarHomePrefeitura(true)}>
              Conheça a plataforma para prefeituras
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
