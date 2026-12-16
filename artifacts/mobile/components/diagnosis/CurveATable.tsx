import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  compareSkus,
  formatNumber,
  formatPercent,
  formatUnits,
  type SkuRowModel,
  type SkuSortKey,
} from "@workspace/ml-diagnosis";
import { CoverageBar } from "./CoverageBar";
import { RiskBadge } from "./RiskBadge";
import { diagnosisFont, DiagnosisTheme as T } from "./theme";

const sorts: { key: SkuSortKey; label: string }[] = [
  { key: "risk", label: "Risco" },
  { key: "coverage", label: "Cobertura" },
  { key: "revenue", label: "Receita" },
  { key: "velocity", label: "Velocidade" },
];

function share(value: number | null): string {
  return value == null ? "Não verificado" : formatPercent(value * 100);
}

export function CurveATable({ rows, wide }: { rows: SkuRowModel[]; wide: boolean }) {
  const [key, setKey] = useState<SkuSortKey>("risk");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const ordered = useMemo(() => [...rows].sort((a, b) => compareSkus(a, b, key, direction)), [rows, key, direction]);

  if (rows.length === 0) {
    return <Text style={styles.empty}>Nenhum produto no cadastro desta conta.</Text>;
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.sorts} accessibilityRole="tablist">
        {sorts.map((item) => {
          const active = item.key === key;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                if (active) {
                  setDirection((current) => (current === "asc" ? "desc" : "asc"));
                  return;
                }
                setKey(item.key);
                setDirection(item.key === "revenue" || item.key === "velocity" ? "desc" : "asc");
              }}
              style={[styles.sort, active && styles.sortActive]}
            >
              <Text style={[styles.sortText, active && styles.sortTextActive]}>
                {item.label}
                {active ? (direction === "asc" ? " crescente" : " decrescente") : ""}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {wide ? (
        <ScrollView horizontal accessibilityLabel="Tabela de SKUs">
          <View>
            {ordered.map((row) => (
              <View key={row.sku} style={styles.tableRow}>
                <View style={styles.product}>
                  <Text style={styles.name}>{row.name}</Text>
                  <Text style={styles.meta}>
                    {row.sku} · {row.listingCount} anúncio(s) · {row.curve === "A" ? "Curva A" : "Fora da Curva A"}
                  </Text>
                  <Text style={styles.meta}>{row.priceLabel}</Text>
                </View>
                <Text style={styles.cell}>{share(row.revenueShare)}</Text>
                <Text style={styles.cell}>{formatUnits(row.units30d)}</Text>
                <Text style={styles.cell}>{formatUnits(row.stockFull)} Full / {formatNumber(row.stockOwn)} próprio</Text>
                <View style={styles.coverage}>
                  <CoverageBar days={row.coverageFullDays} />
                </View>
                <RiskBadge risk={row.risk} />
              </View>
            ))}
          </View>
        </ScrollView>
      ) : (
        ordered.map((row) => (
          <View key={row.sku} style={styles.card}>
            <View style={styles.cardHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{row.name}</Text>
                <Text style={styles.meta}>
                  {row.sku} · {row.listingCount} anúncio(s) · {row.curve === "A" ? "Curva A" : "Fora da Curva A"}
                </Text>
                <Text style={styles.meta}>{row.priceLabel}</Text>
              </View>
              <RiskBadge risk={row.risk} />
            </View>
            <Text style={styles.meta}>Participação: {share(row.revenueShare)} · acumulada {share(row.cumulativeShare)}</Text>
            <Text style={styles.meta}>Unidades 30d: {formatUnits(row.units30d)}</Text>
            <Text style={styles.meta}>
              Velocidade 7d/30d:{" "}
              {row.velocity7d == null || row.velocity30d == null
                ? "Não verificado"
                : `${formatNumber(row.velocity7d, 1)} / ${formatNumber(row.velocity30d, 1)}`}
            </Text>
            <Text style={styles.meta}>
              Full {formatUnits(row.stockFull)} · próprio {formatNumber(row.stockOwn)} · a caminho {formatUnits(row.stockInbound)}
            </Text>
            <Text style={styles.meta}>Cobertura Full</Text>
            <CoverageBar days={row.coverageFullDays} />
            <Text style={styles.meta}>Cobertura total</Text>
            <CoverageBar days={row.coverageTotalDays} />
            <Text style={styles.meta}>
              Reposição 30/45:{" "}
              {row.replenish30 == null ? "Não verificado" : `${formatNumber(row.replenish30)} / ${formatNumber(row.replenish45 ?? 0)}`}
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  sorts: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  sort: { borderWidth: 1, borderColor: T.border, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: T.surface },
  sortActive: { backgroundColor: T.primary, borderColor: T.primary },
  sortText: { fontFamily: diagnosisFont.medium, fontSize: 13, color: T.text },
  sortTextActive: { color: T.primaryFg },
  empty: { fontFamily: diagnosisFont.regular, fontSize: 14, color: T.muted, backgroundColor: T.surface, borderRadius: 14, padding: 16 },
  card: { backgroundColor: T.surface, borderRadius: 14, borderWidth: 1, borderColor: T.border, padding: 14, gap: 6 },
  cardHead: { flexDirection: "row", gap: 8 },
  name: { fontFamily: diagnosisFont.semibold, fontSize: 14, color: T.text },
  meta: { fontFamily: diagnosisFont.regular, fontSize: 12, color: T.muted },
  tableRow: { width: 980, flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: T.border },
  product: { width: 280 },
  cell: { width: 120, fontFamily: diagnosisFont.regular, fontSize: 13, color: T.text },
  coverage: { width: 180 },
});
