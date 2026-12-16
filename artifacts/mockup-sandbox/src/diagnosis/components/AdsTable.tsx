import {
  formatBRL,
  formatNumber,
  formatPercent,
  type AdsRowModel,
} from "@workspace/ml-diagnosis";
import { trendClass } from "../tone";

function money(value: number | null): { text: string; title?: string } {
  if (value == null) return { text: "Não verificado" };
  if (Math.abs(value) >= 10_000) return { text: formatBRL(value, true), title: formatBRL(value) };
  return { text: formatBRL(value), title: formatBRL(value) };
}

function Bar({ value, max }: { value: number | null; max: number | null }) {
  if (value == null || max == null || max <= 0) {
    return <span className="text-[12px] text-[var(--dx-muted)]">Sem barra</span>;
  }
  const width = Math.max(4, Math.min(100, (value / max) * 100));
  return (
    <div className="mt-1 h-1.5 w-full rounded-full bg-[var(--dx-track)]" aria-hidden="true">
      <div className="h-1.5 rounded-full bg-[var(--dx-primary)]" style={{ width: `${width}%` }} />
    </div>
  );
}

export function AdsTable({ rows }: { rows: AdsRowModel[] }) {
  if (rows.length === 0) {
    return (
      <p className="dx-card px-4 py-8 text-center text-[14px] text-[var(--dx-muted)]">
        Nenhuma campanha verificada. Product Ads não veio da API.
      </p>
    );
  }
  const maxSpend = Math.max(...rows.map((row) => row.spend ?? 0));
  const maxRoas = Math.max(...rows.map((row) => row.roas ?? 0));

  return (
    <>
      <div className="grid gap-3 lg:hidden">
        {rows.map((row) => {
          const spend = money(row.spend);
          const revenue = money(row.revenue);
          return (
            <article key={row.id} className="dx-card p-4">
              <h3 className="text-[14px] font-semibold">{row.campaign}</h3>
              <p className="text-[12px] text-[var(--dx-muted)]">
                {row.sku ?? "SKU não verificado"} · {row.status ?? "Status não verificado"}
              </p>
              <p className={`mt-2 text-[13px] font-medium ${trendClass(row.diagnosisTone)}`}>{row.diagnosis}</p>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
                <div>
                  <dt className="text-[var(--dx-muted)]">Orçamento diário</dt>
                  <dd title={money(row.dailyBudget).title}>{money(row.dailyBudget).text}</dd>
                </div>
                <div>
                  <dt className="text-[var(--dx-muted)]">ROAS objetivo</dt>
                  <dd>{row.targetRoas == null ? "Não verificado" : `${formatNumber(row.targetRoas, 1)}x`}</dd>
                </div>
                <div>
                  <dt className="text-[var(--dx-muted)]">Investimento</dt>
                  <dd title={spend.title}>{spend.text}</dd>
                  <Bar value={row.spend} max={maxSpend} />
                </div>
                <div>
                  <dt className="text-[var(--dx-muted)]">ROAS real</dt>
                  <dd>{row.roas == null ? "Não verificado" : `${formatNumber(row.roas, 1)}x`}</dd>
                  <Bar value={row.roas} max={maxRoas} />
                </div>
                <div>
                  <dt className="text-[var(--dx-muted)]">Receita</dt>
                  <dd title={revenue.title}>{revenue.text}</dd>
                </div>
                <div>
                  <dt className="text-[var(--dx-muted)]">ACOS</dt>
                  <dd>{row.acos == null ? "Não verificado" : formatPercent(row.acos)}</dd>
                </div>
              </dl>
            </article>
          );
        })}
      </div>
      <div className="hidden lg:block dx-card overflow-x-auto">
        <table className="w-full min-w-[1100px] border-collapse text-left text-[13px]">
          <caption className="sr-only">Campanhas de Product Ads com diagnóstico e números</caption>
          <thead className="bg-[var(--dx-surface-muted)] text-[12px] text-[var(--dx-muted)]">
            <tr>
              {[
                "Campanha",
                "Status",
                "Orçamento / ROAS objetivo",
                "Impressões",
                "Cliques",
                "CTR",
                "CPC",
                "Investimento",
                "Vendas",
                "Receita",
                "ACOS",
                "ROAS",
                "Diagnóstico",
              ].map((heading) => (
                <th key={heading} scope="col" className="px-3 py-3 font-medium">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const spend = money(row.spend);
              const revenue = money(row.revenue);
              const budget = money(row.dailyBudget);
              return (
                <tr key={row.id} className="border-t border-[var(--dx-border)] align-top">
                  <th scope="row" className="px-3 py-3 font-medium">
                    {row.campaign}
                    <div className="font-normal text-[var(--dx-muted)]">{row.sku ?? "SKU não verificado"}</div>
                  </th>
                  <td className="px-3 py-3">{row.status ?? "Não verificado"}</td>
                  <td className="px-3 py-3">
                    <span title={budget.title}>{budget.text}</span>
                    <div>{row.targetRoas == null ? "ROAS objetivo não verificado" : `${formatNumber(row.targetRoas, 1)}x`}</div>
                  </td>
                  <td className="px-3 py-3">{row.impressions == null ? "Não verificado" : formatNumber(row.impressions)}</td>
                  <td className="px-3 py-3">{row.clicks == null ? "Não verificado" : formatNumber(row.clicks)}</td>
                  <td className="px-3 py-3">{row.ctr == null ? "Não verificado" : formatPercent(row.ctr)}</td>
                  <td className="px-3 py-3" title={row.cpc == null ? undefined : formatBRL(row.cpc)}>
                    {row.cpc == null ? "Não verificado" : formatBRL(row.cpc)}
                  </td>
                  <td className="px-3 py-3" title={spend.title}>
                    {spend.text}
                    <Bar value={row.spend} max={maxSpend} />
                  </td>
                  <td className="px-3 py-3">{row.attributedSales == null ? "Não verificado" : formatNumber(row.attributedSales)}</td>
                  <td className="px-3 py-3" title={revenue.title}>{revenue.text}</td>
                  <td className="px-3 py-3">{row.acos == null ? "Não verificado" : formatPercent(row.acos)}</td>
                  <td className="px-3 py-3">
                    {row.roas == null ? "Não verificado" : `${formatNumber(row.roas, 1)}x`}
                    <Bar value={row.roas} max={maxRoas} />
                  </td>
                  <td className={`px-3 py-3 ${trendClass(row.diagnosisTone)}`}>{row.diagnosis}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
