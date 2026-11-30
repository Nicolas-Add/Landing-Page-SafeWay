import { useMemo, useState } from 'react';
import './SafeWayPainel.css';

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
const nomeSituacao = (chave) => SITUACOES.find(([id]) => id === chave)?.[1] || 'Aberta';

export default function SafeWayPainel({ ocorrencias = [], onAlterarSituacao }) {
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
  const resolvidas = contagem('resolvida');
  const categorias = Object.keys(CATEGORIAS).map((id) => ({ id, nome: CATEGORIAS[id], total: filtradas.filter((o) => o.tipo === id).length })).sort((a, b) => b.total - a.total);
  const bairrosResumo = Object.entries(filtradas.reduce((acc, o) => {
    const chave = o.bairro || 'Não informado';
    acc[chave] = (acc[chave] || 0) + 1;
    return acc;
  }, {})).map(([nome, quantidade]) => ({ nome, quantidade })).sort((a, b) => b.quantidade - a.quantidade).slice(0, 6);

  const limparFiltros = () => { setPeriodo('30'); setCidade(''); setBairro(''); setCategoria(''); setSituacao(''); };

  return (
    <div className="sw-prefeitura">
      <header className="sw-pref-topo">
        <div className="sw-pref-marca"><span className="sw-pref-icone">⌂</span><div><span>SAFEWAY</span><h1>Painel da Prefeitura</h1><p>Visão geral e acompanhamento das ocorrências municipais</p></div></div>
        <span className="sw-pref-selo">GESTÃO MUNICIPAL</span>
      </header>

      <section className="sw-pref-filtros" aria-label="Filtros do painel">
        <label>Período<select value={periodo} onChange={(e) => setPeriodo(e.target.value)}><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="tudo">Todo o período</option></select></label>
        <label>Cidade<select value={cidade} onChange={(e) => { setCidade(e.target.value); setBairro(''); }}><option value="">Todas as cidades</option>{cidades.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Bairro<select value={bairro} onChange={(e) => setBairro(e.target.value)}><option value="">Todos os bairros</option>{bairros.map((b) => <option key={b}>{b}</option>)}</select></label>
        <label>Categoria<select value={categoria} onChange={(e) => setCategoria(e.target.value)}><option value="">Todas</option>{Object.entries(CATEGORIAS).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label>
        <label>Situação<select value={situacao} onChange={(e) => setSituacao(e.target.value)}><option value="">Todas</option>{SITUACOES.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label>
        <button type="button" className="sw-pref-limpar" onClick={limparFiltros}>Limpar filtros</button>
      </section>

      <div className="sw-pref-resumo"><span>Indicadores do período selecionado</span><span>{total} ocorrência(s) encontrada(s)</span></div>
      <section className="sw-pref-kpis">
        <article><span>Total de ocorrências</span><strong>{total}</strong><small>Registros no filtro atual</small></article>
        <article><span>Abertas</span><strong>{contagem('aberta')}</strong><small>Aguardando encaminhamento</small></article>
        <article><span>Em andamento</span><strong>{contagem('em_andamento')}</strong><small>Em atendimento</small></article>
        <article><span>Resolvidas</span><strong>{resolvidas}</strong><small>{total ? Math.round(resolvidas / total * 100) : 0}% do total</small></article>
      </section>

      <div className="sw-pref-graficos">
        <section className="sw-pref-card"><div className="sw-pref-card-titulo"><div><span>01 / DISTRIBUIÇÃO</span><h2>Ocorrências por categoria</h2></div></div>
          {categorias.every((c) => !c.total) ? <p className="sw-pref-vazio">Não há ocorrências para os filtros selecionados.</p> : categorias.map((c) => <div className="sw-pref-barra-item" key={c.id}><div><span>{c.nome}</span><b>{c.total}</b></div><div className="sw-pref-trilho"><i style={{ width: `${total ? c.total / total * 100 : 0}%` }} /></div></div>)}
        </section>
        <section className="sw-pref-card"><div className="sw-pref-card-titulo"><div><span>02 / TERRITÓRIO</span><h2>Bairros com mais registros</h2></div></div>
          {bairrosResumo.length ? bairrosResumo.map((b) => <div className="sw-pref-barra-item" key={b.nome}><div><span>{b.nome}</span><b>{b.quantidade}</b></div><div className="sw-pref-trilho"><i style={{ width: `${bairrosResumo[0].quantidade ? b.quantidade / bairrosResumo[0].quantidade * 100 : 0}%` }} /></div></div>) : <p className="sw-pref-vazio">Nenhum bairro informado nos registros.</p>}
        </section>
      </div>

      <section className="sw-pref-card sw-pref-tabela"><div className="sw-pref-card-titulo"><div><span>03 / ACOMPANHAMENTO</span><h2>Ocorrências recentes</h2></div><small>Atualize a situação para acompanhar o atendimento</small></div>
        {filtradas.length ? <div className="sw-pref-tabela-scroll"><table><thead><tr><th>Categoria</th><th>Descrição</th><th>Localização</th><th>Data</th><th>Situação</th></tr></thead><tbody>{filtradas.slice().sort((a, b) => dataOcorrencia(b) - dataOcorrencia(a)).slice(0, 30).map((o) => { const status = normalizarSituacao(o.situacao || o.statusGestao || 'Aberta'); return <tr key={o.id}><td>{CATEGORIAS[o.tipo] || o.tipo || 'Não informada'}</td><td className="sw-pref-desc">{o.desc || o.descricao || 'Sem descrição'}</td><td>{[o.bairro, o.cidade].filter(Boolean).join(' · ') || o.local || 'Não informado'}</td><td>{new Date(dataOcorrencia(o)).toLocaleDateString('pt-BR')}</td><td><select aria-label={`Situação da ocorrência ${o.id}`} value={status} onChange={(e) => onAlterarSituacao?.(o.id, e.target.value)}>{SITUACOES.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></td></tr>; })}</tbody></table></div> : <p className="sw-pref-vazio">Nenhuma ocorrência encontrada. Os registros publicados no SafeWay aparecerão aqui.</p>}
        {filtradas.length > 30 && <p className="sw-pref-nota">Exibindo as 30 ocorrências mais recentes de {filtradas.length} registros.</p>}
      </section>
      <p className="sw-pref-aviso">Os dados exibidos são os registros disponíveis neste navegador. Para uso oficial pela prefeitura, é necessário conectar o painel a uma API e banco de dados compartilhados, com autenticação e permissões validadas no servidor.</p>
    </div>
  );
}
