import { theme } from "@/constants/theme";
import { useMatchAccess } from "@/features/leagues/hooks";
import { useAuth } from "@/providers/auth-provider";
import { TournamentPicker } from "@/screens/shared/tournament-picker";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SlidersHorizontal } from "lucide-react-native";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DashboardTabs } from "./dashboard-tabs";

export function DashboardLayout() {
  const { top } = useSafeAreaInsets();
  const { session } = useAuth();
  const { eligible: managesLeague } = useMatchAccess();
  const username = session.user?.username ?? "Captain";
  return (
    <View style={[styles.outer, { paddingTop: top }]}>
      <StatusBar style="light" hidden={false} />
      <View style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.brand}>
            CRIC<Text style={styles.highlight}> KIT</Text>
          </Text>
          {managesLeague ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Manage matches"
              onPress={() => router.navigate("/manage-matches")}
              style={styles.manage}
            >
              <SlidersHorizontal color={theme.colors.accent} size={17} />
              <Text style={styles.manageText}>Manage</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open account for ${username}`}
            onPress={() => router.push("/account")}
            style={styles.profile}
          >
            {!managesLeague && (
              <Text numberOfLines={1} style={styles.name}>
                {username}
              </Text>
            )}
            <View style={styles.avatar}>
              <Text style={styles.initial}>
                {username.slice(0, 1).toUpperCase()}
              </Text>
            </View>
          </Pressable>
        </View>
        <TournamentPicker />
        <DashboardTabs />
      </View>
    </View>
  );
}
const { colors, fonts } = theme;
const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: colors.background },
  page: {
    flex: 1,
    width: "100%",
    maxWidth: Platform.OS === "web" ? 820 : theme.size.contentMaxWidth,
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 18,
    minHeight: 62,
  },
  brand: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 23,
    color: colors.text,
    letterSpacing: 0.7,
  },
  highlight: { color: colors.accent },
  profile: {
    maxWidth: "48%",
    flexShrink: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  name: {
    flexShrink: 1,
    fontFamily: fonts.label,
    fontSize: 15,
    color: colors.text,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  initial: { fontFamily: fonts.display, fontSize: 20, color: colors.ink },
  manageText: { color: colors.accent, fontFamily: fonts.label, fontSize: 15 },
  manage: {
    flexDirection: "row",
    gap: 7,
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
});
