import { useEffect, useMemo, useState } from 'react';

import SafeWayLogin from './Login.jsx';
import Formulario from './Formulario.jsx';
import NavBar from './NavBar.jsx';
import Mapa from './Mapa.jsx';
import Mural from './Mural.jsx';
import Perfil from './Perfil.jsx';
import Moderacao from './Moderacao.jsx';
import SafeWayPainel from './SafeWayPainel.jsx';
import { IdiomaContext, criarT } from './i18n.js';
import { api, lerToken, salvarToken } from '../api.js';
import './tema.css';

// Abas que cada perfil pode abrir (a API também valida as permissões no servidor).
const ABAS_PERMITIDAS = {
  user: ['mapa', 'mural', 'perfil', 'bairro'],
  prefeitura: ['prefeitura', 'mapa', 'mural', 'perfil'],
  moderator: ['moderacao', 'perfil'],
  admin: ['moderacao', 'perfil'],
};
const abaInicial = (u) => (u?.role === 'prefeitura' ? 'prefeitura' : (u?.role === 'admin' || u?.role === 'moderator') ? 'moderacao' : 'mapa');
const normalizar = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// A foto de perfil não existe no modelo do banco; fica só neste navegador.
const lerFoto = (id) => { try { return localStorage.getItem(`sw-foto-${id}`) || null; } catch { return null; } };
const comFoto = (u) => (u && !u.guest ? { ...u, foto: lerFoto(u.id) } : u);

