import { useMemo, useState } from "react";
import {
  compareSkus,
  formatNumber,
  formatPercent,
  formatUnits,
  type SkuRowModel,
  type SkuSortKey,
} from "@workspace/ml-diagnosis";
import { CoverageBar } from "./CoverageBar";
import { RiskBadge } from "./RiskBadge";

const columns: { key: SkuSortKey; label: string }[] = [
  { key: "risk", label: "Risco" },
  { key: "coverage", label: "Cobertura" },
  { key: "revenue", label: "Receita" },
  { key: "velocity", label: "Velocidade" },
];

function share(value: number | null): string {
  return value == null ? "Não verificado" : formatPercent(value * 100);
}

function SkuFacts({ row }: { row: SkuRowModel }) {
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
      <div>
        <dt className="text-[var(--dx-muted)]">Participação</dt>
        <dd>{share(row.revenueShare)}</dd>
      </div>
      <div>
        <dt className="text-[var(--dx-muted)]">Acumulada</dt>
        <dd>{share(row.cumulativeShare)}</dd>
      </div>
      <div>
        <dt className="text-[var(--dx-muted)]">Unidades 30d</dt>
        <dd>{formatUnits(row.units30d)}</dd>
      </div>
      <div>
        <dt className="text-[var(--dx-muted)]">Velocidade 7d / 30d</dt>
        <dd>
          {row.velocity7d == null || row.velocity30d == null
            ? "Não verificado"
            : `${formatNumber(row.velocity7d, 1)} / ${formatNumber(row.velocity30d, 1)}`}
        </dd>
      </div>
      <div>
        <dt className="text-[var(--dx-muted)]">Full / próprio / a caminho</dt>
        <dd>
          {formatUnits(row.stockFull)} / {formatNumber(row.stockOwn)} / {formatUnits(row.stockInbound)}
        </dd>
      </div>
      <div>
        <dt className="text-[var(--dx-muted)]">Reposição 30 / 45 dias</dt>
        <dd>
          {row.replenish30 == null || row.replenish45 == null
            ? "Não verificado"
            : `${formatNumber(row.replenish30)} / ${formatNumber(row.replenish45)}`}
        </dd>
      </div>
      <div className="col-span-2">
        <dt className="text-[var(--dx-muted)]">Cobertura Full</dt>
        <dd className="mt-1">
          <CoverageBar days={row.coverageFullDays} />
        </dd>
      </div>
      <div className="col-span-2">
        <dt className="text-[var(--dx-muted)]">Cobertura total</dt>
        <dd className="mt-1">
          <CoverageBar days={row.coverageTotalDays} />
        </dd>
      </div>
    </dl>
  );
}

export function CurveATable({ rows }: { rows: SkuRowModel[] }) {
  const [key, setKey] = useState<SkuSortKey>("risk");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const ordered = useMemo(
    () => [...rows].sort((a, b) => compareSkus(a, b, key, direction)),
    [rows, key, direction],
  );

  function sortBy(next: SkuSortKey) {
    if (next === key) {
      setDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setKey(next);
    setDirection(next === "revenue" || next === "velocity" ? "desc" : "asc");
  }

  if (rows.length === 0) {
    return (
      <p className="dx-card px-4 py-8 text-center text-[14px] text-[var(--dx-muted)]">
        Nenhum produto no cadastro desta conta.
      </p>
    );
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Ordenar SKUs">
        {columns.map((column) => {
          const active = key === column.key;
          return (
            <button
              key={column.key}
              type="button"
              className="dx-control border border-[var(--dx-border)] bg-[var(--dx-surface)] px-3 py-2 text-[13px] font-medium"
              aria-pressed={active}
              onClick={() => sortBy(column.key)}
            >
              {column.label}
              {active ? (direction === "asc" ? " crescente" : " decrescente") : ""}
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 md:hidden">
        {ordered.map((row) => (
          <article key={row.sku} className="dx-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-semibold">{row.name}</h3>
                <p className="text-[12px] text-[var(--dx-muted)]">
                  SKU {row.sku} · {row.listingCount} anúncio(s) · {row.curve === "A" ? "Curva A" : "Fora da Curva A"}
                </p>
                <p className="text-[12px] text-[var(--dx-muted)]">{row.priceLabel}</p>
              </div>
              <RiskBadge risk={row.risk} />
            </div>
            <div className="mt-3">
              <SkuFacts row={row} />
            </div>
          </article>
        ))}
      </div>

      <div className="hidden md:block dx-card overflow-x-auto">
        <table className="w-full min-w-[980px] table-auto border-collapse text-left text-[13px] xl:min-w-0 xl:table-fixed">
          <caption className="sr-only">
            SKUs agregados, ordenados por {key}, com Curva A apenas quando há receita de 30 dias
          </caption>
          <colgroup>
            <col className="w-[16%]" />
            <col className="w-[7%]" />
            <col className="w-[7%]" />
            <col className="w-[6%]" />
            <col className="w-[8%]" />
            <col className="w-[5%]" />
            <col className="w-[6%]" />
            <col className="w-[7%]" />
            <col className="w-[12%]" />
            <col className="w-[12%]" />
            <col className="w-[7%]" />
            <col className="w-[7%]" />
          </colgroup>
          <thead className="bg-[var(--dx-surface-muted)] text-[12px] text-[var(--dx-muted)]">
            <tr>
              {[
                "Produto / SKU",
                "Participação",
                "Acumulada",
                "Unid. 30d",
                "Vel. 7d / 30d",
                "Full",
                "Próprio",
                "A caminho",
                "Cobertura Full",
                "Cobertura total",
                "Risco",
                "Reposição 30/45",
              ].map((heading) => (
                <th key={heading} scope="col" className="whitespace-normal px-2 py-3 font-medium">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ordered.map((row) => (
              <tr key={row.sku} className="border-t border-[var(--dx-border)]">
                <th scope="row" className="max-w-[220px] px-2 py-3 font-medium">
                  <div>{row.name}</div>
                  <div className="font-normal text-[var(--dx-muted)]">
                    {row.sku} · {row.listingCount} anúncio(s) · {row.curve === "A" ? "Curva A" : "Fora da Curva A"}
                  </div>
                  <div className="font-normal text-[var(--dx-muted)]">{row.priceLabel}</div>
                </th>
                <td className="px-2 py-3">{share(row.revenueShare)}</td>
                <td className="px-2 py-3">{share(row.cumulativeShare)}</td>
                <td className="px-2 py-3">{formatUnits(row.units30d)}</td>
                <td className="px-2 py-3">
                  {row.velocity7d == null || row.velocity30d == null
                    ? "Não verificado"
                    : `${formatNumber(row.velocity7d, 1)} / ${formatNumber(row.velocity30d, 1)}`}
                </td>
                <td className="px-2 py-3">{formatUnits(row.stockFull)}</td>
                <td className="px-2 py-3">{formatNumber(row.stockOwn)}</td>
                <td className="px-2 py-3">{formatUnits(row.stockInbound)}</td>
                <td className="px-2 py-3">
                  <CoverageBar days={row.coverageFullDays} compact />
                </td>
                <td className="px-2 py-3">
                  <CoverageBar days={row.coverageTotalDays} compact />
                </td>
                <td className="px-2 py-3">
                  <RiskBadge risk={row.risk} />
                </td>
                <td className="px-2 py-3">
                  {row.replenish30 == null || row.replenish45 == null
                    ? "Não verificado"
                    : `${formatNumber(row.replenish30)} / ${formatNumber(row.replenish45)}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
