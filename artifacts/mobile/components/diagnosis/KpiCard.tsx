import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { KpiCardModel, Tone } from "@workspace/ml-diagnosis";
import { diagnosisFont, DiagnosisTheme as T } from "./theme";

function toneColor(tone: Tone): string {
  if (tone === "good") return T.good;
  if (tone === "bad") return T.bad;
  if (tone === "attention") return T.warn;
  return T.muted;
}

export function KpiCard({ kpi, width }: { kpi: KpiCardModel; width: "full" | "half" }) {
  return (
    <View style={[styles.card, width === "half" ? styles.half : styles.full]} accessibilityLabel={`${kpi.label}. ${kpi.value}. Período ${kpi.periodLabel}. ${kpi.trend.text}`}>
      <Text style={styles.label}>{kpi.label}</Text>
      <Text style={[styles.value, kpi.value === "Não verificado" && styles.unverified]}>{kpi.value}</Text>
      {kpi.secondary ? (
        <Text style={styles.secondary}>
          {kpi.secondary.label}: {kpi.secondary.value}. {kpi.secondary.trend.text}
        </Text>
      ) : null}
      <Text style={styles.period}>Período: {kpi.periodLabel}</Text>
      <Text style={[styles.trend, { color: toneColor(kpi.trend.tone) }]}>{kpi.trend.text}</Text>
      <Text style={styles.note}>{kpi.explanation}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: T.surface,
    borderColor: T.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  full: { width: "100%" },
  half: { width: "48.5%" },
  label: { fontFamily: diagnosisFont.medium, fontSize: 12, color: T.muted, textTransform: "uppercase" },
  value: { fontFamily: diagnosisFont.bold, fontSize: 22, color: T.text },
  unverified: { fontSize: 16, color: T.muted },
  secondary: { fontFamily: diagnosisFont.semibold, fontSize: 13, color: T.text },
  period: { fontFamily: diagnosisFont.regular, fontSize: 12, color: T.muted },
  trend: { fontFamily: diagnosisFont.medium, fontSize: 13 },
  note: { fontFamily: diagnosisFont.regular, fontSize: 12, lineHeight: 16, color: T.muted },
});
