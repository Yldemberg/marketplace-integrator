import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { formatNumber, type FunnelStepModel, type Tone } from "@workspace/ml-diagnosis";
import { diagnosisFont, DiagnosisTheme as T } from "./theme";

function toneColor(tone: Tone): string {
  if (tone === "good") return T.good;
  if (tone === "bad") return T.bad;
  if (tone === "attention") return T.warn;
  return T.muted;
}

export function FunnelStep({ step }: { step: FunnelStepModel }) {
  return (
    <View style={[styles.card, step.isLargestDrop && styles.drop]}>
      <Text style={styles.label}>{step.label}</Text>
      <Text style={styles.value}>{step.value == null ? "Não verificado" : formatNumber(step.value)}</Text>
      <Text style={styles.meta}>Período: {step.periodLabel}</Text>
      <Text style={[styles.meta, { color: toneColor(step.trend.tone) }]}>{step.trend.text}</Text>
      <Text style={styles.meta}>{step.passRateLabel}</Text>
      {step.isLargestDrop ? <Text style={styles.dropText}>Maior queda entre as taxas conhecidas</Text> : null}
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
  drop: { borderColor: T.bad },
  label: { fontFamily: diagnosisFont.medium, fontSize: 12, color: T.muted, textTransform: "uppercase" },
  value: { fontFamily: diagnosisFont.bold, fontSize: 22, color: T.text },
  meta: { fontFamily: diagnosisFont.regular, fontSize: 13, color: T.muted },
  dropText: { fontFamily: diagnosisFont.semibold, fontSize: 12, color: T.bad },
});
