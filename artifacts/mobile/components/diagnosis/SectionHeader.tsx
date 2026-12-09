import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { diagnosisFont, DiagnosisTheme as T } from "./theme";

export function SectionHeader({
  title,
  description,
  aside,
}: {
  title: string;
  description: string;
  aside?: string;
}) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
      {aside ? <Text style={styles.aside}>{aside}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4, marginBottom: 12 },
  title: { fontFamily: diagnosisFont.semibold, fontSize: 16, color: T.text },
  description: { fontFamily: diagnosisFont.regular, fontSize: 13, lineHeight: 18, color: T.muted },
  aside: { fontFamily: diagnosisFont.medium, fontSize: 12, color: T.muted },
});
