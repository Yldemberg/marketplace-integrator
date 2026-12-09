import type { Tone } from "@workspace/ml-diagnosis";

export function trendClass(tone: Tone): string {
  if (tone === "good") return "text-[var(--dx-good)]";
  if (tone === "bad") return "text-[var(--dx-bad)]";
  if (tone === "attention") return "text-[var(--dx-warn)]";
  return "text-[var(--dx-muted)]";
}

export function riskTone(risk: string): { label: string; className: string } {
  switch (risk) {
    case "critical":
      return { label: "Crítico", className: "bg-[var(--dx-bad-bg)] text-[var(--dx-bad)]" };
    case "attention":
      return { label: "Atenção", className: "bg-[var(--dx-warn-bg)] text-[var(--dx-warn)]" };
    case "watch":
      return { label: "Vigilância", className: "bg-[#e7f0fa] text-[#1b4f8a] dark:bg-[#1a2c42] dark:text-[#b9d4f5]" };
    case "safe":
      return { label: "Seguro", className: "bg-[var(--dx-good-bg)] text-[var(--dx-good)]" };
    case "excess":
      return { label: "Excesso", className: "bg-[var(--dx-neutral-bg)] text-[var(--dx-text)]" };
    default:
      return { label: "Não verificado", className: "bg-[var(--dx-neutral-bg)] text-[var(--dx-muted)]" };
  }
}
