import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { formatBRL, formatNumber, formatPercent, type AdsRowModel } from "@workspace/ml-diagnosis";
import { diagnosisFont, DiagnosisTheme as T } from "./theme";

function money(value: number | null): string {
  if (value == null) return "Não verificado";
  return Math.abs(value) >= 10_000 ? formatBRL(value, true) : formatBRL(value);
}

export function AdsTable({ rows }: { rows: AdsRowModel[] }) {
  if (rows.length === 0) {
    return <Text style={styles.empty}>Nenhuma campanha verificada. Product Ads não veio da API.</Text>;
  }
  const maxSpend = Math.max(...rows.map((row) => row.spend ?? 0), 0);
  return (
    <View style={styles.wrap}>
      {rows.map((row) => {
        const width = row.spend != null && maxSpend > 0 ? Math.max(4, (row.spend / maxSpend) * 100) : 0;
        return (
          <View key={row.id} style={styles.card}>
            <Text style={styles.title}>{row.campaign}</Text>
            <Text style={styles.meta}>{row.sku ?? "SKU não verificado"} · {row.status ?? "Status não verificado"}</Text>
            <Text style={styles.body}>{row.diagnosis}</Text>
            <Text style={styles.meta}>Orçamento diário: {money(row.dailyBudget)}</Text>
            <Text style={styles.meta}>ROAS objetivo: {row.targetRoas == null ? "Não verificado" : `${formatNumber(row.targetRoas, 1)}x`}</Text>
            <Text style={styles.meta}>
              Impressões {row.impressions == null ? "não verificadas" : formatNumber(row.impressions)} · cliques{" "}
              {row.clicks == null ? "não verificados" : formatNumber(row.clicks)} · CTR {row.ctr == null ? "não verificado" : formatPercent(row.ctr)} · CPC{" "}
              {row.cpc == null ? "não verificado" : formatBRL(row.cpc)}
            </Text>
            <Text style={styles.meta}>
              Investimento {money(row.spend)} · vendas {row.attributedSales == null ? "não verificadas" : formatNumber(row.attributedSales)} · receita {money(row.revenue)}
            </Text>
            <Text style={styles.meta}>
              ACOS {row.acos == null ? "não verificado" : formatPercent(row.acos)} · ROAS {row.roas == null ? "não verificado" : `${formatNumber(row.roas, 1)}x`}
            </Text>
            {width > 0 ? (
              <View style={styles.track} accessibilityElementsHidden>
                <View style={[styles.fill, { width: `${width}%` }]} />
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  card: { backgroundColor: T.surface, borderRadius: 14, borderWidth: 1, borderColor: T.border, padding: 14, gap: 4 },
  title: { fontFamily: diagnosisFont.semibold, fontSize: 14, color: T.text },
  body: { fontFamily: diagnosisFont.medium, fontSize: 13, color: T.text },
  meta: { fontFamily: diagnosisFont.regular, fontSize: 12, lineHeight: 17, color: T.muted },
  empty: { fontFamily: diagnosisFont.regular, fontSize: 14, color: T.muted, backgroundColor: T.surface, borderRadius: 14, padding: 16 },
  track: { height: 6, borderRadius: 99, backgroundColor: T.track, overflow: "hidden", marginTop: 6 },
  fill: { height: 6, backgroundColor: T.primary },
});
