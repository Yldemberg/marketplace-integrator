import type { DiagnosisPeriod, Trend } from "./types";

export const UNVERIFIED = "Não verificado";

export function periodLabel(period: DiagnosisPeriod): string {
  if (period.preset === "today") return "Hoje";
  if (period.preset === "7d") return "7 dias";
  if (period.preset === "30d") return "30 dias";
  if (period.customFrom && period.customTo) {
    return `${formatDay(period.customFrom)} – ${formatDay(period.customTo)}`;
  }
  return "Personalizado";
}

export function formatDay(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "Sem data";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Data indisponível";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export function formatBRL(value: number, compact = false): string {
  if (compact && Math.abs(value) >= 10_000) {
    const thousands = value / 1000;
    const digits = Math.abs(thousands) >= 100 ? 0 : 1;
    const formatted = new Intl.NumberFormat("pt-BR", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(thousands);
    return `R$ ${formatted} mil`;
  }
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatNumber(value: number, digits = 0): string {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatPercent(value: number): string {
  return `${formatNumber(value, 1)}%`;
}

export function formatDays(value: number | null): string {
  if (value == null) return UNVERIFIED;
  if (!Number.isFinite(value)) return "Sem giro";
  const digits = Number.isInteger(value) ? 0 : 1;
  return `${formatNumber(value, digits)} dias`;
}

export function formatUnits(value: number | null): string {
  if (value == null) return UNVERIFIED;
  return formatNumber(value, 0);
}

export function unknownTrend(): Trend {
  return {
    direction: "unknown",
    text: "Variação não verificada",
    tone: "unknown",
  };
}

export function trendFromDelta(
  delta: number | null,
  unit: "percent" | "pp",
  preference: "higher-better" | "lower-better" | "neutral",
): Trend {
  if (delta == null || !Number.isFinite(delta)) return unknownTrend();
  const abs = Math.abs(delta);
  const amount = unit === "pp" ? `${formatNumber(abs, 1)} p.p.` : formatPercent(abs);
  if (delta === 0) {
    return {
      direction: "flat",
      text: unit === "pp" ? "→ estável, 0,0 p.p." : "→ estável, 0,0%",
      tone: "neutral",
    };
  }
  const direction = delta > 0 ? "up" : "down";
  const word = delta > 0 ? "alta" : "queda";
  const arrow = delta > 0 ? "↑" : "↓";
  let tone: Trend["tone"] = "neutral";
  if (preference === "higher-better") tone = delta > 0 ? "good" : "bad";
  if (preference === "lower-better") tone = delta > 0 ? "bad" : "good";
  return {
    direction,
    text: `${arrow} ${word} de ${amount}`,
    tone,
  };
}
