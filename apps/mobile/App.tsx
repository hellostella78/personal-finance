import { SafeAreaView, StyleSheet, Text, View } from "react-native";

import { getMobileEnvironment } from "./src/environment";

export default function App() {
  const environment = getMobileEnvironment();

  return (
    <SafeAreaView style={styles.screen}>
      <View accessibilityRole="summary" style={styles.card}>
        <Text style={styles.eyebrow}>Personal Finance</Text>
        <Text accessibilityRole="header" style={styles.heading}>
          Mobile foundation is ready
        </Text>
        <Text style={styles.body}>
          This status screen confirms the Expo application is running. Financial features are not
          included in this milestone.
        </Text>
        <View style={styles.statusRow}>
          <Text style={styles.label}>Status</Text>
          <Text style={styles.value}>Healthy</Text>
        </View>
        <View style={styles.statusRow}>
          <Text style={styles.label}>Environment</Text>
          <Text style={styles.value}>{environment.EXPO_PUBLIC_APP_ENV}</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: {
    color: "#d0d5dd",
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 24,
  },
  card: {
    backgroundColor: "#1d2939",
    borderColor: "#344054",
    borderRadius: 20,
    borderWidth: 1,
    maxWidth: 640,
    padding: 28,
    width: "100%",
  },
  eyebrow: {
    color: "#84caff",
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  heading: {
    color: "#f8fafc",
    fontSize: 34,
    fontWeight: "700",
    lineHeight: 40,
    marginBottom: 16,
    marginTop: 8,
  },
  label: {
    color: "#d0d5dd",
    fontSize: 16,
  },
  screen: {
    alignItems: "center",
    backgroundColor: "#101828",
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  statusRow: {
    borderTopColor: "#475467",
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 12,
  },
  value: {
    color: "#f8fafc",
    fontSize: 16,
    fontWeight: "700",
  },
});
