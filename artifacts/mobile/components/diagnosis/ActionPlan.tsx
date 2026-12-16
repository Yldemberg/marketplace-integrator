import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { ActionModel } from "@workspace/ml-diagnosis";
import { diagnosisFont, DiagnosisTheme as T } from "./theme";

export function ActionPlan({
  summary,
  facts,
  hypotheses,
  actions,
  limitations,
}: {
  summary: string[];
  facts: string[];
  hypotheses: string[];
  actions: ActionModel[];
  limitations: string[];
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text style={styles.title}>Resumo</Text>
        {summary.map((sentence) => (
          <Text key={sentence} style={styles.body}>{sentence}</Text>
        ))}
      </View>
      <View style={styles.card}>
        <Text style={styles.title}>Fatos</Text>
        {facts.map((fact) => (
          <Text key={fact} style={styles.body}>• {fact}</Text>
        ))}
      </View>
      <View style={styles.card}>
        <Text style={styles.title}>Hipóteses</Text>
        {hypotheses.map((item) => (
          <Text key={item} style={styles.body}>• {item}</Text>
        ))}
      </View>
      <Text style={styles.note}>Nenhuma ação é executada nesta tela. Cada uma precisa de confirmação.</Text>
      {actions.map((action) => (
        <View key={action.id} style={styles.card}>
          <Text style={styles.title}>
            {action.rank}. Impacto {action.impact} · esforço {action.effort}
          </Text>
          {action.sku ? <Text style={styles.meta}>SKU {action.sku}</Text> : null}
          <Text style={styles.body}>{action.action}</Text>
          <Text style={styles.meta}>Evidência: {action.evidence}</Text>
          <Text style={styles.body}>Aprovação: {action.approval}</Text>
        </View>
      ))}
      <View style={styles.card}>
        <Text style={styles.title}>Limitações e dados não verificados</Text>
        {limitations.map((item) => (
          <Text key={item} style={styles.meta}>• {item}</Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  card: { backgroundColor: T.surface, borderRadius: 14, borderWidth: 1, borderColor: T.border, padding: 14, gap: 6 },
  title: { fontFamily: diagnosisFont.semibold, fontSize: 15, color: T.text },
  body: { fontFamily: diagnosisFont.regular, fontSize: 14, lineHeight: 20, color: T.text },
  meta: { fontFamily: diagnosisFont.regular, fontSize: 12, lineHeight: 17, color: T.muted },
  note: { fontFamily: diagnosisFont.medium, fontSize: 13, color: T.muted },
});
