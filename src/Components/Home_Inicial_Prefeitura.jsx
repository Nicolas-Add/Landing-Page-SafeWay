import { useState } from "react";
import "./Home_Inicial_Prefeitura.css";
import DemoPainelPrefeitura from "./DemoPainelPrefeitura.jsx";

const inicial = {
  nome: "",
  cidade: "",
  cnpj: "",
  telefone: "",
  email: "",
  senha: "",
  confirmarSenha: "",
};

export default function HomeInicialPrefeitura({ onVoltar, onCadastrar, erro, enviando }) {
  const [etapa, setEtapa] = useState("inicio");
  const [dados, setDados] = useState(inicial);

  const alterar = (campo) => (evento) =>
    setDados((anterior) => ({ ...anterior, [campo]: evento.target.value }));

  const enviar = (evento) => {
    evento.preventDefault();
    onCadastrar?.(dados);
  };

  if (etapa === "cadastro") {
    return (
      <section className="hip-pref hip-pref-cadastro">
        <button className="hip-voltar" type="button" onClick={() => setEtapa("inicio")}>
          ← Voltar
        </button>
        <span className="hip-selo">SAFEWAY • PREFEITURAS</span>
        <h1>Cadastre sua prefeitura</h1>
        <p className="hip-intro">
          Informe os dados institucionais para criar o acesso ao painel municipal.
        </p>

        <form className="hip-form" onSubmit={enviar}>
          <label>
            Nome da prefeitura
            <input value={dados.nome} onChange={alterar("nome")} placeholder="Ex.: Prefeitura de Canoas" required />
          </label>
          <label>
            Cidade
            <input value={dados.cidade} onChange={alterar("cidade")} placeholder="Nome do município" required />
          </label>
          <div className="hip-form-linha">
            <label>
              CNPJ
              <input value={dados.cnpj} onChange={alterar("cnpj")} placeholder="00.000.000/0000-00" required />
            </label>
            <label>
              Telefone
              <input value={dados.telefone} onChange={alterar("telefone")} placeholder="(00) 00000-0000" required />
            </label>
          </div>
          <label>
            E-mail institucional
            <input type="email" value={dados.email} onChange={alterar("email")} placeholder="contato@prefeitura.gov.br" required />
          </label>
          <div className="hip-form-linha">
            <label>
              Senha
              <input type="password" value={dados.senha} onChange={alterar("senha")} placeholder="Mínimo de 6 caracteres" minLength={6} required />
            </label>
            <label>
              Confirmar senha
              <input type="password" value={dados.confirmarSenha} onChange={alterar("confirmarSenha")} placeholder="Repita a senha" required />
            </label>
          </div>
          {erro && <p className="hip-erro" role="alert">{erro}</p>}
          <button className="hip-botao-principal" type="submit" disabled={enviando}>
            {enviando ? "Cadastrando..." : "Concluir cadastro"}
          </button>
          <p className="hip-nota">
            Cadastro demonstrativo: os dados ficam armazenados neste navegador. A validação institucional deverá ser conectada ao back-end.
          </p>
        </form>
      </section>
    );
  }

  return (
    <section className="hip-pref">
      <button className="hip-voltar" type="button" onClick={onVoltar}>← Voltar ao login</button>

      <header className="hip-hero">
        <span className="hip-selo">GESTÃO PÚBLICA • CIDADES MAIS CONECTADAS</span>
        <h1>Uma cidade melhor começa com a participação de todos.</h1>
        <p>
          O SafeWay aproxima cidadãos e prefeitura para facilitar o registro,
          o acompanhamento e a visualização de ocorrências urbanas.
        </p>
        <div className="hip-hero-acoes">
          <button className="hip-botao-principal" type="button" onClick={() => setEtapa("cadastro")}>
            Cadastrar minha prefeitura <span aria-hidden="true">→</span>
          </button>
          <button className="hip-botao-demo" type="button" onClick={() => document.getElementById("demonstracao-painel")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            Conhecer o painel <span aria-hidden="true">↓</span>
          </button>
        </div>
      </header>

      <section className="hip-quem">
        <div>
          <span className="hip-selo">CONHEÇA O SAFEWAY</span>
          <h2>Quem Somos?</h2>
        </div>
        <p>
          Somos uma plataforma de participação cidadã que conecta a população
          à gestão municipal. Por meio de um mapa interativo e de registros
          colaborativos, o SafeWay ajuda a prefeitura a visualizar problemas
          da cidade, acompanhar demandas e organizar informações para apoiar
          a tomada de decisões.
        </p>
      </section>

      <section className="hip-funcionalidades">
        <div className="hip-secao-titulo">
          <span className="hip-selo">PAINEL MUNICIPAL</span>
          <h2>O que sua prefeitura poderá acompanhar?</h2>
          <p>Informações organizadas para apoiar o planejamento e o acompanhamento da cidade.</p>
        </div>

        <div className="hip-cards">
          <article className="hip-card">
            <span className="hip-icone">▦</span>
            <h3>Dashboard de ocorrências</h3>
            <p>Visualize indicadores gerais, registros, ocorrências solucionadas e demandas em aberto.</p>
          </article>
          <article className="hip-card">
            <span className="hip-icone">⌖</span>
            <h3>Mapa de calor</h3>
            <p>Identifique regiões com maior concentração de ocorrências e observe sua distribuição geográfica.</p>
          </article>
          <article className="hip-card">
            <span className="hip-icone">▤</span>
            <h3>Relatórios por categoria e bairro</h3>
            <p>Compare os registros por tipo de ocorrência, bairro e período para apoiar prioridades.</p>
          </article>
          <article className="hip-card">
            <span className="hip-icone">✓</span>
            <h3>Acompanhamento</h3>
            <p>Consulte os registros recentes e acompanhe a situação das ocorrências cadastradas.</p>
          </article>
        </div>
      </section>

      <DemoPainelPrefeitura />

      <section className="hip-cta">
        <h2>Sua cidade pode fazer parte dessa conexão.</h2>
        <p>Crie o acesso institucional e conheça o painel de gestão municipal do SafeWay.</p>
        <button className="hip-botao-principal" type="button" onClick={() => setEtapa("cadastro")}>
          Cadastrar prefeitura <span aria-hidden="true">→</span>
        </button>
      </section>
      <p className="hip-rodape">SafeWay • Conectando cidadãos e gestão pública</p>
    </section>
  );
}
