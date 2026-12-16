import { formatDays } from "@workspace/ml-diagnosis";

export function CoverageBar({ days, compact = false }: { days: number | null; compact?: boolean }) {
  if (days == null) {
    return <span className="text-[13px] font-medium text-[var(--dx-muted)]">Não verificado</span>;
  }
  const finite = Number.isFinite(days) ? days : 45;
  const width = Math.max(8, Math.min(100, (finite / 45) * 100));
  const color = days <= 7 ? "var(--dx-bad)" : days <= 15 ? "var(--dx-warn)" : days <= 30 ? "var(--dx-primary)" : "var(--dx-good)";
  return (
    <div className={compact ? "flex items-center gap-2" : "flex min-w-[140px] items-center gap-2"}>
      <div className={compact ? "h-1.5 w-14 shrink-0 rounded-full bg-[var(--dx-track)]" : "h-1.5 flex-1 rounded-full bg-[var(--dx-track)]"} aria-hidden="true">
        <div className="h-1.5 rounded-full" style={{ width: `${width}%`, background: color }} />
      </div>
      <span className="text-[13px] font-medium tabular-nums">{formatDays(days)}</span>
    </div>
  );
}
