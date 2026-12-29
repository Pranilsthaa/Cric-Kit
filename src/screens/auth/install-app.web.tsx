import { useEffect, useState } from "react";
import { Pressable, Text } from "react-native";

import { theme } from "@/constants/theme";

declare global {
  interface Window {
    dreamTeamInstall?: Event & { prompt(): Promise<unknown> };
  }
}

export function InstallApp() {
  const [mode, setMode] = useState<"ios" | "prompt" | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    const sync = () => {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      if (standalone.matches || ("standalone" in navigator && navigator.standalone)) {
        setMode(null);
      } else {
        setMode(window.dreamTeamInstall ? "prompt" : ios ? "ios" : null);
      }
    };
    const installed = () => setMode(null);
    sync();
    standalone.addEventListener("change", sync);
    window.addEventListener("installavailable", sync);
    window.addEventListener("appinstalled", installed);
    return () => {
      standalone.removeEventListener("change", sync);
      window.removeEventListener("installavailable", sync);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  if (!mode) return null;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={mode === "ios" ? { expanded } : undefined}
        style={{ paddingVertical: 16, alignSelf: "center" }}
        onPress={() => {
          if (mode === "ios") return setExpanded(!expanded);
          const event = window.dreamTeamInstall;
          delete window.dreamTeamInstall;
          setMode(null);
          void event?.prompt().catch(() => setMode(null));
        }}
      >
        <Text style={{ color: theme.colors.accent, fontFamily: theme.fonts.label }}>
          {mode === "ios" ? "How to add to Home Screen" : "Install Dream-Team"}
        </Text>
      </Pressable>
      {mode === "ios" && expanded && (
        <Text style={{ color: theme.colors.text, fontFamily: theme.fonts.body, lineHeight: 22 }}>
          In Safari, tap Share, then Add to Home Screen. If shown, turn on
          Open as Web App. Tap Add and launch Dream-Team from your Home Screen.
        </Text>
      )}
    </>
  );
}
