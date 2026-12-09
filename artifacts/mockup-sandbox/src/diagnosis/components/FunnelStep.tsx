import { formatNumber, type FunnelStepModel } from "@workspace/ml-diagnosis";
import { trendClass } from "../tone";

export function FunnelStep({ step }: { step: FunnelStepModel }) {
  return (
    <article
      className={`dx-card min-w-0 flex-1 p-4 ${step.isLargestDrop ? "ring-2 ring-[var(--dx-bad)]" : ""}`}
      aria-current={step.isLargestDrop ? "true" : undefined}
    >
      <h3 className="text-[12px] font-medium uppercase tracking-wide text-[var(--dx-muted)]">{step.label}</h3>
      <p className="mt-2 text-[22px] font-semibold tabular-nums">
        {step.value == null ? <span className="text-[16px] text-[var(--dx-muted)]">Não verificado</span> : formatNumber(step.value)}
      </p>
      <p className="mt-1 text-[12px] text-[var(--dx-muted)]">Período: {step.periodLabel}</p>
      <p className={`mt-1 text-[13px] font-medium ${trendClass(step.trend.tone)}`}>{step.trend.text}</p>
      <p className="mt-2 text-[13px]">{step.passRateLabel}</p>
      {step.isLargestDrop ? (
        <p className="mt-2 text-[12px] font-semibold text-[var(--dx-bad)]">Maior queda entre as taxas conhecidas</p>
      ) : null}
    </article>
  );
}
