import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { formatDays } from "@workspace/ml-diagnosis";
import { diagnosisFont, DiagnosisTheme as T } from "./theme";

export function CoverageBar({ days }: { days: number | null }) {
  if (days == null) {
    return <Text style={styles.missing}>Não verificado</Text>;
  }
  const finite = Number.isFinite(days) ? days : 45;
  const width = Math.max(8, Math.min(100, (finite / 45) * 100));
  const color = days <= 7 ? T.bad : days <= 15 ? T.warn : days <= 30 ? T.primary : T.good;
  return (
    <View style={styles.row}>
      <View style={styles.track} accessibilityElementsHidden>
        <View style={[styles.fill, { width: `${width}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.label}>{formatDays(days)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  track: { flex: 1, height: 6, borderRadius: 99, backgroundColor: T.track, overflow: "hidden" },
  fill: { height: 6, borderRadius: 99 },
  label: { fontFamily: diagnosisFont.medium, fontSize: 13, color: T.text },
  missing: { fontFamily: diagnosisFont.medium, fontSize: 13, color: T.muted },
});
