import { Download } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { ActionButton } from "@/components/action-button";
import brand from "@/constants/brand.json";
import { theme } from "@/constants/theme";
import { toast } from "@/lib/sonner";

declare global {
  interface Window {
    dreamTeamInstall?: Event & { prompt(): Promise<{ outcome: string }> };
    dreamTeamInstalled?: boolean;
  }
  interface Navigator {
    install?(): Promise<unknown>;
  }
}

function installMode() {
  if (
    window.dreamTeamInstalled ||
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && navigator.standalone)
  )
    return null;

  if (window.dreamTeamInstall || typeof navigator.install === "function") {
    return "prompt";
  }
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios ? "ios" : null;
}

export function InstallApp() {
  const [mode, setMode] = useState<ReturnType<typeof installMode>>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    const sync = () => setMode(installMode());
    sync();
    standalone.addEventListener("change", sync);
    window.addEventListener("installavailable", sync);
    window.addEventListener("appinstalled", sync);
    return () => {
      standalone.removeEventListener("change", sync);
      window.removeEventListener("installavailable", sync);
      window.removeEventListener("appinstalled", sync);
    };
  }, []);

  async function install() {
    const event = window.dreamTeamInstall;
    // Each deferred browser prompt can be used only once.
    delete window.dreamTeamInstall;
    setPending(true);
    try {
      if (event) {
        const result = await event.prompt();
        if (result.outcome !== "accepted") return;
      } else if (navigator.install) {
        await navigator.install();
      } else {
        return;
      }
      window.dreamTeamInstalled = true;
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast.error(
          "Couldn’t open the installer. Try your browser’s install menu.",
        );
      }
    } finally {
      setPending(false);
      setMode(installMode());
    }
  }

  if (!mode) return null;
  if (mode === "ios") {
    return (
      <Text
        style={{
          marginTop: 16,
          color: theme.colors.textMuted,
          fontFamily: theme.fonts.body,
          lineHeight: 22,
        }}
      >
        In Safari, tap Share → Add to Home Screen. Turn on Open as Web App if
        shown, then tap Add.
      </Text>
    );
  }
  return (
    <View style={{ marginTop: 12 }}>
      <ActionButton
        variant="secondary"
        icon={<Download size={20} color={theme.colors.accent} />}
        loading={pending}
        onPress={install}
      >
        {`Install ${brand.name}`}
      </ActionButton>
    </View>
  );
}