function App() {
  // O usuário vem do banco (API). O navegador guarda apenas o token de sessão.
  const [usuario, setUsuario] = useState(null);
  const [carregandoSessao, setCarregandoSessao] = useState(() => Boolean(lerToken()));
  const [usuariosCadastrados, setUsuariosCadastrados] = useState([]);
  const [abaAtiva, setAbaAtiva] = useState('mapa');

  // Restaura a sessão ao abrir o site
  useEffect(() => {
    if (!lerToken()) return;
    let ativo = true;
    api.eu()
      .then((u) => { if (ativo) { setUsuario(comFoto(u)); setAbaAtiva(abaInicial(u)); } })
      .catch((erro) => { if (!erro.rede) salvarToken(''); })
      .finally(() => { if (ativo) setCarregandoSessao(false); });
    return () => { ativo = false; };
  }, []);

  // Administrador: lista de contas para promover/remover moderadores
  useEffect(() => {
    if (usuario?.role !== 'admin') return;
    api.listarUsuarios().then(setUsuariosCadastrados).catch(() => {});
  }, [usuario?.role, usuario?.id]);

  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [marcadorTemporario, setMarcadorTemporario] = useState(null);
  const [busca, setBusca] = useState('');
  const [buscaEndereco, setBuscaEndereco] = useState(null);
  const [irParaBairro, setIrParaBairro] = useState(null);

  // Ocorrências vindas do PostgreSQL (atualizadas a cada 60 s e ao entrar).
  const [ocorrenciasSalvas, setOcorrenciasSalvas] = useState([]);
  const chaveSessao = usuario ? (usuario.id ?? 'visitante') : null;

  useEffect(() => {
    if (!chaveSessao) return;
    let ativo = true;
    const carregar = () => api.listarOcorrencias()
      .then((lista) => { if (ativo) setOcorrenciasSalvas(lista); })
      .catch((erro) => console.error('Não foi possível carregar as ocorrências:', erro));
    carregar();
    const intervalo = setInterval(carregar, 60000);
    return () => { ativo = false; clearInterval(intervalo); };
  }, [chaveSessao]);

  // A API não expõe o email dos autores: marcamos "é minha" comparando o id.
  const ocorrencias = useMemo(() => ocorrenciasSalvas.map((o) => ({
    ...o,
    usuarioEmail: usuario?.id != null && o.usuarioId === usuario.id ? usuario.email : undefined,
  })), [ocorrenciasSalvas, usuario]);

  const [filtrosMapa, setFiltrosMapa] = useState({
    tipo: '',
    bairro: '',
    cidade: '',
    minhas: false,
    salvas: false,
  });
  const [idsSalvos, setIdsSalvos] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sw-salvos') || '[]'); }
    catch { return []; }
  });
  const [temaEscuro, setTemaEscuro] = useState(() => {
    try { return localStorage.getItem('sw-theme') !== '"light"'; }
    catch { return true; }
  });

  const [idioma, setIdioma] = useState(() => {
    try { return localStorage.getItem('sw-lang') || 'pt'; }
    catch { return 'pt'; }
  });
  const t = criarT(idioma);

  function alterarIdioma(novo) {
    setIdioma(novo);
    try { localStorage.setItem('sw-lang', novo); } catch {}
  }

  function realizarLogin(usuarioLogado) {
    const logado = usuarioLogado?.guest
      ? { ...usuarioLogado, role: 'user' }
      : comFoto(usuarioLogado);
    if (logado.guest) salvarToken('');
    setUsuario(logado);
    setAbaAtiva(abaInicial(logado));
  }

  async function alterarPapelUsuario(email, role) {
    const alvo = usuariosCadastrados.find((u) => String(u.email).toLowerCase() === String(email).toLowerCase());
    if (!alvo) return;
    try {
      await api.alterarPapel(alvo.id, role);
      setUsuariosCadastrados((anteriores) => anteriores.map((u) => (u.id === alvo.id ? { ...u, role } : u)));
    } catch (erro) {
      alert(erro.message);
    }
  }

  async function moderarOcorrencia(id, statusModeracao) {
    try {
      await api.moderar(id, statusModeracao);
      setOcorrenciasSalvas((anteriores) => anteriores.map((item) => (item.id === id ? { ...item, statusModeracao } : item)));
    } catch (erro) {
      alert(erro.message);
    }
  }

  async function alterarSituacao(id, situacao) {
    try {
      await api.alterarSituacao(id, situacao);
      setOcorrenciasSalvas((anteriores) => anteriores.map((item) => (item.id === id ? { ...item, situacao } : item)));
    } catch (erro) {
      alert(erro.message);
    }
  }

  function sairDaConta() {
    salvarToken('');
    setUsuario(null);
    setUsuariosCadastrados([]);
    setOcorrenciasSalvas([]);
    setAbaAtiva('mapa');
    setMostrarFormulario(false);
    setMarcadorTemporario(null);
    setBusca('');
    setBuscaEndereco(null);
    setIrParaBairro(null);
  }

  // Salva o perfil no banco. Lança erro (mostrado pelo Perfil) se o servidor recusar.
  async function atualizarUsuario(usuarioAtualizado) {
    const salvo = await api.atualizarPerfil({
      nome: usuarioAtualizado.nome,
      email: usuarioAtualizado.email,
      receberEmail: usuarioAtualizado.receberEmail,
      cidade: usuarioAtualizado.cidade,
      bairro: usuarioAtualizado.bairro,
    });
    try {
      if (usuarioAtualizado.foto) localStorage.setItem(`sw-foto-${salvo.id}`, usuarioAtualizado.foto);
    } catch (erro) {
      console.error('Não foi possível guardar a foto neste navegador:', erro);
    }
    setUsuario({ ...salvo, foto: usuarioAtualizado.foto || lerFoto(salvo.id) });
  }

  function registrarOcorrencia() {
    if (usuario?.guest) {
      alert(t('a.guestRegister'));
      return;
    }
    setAbaAtiva('mapa');
    setMostrarFormulario(true);
  }

  function abrirPerfil() {
    setAbaAtiva('perfil');
    setMostrarFormulario(false);
  }

  function trocarAba(aba) {
    if (!(ABAS_PERMITIDAS[usuario?.role] || ABAS_PERMITIDAS.user).includes(aba)) return;
    if (aba === 'bairro') {
      if (!usuario?.bairro?.trim()) {
        alert(t('a.addNeighborhood'));
        setAbaAtiva('perfil');
        return;
      }
      // "Meu bairro" só leva o mapa até lá, sem filtrar as ocorrências
      setIrParaBairro({
        bairro: usuario.bairro.trim(),
        cidade: (usuario.cidade || '').trim(),
        id: Date.now(),
      });
      setAbaAtiva('mapa');
      setMostrarFormulario(false);
      return;
    }
    setAbaAtiva(aba);
    setMostrarFormulario(false);
  }

  // Pesquisa da navbar: procura uma rua/endereço e leva o mapa até lá.
  function alterarBusca(valor) {
    setBusca(valor);
    if (!valor.trim()) setBuscaEndereco(null);
  }

  function pesquisarEndereco(texto) {
    const limpo = String(texto || '').trim();
    if (!limpo) {
      setBuscaEndereco(null);
      return;
    }
    setBuscaEndereco({ texto: limpo, id: Date.now() });
    setAbaAtiva('mapa');
    setMostrarFormulario(false);
  }

  // Devolve true se salvou (o Formulario só limpa os campos nesse caso).
  async function salvarNovaOcorrencia(novaOcorrencia) {
    const lat = marcadorTemporario?.lat ?? novaOcorrencia.lat;
    const lng = marcadorTemporario?.lng ?? novaOcorrencia.lng;
    try {
      const criada = await api.criarOcorrencia({
        titulo: novaOcorrencia.titulo,
        tipo: novaOcorrencia.tipo,
        desc: novaOcorrencia.desc,
        local: novaOcorrencia.local,
        lat: Number(lat),
        lng: Number(lng),
        cidade: novaOcorrencia.cidade,
        bairro: novaOcorrencia.bairro,
        fonte: novaOcorrencia.fonte,
        oculto: Boolean(novaOcorrencia.oculto),
        imagem: novaOcorrencia.imagem || '',
        ts: novaOcorrencia.ts,
      });
      setOcorrenciasSalvas((prev) => [criada, ...prev]);
      setMarcadorTemporario(null);
      setMostrarFormulario(false);
      return true;
    } catch (erro) {
      alert(erro.message);
      return false;
    }
  }

  async function apagarOcorrencia(id) {
    const confirmar = window.confirm(t('a.confirmDelete'));
    if (!confirmar) return;
    try {
      await api.apagarOcorrencia(id);
    } catch (erro) {
      alert(erro.message);
      return;
    }
    setOcorrenciasSalvas((anteriores) => anteriores.filter((item) => item.id !== id));
    setIdsSalvos((anteriores) => {
      const atualizados = anteriores.filter((itemId) => itemId !== id);
      try { localStorage.setItem('sw-salvos', JSON.stringify(atualizados)); } catch {}
      return atualizados;
    });
  }

  // Adiciona o comentário SOMENTE na ocorrência comentada (não duplica nenhum card).
  async function comentarOcorrencia(id, texto) {
    if (usuario?.guest) {
      alert(t('a.guestComment'));
      return;
    }
    try {
      const comentario = await api.comentar(id, texto);
      setOcorrenciasSalvas((anteriores) => anteriores.map((item) =>
        item.id === id
          ? { ...item, comments: [...(item.comments || []), comentario] }
          : item
      ));
    } catch (erro) {
      alert(erro.message);
    }
  }

  function alternarSalvo(id) {
    setIdsSalvos((anteriores) => {
      const atualizados = anteriores.includes(id)
        ? anteriores.filter((itemId) => itemId !== id)
        : [...anteriores, id];
      try { localStorage.setItem('sw-salvos', JSON.stringify(atualizados)); } catch {}
      return atualizados;
    });
  }

  function alternarTema() {
    setTemaEscuro((anterior) => {
      const novoTema = !anterior;
      try { localStorage.setItem('sw-theme', JSON.stringify(novoTema ? 'dark' : 'light')); } catch {}
      return novoTema;
    });
  }

  if (carregandoSessao) return <div className="aplicativo tema-escuro" style={{ minHeight: '100vh' }} aria-busy="true" />;
  if (!usuario) return <SafeWayLogin onLogin={realizarLogin} />;

  return (
    <IdiomaContext.Provider value={{ idioma, t }}>
    <div className={`aplicativo ${temaEscuro ? 'tema-escuro' : 'tema-claro'}`}>
      <NavBar
        abaAtiva={abaAtiva}
        setAbaAtiva={trocarAba}
        onRegistrar={registrarOcorrencia}
        onPerfil={abrirPerfil}
        usuario={usuario}
        filtros={filtrosMapa}
        onAlterarFiltros={setFiltrosMapa}
        idsSalvos={idsSalvos}
        onSair={sairDaConta}
        temaEscuro={temaEscuro}
        onAlternarTema={alternarTema}
        busca={busca}
        onAlterarBusca={alterarBusca}
        onBuscar={pesquisarEndereco}
        onAlterarIdioma={alterarIdioma}
        onAbrirModeracao={() => { setAbaAtiva('moderacao'); setMostrarFormulario(false); }}
        onAbrirPrefeitura={() => { setAbaAtiva('prefeitura'); setMostrarFormulario(false); }}
      />

      <main className="conteudo-principal">
        <section className={`pagina-mapa ${abaAtiva !== 'mapa' ? 'pagina-oculta' : ''}`}>
          <Mapa
            marcadorTemporario={marcadorTemporario}
            ocorrenciasSalvas={ocorrencias}
            visivel={abaAtiva === 'mapa'}
            onMoverMarcador={setMarcadorTemporario}
            filtros={filtrosMapa}
            usuarioEmail={usuario?.email}
            idsSalvos={idsSalvos}
            onAlternarSalvo={alternarSalvo}
            bairroAlvo={usuario?.bairro}
            cidadeAlvo={usuario?.cidade}
            buscaEndereco={buscaEndereco}
            irParaBairro={irParaBairro}
          />
        </section>

        <section className={`pagina-mural ${abaAtiva !== 'mural' ? 'pagina-oculta' : ''}`}>
          <Mural
            ocorrenciasSalvas={ocorrencias}
            usuarioEmail={usuario?.email}
            onApagarOcorrencia={apagarOcorrencia}
            onComentar={comentarOcorrencia}
          />
        </section>

        <section className={`pagina-perfil-area ${abaAtiva !== 'perfil' ? 'pagina-oculta' : ''}`}>
          <Perfil
            usuario={usuario}
            ocorrencias={ocorrencias}
            onSair={sairDaConta}
            onApagarOcorrencia={apagarOcorrencia}
            onAtualizarUsuario={atualizarUsuario}
            onComentar={comentarOcorrencia}
          />
        </section>

        <section className={`pagina-prefeitura ${abaAtiva !== 'prefeitura' ? 'pagina-oculta' : ''}`}>
          {usuario?.role === 'prefeitura' && (() => {
            // Compatibilidade com sessões em que a cidade está no objeto do usuário.
            const cidadePrefeitura = usuario.prefeitura?.cidade || usuario.cidade || usuario.cidadePerfil || '';
            const idCidadePrefeitura = usuario.prefeitura?.idCidade ?? usuario.idCidade ?? null;
            const ocorrenciasDaCidade = ocorrencias.filter((o) => {
              const idCidadeOcorrencia = o.idCidade ?? o.id_cidade ?? null;
              if (idCidadePrefeitura != null && idCidadeOcorrencia != null) {
                return Number(idCidadeOcorrencia) === Number(idCidadePrefeitura);
              }
              const cidadeOcorrencia = o.cidade ?? o.nomeCidade ?? o.nome_cidade ?? '';
              return Boolean(cidadePrefeitura) &&
                normalizar(cidadeOcorrencia) === normalizar(cidadePrefeitura);
            });
            return (
              <SafeWayPainel
                prefeitura={{ ...usuario.prefeitura, cidade: cidadePrefeitura, idCidade: idCidadePrefeitura }}
                ocorrencias={ocorrenciasDaCidade}
                onAlterarSituacao={alterarSituacao}
              />
            );
          })()}
        </section>

        <section className={`pagina-moderacao ${abaAtiva !== 'moderacao' ? 'pagina-oculta' : ''}`}>
          {(usuario?.role === 'admin' || usuario?.role === 'moderator') && (
            <Moderacao usuario={usuario} usuarios={usuariosCadastrados} ocorrencias={ocorrencias}
              onAlterarPapel={alterarPapelUsuario} onModerarOcorrencia={moderarOcorrencia} />
          )}
        </section>
      </main>

      <Formulario
        isOpen={mostrarFormulario}
        onClose={() => {
          setMostrarFormulario(false);
          setMarcadorTemporario(null);
        }}
        setMarcadorTemporario={setMarcadorTemporario}
        marcadorTemporario={marcadorTemporario}
        onSalvarOcorrencia={salvarNovaOcorrencia}
      />
    </div>
    </IdiomaContext.Provider>
  );
}

export default App;
