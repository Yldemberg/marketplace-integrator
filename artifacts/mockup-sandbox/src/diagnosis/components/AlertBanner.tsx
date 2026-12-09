import type { AlertModel } from "@workspace/ml-diagnosis";

const tone: Record<AlertModel["severity"], string> = {
  critical: "border-l-[var(--dx-bad)] bg-[var(--dx-bad-bg)]",
  attention: "border-l-[var(--dx-warn)] bg-[var(--dx-warn-bg)]",
  unverified: "border-l-[#8aa0b8] bg-[var(--dx-surface)]",
};

const label: Record<AlertModel["severity"], string> = {
  critical: "Crítico",
  attention: "Atenção",
  unverified: "Não verificado",
};

export function AlertBanner({ alert }: { alert: AlertModel }) {
  return (
    <article className={`rounded-[14px] border border-[var(--dx-border)] border-l-4 px-4 py-3 ${tone[alert.severity]}`}>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide">{label[alert.severity]}</span>
        <h3 className="text-[14px] font-semibold">{alert.title}</h3>
      </div>
      <dl className="mt-2 grid gap-2 text-[13px] sm:grid-cols-3">
        <div>
          <dt className="text-[12px] text-[var(--dx-muted)]">Evidência</dt>
          <dd>{alert.evidence}</dd>
        </div>
        <div>
          <dt className="text-[12px] text-[var(--dx-muted)]">Impacto</dt>
          <dd>{alert.impact}</dd>
        </div>
        <div>
          <dt className="text-[12px] text-[var(--dx-muted)]">Ação recomendada</dt>
          <dd>{alert.action}</dd>
        </div>
      </dl>
    </article>
  );
}
