import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import './GraficoPercentualOcorrencias.css';

export default function GraficoPercentualOcorrencias({ bairrosResumo = [] }) {
  const dadosGrafico = bairrosResumo.map((b) => ({
    nome: b.nome,
    quantidade: b.quantidade,
  }));

  return (
    <div className="sw-pref-grafico-percentual-ocorrencias">
      <section className="sw-pref-card">
        <div className="sw-pref-card-titulo">
          <div>
            <h2>Taxa de Registros</h2>
          </div>
        </div>

        {dadosGrafico.length ? (
          <div className="sw-pref-container-recharts">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={dadosGrafico} margin={{ top: 10, right: 10, left: -25, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis 
                  dataKey="nome" 
                  stroke="#ffffff" 
                  fontSize={10} 
                  interval={0} 
                  angle={-15} 
                  textAnchor="end" 
                />
                <YAxis stroke="#ffffff" fontSize={10} allowDecimals={false} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#0d1019', 
                    border: '1px solid rgba(255,255,255,0.2)', 
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '12px'
                  }} 
                />
                <Bar dataKey="quantidade" fill="#7650bd" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="sw-pref-vazio">Nenhum bairro informado nos registros.</p>
        )}
      </section>
    </div>
  );
}