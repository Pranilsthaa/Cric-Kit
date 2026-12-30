import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import type { PropsWithChildren } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { SafeAreaView } from "react-native-safe-area-context";

import { theme } from "@/constants/theme";

const { colors, fonts } = theme;

export function LocalPage({
  children,
  title,
  home = false,
}: PropsWithChildren<{ title: string; home?: boolean }>) {
  return (
    <SafeAreaView style={local.screen}>
      <KeyboardAwareScrollView
        keyboardShouldPersistTaps="handled"
        bottomOffset={80}
        contentContainerStyle={local.page}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => router.dismissTo(home ? "/" : "/quick-match")}
          style={local.back}
        >
          <ChevronLeft size={19} color={colors.accent} />
          <Text style={local.link}>{home ? "Game modes" : "Quick Match"}</Text>
        </Pressable>
        <Text accessibilityRole="header" style={local.title}>
          {title}
        </Text>
        {children}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

export function Message({ children }: PropsWithChildren) {
  return (
    <View accessibilityRole="alert">
      <Text style={local.error}>{children}</Text>
    </View>
  );
}

export const local = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  page: {
    width: "100%",
    alignSelf: "center",
    maxWidth: 620,
    paddingHorizontal: 18,
    paddingBottom: 32,
    gap: 14,
  },
  back: {
    alignSelf: "flex-start",
    flexDirection: "row",
    minHeight: 44,
    alignItems: "center",
    gap: 4,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 36,
    lineHeight: 40,
    color: colors.text,
  },
  heading: { fontFamily: fonts.display, fontSize: 23, color: colors.text },
  link: { fontFamily: fonts.label, fontSize: 16, color: colors.accent },
  copy: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textMuted,
  },
  label: { fontFamily: fonts.label, fontSize: 15, color: colors.text },
  eyebrow: {
    fontFamily: fonts.label,
    fontSize: 12,
    letterSpacing: 1.4,
    color: colors.accent,
  },
  error: {
    fontFamily: fonts.label,
    fontSize: 15,
    lineHeight: 21,
    color: colors.warning,
  },
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  grow: { flex: 1, gap: 5 },
  stack: { gap: 12 },
});
