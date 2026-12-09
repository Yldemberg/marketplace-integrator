import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { AlertModel } from "@workspace/ml-diagnosis";
import { diagnosisFont, DiagnosisTheme as T } from "./theme";

const bar: Record<AlertModel["severity"], string> = {
  critical: T.bad,
  attention: T.warn,
  unverified: "#8AA0B8",
};

const label: Record<AlertModel["severity"], string> = {
  critical: "Crítico",
  attention: "Atenção",
  unverified: "Não verificado",
};

export function AlertBanner({ alert }: { alert: AlertModel }) {
  return (
    <View style={[styles.card, { borderLeftColor: bar[alert.severity] }]}>
      <Text style={styles.kicker}>{label[alert.severity]}</Text>
      <Text style={styles.title}>{alert.title}</Text>
      <Text style={styles.body}>Evidência: {alert.evidence}</Text>
      <Text style={styles.body}>Impacto: {alert.impact}</Text>
      <Text style={styles.body}>Ação: {alert.action}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: T.surface,
    borderColor: T.border,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  kicker: { fontFamily: diagnosisFont.semibold, fontSize: 11, color: T.muted, textTransform: "uppercase" },
  title: { fontFamily: diagnosisFont.semibold, fontSize: 14, color: T.text },
  body: { fontFamily: diagnosisFont.regular, fontSize: 13, lineHeight: 18, color: T.text },
});
