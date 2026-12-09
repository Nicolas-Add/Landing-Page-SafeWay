import { MESES, nf, plural, passoBonito } from "./mapaCalorData.js";

export default function BarrasMensais({ meses = [] }) {
  if (meses.length === 0) return null;

  const width = 320;
  const height = 225;
  const left = 44;
  const right = 8;
  const topMargin = 10;
  const bottom = 28;
  const soma = meses.reduce((total, mes) => total + mes.total, 0);
  const maiorValor = Math.max(1, ...meses.map((mes) => mes.total));
  const step = passoBonito(maiorValor / 4);
  const top = Math.ceil(maiorValor / step) * step;
  const slot = (width - left - right) / meses.length;
  const barWidth = slot * 0.68;
  const graphHeight = height - topMargin - bottom;
  const y = (value) => topMargin + (1 - value / top) * graphHeight;
  const ticks = [];
  for (let value = 0; value <= top; value += step) ticks.push(value);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mbars" role="img" aria-label="Ocorrências registradas por mês">
      {ticks.map((value) => <g key={value}>
        <line x1={left} x2={width - right} y1={y(value)} y2={y(value)} stroke="var(--mc-grid)" />
        <text x={left - 8} y={y(value) + 3.5} textAnchor="end" className="mx">{nf.format(value)}</text>
      </g>)}
      {meses.map((mes, index) => {
        const x = left + index * slot + (slot - barWidth) / 2;
        const barHeight = (mes.total / top) * graphHeight;
        const monthNumber = Number(String(mes.mes).slice(5, 7));
        const monthName = MESES[monthNumber - 1] ?? String(mes.mes);
        const percentage = soma ? ` (${Math.round((mes.total / soma) * 100)}% do total do gráfico)` : "";
        return <g key={mes.mes}>
          <rect x={x} y={y(mes.total)} width={barWidth} height={Math.max(barHeight, 0)} rx="4" fill="var(--mc-purple)">
            <title>{`${monthName}: ${plural(mes.total, "ocorrência", "ocorrências")}${percentage}`}</title>
          </rect>
          {mes.total > 0 && <text x={x + barWidth / 2} y={y(mes.total) - 4} textAnchor="middle" className="mv">{nf.format(mes.total)}</text>}
          <text x={x + barWidth / 2} y={height - 7} textAnchor="middle" className="mx">{monthName}</text>
        </g>;
      })}
    </svg>
  );
}
