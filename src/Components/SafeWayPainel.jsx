import { useMemo, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './SafeWayPainel.css';

const CATEGORIAS = {
  obras: { nome: 'Obras e infraestrutura', cor: '#ff813f' },
  serv: { nome: 'Serviços urbanos', cor: '#d83f43' },
  saude: { nome: 'Saúde e assistência', cor: '#08bd83' },
  defesa: { nome: 'Defesa civil e alertas', cor: '#35a9ed' },
  eventos: { nome: 'Eventos e cultura', cor: '#ed5bb5' },
};
const STATUS = [
  ['aberta', 'Em aberto'],
  ['em_analise', 'Em análise'],
  ['em_andamento', 'Em andamento'],
  ['resolvida', 'Resolvida'],
];
const PASSO_RECENTES = 5;
const PALETA_BAIRROS = ['#7134c8', '#b28af1', '#f4f2f7', '#ef5bb8', '#3aa9e8'];
const normalizar = (valor = '') => {
  const texto = String(valor).toLowerCase();
  if (texto.includes('resolvid')) return 'resolvida';
  if (texto.includes('andamento')) return 'em_andamento';
  if (texto.includes('análise') || texto.includes('analise')) return 'em_analise';
  return 'aberta';
};
const timestamp = (item) => {
  const valor = item.ts || item.criada_em || item.data;
  const numero = Number(valor);
  if (Number.isFinite(numero) && numero > 0) return numero;
  const convertido = Date.parse(valor || '');
  return Number.isFinite(convertido) ? convertido : 0;
};
const situacao = (item) => normalizar(item.situacao || item.statusGestao || item.status || '');
const rotuloMes = (data) => data.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
const percentual = (parte, total) => total ? Math.round(parte / total * 100) : 0;

function Donut({ dados, total, tamanho = 138 }) {
  let acumulado = 0;
  const segmentos = dados.map((item) => {
    const inicio = acumulado;
    acumulado += total ? item.total / total * 100 : 0;
    return `${item.cor} ${inicio}% ${acumulado}%`;
  });
  return (
    <div className="sw-pref-donut" style={{ width: tamanho, height: tamanho, background: segmentos.length ? `conic-gradient(${segmentos.join(', ')})` : '#292638' }}>
      <div className="sw-pref-donut-centro"><strong>{total}</strong><span>total</span></div>
    </div>
  );
}

function GraficoBarras({ dados, bairros }) {
  const maximo = Math.max(1, ...dados.flatMap((mes) => bairros.map((bairro) => mes.valores[bairro] || 0)));
  return (
    <div className="sw-pref-chart">
      <div className="sw-pref-legenda-bairros">
        {bairros.map((bairro, i) => <span key={bairro}><i style={{ background: PALETA_BAIRROS[i % PALETA_BAIRROS.length] }} />{bairro}</span>)}
      </div>
      <div className="sw-pref-barras">
        <div className="sw-pref-eixo">{[maximo, maximo * .75, maximo * .5, maximo * .25, 0].map((n, i) => <span key={i}>{Math.round(n)}</span>)}</div>
        <div className="sw-pref-colunas">
          {dados.map((mes) => (
            <div className="sw-pref-grupo" key={mes.chave}>
              <div className="sw-pref-colunas-itens">
                {bairros.map((bairro, i) => <div key={bairro} className="sw-pref-coluna" title={`${bairro}: ${mes.valores[bairro] || 0}`} style={{ height: `${Math.max(1, (mes.valores[bairro] || 0) / maximo * 100)}%`, background: PALETA_BAIRROS[i % PALETA_BAIRROS.length] }} />)}
              </div>
              <span>{mes.rotulo}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function SafeWayPainel({ ocorrencias = [], onAlterarSituacao }) {
  const [periodoGrafico, setPeriodoGrafico] = useState('6');
  const [cidade, setCidade] = useState('');
  const [bairro, setBairro] = useState('');
  const [categoria, setCategoria] = useState('');
  const [situacaoFiltro, setSituacaoFiltro] = useState('');
  const [qtdRecentes, setQtdRecentes] = useState(PASSO_RECENTES);

  const cidades = useMemo(() => [...new Set(ocorrencias.map((o) => o.cidade).filter(Boolean))].sort(), [ocorrencias]);
  const bairros = useMemo(() => [...new Set(ocorrencias.filter((o) => !cidade || o.cidade === cidade).map((o) => o.bairro).filter(Boolean))].sort(), [ocorrencias, cidade]);
  const filtradas = useMemo(() => ocorrencias.filter((o) =>
    (!cidade || o.cidade === cidade) && (!bairro || o.bairro === bairro) &&
    (!categoria || o.tipo === categoria) && (!situacaoFiltro || situacao(o) === situacaoFiltro)
  ), [ocorrencias, cidade, bairro, categoria, situacaoFiltro]);

  const total = filtradas.length;
  const resolvidas = filtradas.filter((o) => situacao(o) === 'resolvida').length;
  const abertas = filtradas.filter((o) => situacao(o) === 'aberta').length;
  const pendentes = filtradas.filter((o) => (o.statusModeracao || 'Em análise') === 'Em análise').length;
  const bairrosUnicos = new Set(filtradas.map((o) => o.bairro).filter(Boolean)).size;

  const categorias = Object.entries(CATEGORIAS).map(([id, info]) => ({
    id, nome: info.nome, cor: info.cor, total: filtradas.filter((o) => o.tipo === id).length,
  }));
  const bairrosMaisAtivos = Object.entries(filtradas.reduce((acc, o) => {
    const nome = o.bairro || 'Não informado';
    acc[nome] = (acc[nome] || 0) + 1;
    return acc;
  }, {})).map(([nome, quantidade]) => ({ nome, quantidade }))
    .sort((a, b) => b.quantidade - a.quantidade).slice(0, 5);

  const bairrosGrafico = bairrosMaisAtivos.slice(0, 4).map((b) => b.nome);
  const dadosGrafico = useMemo(() => {
    const quantidadeMeses = periodoGrafico === 'ano' ? 12 : Number(periodoGrafico);
    const agora = new Date();
    return Array.from({ length: quantidadeMeses }, (_, index) => {
      const data = new Date(agora.getFullYear(), agora.getMonth() - (quantidadeMeses - 1 - index), 1);
      const chave = `${data.getFullYear()}-${data.getMonth()}`;
      const valores = {};
      bairrosGrafico.forEach((nome) => { valores[nome] = 0; });
      filtradas.forEach((o) => {
        const d = new Date(timestamp(o));
        if (timestamp(o) && `${d.getFullYear()}-${d.getMonth()}` === chave && Object.hasOwn(valores, o.bairro)) valores[o.bairro] += 1;
      });
      return { chave, rotulo: rotuloMes(data), valores };
    });
  }, [filtradas, periodoGrafico, bairrosGrafico.join('|')]);

  const pontos = filtradas.filter((o) => Number.isFinite(Number(o.lat)) && Number.isFinite(Number(o.lng)) && Number(o.lat) !== 0 && Number(o.lng) !== 0);
  const centroMapa = pontos.length
    ? [pontos.reduce((s, o) => s + Number(o.lat), 0) / pontos.length, pontos.reduce((s, o) => s + Number(o.lng), 0) / pontos.length]
    : [-29.9177, -51.1832];
  const ordenadas = filtradas.slice().sort((a, b) => timestamp(b) - timestamp(a));
  const recentes = ordenadas.slice(0, qtdRecentes);

  const limparFiltros = () => { setCidade(''); setBairro(''); setCategoria(''); setSituacaoFiltro(''); };

  return (
    <div className="sw-prefeitura">
      <div className="sw-pref-conteudo">
        <header className="sw-pref-cabecalho">
          <div><h1>Olá, Gestor!</h1><p>Confira o Dashboard de Ocorrências da sua cidade</p></div>
          <div className="sw-pref-atualizacao"><i />Atualizado em {new Date().toLocaleDateString('pt-BR')} <span aria-hidden="true">⟳</span></div>
        </header>

        <section className="sw-pref-kpis">
          <article className="sw-pref-kpi"><span className="sw-pref-kpi-icone roxo">▤</span><div><strong>{total}</strong><small>Ocorrências registradas</small></div><span className="sw-pref-spark roxo">⌁⌁⌁</span></article>
          <article className="sw-pref-kpi"><span className="sw-pref-kpi-icone verde">✓</span><div><strong>{resolvidas}</strong><small>Ocorrências solucionadas</small></div><span className="sw-pref-spark verde">⌁⌁⌁</span></article>
          <article className="sw-pref-kpi"><span className="sw-pref-kpi-icone laranja">◷</span><div><strong>{abertas}</strong><small>Em aberto</small></div><span className="sw-pref-spark laranja">⌁⌁⌁</span></article>
          <article className="sw-pref-kpi"><span className="sw-pref-kpi-icone azul">♦</span><div><strong>{bairrosUnicos}</strong><small>Bairros registrados</small></div><span className="sw-pref-spark azul">⌁⌁⌁</span></article>
          <article className="sw-pref-kpi"><span className="sw-pref-kpi-icone vermelho">△</span><div><strong>{pendentes}</strong><small>Pendentes de análise</small></div><span className="sw-pref-spark vermelho">⌁⌁⌁</span></article>
        </section>

        <section className="sw-pref-filtros" aria-label="Filtros do painel">
          <label>Cidade<select value={cidade} onChange={(e) => { setCidade(e.target.value); setBairro(''); }}><option value="">Todas as cidades</option>{cidades.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Bairro<select value={bairro} onChange={(e) => setBairro(e.target.value)}><option value="">Todos os bairros</option>{bairros.map((b) => <option key={b}>{b}</option>)}</select></label>
          <label>Categoria<select value={categoria} onChange={(e) => setCategoria(e.target.value)}><option value="">Todas as categorias</option>{Object.entries(CATEGORIAS).map(([id, c]) => <option key={id} value={id}>{c.nome}</option>)}</select></label>
          <label>Situação<select value={situacaoFiltro} onChange={(e) => setSituacaoFiltro(e.target.value)}><option value="">Todas as situações</option>{STATUS.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label>
          <button type="button" onClick={limparFiltros}>Limpar filtros</button>
        </section>

        <div className="sw-pref-principal-grid">
          <section className="sw-pref-painel sw-pref-evolucao">
            <div className="sw-pref-titulo-linha"><div><span className="sw-pref-sobretitulo">VISÃO GERAL</span><h2>Ocorrências por bairro</h2></div><div className="sw-pref-periodos"><button className={periodoGrafico === '1' ? 'ativo' : ''} onClick={() => setPeriodoGrafico('1')}>Mês atual</button><button className={periodoGrafico === 'ano' ? 'ativo' : ''} onClick={() => setPeriodoGrafico('ano')}>Ano</button><button className={periodoGrafico === '6' ? 'ativo' : ''} onClick={() => setPeriodoGrafico('6')}>6 meses</button></div></div>
            {bairrosGrafico.length ? <GraficoBarras dados={dadosGrafico} bairros={bairrosGrafico} /> : <p className="sw-pref-vazio">As ocorrências por bairro aparecerão aqui quando houver registros.</p>}
          </section>
          <section className="sw-pref-painel sw-pref-categorias">
            <h2>Ocorrências por categoria</h2>
            <Donut dados={categorias} total={total} tamanho={142} />
            <div className="sw-pref-legenda-categorias">{categorias.map((c) => <div key={c.id}><i style={{ background: c.cor }} /><span>{c.nome}</span><b>{percentual(c.total, total)}%</b></div>)}</div>
          </section>
        </div>

        <section className="sw-pref-secao-mapa">
          <h2>MAPA DE CALOR</h2>
          <div className="sw-pref-mapa-grid">
            <div className="sw-pref-mapa-wrap">
              <MapContainer center={centroMapa} zoom={pontos.length ? 12 : 11} scrollWheelZoom={false} className="sw-pref-mapa">
                <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {pontos.map((o) => <CircleMarker key={o.id} center={[Number(o.lat), Number(o.lng)]} radius={Math.min(20, 7 + filtradas.filter((x) => x.bairro === o.bairro).length)} pathOptions={{ color: '#8d4be8', fillColor: '#a65bff', fillOpacity: .48, weight: 1 }}><Popup><strong>{o.bairro || 'Bairro não informado'}</strong><br />{CATEGORIAS[o.tipo]?.nome || o.tipo}<br />{o.desc || 'Sem descrição'}</Popup></CircleMarker>)}
              </MapContainer>
              <div className="sw-pref-mapa-legenda"><strong>Legenda:</strong><span><i />Concentração de ocorrências</span><span><i className="ponto-menor" />Registros individuais</span></div>
              {!pontos.length && <div className="sw-pref-mapa-sem-pontos">O mapa será preenchido conforme as ocorrências com localização forem registradas.</div>}
            </div>
            <aside className="sw-pref-painel sw-pref-percentual">
              <h3>PERCENTUAL DE OCORRÊNCIAS</h3>
              <div className="sw-pref-mini-barras">{bairrosMaisAtivos.length ? bairrosMaisAtivos.map((b) => <div key={b.nome}><span>{b.nome}</span><i><b style={{ width: `${bairrosMaisAtivos[0].quantidade ? b.quantidade / bairrosMaisAtivos[0].quantidade * 100 : 0}%` }} /></i><strong>{b.quantidade}</strong></div>) : <p className="sw-pref-vazio">Sem registros por bairro.</p>}</div>
            </aside>
          </div>
        </section>

        <section className="sw-pref-bairros-secao">
          <h2>REGISTROS DE CADA BAIRRO</h2>
          {bairrosMaisAtivos.length ? <div className="sw-pref-bairros-lista">{bairrosMaisAtivos.map((b) => {
            const ocorrenciasBairro = filtradas.filter((o) => (o.bairro || 'Não informado') === b.nome);
            const categoriasBairro = Object.entries(CATEGORIAS).map(([id, info]) => ({ id, nome: info.nome, cor: info.cor, total: ocorrenciasBairro.filter((o) => o.tipo === id).length }));
            return <article className="sw-pref-bairro-card" key={b.nome}><h3>{b.nome}</h3><div className="sw-pref-bairro-miolo"><Donut dados={categoriasBairro} total={b.quantidade} tamanho={126} /><div className="sw-pref-bairro-total"><strong>{b.quantidade}</strong><span>ocorrências</span></div></div><div className="sw-pref-legenda-categorias">{categoriasBairro.filter((c) => c.total).map((c) => <div key={c.id}><i style={{ background: c.cor }} /><span>{c.nome}</span><b>{percentual(c.total, b.quantidade)}%</b></div>)}</div></article>;
          })}</div> : <p className="sw-pref-vazio">Os registros por bairro aparecerão aqui conforme novas ocorrências forem cadastradas.</p>}
        </section>

        <section className="sw-pref-painel sw-pref-recentes">
          <div className="sw-pref-titulo-linha"><div><span className="sw-pref-sobretitulo">ACOMPANHAMENTO</span><h2>Últimas ocorrências</h2></div><span className="sw-pref-total-recentes">{filtradas.length} registros</span></div>
          {recentes.length ? <div className="sw-pref-tabela-scroll"><table><thead><tr><th>Ocorrência</th><th>Bairro</th><th>Categoria</th><th>Situação</th><th>Data</th></tr></thead><tbody>{recentes.map((o) => <tr key={o.id}><td>{o.titulo && <strong className="sw-pref-titulo-ocorrencia">{o.titulo}</strong>}{o.desc || 'Sem descrição'}</td><td>{o.bairro || 'Não informado'}</td><td>{CATEGORIAS[o.tipo]?.nome || o.tipo || 'Não informada'}</td><td><select aria-label={`Situação da ocorrência ${o.id}`} value={situacao(o)} onChange={(e) => onAlterarSituacao?.(o.id, e.target.value)}>{STATUS.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></td><td>{timestamp(o) ? new Date(timestamp(o)).toLocaleDateString('pt-BR') : '—'}</td></tr>)}</tbody></table></div> : <p className="sw-pref-vazio">Nenhuma ocorrência encontrada com os filtros selecionados.</p>}
          {ordenadas.length > PASSO_RECENTES && (
            <div className="sw-pref-recentes-rodape">
              <span>Mostrando {recentes.length} de {ordenadas.length}</span>
              <div className="sw-pref-recentes-botoes">
                <button type="button" disabled={qtdRecentes <= PASSO_RECENTES} onClick={() => setQtdRecentes((q) => Math.max(PASSO_RECENTES, q - PASSO_RECENTES))}>Ver menos</button>
                <button type="button" disabled={qtdRecentes >= ordenadas.length} onClick={() => setQtdRecentes((q) => Math.min(ordenadas.length, q + PASSO_RECENTES))}>Ver mais</button>
              </div>
            </div>
          )}
        </section>
        <p className="sw-pref-aviso">Painel demonstrativo com os registros disponíveis neste navegador. Para gestão municipal oficial, os dados devem ser conectados a uma API e banco compartilhados.</p>
      </div>
    </div>
  );
}
