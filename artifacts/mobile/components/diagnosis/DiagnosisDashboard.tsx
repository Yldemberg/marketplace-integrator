import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { DiagnosisPeriod, DiagnosisView, PeriodPreset } from "@workspace/ml-diagnosis";
import { useAuth } from "@/context/AuthContext";
import { ActionPlan } from "./ActionPlan";
import { AdsTable } from "./AdsTable";
import { AlertBanner } from "./AlertBanner";
import { CriticalProductList } from "./CriticalProductList";
import { FunnelStep } from "./FunnelStep";
import { KpiCard } from "./KpiCard";
import { loadMobileDiagnosis } from "./load";
import { SectionHeader } from "./SectionHeader";
import { CurveATable } from "./CurveATable";
import { diagnosisFont, DiagnosisTheme as T } from "./theme";

const presets: { id: PeriodPreset; label: string }[] = [
  { id: "today", label: "Hoje" },
  { id: "7d", label: "7 dias" },
  { id: "30d", label: "30 dias" },
  { id: "custom", label: "Personalizado" },
];

function statusColors(status: DiagnosisView["overall"]["status"]) {
  if (status === "critical") return { bg: T.badBg, fg: T.bad };
  if (status === "healthy") return { bg: T.goodBg, fg: T.good };
  return { bg: T.warnBg, fg: T.warn };
}

