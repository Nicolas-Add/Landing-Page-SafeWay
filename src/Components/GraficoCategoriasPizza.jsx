import './GraficoCategoriasPizza.css';

// Mapeamento oficial de cores e emojis baseado no seu mapa.jsx
const CATEGORIAS_CONFIG = {
  obras: { cor: '#f0643c'},
  serv: { cor: '#9ca3af'},
  saude: { cor: '#34d399'},
  defesa: { cor: '#3b82f6'},
  eventos: { cor: '#a855f7'}
};

export default function GraficoCategoriasPizza({ categorias = [] }) {
  const totalGeral = categorias.reduce((acc, c) => acc + c.total, 0);

  // Monta o gradiente usando a cor exata de cada categoria
  let acumulado = 0;
  const gradientePartes = categorias.map((cat) => {
    const porcentagem = totalGeral > 0 ? (cat.total / totalGeral) * 100 : 0;
    const inicio = acumulado;
    acumulado += porcentagem;
    const config = CATEGORIAS_CONFIG[cat.id] || { cor: '#7650bd' };
    return `${config.cor} ${inicio}% ${acumulado}%`;
  });

  const estiloPizza = {
    background: totalGeral > 0 
      ? `conic-gradient(${gradientePartes.join(', ')})` 
      : 'rgba(255, 255, 255, 0.1)',
  };

  return (
    <div className="sw-pref-grafico-pizza-card">
      <div className="sw-pref-card-titulo">
        <div>
          <h2>Ocorrências por Categoria</h2>
        </div>
      </div>

      {totalGeral > 0 ? (
        <div className="sw-pref-pizza-container">
          <div className="sw-pref-pizza-grafico" style={estiloPizza}>
            <div className="sw-pref-pizza-buraco">
              <span>Total</span>
              <strong>{totalGeral}</strong>
            </div>
          </div>

          <div className="sw-pref-pizza-legenda">
            {categorias.map((cat) => {
              const porcentagem = totalGeral > 0 ? ((cat.total / totalGeral) * 100).toFixed(1) : 0;
              const config = CATEGORIAS_CONFIG[cat.id] || { cor: '#7650bd', emoji: '📌' };
              
              return (
                <div className="sw-pref-legenda-item" key={cat.id}>
                  <span className="sw-pref-legenda-cor" style={{ backgroundColor: config.cor }} />
                  <div className="sw-pref-legenda-info">
                    <span>{config.emoji} {cat.nome}</span>
                    <b>{cat.total} ({porcentagem}%)</b>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="sw-pref-vazio">Não há ocorrências para os filtros selecionados.</p>
      )}
    </div>
  );
}