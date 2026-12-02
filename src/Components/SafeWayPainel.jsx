import { useMemo, useState } from 'react';
import './SafeWayPainel.css';
import GraficoBairros from './GraficoBairros';
import GraficoCategoriasPizza from './GraficoCategoriasPizza';

const CATEGORIAS = {
  obras: 'Obras e infraestrutura',
  serv: 'Serviços urbanos',
  saude: 'Saúde e assistência',
  defesa: 'Defesa civil e alertas',
  eventos: 'Eventos e cultura',
};

const SITUACOES = [
  ['aberta', 'Aberta'],
  ['em_analise', 'Em análise'],
  ['em_andamento', 'Em andamento'],
  ['resolvida', 'Resolvida'],
];

const normalizarSituacao = (valor) => {
  const texto = String(valor || '').toLowerCase();
  if (texto.includes('resolvid')) return 'resolvida';
  if (texto.includes('andamento')) return 'em_andamento';
  if (texto.includes('análise') || texto.includes('analise')) return 'em_analise';
  return 'aberta';
};

const dataOcorrencia = (item) => Number(item.ts || item.criada_em || item.id || Date.now());

export default function SafeWayPainel({ ocorrencias = [], onAlterarSituacao }) {
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [periodo, setPeriodo] = useState('30');
  const [cidade, setCidade] = useState('');
  const [bairro, setBairro] = useState('');
  const [categoria, setCategoria] = useState('');
  const [situacao, setSituacao] = useState('');

  const cidades = useMemo(() => [...new Set(ocorrencias.map((o) => o.cidade).filter(Boolean))].sort(), [ocorrencias]);
  const bairros = useMemo(() => [...new Set(ocorrencias.filter((o) => !cidade || o.cidade === cidade).map((o) => o.bairro).filter(Boolean))].sort(), [ocorrencias, cidade]);

  const filtradas = useMemo(() => {
    const agora = Date.now();
    const limite = periodo === 'tudo' ? 0 : agora - Number(periodo) * 86400000;
    return ocorrencias.filter((o) => {
      const status = normalizarSituacao(o.situacao || o.statusGestao || 'Aberta');
      return dataOcorrencia(o) >= limite && (!cidade || o.cidade === cidade) &&
        (!bairro || o.bairro === bairro) && (!categoria || o.tipo === categoria) &&
        (!situacao || status === situacao);
    });
  }, [ocorrencias, periodo, cidade, bairro, categoria, situacao]);

  const contagem = (status) => filtradas.filter((o) => normalizarSituacao(o.situacao || o.statusGestao || 'Aberta') === status).length;
  const total = filtradas.length;
  
  const totalBairrosUnicos = useMemo(() => {
    return new Set(filtradas.map((o) => o.bairro).filter(Boolean)).size;
  }, [filtradas]);

  const bairrosResumo = Object.entries(filtradas.reduce((acc, o) => {
    const chave = o.bairro || 'Não informado';
    acc[chave] = (acc[chave] || 0) + 1;
    return acc;
  }, {})).map(([nome, quantidade]) => ({ nome, quantidade })).sort((a, b) => b.quantidade - a.quantidade).slice(0, 6);

  // Cálculo das categorias para o gráfico de pizza
  const categoriasResumo = useMemo(() => {
    return Object.keys(CATEGORIAS).map((id) => ({
      id,
      nome: CATEGORIAS[id],
      total: filtradas.filter((o) => o.tipo === id).length,
    })).sort((a, b) => b.total - a.total);
  }, [filtradas]);

  const limparFiltros = () => { setPeriodo('30'); setCidade(''); setBairro(''); setCategoria(''); setSituacao(''); };

  function RenderizarFiltros() {
    if (!mostrarFiltros) return null;

    return (
      <section className="sw-pref-filtros" aria-label="Filtros do painel" style={{ marginBottom: '20px' }}>
        <label>
          Período
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
            <option value="tudo">Todo o período</option>
          </select>
        </label>

        <label>
          Cidade
          <select value={cidade} onChange={(e) => { setCidade(e.target.value); setBairro(''); }}>
            <option value="">Todas as cidades</option>
            {cidades.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>

        <label>
          Bairro
          <select value={bairro} onChange={(e) => setBairro(e.target.value)}>
            <option value="">Todos os bairros</option>
            {bairros.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </label>

        <label>
          Categoria
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">Todas</option>
            {Object.entries(CATEGORIAS).map(([id, nome]) => (
              <option key={id} value={id}>{nome}</option>
            ))}
          </select>
        </label>

        <label>
          Situação
          <select value={situacao} onChange={(e) => setSituacao(e.target.value)}>
            <option value="">Todas</option>
            {SITUACOES.map(([id, nome]) => (
              <option key={id} value={id}>{nome}</option>
            ))}
          </select>
        </label>

        <button type="button" className="sw-pref-limpar" onClick={limparFiltros}>
          Limpar filtros
        </button>
      </section>
    );
  }

  return (
    <div className="sw-prefeitura">
      <header className="sw-pref-topo">
        <div className="sw-pref-marca">
          <div>
            <h1>Olá Gestor!</h1>
            <p>Confira o Dashboard de Ocorrências da sua cidade</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            type="button"
            onClick={() => setMostrarFiltros(!mostrarFiltros)}
            title="Abrir ou fechar filtros"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: mostrarFiltros ? '#5424bb' : 'var(--sw-card)',
              color: mostrarFiltros ? '#fff' : '#c6aaff',
              border: '1px solid #7650bd',
              padding: '9px 14px',
              borderRadius: '999px',
              cursor: 'pointer',
              fontSize: '11px',
              fontWeight: '700',
              letterSpacing: '0.5px',
              transition: 'all 0.2s ease'
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
            </svg>
            FILTROS
          </button>
        </div>
      </header>

      <RenderizarFiltros />

      <div className="sw-pref-resumo"></div>

      <section className="sw-pref-kpis">
        <article><strong>{total}</strong><span>Ocorrências Registradas</span></article>
        <article><strong>{contagem('resolvida')}</strong><span>Ocorrências Solucionadas</span></article>
        <article><strong>{contagem('aberta')}</strong><span>Em Aberto</span></article>
        <article><strong>{totalBairrosUnicos}</strong><span>Bairros Registrados</span></article>
        <article><strong>{contagem('em_analise')}</strong><span>Pendentes de Análise</span></article>
      </section>

      {/* Grade com os dois gráficos lado a lado */}
      <div className="sw-pref-grid-graficos">
        <GraficoBairros bairrosResumo={bairrosResumo} />
        <GraficoCategoriasPizza categorias={categoriasResumo} />
      </div>

      <section className="sw-pref-card sw-pref-tabela">
        <div className="sw-pref-card-titulo">
          <div><span>02 / ACOMPANHAMENTO</span><h2>Ocorrências recentes</h2></div>
          <small>Atualize a situação para acompanhar o atendimento</small>
        </div>
        {filtradas.length ? (
          <div className="sw-pref-tabela-scroll">
            <table>
              <thead>
                <tr>
                  <th>Categoria</th>
                  <th>Descrição</th>
                  <th>Localização</th>
                  <th>Data</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.slice().sort((a, b) => dataOcorrencia(b) - dataOcorrencia(a)).slice(0, 30).map((o) => {
                  const status = normalizarSituacao(o.situacao || o.statusGestao || 'Aberta');
                  return (
                    <tr key={o.id}>
                      <td>{CATEGORIAS[o.tipo] || o.tipo || 'Não informada'}</td>
                      <td className="sw-pref-desc">{o.desc || o.descricao || 'Sem descrição'}</td>
                      <td>{[o.bairro, o.cidade].filter(Boolean).join(' · ') || o.local || 'Não informado'}</td>
                      <td>{new Date(dataOcorrencia(o)).toLocaleDateString('pt-BR')}</td>
                      <td>
                        <select aria-label={`Situação da ocorrência ${o.id}`} value={status} onChange={(e) => onAlterarSituacao?.(o.id, e.target.value)}>
                          {SITUACOES.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="sw-pref-vazio">Nenhuma ocorrência encontrada. Os registros publicados no SafeWay aparecerão aqui.</p>
        )}
        {filtradas.length > 30 && <p className="sw-pref-nota">Exibindo as 30 ocorrências mais recentes de {filtradas.length} registros.</p>}
      </section>
      <p className="sw-pref-aviso">Os dados exibidos são os registros disponíveis neste navegador. Para uso oficial pela prefeitura, é necessário conectar o painel a uma API e banco de dados compartilhados, com autenticação e permissões validadas no servidor.</p>
    </div>
  );
}