import { MESES, nf, plural, passoBonito } from "../../data/mapaCalorData";

export default function BarrasMensais({ meses }) {
  const W = 280;
  const H = 225;
  const L = 44;
  const R = 8;
  const T = 10;
  const B = 24;

  const soma = meses.reduce((a, m) => a + m.total, 0);
  const maiorValor = Math.max(1, ...meses.map((m) => m.total));
  const step = passoBonito(maiorValor / 4);
  const top = Math.ceil(maiorValor / step) * step;
  const slot = (W - L - R) / meses.length;
  const bw = slot * 0.72;
  const y = (v) => T + (1 - v / top) * (H - T - B);
  const ticks = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mbars" role="img" aria-label="Ocorrências registradas por mês">
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--mc-grid)" />
          <text x={L - 8} y={y(v) + 3.5} textAnchor="end" className="mx">
            {nf.format(v)}
          </text>
        </g>
      ))}
      {meses.map((m, i) => {
        const x = L + i * slot + (slot - bw) / 2;
        const h = (m.total / top) * (H - T - B);
        const mm = Number(m.mes.slice(5, 7));
        const pct = soma ? ` (${Math.round((m.total / soma) * 100)}% do total do gráfico)` : "";
        return (
          <g key={m.mes}>
            <rect
              x={x}
              y={y(m.total)}
              width={bw}
              height={Math.max(h, 0)}
              rx="4"
              fill="var(--mc-purple)"
            >
              <title>{`${MESES[mm - 1]}: ${plural(m.total, "ocorrência", "ocorrências")}${pct}`}</title>
            </rect>
            {m.total > 0 && (
              <text x={x + bw / 2} y={y(m.total) - 3} textAnchor="middle" className="mv">
                {nf.format(m.total)}
              </text>
            )}
            <text x={x + bw / 2} y={H - 7} textAnchor="middle" className="mx">
              {MESES[mm - 1]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
