import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { CriticalItemModel } from "@workspace/ml-diagnosis";
import { diagnosisFont, DiagnosisTheme as T } from "./theme";

export function CriticalProductList({ items }: { items: CriticalItemModel[] }) {
  return (
    <View style={styles.wrap}>
      {items.map((item, index) => (
        <View key={item.id} style={styles.card}>
          <Text style={styles.title}>
            {index + 1}. {item.title}
          </Text>
          <Text style={styles.meta}>{item.sku ? `SKU ${item.sku}` : "Sem SKU"} · confiança {item.confidence}</Text>
          <Text style={styles.body}>Evidência: {item.evidence}</Text>
          <Text style={styles.body}>Fato: {item.fact}</Text>
          <Text style={styles.body}>Hipótese: {item.hypothesis}</Text>
          <Text style={styles.body}>Próxima verificação: {item.nextCheck}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  card: { backgroundColor: T.surface, borderRadius: 14, borderWidth: 1, borderColor: T.border, padding: 14, gap: 4 },
  title: { fontFamily: diagnosisFont.semibold, fontSize: 14, color: T.text },
  meta: { fontFamily: diagnosisFont.regular, fontSize: 12, color: T.muted },
  body: { fontFamily: diagnosisFont.regular, fontSize: 13, lineHeight: 18, color: T.text },
});
