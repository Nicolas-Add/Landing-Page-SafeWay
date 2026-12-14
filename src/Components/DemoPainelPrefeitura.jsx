import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "./DemoPainelPrefeitura.css";

const categorias = [
  { nome: "Obras e infraestrutura", valor: 38, cor: "#f0643c" },
  { nome: "Serviços urbanos", valor: 27, cor: "#b9a0f3" },
  { nome: "Saúde e assistência", valor: 16, cor: "#34d399" },
  { nome: "Defesa civil e alertas", valor: 11, cor: "#3b82f6" },
  { nome: "Eventos e cultura", valor: 8, cor: "#e879c5" },
];

const pontos = [
  { nome: "Buraco na via", bairro: "Centro", pos: [-29.9177, -51.1832], cor: "#f0643c", qtd: 8 },
  { nome: "Iluminação pública", bairro: "Igara", pos: [-29.8915, -51.1595], cor: "#b9a0f3", qtd: 5 },
  { nome: "Alagamento", bairro: "Mathias Velho", pos: [-29.9004, -51.2051], cor: "#3b82f6", qtd: 7 },
  { nome: "Coleta de resíduos", bairro: "Niterói", pos: [-29.9455, -51.1785], cor: "#34d399", qtd: 4 },
];

export default function DemoPainelPrefeitura() {
  return (
    <section className="hip-demo" id="demonstracao-painel">
      <div className="hip-demo-cabecalho">
        <span className="hip-selo">VISÃO GERAL • EXEMPLO ILUSTRATIVO</span>
        <h2>Conheça o painel da Prefeitura</h2>
        <p>Uma prévia de como os dados da cidade podem ser organizados para facilitar o acompanhamento e o planejamento.</p>
      </div>

      <div className="hip-demo-painel">
        <div className="hip-demo-topo">
          <div>
            <span className="hip-demo-identificador">SAFEWAY • GESTÃO MUNICIPAL</span>
            <h3>Painel de acompanhamento</h3>
            <p>Prefeitura de Canoas · Dados fictícios para demonstração</p>
          </div>
          <span className="hip-demo-periodo">Últimos 30 dias</span>
        </div>

        <div className="hip-demo-kpis">
          <article><span>Total de ocorrências</span><strong>248</strong><small>Registros no período</small></article>
          <article><span>Em aberto</span><strong>86</strong><small>Demandas aguardando ação</small></article>
          <article><span>Em andamento</span><strong>103</strong><small>Em acompanhamento</small></article>
          <article><span>Resolvidas</span><strong>59</strong><small>Concluídas no período</small></article>
        </div>

        <div className="hip-demo-graficos">
          <article className="hip-demo-card hip-demo-categorias">
            <div className="hip-demo-card-titulo"><div><span>INDICADORES</span><h4>Ocorrências por categoria</h4></div><b>248 total</b></div>
            <div className="hip-demo-categorias-conteudo">
              <div className="hip-demo-donut"><div><strong>248</strong><small>registros</small></div></div>
              <div className="hip-demo-legenda">
                {categorias.map((item) => <div key={item.nome}><i style={{ background: item.cor }} /><span>{item.nome}</span><b>{item.valor}%</b></div>)}
              </div>
            </div>
          </article>

          <article className="hip-demo-card">
            <div className="hip-demo-card-titulo"><div><span>DISTRIBUIÇÃO</span><h4>Registros por bairro</h4></div><b>Top 4</b></div>
            <div className="hip-demo-barras">
              {[["Centro", 78], ["Mathias Velho", 62], ["Igara", 51], ["Niterói", 37]].map(([nome, valor]) => (
                <div className="hip-demo-barra-linha" key={nome}>
                  <div><span>{nome}</span><b>{valor}</b></div>
                  <div className="hip-demo-trilho"><i style={{ width: `${valor / 78 * 100}%` }} /></div>
                </div>
              ))}
            </div>
          </article>
        </div>

        <article className="hip-demo-card hip-demo-mapa">
          <div className="hip-demo-card-titulo"><div><span>VISUALIZAÇÃO GEOGRÁFICA</span><h4>Mapa de ocorrências</h4><p>Exemplo de distribuição dos registros no município.</p></div><b>4 regiões</b></div>
          <div className="hip-demo-mapa-corpo">
            <MapContainer center={[-29.9177, -51.1832]} zoom={12} scrollWheelZoom={false} className="hip-demo-leaflet">
              <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {pontos.map((ponto) => (
                <CircleMarker key={ponto.nome} center={ponto.pos} radius={7 + ponto.qtd} pathOptions={{ color: ponto.cor, fillColor: ponto.cor, fillOpacity: .55, weight: 2 }}>
                  <Popup><strong>{ponto.nome}</strong><br />{ponto.bairro}<br />{ponto.qtd} registros ilustrativos</Popup>
                </CircleMarker>
              ))}
            </MapContainer>
            <div className="hip-demo-mapa-legenda">
              <strong>Concentração de registros</strong>
              <span><i className="hip-demo-legenda-ponto hip-demo-baixa" /> Menor concentração</span>
              <span><i className="hip-demo-legenda-ponto hip-demo-alta" /> Maior concentração</span>
              <small>Selecione os marcadores para ver exemplos de ocorrências por região.</small>
            </div>
          </div>
        </article>

        <div className="hip-demo-aviso">Esta é uma demonstração visual. Os números e pontos do mapa são fictícios e não representam dados oficiais da Prefeitura.</div>
      </div>
    </section>
  );
}
