import type { KpiCardModel } from "@workspace/ml-diagnosis";
import { trendClass } from "../tone";

function Value({
  value,
  title,
}: {
  value: string;
  title: string | null;
}) {
  const unverified = value === "Não verificado";
  return (
    <p
      className={
        unverified
          ? "text-[16px] font-semibold text-[var(--dx-muted)]"
          : "text-[22px] font-semibold leading-tight tracking-tight tabular-nums"
      }
      title={title ?? undefined}
    >
      {value}
    </p>
  );
}

export function KpiCard({ kpi }: { kpi: KpiCardModel }) {
  return (
    <article className="dx-card flex min-w-0 flex-col gap-2 p-4" aria-labelledby={`kpi-${kpi.id}`}>
      <h3 id={`kpi-${kpi.id}`} className="text-[12px] font-medium uppercase tracking-wide text-[var(--dx-muted)]">
        {kpi.label}
      </h3>
      <Value value={kpi.value} title={kpi.valueTitle} />
      {kpi.secondary ? (
        <div className="flex items-baseline justify-between gap-3 border-t border-[var(--dx-border)] pt-2">
          <span className="text-[12px] text-[var(--dx-muted)]">{kpi.secondary.label}</span>
          <span className="text-[16px] font-semibold tabular-nums" title={kpi.secondary.valueTitle ?? undefined}>
            {kpi.secondary.value}
          </span>
        </div>
      ) : null}
      <p className="text-[12px] text-[var(--dx-muted)]">Período: {kpi.periodLabel}</p>
      <p className={`text-[13px] font-medium ${trendClass(kpi.trend.tone)}`}>{kpi.trend.text}</p>
      {kpi.secondary ? (
        <p className={`text-[12px] ${trendClass(kpi.secondary.trend.tone)}`}>
          ROAS: {kpi.secondary.trend.text}
        </p>
      ) : null}
      <p className="text-[12px] leading-5 text-[var(--dx-muted)]">{kpi.explanation}</p>
    </article>
  );
}
