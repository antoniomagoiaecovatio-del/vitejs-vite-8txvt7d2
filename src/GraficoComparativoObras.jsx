import React from 'react';
import { RiBarChartHorizontalLine } from '@remixicon/react';

import { Card } from './components/Card/Card';

// Compara el Hs MO / kWp de las obras que estén filtradas en el "Detalle de obras",
// en el mismo orden que la tabla. La línea punteada es el promedio de la fila TOTAL / PROMEDIO.
export default function GraficoComparativoObras({ obras, promedio, colorDe }) {
  const conDato = obras.filter((o) => o.hs_mo_kwp !== null && o.hs_mo_kwp !== undefined && Number.isFinite(Number(o.hs_mo_kwp)));
  const sinDato = obras.length - conDato.length;
  // 10 % de aire a la derecha para que la barra más larga no toque el borde.
  const maximo = Math.max(...conDato.map((o) => Number(o.hs_mo_kwp)), 0) * 1.1 || 1;
  const posPromedio = promedio !== null ? (promedio / maximo) * 100 : null;
  const columnas = { display: 'grid', gridTemplateColumns: 'minmax(110px, 260px) minmax(0, 1fr) 48px', columnGap: 12, alignItems: 'center' };

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-400">
            <RiBarChartHorizontalLine className="size-4" aria-hidden="true" />
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Comparación de Hs MO / kWp</div>
            <div className="text-[11px] text-gray-500">
              {conDato.length} {conDato.length === 1 ? 'obra filtrada' : 'obras filtradas'} en la tabla · menos horas es mejor
              {sinDato > 0 && ` · ${sinDato} sin dato`}
            </div>
          </div>
        </div>
        {promedio !== null && (
          <div className="flex items-center gap-2 text-[11px] text-gray-400">
            <span className="inline-block w-5 border-t border-dashed border-gray-300" />
            Promedio {promedio.toFixed(2)}
          </div>
        )}
      </div>

      {conDato.length === 0 ? (
        <div className="py-8 text-center text-sm text-gray-500">No hay obras con indicador para comparar.</div>
      ) : (
        <div className="max-h-[520px] overflow-y-auto pr-1">
          {conDato.map((o, i) => {
            const valor = Number(o.hs_mo_kwp);
            const color = colorDe(valor);
            return (
              <div key={`${o.nombre}-${i}`} style={columnas} title={`${o.nombre} · ${o.kwp} kWp · ${valor.toFixed(2)} Hs MO/kWp`}>
                <div className="min-w-0 py-1.5 text-right">
                  <div className="truncate text-xs font-medium text-gray-200">{o.nombre}</div>
                  <div className="text-[10px] text-gray-500">{o.kwp} kWp</div>
                </div>
                <div className="relative h-full min-h-[40px]">
                  <div
                    className="absolute left-0 top-1/2 h-5 -translate-y-1/2 rounded-r transition-[width] duration-300"
                    style={{ width: `${(valor / maximo) * 100}%`, minWidth: 3, background: color }}
                  />
                  {posPromedio !== null && conDato.length > 1 && (
                    <div className="absolute inset-y-0 border-l border-dashed border-gray-300/60" style={{ left: `${posPromedio}%` }} />
                  )}
                </div>
                <span className="text-right text-sm font-bold tabular-nums" style={{ color }}>
                  {valor.toFixed(2)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
