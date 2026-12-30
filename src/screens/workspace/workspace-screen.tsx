import { router } from "expo-router";
import {
  ChevronRight,
  LogIn,
  SlidersHorizontal,
  Trophy,
  WifiOff,
  Zap,
  type LucideIcon,
} from "lucide-react-native";
import { useSyncExternalStore } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import { theme } from "@/constants/theme";
import { useMatchAccess } from "@/features/leagues/hooks";
import { useAuth } from "@/providers/auth-provider";
import { InstallApp } from "@/screens/auth/install-app";

function subscribe(callback: () => void) {
  if (typeof window === "undefined" || !window.addEventListener)
    return () => {};
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

const { colors, fonts } = theme;

export function WorkspaceScreen() {
  const { session, controller } = useAuth();
  const { eligible, query: leagues } = useMatchAccess();
  const offline = useSyncExternalStore(
    subscribe,
    () => globalThis.navigator?.onLine === false,
    () => false,
  );
  const user = session.user;
  const failed = session.status === "restore-error";
  const login = (fantasy: boolean) => {
    if (failed) void controller.restore();
    router.push(fantasy ? "/login?next=fantasy" : "/login");
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.brand}>
            CRIC <Text style={styles.lime}>KIT</Text>
          </Text>
          {offline ? (
            <View style={styles.account}>
              <WifiOff color={colors.warning} size={17} />
              <Text style={styles.offline}>Offline</Text>
            </View>
          ) : user ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="My account"
              style={styles.account}
              onPress={() => router.push("/account")}
            >
              <Text numberOfLines={1} style={styles.link}>
                {user.username}
              </Text>
              <View style={styles.avatar}>
                <Text style={styles.initial}>
                  {user.username.slice(0, 1).toUpperCase()}
                </Text>
              </View>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              disabled={session.status === "restoring"}
              style={styles.account}
              onPress={() => login(false)}
            >
              <LogIn color={colors.accent} size={18} />
              <Text style={styles.link}>
                {session.status === "restoring"
                  ? "Connecting…"
                  : failed
                    ? "Reconnect"
                    : "Sign in"}
              </Text>
            </Pressable>
          )}
        </View>
        <View style={styles.hero}>
          <View style={styles.grow}>
            <Text style={styles.eyebrow}>GAME MODES</Text>
            <Text accessibilityRole="header" style={styles.title}>
              How will{"\n"}you play?
            </Text>
          </View>
          <Wicket />
        </View>
        <Mode
          title="Fantasy"
          Icon={Trophy}
          primary={!offline}
          description={
            offline
              ? "Connect to play fantasy cricket."
              : "Build your squad and compete in leagues."
          }
          disabled={offline}
          onPress={() => (user ? router.push("/home") : login(true))}
        />
        {eligible && (
          <Mode
            title="Manage Matches"
            Icon={SlidersHorizontal}
            disabled={offline}
            description="Organize fixtures, score and publish results."
            onPress={() => router.push("/manage-matches")}
          />
        )}
        <Mode
          title="Quick Match"
          Icon={Zap}
          primary={offline}
          description="Works offline · Saved on this device"
          onPress={() => router.push("/quick-match")}
        />
        {failed && !offline ? (
          <Text style={styles.notice}>
            Couldn’t restore your sign-in. Quick Match is still available.
          </Text>
        ) : null}
        {!user && session.message && session.status === "signed-out" && (
          <Text accessibilityRole="alert" style={styles.notice}>
            {session.message}
          </Text>
        )}
        {user && leagues.isError && !offline ? (
          <Pressable
            accessibilityRole="button"
            style={styles.retry}
            onPress={() => void leagues.refetch()}
          >
            <Text style={styles.link}>Couldn’t check match access. Retry</Text>
          </Pressable>
        ) : null}
        {!offline && <InstallApp />}
      </ScrollView>
    </SafeAreaView>
  );
}

function Mode({
  title,
  description,
  Icon,
  onPress,
  primary,
  disabled,
}: {
  title: string;
  description: string;
  Icon: LucideIcon;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={description}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.mode,
        primary && styles.primary,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.symbol}>
        <Icon size={25} color={colors.accent} />
      </View>
      <View style={styles.grow}>
        <Text style={[styles.modeTitle, primary && styles.ink]}>{title}</Text>
        <Text style={[styles.description, primary && styles.ink]}>
          {description}
        </Text>
      </View>
      <ChevronRight size={22} color={primary ? colors.ink : colors.accent} />
    </Pressable>
  );
}

function Wicket() {
  return (
    <Svg width="39%" height={146} viewBox="0 0 160 150" accessible={false}>
      <Circle cx={84} cy={76} r={65} fill={colors.surface} />
      <Circle
        cx={84}
        cy={76}
        r={53}
        stroke={colors.pitch}
        strokeWidth={2}
        strokeDasharray="4 6"
        fill="none"
      />
      <G rotation={12} origin="80,80">
        {[61, 81, 101].map((x) => (
          <Rect
            key={x}
            x={x}
            y={41}
            width={10}
            height={90}
            rx={4}
            fill={colors.accent}
          />
        ))}
        <Path
          d="M60 32L81 29M91 27L110 19"
          stroke={colors.text}
          strokeWidth={6}
          strokeLinecap="round"
        />
        <Circle
          cx={48}
          cy={95}
          r={24}
          fill={colors.warning}
          stroke={colors.background}
          strokeWidth={5}
        />
        <Path
          d="M30 86Q50 86 56 114M35 80Q55 80 62 109"
          stroke={colors.ink}
          strokeWidth={2.5}
          strokeDasharray="4 2"
          fill="none"
        />
      </G>
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: {
    width: "100%",
    alignSelf: "center",
    maxWidth: 560,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  brand: { fontFamily: fonts.display, color: colors.text, fontSize: 26 },
  account: {
    maxWidth: "60%",
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  initial: { fontFamily: fonts.display, color: colors.ink, fontSize: 21 },
  link: {
    fontFamily: fonts.label,
    color: colors.accent,
    fontSize: 16,
    flexShrink: 1,
  },
  offline: { fontFamily: fonts.label, color: colors.warning, fontSize: 16 },
  lime: { color: colors.accent },
  ink: { color: colors.ink },
  hero: { marginVertical: 18, flexDirection: "row", alignItems: "center" },
  grow: { flex: 1, gap: 4 },
  eyebrow: {
    fontFamily: fonts.label,
    fontSize: 12,
    color: colors.accent,
    letterSpacing: 2,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 48,
    lineHeight: 49,
    color: colors.text,
  },
  mode: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    padding: 16,
    minHeight: 108,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderBottomColor: colors.border,
    borderBottomWidth: 5,
  },
  primary: {
    backgroundColor: colors.accent,
    borderBottomColor: colors.accentShadow,
  },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.8 },
  symbol: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: colors.deep,
  },
  modeTitle: {
    fontSize: 27,
    lineHeight: 31,
    fontFamily: fonts.display,
    color: colors.text,
  },
  description: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 20,
    color: colors.textMuted,
  },
  notice: {
    fontFamily: fonts.body,
    color: colors.textMuted,
    fontSize: 15,
    textAlign: "center",
  },
  retry: { minHeight: 48, justifyContent: "center", alignItems: "center" },
});