export function DiagnosisDashboard() {
  const { user, token } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const kpiWidth = width >= 720 ? "half" : "full";
  const [period, setPeriod] = useState<DiagnosisPeriod>({ preset: "30d", customFrom: null, customTo: null });
  const [view, setView] = useState<DiagnosisView | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const next = await loadMobileDiagnosis({
        userId: user.id,
        consultantName: user.name,
        token,
        period,
      });
      setView(next);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Falha ao atualizar o diagnóstico.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, token, period]);

  React.useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const colors = view ? statusColors(view.overall.status) : null;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 120 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={T.primary} />}
    >
      <Text style={styles.kicker}>Mercado Livre</Text>
      <Text style={styles.title} accessibilityRole="header">{view?.storeName ?? "Diagnóstico da conta"}</Text>
      <Text style={styles.meta}>
        {view?.connected ? `Conta ${view.accountId ?? "sem ID"} · consultor ${view.consultantName}` : "Conta ainda não identificada no Mercado Livre"}
      </Text>
      <Text style={styles.meta}>{view ? `${view.fetchedAtLabel}. ${view.sourceUpdatedLabel}.` : "Aguardando a leitura da conta."}</Text>
      {view && colors ? (
        <View style={[styles.status, { backgroundColor: colors.bg }]} accessibilityRole="text">
          <Text style={[styles.statusText, { color: colors.fg }]}>{view.overall.label}. {view.overall.reason}</Text>
        </View>
      ) : null}
      <View style={styles.periodRow} accessibilityRole="radiogroup">
        {presets.map((item) => {
          const active = period.preset === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={item.label}
              onPress={() => setPeriod((current) => ({ ...current, preset: item.id }))}
              style={[styles.period, active && styles.periodActive]}
            >
              <Text style={[styles.periodText, active && styles.periodTextActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {period.preset === "custom" ? (
        <Text style={styles.meta}>
          O app móvel não envia datas para a API. O rótulo Personalizado marca que o recorte ainda não está disponível nas consultas.
        </Text>
      ) : null}
      <Text style={styles.meta}>{view?.periodNote ?? "O período escolhido será repetido em cada métrica."}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Atualizar diagnóstico"
        onPress={() => { setRefreshing(true); void load(); }}
        style={styles.refresh}
      >
        <Text style={styles.refreshText}>{refreshing ? "Atualizando" : "Atualizar diagnóstico"}</Text>
      </Pressable>

      {error ? (
        <View style={styles.error}>
          <Text style={styles.body}>Não foi possível concluir a leitura.</Text>
          <Text style={styles.meta}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={() => { setLoading(true); void load(); }} style={styles.period}>
            <Text style={styles.periodText}>Tentar de novo</Text>
          </Pressable>
        </View>
      ) : null}
      {loading && !view ? <ActivityIndicator color={T.primary} style={{ marginTop: 24 }} /> : null}
      {view ? (
        <View style={styles.sections}>
          {view.partialErrors.length > 0 ? (
            <Text style={styles.meta}>Leitura parcial. Fontes indisponíveis: {view.partialErrors.join(", ")}.</Text>
          ) : null}
          <View>
            <SectionHeader title="Indicadores" description="Cada card repete o período e diz se a variação existe." aside={`Período: ${view.periodLabel}`} />
            <View style={styles.kpiGrid}>
              {view.kpis.map((kpi) => (
                <KpiCard key={kpi.id} kpi={kpi} width={kpiWidth} />
              ))}
            </View>
          </View>
          <View>
            <SectionHeader title="Alertas urgentes" description="Vermelho e âmbar só com evidência. O resto fica como não verificado." aside={`${view.alerts.length} com evidência`} />
            <View style={styles.stack}>
              {view.alerts.length === 0 ? <Text style={styles.empty}>Nenhum alerta com evidência nesta leitura.</Text> : null}
              {view.alerts.map((alert) => <AlertBanner key={alert.id} alert={alert} />)}
              {view.unverifiedSignals.map((alert) => <AlertBanner key={alert.id} alert={alert} />)}
            </View>
          </View>
          <View>
            <SectionHeader title="Curva A e risco de ruptura" description={view.curveNote} aside={view.curveAShareLabel} />
            <CurveATable rows={view.skus} wide={false} />
          </View>
          <View>
            <SectionHeader title="Funil de desempenho" description={view.funnelNote} aside={`Período: ${view.periodLabel}`} />
            <View style={styles.stack}>
              {view.funnel.map((step) => <FunnelStep key={step.id} step={step} />)}
            </View>
            {view.funnelGuide.map((line) => (
              <Text key={line} style={styles.meta}>Como ler, quando houver dados: {line}</Text>
            ))}
          </View>
          <View>
            <SectionHeader title="Product Ads" description={view.adsNote} aside={`Período: ${view.periodLabel}`} />
            <AdsTable rows={view.ads} />
          </View>
          <View>
            <SectionHeader title="Produtos críticos" description={view.criticalNote} />
            <CriticalProductList items={view.criticalItems} />
          </View>
          <View>
            <SectionHeader title="Concorrência dos prioritários" description={view.competitionNote} aside={view.competition.length ? `${view.competition.length} de 5` : "Sem prioritário"} />
            {view.competition.length === 0 ? <Text style={styles.empty}>Nenhum SKU prioritário saiu do cadastro atual.</Text> : null}
            {view.competition.map((row) => (
              <View key={row.sku} style={styles.card}>
                <Text style={styles.cardTitle}>{row.name}</Text>
                <Text style={styles.meta}>SKU {row.sku} · {row.reason}</Text>
                {row.fields.map((field) => (
                  <View key={field.label} style={styles.field}>
                    <Text style={styles.fieldLabel}>{field.label}</Text>
                    <Text style={styles.body}>{field.value}</Text>
                    <Text style={styles.meta}>{field.impact}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
          <View>
            <SectionHeader title="Análise e plano de ação" description="Separa fato de hipótese e limita o plano a cinco ações." />
            <ActionPlan summary={view.summary} facts={view.facts} hypotheses={view.hypotheses} actions={view.actions} limitations={view.limitations} />
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: T.bg },
  content: { paddingHorizontal: 16, gap: 8 },
  kicker: { fontFamily: diagnosisFont.semibold, fontSize: 12, color: T.primary, textTransform: "uppercase" },
  title: { fontFamily: diagnosisFont.bold, fontSize: 26, color: T.text },
  meta: { fontFamily: diagnosisFont.regular, fontSize: 12, lineHeight: 17, color: T.muted },
  body: { fontFamily: diagnosisFont.regular, fontSize: 14, lineHeight: 20, color: T.text },
  status: { borderRadius: 9, paddingHorizontal: 12, paddingVertical: 8, marginTop: 4 },
  statusText: { fontFamily: diagnosisFont.semibold, fontSize: 13 },
  periodRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  period: { borderWidth: 1, borderColor: T.border, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: T.surface },
  periodActive: { backgroundColor: T.primary, borderColor: T.primary },
  periodText: { fontFamily: diagnosisFont.medium, fontSize: 13, color: T.text },
  periodTextActive: { color: T.primaryFg },
  refresh: { alignSelf: "flex-start", backgroundColor: T.primary, borderRadius: 9, paddingHorizontal: 14, paddingVertical: 10, marginTop: 4 },
  refreshText: { fontFamily: diagnosisFont.semibold, fontSize: 13, color: T.primaryFg },
  error: { gap: 6, backgroundColor: T.badBg, borderRadius: 14, padding: 14 },
  sections: { gap: 28, marginTop: 20 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  stack: { gap: 10 },
  empty: { fontFamily: diagnosisFont.regular, fontSize: 14, color: T.muted, backgroundColor: T.surface, borderRadius: 14, padding: 16 },
  card: { backgroundColor: T.surface, borderRadius: 14, borderWidth: 1, borderColor: T.border, padding: 14, gap: 6, marginBottom: 10 },
  cardTitle: { fontFamily: diagnosisFont.semibold, fontSize: 14, color: T.text },
  field: { gap: 2, paddingTop: 6 },
  fieldLabel: { fontFamily: diagnosisFont.medium, fontSize: 12, color: T.text },
});
