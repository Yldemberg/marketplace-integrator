import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { RiskLevel } from "@workspace/ml-diagnosis";
import { diagnosisFont, DiagnosisTheme as T } from "./theme";

const copy: Record<RiskLevel, { label: string; color: string; bg: string }> = {
  critical: { label: "Crítico", color: T.bad, bg: T.badBg },
  attention: { label: "Atenção", color: T.warn, bg: T.warnBg },
  watch: { label: "Vigilância", color: T.primary, bg: "#E7F0FA" },
  safe: { label: "Seguro", color: T.good, bg: T.goodBg },
  excess: { label: "Excesso", color: T.text, bg: T.neutralBg },
  unknown: { label: "Não verificado", color: T.muted, bg: T.neutralBg },
};

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  const item = copy[risk];
  return (
    <View style={[styles.badge, { backgroundColor: item.bg }]} accessibilityLabel={`Risco ${item.label}`}>
      <Text style={[styles.text, { color: item.color }]}>{item.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderRadius: 9, paddingHorizontal: 8, paddingVertical: 4 },
  text: { fontFamily: diagnosisFont.semibold, fontSize: 12 },
});
